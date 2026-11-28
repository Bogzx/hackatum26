#!/usr/bin/env python3
"""Check NUMBERS.md using explicit local readers/CPU measurements; never execute its prose."""
from __future__ import annotations

import argparse
import ast
from dataclasses import dataclass
from decimal import Decimal
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import time


@dataclass
class Row:
    number: str
    value: str
    source: str
    section: str
    prologue: str
    line: int


@dataclass
class Result:
    row: Row
    status: str
    detail: str


class Skip(Exception):
    pass


def plain(s: str) -> str:
    return re.sub(r"[*`]", "", s).strip()


def cells(line: str) -> list[str]:
    """Split table cells without splitting escaped pipes or pipes inside inline code."""
    out, part, fence = [], [], 0
    i = 1 if line.startswith('|') else 0
    while i < len(line):
        ch = line[i]
        if ch == '\\' and i + 1 < len(line) and line[i + 1] == '|':
            part.append('|')
            i += 2
            continue
        if ch == '`':
            end = i
            while end < len(line) and line[end] == '`':
                end += 1
            run = end - i
            fence = 0 if fence == run else run if fence == 0 else fence
            part.append(line[i:end])
            i = end
            continue
        if ch == '|' and not fence:
            out.append(''.join(part).strip())
            part = []
        else:
            part.append(ch)
        i += 1
    if part or not line.endswith('|'):
        out.append(''.join(part).strip())
    return out


def parse_tables(text: str) -> list[Row]:
    lines = text.splitlines()
    rows: list[Row] = []
    section, intro = '', []
    i = 0
    while i < len(lines):
        line = lines[i].strip()
        if line.startswith('## '):
            section, intro = line[3:], []
        elif line.startswith('|') and {'Number', 'Value', 'Source'} <= set(cells(line)):
            header = cells(line)
            separator = cells(lines[i + 1].strip()) if i + 1 < len(lines) else []
            if len(separator) != len(header) or not all(re.fullmatch(r':?-+:?', c) for c in separator):
                raise ValueError(f'line {i + 1}: missing table separator')
            i += 2
            previous_source = ''
            while i < len(lines) and lines[i].strip().startswith('|'):
                values = cells(lines[i].strip())
                if len(values) != len(header):
                    raise ValueError(f'line {i + 1}: {len(values)} cells, expected {len(header)}')
                record = dict(zip(header, values))
                source = record['Source']
                if plain(source).lower().startswith('same'):
                    source += ' ' + previous_source
                else:
                    previous_source = source
                rows.append(Row(record['Number'], record['Value'], source, section, '\n'.join(intro), i + 1))
                i += 1
            continue
        elif section:
            intro.append(line)
        i += 1
    if not rows:
        raise ValueError('no Number / Value / Source tables found')
    return rows


def numeric_tokens(s: str) -> list[Decimal]:
    return [Decimal(x.replace(',', '')) for x in re.findall(r'(?<![\w.])[+-]?(?:\d[\d,]*(?:\.\d+)?|\.\d+)', s.replace('−', '-'))]


class Context:
    def __init__(self, root: Path):
        self.root = root.resolve()
        self.deadline = time.monotonic() + 270
        self.cache: dict[str, dict] = {}
        self.ready = False

    def path(self, relative: str) -> Path:
        path = (self.root / relative).resolve()
        path.relative_to(self.root)
        for forbidden in ('eval/testset', 'eval/pairs', '.agents/reports/dumps',
                          'ml/baselines/preds/frozen', 'ml/baselines/preds/frozen-cpu1t', 'ml/baselines/preds/pairs'):
            if path == self.root / forbidden or self.root / forbidden in path.parents:
                raise Skip('frozen set: masker re-scores')
        return path

    def read(self, relative: str) -> str:
        path = self.path(relative)
        if not path.is_file():
            raise Skip(f'not from a clone: missing {relative}')
        return path.read_text(encoding='utf-8')

    def constant(self, relative: str, name: str) -> int:
        match = re.search(r'\b' + re.escape(name) + r'(?:\s*:\s*\w+)?\s*=\s*([\d_]+)\b', self.read(relative))
        if not match:
            raise ValueError(f'cannot find numeric constant {name} in {relative}')
        return int(match[1].replace('_', ''))

    def run(self, args: list[str], cwd: Path, timeout: int = 90) -> str:
        remaining = self.deadline - time.monotonic()
        if remaining <= 0:
            raise TimeoutError('270-second total command budget exhausted')
        env = dict(os.environ, CUDA_VISIBLE_DEVICES='', HIP_VISIBLE_DEVICES='', OMP_NUM_THREADS='1',
                   NODE_OPTIONS='--max-old-space-size=1536', npm_config_update_notifier='false')
        result = subprocess.run(args, cwd=cwd, env=env, text=True, capture_output=True,
                                timeout=min(timeout, remaining), check=False)
        if result.returncode:
            raise RuntimeError(f'{Path(args[0]).name} exit {result.returncode}: {(result.stderr or result.stdout)[-700:]}')
        return result.stdout

    def measure(self, kind: str) -> dict:
        if kind not in ('realdev', 'devhard', 'keys'):
            raise ValueError(f'unregistered measurement: {kind}')
        if kind in self.cache:
            return self.cache[kind]
        if not self.ready:
            if not shutil.which('node') or not shutil.which('npm'):
                raise Skip('needs Node.js 24+ and npm on PATH')
            version = self.run(['node', '--version'], self.root).strip()
            if int(version.lstrip('v').split('.')[0]) < 24:
                raise Skip(f'needs Node.js 24+, found {version}')
            if not (self.root / 'eval/node_modules/.bin/tsx').exists():
                self.run(['npm', 'ci', '--ignore-scripts', '--no-audit', '--no-fund'], self.root / 'eval', 120)
            self.ready = True
        dataset = 'realdev' if kind == 'keys' else kind
        for source in (f'eval/{dataset}/screens.jsonl', f'eval/{dataset}/nodes.jsonl'):
            if not self.path(source).is_file():
                raise Skip(f'not from a clone: missing {source}')
        output = self.run([str(self.root / 'eval/node_modules/.bin/tsx'),
                           str(self.root / 'paper/repro/measure.ts'), kind], self.root)
        self.cache[kind] = json.loads(output)
        return self.cache[kind]


def nodes_cap(ctx: Context, row: Row) -> str:
    paths = ['device/entry/src/main/ets/agent/A11yScreenReader.ets',
             'device/entry/src/ohosTest/ets/uitest/LayoutScreen.ets']
    values = [ctx.constant(p, 'MAX_NODES') for p in paths]
    if len(set(values)) != 1:
        raise ValueError(f'reader caps disagree: {values}')
    return str(values[0])


def step_limits(ctx: Context, row: Row) -> str:
    return f"{ctx.constant('core/src/agent.ts', 'MAX_STEPS')}; {ctx.constant('core/src/agent.ts', 'MAX_INVALID_IN_A_ROW')}"


def word_cuts(ctx: Context, row: Row) -> str:
    return '; '.join(str(ctx.constant('core/data/generate.py', key)) for key in ('TOP_N', 'NAME_MIN', 'PLACE_MIN'))


def shipped_words(ctx: Context, row: Row) -> str:
    counts, headers = {}, {}
    for lang in ('en', 'de', 'pl', 'ui', 'platform'):
        source = ctx.read(f'core/src/data/words_{lang}.ts')
        header = source.splitlines()[1]
        body = source[source.index('=', source.index('export const')) + 1:]
        strings = re.findall(r"'(?:\\.|[^'\\])*'|\"(?:\\.|[^\"\\])*\"", body)
        tokens = ''.join(ast.literal_eval(s) for s in strings).split()
        counts[lang] = sum(not re.search(r'[\u3400-\u9fff]', token) for token in tokens) if lang == 'platform' else len(tokens)
        match = re.match(r'// (\d+) ', header)
        if not match:
            raise ValueError(f'unknown word header: {lang}')
        headers[lang] = int(match[1])
        if lang == 'en':
            inflections = re.search(r'and (\d+) of their inflections', header)
            if not inflections:
                raise ValueError('English inflection count missing')
            headers['inflections'] = int(inflections[1])
        expected = headers[lang] + (headers['inflections'] if lang == 'en' else 0)
        if counts[lang] != expected:
            raise ValueError(f'{lang} header says {expected}, payload has {counts[lang]} tokens')
    return (f"English {counts['en']} ({headers['en']} words + {headers['inflections']} inflections), "
            f"German {counts['de']}, Polish {counts['pl']}, interface words {counts['ui']}, stock-app words {counts['platform']}")


def stock_apps(ctx: Context, row: Row) -> str:
    match = re.search(r'(\d+) OpenHarmony stock app HAPs', ctx.read('core/data/platform-words.txt').splitlines()[0])
    if not match:
        raise ValueError('stock-app extraction count missing from committed header')
    return match[1]


def parameter_count(ctx: Context, row: Row) -> str:
    """Count the committed D1 graph algebraically, without importing Torch or allocating weights."""
    tree = ast.parse(ctx.read('ml/model/py/train.py'))
    d1 = next(n for n in tree.body if isinstance(n, ast.ClassDef) and n.name == 'D1')
    init = next(n for n in d1.body if isinstance(n, ast.FunctionDef) and n.name == '__init__')
    assignments = {ast.unparse(n.targets[0]): ast.unparse(n.value) for n in init.body if isinstance(n, ast.Assign)}
    expected = {'self.emb': 'nn.Embedding(vocab, d)',
                'self.pos': 'nn.Parameter(torch.randn(1, seq, d) * 0.02)',
                'layer': "nn.TransformerEncoderLayer(d, heads, dim_feedforward=4 * d, dropout=dropout, batch_first=True, activation='gelu')",
                'self.enc': 'nn.TransformerEncoder(layer, layers, enable_nested_tensor=False)',
                'self.head': 'nn.Linear(d, 2)'}
    if assignments != expected or any(not isinstance(n, (ast.Assign, ast.Expr)) for n in init.body):
        raise ValueError('D1 constructor changed; review the stdlib parameter-count formula')
    dimensions = next(n for n in tree.body if isinstance(n, ast.Assign) and
                      ast.unparse(n.targets[0]) == '(SEQ, VOCAB, PAD, CLS, SEP)')
    seq, vocab, _, _, _ = ast.literal_eval(dimensions.value)
    if (seq, vocab) != (ctx.constant('core/src/pii-encode.ts', 'SEQ_LEN'), ctx.constant('core/src/pii-encode.ts', 'VOCAB')):
        raise ValueError('trainer and device encoder dimensions disagree')
    match = re.search(r'--layers\s+(\d+)\s+--width\s+(\d+)', plain(row.source))
    if not match:
        raise ValueError('model source must specify --layers N --width D')
    layers, width = map(int, match.groups())
    emb, pos = vocab * width, seq * width
    # QKV + output projection, two feed-forward linear layers, two LayerNorms; all default biases.
    layer = (3 * width * width + 3 * width) + (width * width + width)
    layer += (width * (4 * width) + 4 * width) + ((4 * width) * width + width) + 4 * width
    head = width * 2 + 2
    total = emb + pos + layers * layer + head
    return f'{total} = embedding {vocab} x {width} ({emb}) + positions {seq} x {width} ({pos}) + {layers} layers x {layer} + head {head}'


def dataset(row: Row) -> str:
    source = row.section + row.source
    if 'eval/devhard' in source:
        return 'devhard'
    if 'eval/realdev' in source or 'realdev:score' in source:
        return 'realdev'
    raise Skip('no check yet: dataset is not an explicitly named realdev or devhard source')


def development_counts(ctx: Context, row: Row) -> str:
    d = ctx.measure(dataset(row))
    return ' / '.join(str(x) for x in (d['nodes'], d['screens'], d['apps'], d['score']['values'], d['score']['harmless']))


def private_nodes(ctx: Context, row: Row) -> str:
    d = ctx.measure(dataset(row))
    return f"{d['score']['nodesPersonal']} / {d['nodes'] - d['score']['nodesPersonal']}"


def floor_score(ctx: Context, row: Row) -> str:
    s = ctx.measure(dataset(row))['score']
    return (f"{s['leaked']}/{s['values']} leaked, {s['wordNames']['leaked']}/{s['wordNames']['of']} common-word names, "
            f"{s['harmlessHidden']}/{s['harmless']} harmless words hidden")


def key_counts(ctx: Context, row: Row) -> str:
    a = ctx.measure('keys')['all']
    return (f"{a['keyedHarmlessNodes']} of {a['harmlessNodes']} ({100 * a['pKeyGivenHarmless']:.1f}%) / "
            f"{a['keyedPrivateNodes']} of {a['privateNodes']} ({100 * a['pKeyGivenPrivate']:.1f}%)")


def key_policy(ctx: Context, row: Row) -> str:
    scores = {s['policy']: s for s in ctx.measure('keys')['all']['scores']}
    exempt = plain(row.number).startswith('Exempting')
    s, f = scores['exempt-keyed' if exempt else 'add-unkeyed'], scores['floor']
    result = f"{s['leaked']}/{s['values']} leaked, {s['hiddenWords']}/{s['harmlessWords']} hidden"
    return result + (f" (floor: {f['leaked']}/{f['values']}, {f['hiddenWords']}/{f['harmlessWords']})" if exempt else '')


def loao(ctx: Context, row: Row) -> str:
    folds = ctx.measure('keys')['loao']
    selected = sum(f['selectedOnOtherApps'] == 'floor' for f in folds)
    return f'the unchanged floor in all {len(folds)} folds' if selected == len(folds) else f'floor in {selected} of {len(folds)} folds'


CHECKS = {
    'Nodes read per screen, at most': nodes_cap,
    'Step limit; invalid actions in a row that end a task': step_limits,
    'Approval timeout': lambda c, r: f"{c.constant('device/entry/src/main/ets/agent/BusUserChannel.ets', 'REPLY_TIMEOUT_MS') / 1000:g} s",
    'Label distance for the field kind': lambda c, r: f"{c.constant('core/src/fieldkind.ts', 'LABEL_RANGE')} px",
    'Word list: the cut per language; name cut; place cut': word_cuts,
    'Word list: words per language; name cut; place cut': word_cuts,
    'Word list: what the phone ships': shipped_words,
    'Stock apps whose interface words are on the list': stock_apps,
    'Reviewer: candidates per screen, ids per candidate': lambda c, r: f"{c.constant('core/src/pii-encode.ts', 'MAX_CANDIDATES')}; {c.constant('core/src/pii-encode.ts', 'SEQ_LEN')}",
    'Unfactorized model: parameters; embedding share': parameter_count,
    'Nodes / screens / apps / private values / harmless words': development_counts,
    'Scored nodes with / without a private value': private_nodes,
    'Floor on the development set': floor_score,
    'Nodes with a developer key: harmless / private': key_counts,
    'Exempting keyed text from the floor': key_policy,
    'Hiding all text without a key, on top of the floor': key_policy,
    'Leave-one-app-out choice': loao,
}


def evaluate(row: Row, ctx: Context) -> Result:
    context = plain(row.section + ' ' + row.source + ' ' + row.prologue).lower()
    if re.search(r'eval/(?:testset|pairs)(?:/|\b)|ml/baselines/preds/(?:frozen(?:-cpu1t)?|pairs)(?:/|\b)', context) or plain(row.section).lower().startswith(('frozen test set', 'pairs set')):
        return Result(row, 'SKIP', 'frozen set: masker re-scores')
    for mark in ('not from a clone', 'run report'):
        if mark in context:
            return Result(row, 'SKIP', mark)
    if 'design target' in context:
        return Result(row, 'SKIP', 'design target, not a measured result')
    if row.value.strip().upper() == 'TBD':
        return Result(row, 'SKIP', 'not measured')
    key = re.sub(r'\s+(?:\(at |at )[a-f0-9]{7,40}\)?$', '', plain(row.number))
    fn = CHECKS.get(key)
    if fn is None:
        return Result(row, 'SKIP', 'no check yet')
    try:
        got = fn(ctx, row)
        expected_numbers, got_numbers = numeric_tokens(row.value), numeric_tokens(got)
        if not expected_numbers or expected_numbers != got_numbers:
            return Result(row, 'DIFF', f'expected {row.value!r}; got {got!r}')
        # Unit-bearing scalar rows should not accept e.g. a milliseconds claim as seconds.
        if key in ('Approval timeout', 'Label distance for the field kind') and plain(row.value).split()[-1] != got.split()[-1]:
            return Result(row, 'DIFF', f'expected {row.value!r}; got {got!r}')
        return Result(row, 'OK', got)
    except Skip as exc:
        return Result(row, 'SKIP', str(exc))
    except (ValueError, OSError, RuntimeError, TimeoutError, subprocess.TimeoutExpired, KeyError, StopIteration) as exc:
        return Result(row, 'DIFF', f'expected {row.value!r}; got ERROR {type(exc).__name__}: {exc}')


def summarize(results: list[Result]) -> str:
    return ', '.join(f'{sum(r.status == status for r in results)} {status}' for status in ('OK', 'DIFF', 'SKIP'))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--only', default='', help='case-insensitive substring of Number, section, or Source')
    args = parser.parse_args()
    if hasattr(os, 'getpriority'):
        current = os.getpriority(os.PRIO_PROCESS, 0)
        if current < 15:
            os.nice(15 - current)
    ctx = Context(Path(__file__).resolve().parents[2])
    try:
        rows = parse_tables(ctx.read('paper/NUMBERS.md'))
    except (ValueError, OSError, Skip) as exc:
        print(f'DIFF ledger expected parseable NUMBERS.md; got {exc}')
        print('0 OK, 1 DIFF, 0 SKIP')
        return 1
    selected = [r for r in rows if args.only.casefold() in f'{r.number} {r.section} {r.source}'.casefold()]
    results = []
    for row in selected:
        result = evaluate(row, ctx)
        results.append(result)
        detail = ' '.join(result.detail.split())
        print(f'{result.status} L{row.line} {row.number}: {detail}', flush=True)
    print(summarize(results))
    return int(any(r.status == 'DIFF' for r in results))


if __name__ == '__main__':
    raise SystemExit(main())
