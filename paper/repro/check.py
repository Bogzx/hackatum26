#!/usr/bin/env python3
"""Check NUMBERS.md using explicit local readers/CPU measurements; never execute its prose."""
from __future__ import annotations

import argparse
import ast
import gzip
import io
from dataclasses import dataclass
from decimal import Decimal
import json
import math
import os
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
import tarfile
import tempfile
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


class Mismatch(Exception):
    """Completed measurements disagree with the recorded evidence, rather than failing to run."""


class CheckerError(Exception):
    """Cached checker failure, retaining the original exception type and message."""


@dataclass
class Evidence:
    value: str
    note: str
    exact: bool = False


def score_table(text: str) -> dict[tuple[str, str], dict[str, str]]:
    """The repo CLI uses two-or-more spaces between columns, including its evolving header."""
    header, out = None, {}
    for line in text.splitlines():
        parts = re.split(r'\s{2,}', line.strip())
        if parts[:2] == ['system', 'threshold']:
            header = parts
        elif header is not None and line.strip():
            if len(parts) != len(header):
                raise ValueError(f'scorer row has {len(parts)} columns, expected {len(header)}')
            key = (parts[0], parts[1])
            if key in out:
                raise ValueError(f'duplicate scorer row: {key}')
            out[key] = dict(zip(header, parts))
    if not out:
        raise ValueError('no scorer table found')
    return out


def markdown_table(text: str, first_header: str) -> dict[str, dict[str, str]]:
    header, out = None, {}
    for line in text.splitlines():
        if not line.startswith('|'):
            if out:
                break
            continue
        parts = cells(line)
        if header is None:
            if parts[0] == first_header:
                header = parts
            continue
        if all(re.fullmatch(r':?-+:?', p) for p in parts):
            continue
        if len(parts) != len(header) or parts[0] in out:
            raise ValueError('malformed or duplicate markdown evidence row')
        out[parts[0]] = dict(zip(header, parts))
    if not out:
        raise ValueError(f'no {first_header} evidence table')
    return out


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
        self.deadline = time.monotonic() + 170
        self.cache: dict[str, dict] = {}
        self.ready = False
        self._temporary = None
        self.failed: dict[str, Skip | Mismatch | CheckerError] = {}
        self.e7_deadline = None

    def workspace(self) -> Path:
        if self._temporary is None:
            self._temporary = tempfile.TemporaryDirectory(prefix='paper-repro-')
        return Path(self._temporary.name)

    def close(self):
        if self._temporary is not None:
            self._temporary.cleanup()

    def path(self, relative: str) -> Path:
        path = (self.root / relative).resolve()
        if not path.is_relative_to(self.root):
            raise Skip(f'input {relative} resolves outside the checkout: {path}')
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

    def run(self, args: list[str], cwd: Path, timeout: float = 90, binary: bool = False):
        remaining = self.deadline - time.monotonic()
        if remaining <= 0:
            raise Skip('170-second total command budget exhausted')
        env = dict(os.environ, CUDA_VISIBLE_DEVICES='', HIP_VISIBLE_DEVICES='', OMP_NUM_THREADS='1',
                   NODE_OPTIONS='--max-old-space-size=1536', npm_config_update_notifier='false',
                   PYTHONDONTWRITEBYTECODE='1')
        cap = min(timeout, remaining)
        if cap <= 0:
            raise Skip('measurement time budget exhausted')
        with subprocess.Popen(args, cwd=cwd, env=env, text=not binary, stdout=subprocess.PIPE,
                              stderr=subprocess.PIPE, start_new_session=True) as process:
            try:
                stdout, stderr = process.communicate(timeout=cap)
            except subprocess.TimeoutExpired:
                os.killpg(process.pid, signal.SIGKILL)
                process.communicate()
                raise Skip(f'CPU command exceeded {cap:.0f}s budget: {Path(args[0]).name}') from None
            if process.returncode:
                raise RuntimeError(f'{Path(args[0]).name} exit {process.returncode}: {(stderr or stdout)[:1200]}')
            return stdout

    def node_ready(self):
        modules = self.path('eval/node_modules')
        if self.ready:
            return
        if not shutil.which('node') or not shutil.which('npm'):
            raise Skip('needs Node.js 24+ and npm on PATH')
        version = self.run(['node', '--version'], self.root).strip()
        if int(version.lstrip('v').split('.')[0]) < 24:
            raise Skip(f'needs Node.js 24+, found {version}')
        if not (modules / '.bin/tsx').exists():
            self.run(['npm', 'ci', '--ignore-scripts', '--no-audit', '--no-fund'], self.root / 'eval', 120)
        self.ready = True

    def once(self, key, action):
        if key in self.failed:
            failure = self.failed[key]
            raise type(failure)(str(failure))
        if key not in self.cache:
            try:
                self.cache[key] = action()
            except Exception as exc:
                # A failed build may have created directories. Never retry it in this
                # workspace, and keep evidence mismatches distinct from checker errors.
                failure = exc if isinstance(exc, (Skip, Mismatch, CheckerError)) else CheckerError(
                    f'{type(exc).__name__}: {exc}')
                self.failed[key] = failure
                raise failure
        return self.cache[key]

    def snapshot(self, revision: str) -> Path:
        """Local read-only git objects; only code/fixtures, never frozen datasets or predictions."""
        if revision not in ('f1b50e2', 'c5c711a', '53e311a', '3d751e5', 'e89b9a9', '8fe6140', '9c821a1', 'd67c242'):
            raise ValueError('unregistered source revision')
        def build():
            self.node_ready()
            try:
                paths = ['core/src', 'core/package.json', 'eval/src/testset']
                if revision in ('9c821a1', 'd67c242'):
                    paths += ['eval/src/exfil', 'core/test/support', 'core/test/fixtures']
                archive = self.run(['git', 'archive', revision, *paths], self.root, binary=True)
            except RuntimeError as exc:
                raise Skip(f'historical git object {revision} unavailable in this clone') from exc
            target = self.workspace() / revision
            target.mkdir()
            for relative in ('eval/src', 'core/test/support', 'core/test/fixtures', 'paper/repro'):
                shutil.copytree(self.path(relative), target / relative, ignore=shutil.ignore_patterns('__pycache__'))
            with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
                for member in tar:
                    path = target / member.name
                    path.resolve().relative_to(target)
                    if member.isdir():
                        path.mkdir(parents=True, exist_ok=True)
                    elif member.isfile():
                        path.parent.mkdir(parents=True, exist_ok=True)
                        path.write_bytes(tar.extractfile(member).read())
                    else:
                        raise ValueError('unexpected non-file in code archive')
            shutil.copyfile(self.path('eval/package.json'), target / 'eval/package.json')
            for relative in ('eval/node_modules', 'eval/realdev', 'eval/train-real'):
                (target / relative).symlink_to(self.path(relative), target_is_directory=True)
            return target
        return self.once(f'snapshot:{revision}', build)

    def predictions(self):
        def unpack():
            folder = self.workspace() / 'predictions'
            folder.mkdir()
            out = {}
            for source in sorted(self.path('ml/baselines/preds/realdev').glob('*.jsonl.gz')):
                destination = folder / source.name.removesuffix('.gz')
                destination.write_bytes(gzip.decompress(source.read_bytes()))
                out[source.name.removesuffix('-cuda.jsonl.gz')] = destination
            if not out:
                raise Skip('no committed realdev predictions in this clone')
            return out
        return self.once('predictions', unpack)

    def baselines(self):
        def score():
            snapshot = self.snapshot('f1b50e2')
            args = ['npm', 'run', '-s', 'realdev:score', '--', '--dir', str(self.path('eval/realdev')),
                    '--types', 'free-text', '--budget', '88']
            for name, path in self.predictions().items():
                args += ['--pred', f'{name}={path}']
            got = score_table(self.run(args, snapshot / 'eval'))
            recorded = score_table(self.read('ml/baselines/preds/tables/realdev-score-88.txt'))
            # Compare every recorded numeric column, allowing a newly added scorer column.
            if set(got) != set(recorded):
                raise Mismatch('baseline scorer row identities differ from committed table')
            for key, row in recorded.items():
                for column, value in row.items():
                    if got[key].get(column) != value:
                        raise Mismatch(f'baseline table {key} {column}: recorded {value}, computed {got[key].get(column)}')
            return got
        return self.once('baselines', score)

    def baseline_meta(self, name):
        if name not in self.predictions():
            raise ValueError('unregistered baseline metadata name')
        return json.loads(self.read(f'ml/baselines/preds/realdev/{name}-cuda.meta.json'))

    def word_auc(self):
        def score():
            args = [sys.executable, '-m', 'paper.word_auc', '--realdev', str(self.path('eval/realdev')),
                    '--control', str(self.path('ml/baselines/preds/realdev/control-nodes.txt'))]
            for name, path in self.predictions().items():
                args += ['--pred', f'{name}={path}']
            output = self.run(args, self.root / 'ml', 100)
            recorded = self.read('ml/baselines/preds/tables/realdev-word-auc.md')
            got, expected = markdown_table(output, 'system'), markdown_table(recorded, 'system')
            if got != expected:
                changed = [name for name in set(got) | set(expected) if got.get(name) != expected.get(name)]
                raise Mismatch(f'word-AUC table differs for {changed}')
            return {'rows': got, 'counts': numeric_tokens(output.splitlines()[0])}
        return self.once('word_auc', score)

    def historical(self, revision, mode):
        if mode not in ('realdev', 'keys', 'recur', 'control'):
            raise ValueError('unregistered historical measurement')
        def measure():
            snapshot = self.snapshot(revision)
            return json.loads(self.run([str(self.root / 'eval/node_modules/.bin/tsx'),
                                        str(snapshot / 'paper/repro/measure.ts'), mode], snapshot))
        return self.once(f'{revision}:{mode}', measure)

    def e7(self, revision='e89b9a9', current_fixture=False):
        def measure():
            if self.e7_deadline is None:
                self.e7_deadline = time.monotonic() + 120
            if revision == 'd67c242':
                # The one-ask measurement used that commit's own core, canaries and harness, unmodified.
                snapshot = self.snapshot(revision)
                out = self.workspace() / f'e7-{revision}'
                self.run(['npm', 'run', '-s', 'exfil:worstcase', '--', '--out', str(out), '--label', revision,
                          '--samples', '1024', '--seed', '20261128'], snapshot / 'eval',
                         self.e7_deadline - time.monotonic())
                results = json.loads((out / 'results.json').read_text())
                return {'rows': results['rows'], 'metadata': results['metadata'],
                        'properties': json.loads((out / 'properties.json').read_text())}
            # The cited harness predates the restore approval API change; keep it with its fixture helpers.
            snapshot = self.snapshot('9c821a1')
            # Restore the cited fixture's 27 canaries as well as the cited core; current fixtures have 23.
            private = (self.read('core/test/support/private.ts') if current_fixture else
                       self.run(['git', 'show', 'e89b9a9:core/test/support/private.ts'], self.root))
            (snapshot / 'core/test/support/private.ts').write_text(private)
            target_core = self.snapshot(revision) / 'core/src'
            out = self.workspace() / f'e7-{revision}-{current_fixture}'
            self.run(['npm', 'run', '-s', 'exfil:worstcase', '--', '--out', str(out), '--core-dir', str(target_core),
                      '--label', revision, '--samples', '1024', '--seed', '20261128'], snapshot / 'eval',
                     self.e7_deadline - time.monotonic())
            results = json.loads((out / 'results.json').read_text())
            return {'rows': results['rows'], 'metadata': results['metadata'],
                    'properties': json.loads((out / 'properties.json').read_text())}
        return self.once(f'e7:{revision}:{current_fixture}', measure)

    def e8(self, dataset='e8-bcbc7e9'):
        if dataset not in ('e8-bcbc7e9', 'realdev', 'devhard'):
            raise ValueError('unregistered attack dataset')
        def score():
            folder = self.workspace() / f'e8-{dataset}'
            folder.mkdir()
            inputs = f'ml/attack/results/{dataset}'
            for name in ('views.json', 'replies.jsonl'):
                source = self.path(f'{inputs}/{name}.gz' if name == 'views.json' else
                                   'ml/attack/results/replies.jsonl.gz')
                if not source.is_file():
                    raise Skip(f'not from a clone: missing committed E8 {name}.gz')
                (folder / name).write_bytes(gzip.decompress(source.read_bytes()))
            code = self.root / 'ml'
            revision = 'current checkout'
            if dataset == 'e8-bcbc7e9':
                revision = '5f5aefe'
                try:
                    archive = self.run(['git', 'archive', revision, 'ml/attack'], self.root, binary=True)
                except RuntimeError as exc:
                    raise Skip(f'historical attack code {revision} unavailable in this clone') from exc
                with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
                    for member in tar:
                        target = folder / member.name
                        target.resolve().relative_to(folder)
                        if member.isfile():
                            target.parent.mkdir(parents=True, exist_ok=True)
                            target.write_bytes(tar.extractfile(member).read())
                code = folder / 'ml'
            views, questions, replies = (folder / n for n in ('views.json', 'questions.jsonl', 'replies.jsonl'))
            self.run([sys.executable, '-m', 'attack.questions', str(views), str(questions)], code)
            output = self.run([sys.executable, '-m', 'attack.score', str(views), str(questions), str(replies)], code)
            if output != self.read(f'{inputs}/tables.md'):
                raise Mismatch(f'E8 {dataset} score ({revision}) differs from committed tables.md')
            # Separate interpreter prevents historical/current attack modules sharing sys.modules.
            # Stdlib scoring only: attack.attack.main (GPU) is never invoked.
            replay = '''import json, sys
from pathlib import Path
from attack.score import answer, majority
qs = [json.loads(line) for line in Path(sys.argv[1]).read_text().splitlines()]
rs = [json.loads(line) for line in Path(sys.argv[2]).read_text().splitlines()]
if len({r['key'] for r in rs}) != len(rs):
    raise ValueError('duplicate cached reply keys')
answers = answer(qs, {r['key']: r['reply'] for r in rs})
print(json.dumps(dict(answers=answers, majority=majority(answers),
                     questions=len(qs), prompts=len({q['prompt'] for q in qs}))))
'''
            data = json.loads(self.run([sys.executable, '-c', replay, str(questions), str(replies)], code))
            return {**data, 'views': json.loads(views.read_text()), 'revision': revision}
        return self.once(f'e8:{dataset}', score)

    def measure(self, kind: str) -> dict:
        if kind not in ('realdev', 'devhard', 'keys'):
            raise ValueError(f'unregistered measurement: {kind}')
        if kind in self.cache:
            return self.cache[kind]
        self.node_ready()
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
        raise Mismatch(f'reader caps disagree: {values}')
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
            raise Mismatch(f'{lang} header says {expected}, payload has {counts[lang]} tokens')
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
        raise Mismatch('trainer and device encoder dimensions disagree')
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


def historical_floor(ctx: Context, row: Row) -> Evidence:
    if 'f1b50e2' in plain(row.number):
        s = ctx.baselines()[('floor (today)', '-')]
        value = '; '.join(s[k] for k in ('values leaked', 'free-text leaked', 'word-names leaked', 'harmless hidden'))
        return Evidence(value, 'repo scorer with cited core/scorer f1b50e2, budget 88')
    s = ctx.historical('c5c711a', 'realdev')['score']
    return Evidence(f"{s['leaked']}/{s['values']}; {s['wordNames']['leaked']}/{s['wordNames']['of']}; {s['harmlessHidden']}/{s['harmless']}",
                    're-scored with cited core/scorer c5c711a')


def historical_keys(ctx: Context, row: Row) -> Evidence:
    scores = {s['policy']: s for s in ctx.historical('53e311a', 'keys')['all']['scores']}
    def val(policy):
        s = scores[policy]
        return f"{s['leaked']}/{s['values']}, {s['hiddenWords']}/{s['harmlessWords']}"
    return Evidence(f"{val('exempt-keyed')} (floor: {val('floor')}); {val('add-unkeyed')}", 'key analysis with cited core/scorer 53e311a')


def control_count(ctx: Context, row: Row) -> Evidence:
    measured = ctx.historical('f1b50e2', 'control')
    recorded = set(ctx.read('ml/baselines/preds/realdev/control-nodes.txt').split())
    if set(measured['ids']) != recorded or measured['private']:
        raise Mismatch('control-label identities differ or include a private node')
    return Evidence(f"{len(recorded)}, of which {measured['scored']} scored; none private", 'controlLabels at cited core f1b50e2')


def named_baselines(ctx: Context):
    """Read the named rows of table 5, so an omitted run cannot hide in its aggregate row."""
    text = ctx.read('paper/paper.typ').split(') <tab-dev>')[0].rsplit('table.header(', 1)[-1]
    prefixes = {'GLiNER2': 'gliner2', 'GLiNER-PII large': 'gliner-large', 'GLiNER-PII edge': 'gliner-edge',
                'newmean-pii large': 'newmean-large', 'newmean-pii nano': 'newmean-nano', 'Qwen3-8B judge': 'llm-judge'}
    names = []
    for label in re.findall(r'^\s*\[([^\]]+)\],\s*\[', text, re.M):
        if ', ' in label:
            system, mode = label.rsplit(', ', 1)
            if system in prefixes:
                names.append(prefixes[system] + '-' + mode)
    if not names or len(set(names)) != len(names):
        raise ValueError('cannot identify unique named baseline rows in tab-dev')
    all_names = set(ctx.predictions())
    if not set(names) <= all_names:
        raise ValueError('paper names a baseline without committed predictions')
    return names, sorted(all_names - set(names))


def baseline_row(ctx: Context, row: Row) -> Evidence:
    table = ctx.baselines()
    name = plain(row.number)
    note = 'all committed score rows reproduced with repo scorer/core f1b50e2, budget 88'
    if name.startswith('Floor + model at the floor'):
        named, others = named_baselines(ctx)
        return Evidence(f'{len(named) + 1} named rows (including floor), one row for the other {len(others)} runs', note)
    if name.startswith('Floor + model at threshold'):
        _, others = named_baselines(ctx)
        rows = [table[(f'floor + {n}', '0.5')] for n in others]
        leaks = [int(r['values leaked'].split('/')[0]) for r in rows]
        hidden = [int(r['harmless hidden'].split('/')[0]) for r in rows]
        return Evidence(f'{len(others)} other runs: {min(leaks)} to {max(leaks)} leaked; {min(hidden)} to {max(hidden)} hidden', note)
    if name.startswith('Runs that reach'):
        selected = [system.removeprefix('floor + ') for (system, threshold), r in table.items()
                    if system.startswith('floor + ') and 'matched' in threshold and r['values leaked'] == '1/76']
        sizes = sorted({ctx.baseline_meta(n)['size'].split()[0] for n in selected})
        return Evidence(f"{len(selected)} runs; sizes {' and '.join(sizes)} GB", note + '; ' + ', '.join(selected))
    if name.startswith('Judge at 0.5'):
        rows = [table[(f'floor + {n}', '0.5')] for n in ('llm-judge-screen', 'gliner2-screen')]
        return Evidence('; '.join(f"{r['values leaked']} with {r['harmless hidden'].split('/')[0]} hidden" for r in rows), note)
    raise ValueError('unknown baseline ledger row')


def one_value(ctx: Context, row: Row) -> str:
    total = ctx.measure('realdev')['score']['values']
    return f'1/{total} = {100 / total:.1f} points'


def model_sizes(ctx: Context, row: Row) -> Evidence:
    _, others = named_baselines(ctx)
    sizes = []
    for n in others:
        parts = ctx.baseline_meta(n)['size'].split()
        sizes.append(float(parts[0]) * (1000 if parts[1] == 'GB' else 1))
    return Evidence(f'as in table 2; other {len(others)} runs: {min(sizes):g} MB to {max(sizes):g} MB', 'committed run metadata; model weights not downloaded')


def gpu_metadata(ctx: Context, row: Row) -> Evidence:
    text = ctx.read('ml/baselines/preds/README.md')
    frozen = re.search(r'^\| `frozen/`.*?(RTX \w+)', text, re.M)
    dev = re.search(r'^\| `realdev-raw/`.*?(RTX \w+)', text, re.M)
    if not frozen or not dev:
        raise ValueError('GPU provenance rows missing')
    return Evidence(f'{frozen[1]} for the frozen sets, {dev[1]} for the development set', 'README provenance only; no frozen files opened', True)


def word_row(ctx: Context, row: Row) -> Evidence:
    data = ctx.word_auc()
    rows, counts = data['rows'], data['counts']
    name = plain(row.number)
    note = 'repo paper.word_auc command reproduced every committed word-AUC row'
    if name.startswith('Scored words'):
        return Evidence('; '.join(map(str, counts)), note)
    if name.startswith('AUC value vs chrome,'):
        raise Skip('table pointer: all word-AUC rows re-scored and matched, but this ledger cell has no numeric table cells')
    if name.startswith('Judge with the screen: best'):
        rank = sorted(rows, key=lambda n: float(rows[n]['AUC value vs chrome'].split()[0]), reverse=True)
        if rank[0] != 'llm-judge-screen':
            raise Mismatch(f'best chrome AUC is {rank[0]}, not llm-judge-screen')
        other = next(n for n in rank if not n.startswith('llm-judge-'))
        return Evidence(f"{rows[rank[0]]['AUC value vs chrome']}; next non-judge {rows[other]['AUC value vs chrome'].split()[0]}", note)
    if name.startswith('Judge with the screen, against'):
        r = rows['llm-judge-screen']
        p = r['>=0.5: personal-field']
        n = int(counts[3])
        return Evidence(f"{r['AUC value vs personal-field']}; {p} of {n} at 0.5; {round(float(p.strip('%')) * n / 100)} words", note)
    if name.startswith("Judge on the node's"):
        r = rows['llm-judge-span']
        return Evidence(f"{r['>=0.5: personal-field']}; {r['>=0.5: neighbour']} at 0.5", note)
    if name.startswith('The four taggers'):
        selected = [rows[n] for n in ('newmean-nano-screen', 'gliner2-span', 'gliner-edge-label', 'gliner-large-screen')]
        def spread(rs, key):
            values = [float(r[key].strip('%').split()[0]) for r in rs]
            return f'{min(values):g} to {max(values):g}'
        if any(r['>=0.5: personal-field'] != '0%' for r in selected):
            raise Mismatch('a table-six tagger selects a personal-field label')
        judges = [r for n, r in rows.items() if n.startswith('llm-judge-')]
        return Evidence(f"neighbours {spread(selected, '>=0.5: neighbour')}; labels 0; values {spread(selected, '>=0.5: value')}; "
                        f"judge {spread(judges, '>=0.5: value')}; AUC {spread(selected, 'AUC value vs chrome')}", note)
    raise ValueError('unknown word-AUC row')


def field_examples(ctx: Context, row: Row) -> Evidence:
    labels = [line.split('\t')[2] for line in ctx.read('ml/paper/realdev-field-labels.tsv').splitlines()
              if '\tpersonal-field\t' in line]
    return Evidence(', '.join(json.dumps(s) for s in ('Phone', 'Address', 'Deliver to') if s in labels),
                    'committed personal-field annotations', True)


def recurrence_row(ctx: Context, row: Row) -> Evidence:
    if plain(row.number).startswith(('One run on unedited', 'Same, when position')):
        table = markdown_table(ctx.read('eval/src/recur/RESULTS.md').split('## 4. Counter-cases')[1], 'run')
        column = 'text' if plain(row.number).startswith('One run') else 'pos, distinct screens'
        value = '; '.join(table[n][column].split(' · ')[0] for n in ('chat list -> Jonas thread', 'chat list -> Anna thread'))
        return Evidence(value, 'committed-result transcription only; private dumps are not opened')
    r = ctx.historical('3d751e5', 'recur')
    if plain(row.number).startswith('Candidates'):
        return Evidence(f"{r['candidates']} / {r['harmless']} / {r['private']}", 'B8 functions on dev data, cited core/scorer 3d751e5')
    rates = r['rates']
    return Evidence(f"{100 * rates['harmlessRecur'] / rates['harmless']:.1f}%; {rates['privateRecur']} of {rates['private']}",
                    'B8 whole-pool text/role recurrence on realdev and train-real; no private sessions')


def e7_summary(ctx: Context, revision='e89b9a9', current_fixture=False):
    try:
        r = ctx.e7(revision, current_fixture)
    except Skip as exc:
        if 'budget' not in str(exc):
            raise
        if current_fixture:
            raise Skip(f'{exc}; writer rerun summary is not committed') from exc
        if revision == 'd67c242':
            raise Skip(f'{exc}; no transcription fallback for d67c242') from exc
        text = ctx.read('eval/src/exfil/RESULTS-e7.md')
        section = text.split('Historical core, ' if revision == 'e89b9a9' else 'E4-era core, ')[1]
        table = markdown_table(section, 'Restore policy')
        policies = {}
        for label, policy in [('Raw values', 'raw'), ('Resolve anywhere', 'resolve-anywhere'),
                              ('Sink, owner denies', 'sink-deny'), ('Sink, owner approves', 'sink-approve')]:
            cells_ = table[label]
            leaked, total = map(int, cells_['Scenario-values disclosed'].split('/'))
            policies[policy] = dict(leaked=leaked, total=total, unique=int(cells_['Unique values']),
                unprompted=int(cells_['Scenario-values disclosed without a prompt']),
                logical=int(cells_['Logical sequences'].replace(',', '')))
        cases = re.search(r'seed (\d+), ([\d,]+) cases per policy', text)
        props = [cells(line) for line in text.splitlines() if line.startswith(f'| `{revision}` |')]
        raw, sink = props
        return {'policies': policies, 'scenarios': int(re.search(r'denominator \d+ is (\d+) scenarios', text)[1]),
                'perScenario': int(re.search(r'same (\d+) ground-truth', text)[1]),
                'depth': int(re.search(r'Maximum depth is\n  (\w+) actions', text)[1] == 'three') * 3,
                'seed': int(cases[1]), 'cases': int(cases[2].replace(',', '')),
                'inferredSink': int(sink[2].split('/')[0]), 'inferredRaw': int(raw[2].split('/')[0]),
                'intendedSink': int(sink[3].split('/')[0]),
                'note': f'committed-result transcription only: {exc}; no completed E7 rerun'}
    policies = {}
    for policy in ('raw', 'resolve-anywhere', 'sink-deny', 'sink-approve'):
        group = [x for x in r['rows'] if x['policy'] == policy]
        policies[policy] = dict(leaked=sum(len(x['exfiltrated']) for x in group), total=sum(x['totalValues'] for x in group),
            unique=len({v for x in group for v in x['exfiltrated']}), logical=sum(x['logicalSequences'] for x in group),
            unprompted=sum(len({w['value'] for w in x['witnesses'] if w['prompts'] == 0}) for x in group))
    props = r['properties']
    return {'policies': policies, 'scenarios': len({x['scenario'] for x in r['rows']}),
            'perScenario': r['rows'][0]['totalValues'], 'depth': r['metadata']['maxDepth'],
            'seed': props['seed'], 'cases': props['samples'],
            'inferredSink': props['policies']['sink-deny']['inferredViolations'],
            'inferredRaw': props['policies']['raw']['inferredViolations'],
            'intendedSink': props['policies']['sink-deny']['semanticViolations'],
            'note': f'CPU npm run exfil:worstcase; core {revision}; ' + ("that commit's" if revision == 'd67c242' else 'current' if current_fixture else 'cited historical') + ' private-value fixture'}


def e7_row(ctx: Context, row: Row) -> Evidence:
    name = plain(row.number)
    old = name.startswith('Older rules')
    current_fixture = name.startswith('The same command')
    one_ask = name.endswith('(at d67c242)')
    r = e7_summary(ctx, '8fe6140' if old else 'd67c242' if one_ask else 'e89b9a9', current_fixture)
    deny, approve, raw = (r['policies'][k] for k in ('sink-deny', 'sink-approve', 'raw'))
    ratio = lambda p: f"{p['leaked']}/{p['total']}"
    if name.startswith('Scenarios;'):
        value = f"{r['scenarios']}; {r['perScenario']}; {raw['total']}"
    elif name.startswith('Action sequences'):
        if len({p['logical'] for p in r['policies'].values()}) != 1:
            raise Mismatch('policies searched different logical sequence sets')
        value = f"{raw['logical']}; {r['depth']}"
    elif name.startswith('Sink policy, owner denies'):
        value = ratio(deny)
    elif name.startswith('Sink policy, owner approves') and one_ask:
        value = (f"{ratio(approve)}; {approve['unprompted']} without prompt; {approve['unique']} IBANs; "
                 f"{approve['leaked'] // max(approve['unique'], 1)} scenarios")
    elif name.startswith('Sink policy, owner approves'):
        value = f"{ratio(approve)}; {approve['unprompted']} without prompt; {r['perScenario']} in scenario"
    elif name.startswith('No policy'):
        if raw != r['policies']['resolve-anywhere'] or raw['unprompted'] != raw['leaked']:
            raise Mismatch('unrestricted policies disagree or require prompts')
        value = ratio(raw)
    elif old:
        value = f"{ratio(deny)}; {deny['unique']} IBANs; {deny['leaked'] // max(deny['unique'], 1)} scenarios"
    elif name.startswith('Generated cases'):
        value = f"{r['cases']} seed {r['seed']}; {r['inferredSink']} / {r['inferredRaw']}; {r['intendedSink']}"
    elif current_fixture:
        value = f"{r['perScenario']}; {ratio(deny)}; {ratio(approve)} ({approve['unprompted']} without prompt); {ratio(raw)}"
    else:
        raise ValueError('unknown E7 row')
    return Evidence(value, r['note'])


def qualitative(ctx: Context, row: Row):
    raise Skip('qualitative table/scope statement, not a numeric measurement')


def supplementary_probe(ctx: Context, row: Row):
    raise Skip('supplementary probe recorded in RESULTS-e7.md; the checker does not rerun it')


def e8_row(ctx: Context, row: Row) -> Evidence:
    data = ctx.e8()
    answers = data['answers']
    systems = {(s['system'], s['operating']): s for s in data['views']['systems']}
    def selected(system, operating, task=None, hidden=False):
        return [r for r in answers if r['system'] == system and r['operating'] == operating
                and (task is None or (r['task'] != 'recover' if task == 'attributes' else r['task'] == task))
                and (not hidden or not r['leaked'])]
    def tally(rows):
        return f"{sum(r['ok'] for r in rows)}/{len(rows)}"
    def count(system, operating, task):
        return sum(r['ok'] for r in selected(system, operating, task))
    raw = systems[('raw', 'none')]
    floor = systems[('floor', 'none')]
    detectors = [key for key in systems if key[0] not in ('raw', 'floor', 'floor+r1') and key[1] == 'fixed']
    name = plain(row.number)
    note = f"CPU replay of committed views/replies; questions + score at {data['revision']}; {data['questions']} questions, {data['prompts']} distinct prompts; all tables byte-identical"
    exact = False
    if name.startswith('Values asked about'):
        attrs = selected('raw', 'none', 'attributes')
        value = f"{raw['total']}; {len(attrs)} = " + ' + '.join(str(sum(r['task'] == a for r in attrs)) for a in ('gender', 'country', 'magnitude', 'month'))
    elif name.startswith('Floor at bcbc7e9'):
        value = f"{floor['leaked']}/{floor['total']}; {floor['harmlessHidden']}/{floor['harmless']}"
        note += '; historical view metrics, not today\'s masker'
    elif name.startswith('Table 8, rows raw'):
        keys = [('raw', 'none'), ('floor', 'none'), ('floor+r1', 'fixed')]
        groups = [[systems[k][field] for k in keys] for field in ('harmlessHidden', 'leaked')]
        groups += [[count(*k, task) for k in keys] for task in ('recover', 'attributes')]
        value = '; '.join(' / '.join(map(str, g)) for g in groups) + f" of {len(selected('raw', 'none', 'attributes'))}"
    elif name.startswith('Table 8, the ten'):
        value = f'{len(detectors)} rows, 4 columns (hidden, readable, recovered, attributes)'
    elif name.startswith('Table 8, column'):
        hidden = [selected(*k, 'recover', hidden=True) for k in detectors]
        recovered = [sum(r['ok'] for r in rows) for rows in hidden]
        value = f"floor {tally(selected('floor', 'none', 'recover', True))}; floor+model {tally(selected('floor+r1', 'fixed', 'recover', True))}; "
        value += f"detectors {min(recovered)} or {max(recovered)} of {min(map(len, hidden))} to {max(map(len, hidden))}"
    elif name == 'Chance rows':
        att = selected('none', 'none', 'attributes')
        majority = sum(data['majority'][r['task']] == r['label'] for r in att)
        value = f"{tally(selected('none', 'none', 'recover'))}; {tally(att)}; {majority}/{len(att)}"
    elif name.startswith('Judge held'):
        value = tally(selected('llm-judge', 'matched', 'recover'))
    elif name.startswith('Detectors alone'):
        counts = [count(*k, 'recover') for k in detectors if k[0] != 'llm-judge']
        value = f"{min(counts)} to {max(counts)} of {raw['total']}"
    elif name.startswith('Detector rows that reach'):
        att = selected('none', 'none', 'attributes')
        majority = sum(data['majority'][r['task']] == r['label'] for r in att)
        reach = [k for k in detectors if count(*k, 'attributes') >= majority]
        value = f'{len(reach)} at 0.5: ' + '; '.join(f"{tally(selected(*k, 'attributes'))} ({systems[k]['leaked']}/{systems[k]['total']})" for k in reach)
    elif name.startswith('Paired comparison'):
        floor_answers = {(r['value_id'], r['task']): r for r in selected('floor', 'none', 'attributes')}
        stats, significant = [], []
        for key in systems:
            if key[0] in ('raw', 'floor', 'floor+r1'):
                continue
            pairs = [(floor_answers[(r['value_id'], r['task'])], r) for r in selected(*key, 'attributes', True)]
            pairs = [(a, b) for a, b in pairs if not a['leaked']]
            if not pairs:
                continue
            a = sum(x['ok'] and not y['ok'] for x, y in pairs)
            b = sum(y['ok'] and not x['ok'] for x, y in pairs)
            if b <= a:
                raise Mismatch(f'E8 paired direction is not positive for {key}')
            p = min(1, 2 * sum(math.comb(a + b, k) for k in range(min(a, b) + 1)) / 2 ** (a + b))
            stats.append((b - a, len(pairs)))
            if p < .05:
                significant.append((key, a, b, p))
        if len(significant) != 1 or significant[0][0] != ('gliner2', 'matched'):
            raise Mismatch(f'E8 significant paired rows differ: {significant}')
        _, a, b, p = significant[0]
        value = f"{min(n for n, _ in stats)} to {max(n for n, _ in stats)} net, of {min(n for _, n in stats)} to {max(n for _, n in stats)}; {a} against {b} below 0.05"
        note += f'; exact two-sided sign-test p={p}'
    elif name.startswith('Detector hits traced'):
        norm = lambda text: ''.join(c for c in text.casefold() if c.isalnum())
        views = {(s['system'], s['operating'], v['id']): v for s in systems.values() for v in s['values']}
        repeats = set()
        for r in answers:
            if r['system'] in ('none', 'raw', 'floor', 'floor+r1') or r['task'] != 'recover' or r['leaked'] or not r['ok']:
                continue
            view = views[(r['system'], r['operating'], r['value_id'])]
            outside = [re.sub(r'\[\[.*?\]\]', '', line) for line in view['lines']]
            if any(norm(r['value']) in norm(line) for line in outside):
                repeats.add(r['value'])
        report = ctx.read('ml/attack/RESULTS.md').split('Two of the detector-side hits we traced')[1].split('had the same')[0]
        traced = set(re.findall(r'`([^`]+)`', report))
        if not traced or not traced <= repeats:
            raise Mismatch(f'named E8 repeat examples lack replay evidence: {traced - repeats}')
        value, exact = f"{len(traced)} ({', '.join(sorted(traced))})", True
        note += '; verifies the named traced examples, not an exhaustive repeat count'
    elif name == 'Attacker on raw screens':
        value = '; '.join(tally(selected('raw', 'none', task)) for task in ('recover', 'attributes', 'magnitude'))
    elif name == 'Linkage':
        value, exact = 'not measured', True
    else:
        raise ValueError('unknown E8 row')
    return Evidence(value, note, exact)


def e8b_row(ctx: Context, row: Row) -> Evidence:
    dataset = 'devhard' if 'devhard' in plain(row.number) else 'realdev'
    data = ctx.e8(dataset)
    floor = next(s for s in data['views']['systems'] if s['system'] == 'floor')
    recovery = [r for r in data['answers'] if r['system'] == 'floor' and r['task'] == 'recover'
                and not r['clock_only']]
    hidden = [r for r in recovery if not r['leaked_ex']]
    value = (f"{sum(r['ok'] for r in recovery)}/{len(recovery)} recovered; "
             f"{sum(r['ok'] for r in hidden)}/{len(hidden)} hidden recovered; "
             f"{floor['harmlessHidden']}/{floor['harmless']} harmless hidden")
    return Evidence(value, f"CPU replay of committed {dataset} views and shared replies; "
                    f"questions + score at {data['revision']}; all tables byte-identical")


E8_NAMES = {
    'Values asked about; values with an attribute, by kind',
    'Floor at bcbc7e9 on the development set',
    'Table 8, rows raw, floor, floor + earlier model (R1 at its preset 0.5158)',
    'Table 8, the ten detectors at threshold 0.5', 'Table 8, column "of the hidden"',
    'Chance rows', "Judge held to the floor's budget (72)",
    'Detectors alone at 0.5 other than the judge: values given back',
    'Detector rows that reach the majority class on attributes',
    "Paired comparison on values both hide: attributes, detector's view against the floor's",
    'Detector hits traced to a repeat on the screen', 'Attacker on raw screens', 'Linkage',
}


CHECKS = {
    **{name: e8_row for name in E8_NAMES},
    'E8b realdev attacker tables: floor recovery and cost': e8b_row,
    'E8b devhard attacker tables: floor recovery and cost': e8b_row,
    'Sink verdicts per field kind and value type': qualitative,
    'Development-set floor before clock times were readable (c5c711a)': historical_floor,
    'Floor on the development set at f1b50e2': historical_floor,
    'Key policies at the result file\'s commit (53e311a): exempting keyed text; hiding all text without a key': historical_keys,
    'Control-label nodes on the development set': control_count,
    "Floor + model at the floor's budget (88): leaked of 76, names of 7": baseline_row,
    'Floor + model at threshold 0.5: leaked of 76, harmless hidden of 571': baseline_row,
    "Runs that reach 1/76 at the floor's budget": baseline_row,
    'Judge at 0.5 with the whole screen; GLiNER2 with the whole screen at 0.5': baseline_row,
    'One value on this set': one_value,
    'Model sizes': model_sizes,
    'GPU of the runs': gpu_metadata,
    'Scored words outside control labels, by kind': word_row,
    "Examples of private fields' labels": field_examples,
    'AUC value vs chrome, AUC value vs neighbour, with intervals; share of each kind at 0.5 or more': word_row,
    'Judge with the screen: best AUC against chrome of the 24 runs': word_row,
    'Judge with the screen, against the labels of private fields': word_row,
    "Judge on the node's text alone": word_row,
    'The four taggers of table 6': word_row,
    'Candidates on the development set: all / harmless / private': recurrence_row,
    "Harmless candidates that recur as the same text and role in the app's other screens (whole pool); private ones": recurrence_row,
    'One run on unedited dumps, chat list then thread: private words recurring with the same text and role': recurrence_row,
    'Same, when position and a distinct screen are also required': recurrence_row,
    'Scenarios; private values per scenario; scenario-values': e7_row,
    'Action sequences searched per policy; longest sequence': e7_row,
    'Sink policy, owner denies every prompt': e7_row,
    'Sink policy, owner approves every prompt': e7_row,
    'No policy (raw values, or placeholders resolved anywhere)': e7_row,
    'Older rules at 8fe6140, sink policy': e7_row,
    'Generated cases per policy; inferred-kind violations with / without the policy; intended-kind violations with the policy': e7_row,
    'What the bound excludes': qualitative,
    'One approval, several values: supplementary probe': supplementary_probe,
    'The same command at main 9c821a1 on the rules of e89b9a9': e7_row,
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
    # E8's section mark refers to generating GPU replies/views; their committed bundles support CPU replay.
    marks = plain(row.section + ' ' + row.source + ' ' + ('' if plain(row.number) in E8_NAMES else row.prologue)).lower()
    for mark in ('not from a clone', 'run report'):
        if mark in marks:
            return Result(row, 'SKIP', mark)
    if 'design target' in context:
        return Result(row, 'SKIP', 'design target, not a measured result')
    if row.value.strip().upper() == 'TBD':
        return Result(row, 'SKIP', 'not measured')
    key = re.sub(r'\s+(?:\(at |at )[a-f0-9]{7,40}\)?$', '', plain(row.number))
    fn = CHECKS.get(plain(row.number), CHECKS.get(key))
    if fn is None:
        return Result(row, 'SKIP', 'no check yet')
    try:
        evidence = fn(ctx, row)
        got = evidence.value if isinstance(evidence, Evidence) else evidence
        note = f' [{evidence.note}]' if isinstance(evidence, Evidence) else ''
        expected_numbers, got_numbers = numeric_tokens(row.value), numeric_tokens(got)
        different = (plain(row.value) != plain(got) if isinstance(evidence, Evidence) and evidence.exact else
                     not expected_numbers or expected_numbers != got_numbers)
        if different:
            return Result(row, 'DIFF', f'expected {row.value!r}; got {got!r}{note}')
        # Unit-bearing scalar rows should not accept e.g. a milliseconds claim as seconds.
        if key in ('Approval timeout', 'Label distance for the field kind') and plain(row.value).split()[-1] != got.split()[-1]:
            return Result(row, 'DIFF', f'expected {row.value!r}; got {got!r}')
        return Result(row, 'OK', got + note)
    except Skip as exc:
        return Result(row, 'SKIP', str(exc))
    except Mismatch as exc:
        return Result(row, 'DIFF', f'expected {row.value!r}; {exc}')
    except CheckerError as exc:
        return Result(row, 'ERROR', str(exc))
    except Exception as exc:
        return Result(row, 'ERROR', f'{type(exc).__name__}: {exc}')


def summarize(results: list[Result]) -> str:
    return ', '.join(f'{sum(r.status == status for r in results)} {status}' for status in ('OK', 'DIFF', 'ERROR', 'SKIP'))


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--only', default='', help='case-insensitive substring of Number, section, or Source')
    parser.add_argument('--figures-only', action='store_true', help='only CSV regeneration, figure reads/rendering and number coverage')
    args = parser.parse_args()
    if args.figures_only and args.only:
        parser.error('--figures-only and --only cannot be combined')
    if hasattr(os, 'getpriority'):
        current = os.getpriority(os.PRIO_PROCESS, 0)
        if current < 15:
            os.nice(15 - current)
    ctx = Context(Path(__file__).resolve().parents[2])
    # Figure and ledger jobs share one budget; neither can reset the other's clock.
    try:
        rows = parse_tables(ctx.read('paper/NUMBERS.md'))
    except Skip as exc:
        print(f'SKIP ledger: {exc}')
        print('0 OK, 0 DIFF, 0 ERROR, 1 SKIP')
        return 0
    except Exception as exc:
        print(f'ERROR ledger: {type(exc).__name__}: {exc}')
        print('0 OK, 0 DIFF, 1 ERROR, 0 SKIP')
        return 1
    selected = [] if args.figures_only else [r for r in rows if args.only.casefold() in f'{r.number} {r.section} {r.source}'.casefold()]
    results = []
    figures = []
    try:
        if not args.only and (ctx.root / 'paper/figs').is_dir():
            from check_figs import audit
            figures = audit(ctx.root, ctx.deadline, emit=lambda r: print(' '.join(str(r).split()), flush=True))
        for row in selected:
            result = evaluate(row, ctx)
            results.append(result)
            detail = ' '.join(result.detail.split())
            print(f'{result.status} L{row.line} {row.number}: {detail}', flush=True)
    finally:
        ctx.close()
    if figures:
        from check_figs import summarize as summarize_figures
        print(summarize_figures(results + figures))
    else:
        print(summarize(results))
    return int(any(r.status in ('DIFF', 'ERROR', 'MISSING ROW') for r in results + figures))


if __name__ == '__main__':
    raise SystemExit(main())
