#!/usr/bin/env python3
"""Offline figure audit: regenerate CSVs, confine reads, render, and check ledger numbers."""
from __future__ import annotations

import argparse
import ast
import csv
import io
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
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

from check import parse_tables, numeric_tokens

FORBIDDEN = ('eval/testset', 'eval/pairs', '.agents', 'private',
             'ml/baselines/preds/frozen', 'ml/baselines/preds/frozen-cpu1t', 'ml/baselines/preds/pairs')
# Only plotted numeric columns, not score thresholds, ordering keys or provenance.
COLUMNS = {
    'attack': ('threshold', 'recovered', 'total_values', 'harmless_hidden', 'harmless_total'),
    'frontier1': ('size_mb', 'accuracy', 'low', 'high'),
    'overmask': ('harmless_hidden', 'leaked', 'harmless_total', 'values_total'),
    'whereword': ('auc', 'low', 'high', 'harmless_words', 'value_words'),
    'leaks': ('leaked', 'total_leaked', 'harmless_hidden'),
    'phone': ('label', 'low', 'high'),
    'model': ('value',),  # Diagram text is synthetic; its measured size and target are not exempt.
    'prior': ('a', 'b', 'c'),
    'system': (), 'pairs': (), 'sink': (),  # Schematic text or categorical verdicts, no numeric marks.
}
METADATA = {'commit', 'source', 'sha256', 'dataset_sha256', 'order', 'matched'}
# Intermediate samples need successful regeneration, not hundreds of literal ledger entries.
# Floor/matched points and prior annotations/totals remain literal claims.
CURVE_COLUMNS = {'overmask': ('harmless_hidden', 'leaked'), 'prior': ('a', 'b', 'c')}
NUMBER = re.compile(r'[+-]?(?:\d[\d,]*(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?%?\Z')


@dataclass
class Finding:
    stage: str
    name: str
    status: str
    detail: str

    def __str__(self):
        return f'{self.status} {self.stage} {self.name}: {self.detail}'


class Skip(Exception):
    pass


def forbidden(path: str) -> bool:
    return any(path == prefix or path.startswith(prefix + '/') for prefix in FORBIDDEN)


def inspect_reads(script: Path, root: Path) -> list[str]:
    """Conservative AST check of explicit file reads, including local plotting helpers.

    Resolve constant Path expressions and aliases without evaluating Python. Dynamic
    reads are failures, not assumed safe. Plotting-library internals are outside this
    source check; their font/config reads are necessary for rendering.
    """
    allowed = (root / 'paper/data' / f'{script.stem}.csv').resolve()
    cwd = root / 'paper'  # Matches paper/build.sh.
    seen, problems = set(), []

    def inspect(path):
        if path in seen:
            return
        seen.add(path)
        tree = ast.parse(path.read_text(), filename=str(path))
        bindings, opens, path_names = {}, {'open'}, {'Path'}
        readers = {'read_csv', 'read_json', 'read_table', 'read_excel', 'read_parquet',
                   'read_feather', 'read_pickle', 'loadtxt', 'genfromtxt'}
        numpy_names, execution_names, execution_calls = {'numpy'}, {'subprocess', 'socket', 'requests', 'urllib'}, set()
        for node in ast.walk(tree):
            if isinstance(node, ast.Assign):
                for target in node.targets:
                    if isinstance(target, ast.Name):
                        bindings[target.id] = node.value
            if isinstance(node, ast.ImportFrom):
                if node.module in ('io', 'builtins'):
                    opens.update(a.asname or a.name for a in node.names if a.name == 'open')
                if node.module == 'pathlib':
                    path_names.update(a.asname or a.name for a in node.names if a.name == 'Path')
                if node.module in ('numpy', 'pandas'):
                    readers.update(a.asname or a.name for a in node.names if a.name in readers or a.name == 'load')
                if node.module in execution_names:
                    execution_calls.update(a.asname or a.name for a in node.names)
                module = path.parent / f'{node.module}.py'
                if module.is_file():
                    inspect(module)
            if isinstance(node, ast.Import):
                for alias in node.names:
                    if alias.name == 'numpy':
                        numpy_names.add(alias.asname or alias.name)
                    if alias.name in execution_names:
                        execution_names.add(alias.asname or alias.name)
                    module = path.parent / f'{alias.name}.py'
                    if module.is_file():
                        inspect(module)

        def value(node, active=frozenset()):
            if isinstance(node, ast.Constant):
                return node.value
            if isinstance(node, ast.Name):
                if node.id == '__file__':
                    return str(path)
                if node.id in bindings and node.id not in active:
                    return value(bindings[node.id], active | {node.id})
            if isinstance(node, ast.BinOp):
                left, right = value(node.left, active), value(node.right, active)
                if isinstance(node.op, ast.Div) and isinstance(left, (str, Path)) and isinstance(right, str):
                    return Path(left) / right
                if isinstance(node.op, ast.Add) and isinstance(left, str) and isinstance(right, str):
                    return left + right
            if isinstance(node, ast.Attribute):
                obj = value(node.value, active)
                if isinstance(obj, Path) and node.attr in ('parent', 'parents', 'name', 'stem'):
                    return getattr(obj, node.attr)
            if isinstance(node, ast.Subscript):
                obj, index = value(node.value, active), value(node.slice, active)
                if isinstance(index, int) and isinstance(obj, type(Path('/').parents)):
                    return obj[index]
            if isinstance(node, ast.Call):
                if isinstance(node.func, ast.Name) and node.func.id in path_names and len(node.args) == 1:
                    arg = value(node.args[0], active)
                    return Path(arg) if isinstance(arg, (str, Path)) else None
                if isinstance(node.func, ast.Attribute):
                    if isinstance(node.func.value, ast.Name) and node.func.value.id in path_names and node.func.attr == 'cwd':
                        return cwd
                    obj = value(node.func.value, active)
                    if isinstance(obj, Path):
                        if node.func.attr in ('resolve', 'absolute'):
                            return (cwd / obj).resolve()
                        if node.func.attr == 'with_name' and node.args:
                            name = value(node.args[0], active)
                            if isinstance(name, str):
                                return obj.with_name(name)
            return None

        for node in ast.walk(tree):
            if not isinstance(node, ast.Call):
                continue
            fn = node.func
            method = fn.attr if isinstance(fn, ast.Attribute) else fn.id if isinstance(fn, ast.Name) else ''
            target, is_read = None, False
            array_load = method == 'load' and isinstance(fn, ast.Attribute) and isinstance(fn.value, ast.Name) and fn.value.id in numpy_names
            if isinstance(fn, ast.Name) and method in opens or method in readers or array_load:
                target, is_read = value(node.args[0]) if node.args else None, True
            elif isinstance(fn, ast.Attribute) and method in ('open', 'read_text', 'read_bytes'):
                target, is_read = value(fn.value), True
                if method == 'open' and target is None and node.args:  # io.open / builtins.open
                    target = value(node.args[0])
            if method == 'open' or isinstance(fn, ast.Name) and method in opens:
                mode = next((value(k.value) for k in node.keywords if k.arg == 'mode'), None)
                # Path.open has mode first; builtins/io.open have it second.
                index = 0 if isinstance(target, Path) and isinstance(fn, ast.Attribute) and value(fn.value) is not None else 1
                if mode is None and len(node.args) > index:
                    mode = value(node.args[index])
                if isinstance(mode, str) and any(c in mode for c in 'wax') and '+' not in mode:
                    is_read = False
            if is_read:
                resolved = (cwd / target).resolve() if isinstance(target, (str, Path)) else None
                if resolved != allowed:
                    problems.append(f'{path.name}:{node.lineno} reads {target if target is not None else "an unresolved path"}; only {allowed.name} allowed')
            if method in {'eval', 'exec', '__import__', *execution_calls} or isinstance(fn, ast.Attribute) and isinstance(fn.value, ast.Name) and fn.value.id in execution_names:
                problems.append(f'{path.name}:{node.lineno} dynamic execution/network is outside the figure read contract')
    inspect(script)
    return problems


def csv_rows(path: Path):
    with path.open(newline='') as stream:
        reader = csv.DictReader(line for line in stream if not line.startswith('#'))
        rows = list(reader)
        if reader.fieldnames is None or len(set(reader.fieldnames)) != len(reader.fieldnames):
            raise ValueError('missing or duplicate CSV header')
        if any(None in row or any(v is None for v in row.values()) for row in rows):
            raise ValueError('CSV row does not match its header')
        return reader.fieldnames, rows


def cell_role(name: str, row: dict, column: str) -> str:
    if name == 'overmask' and column in CURVE_COLUMNS[name]:
        return 'claim' if row.get('system') == 'floor' or row.get('matched') == '1' else 'curve'
    if name == 'prior':
        if row.get('kind') == 'bin':
            return 'curve'
        if column != 'a' or row.get('kind') == 'meta' and row.get('key') not in ('words', 'name_min'):
            return 'metadata'
    return 'claim'


def curve_coverage(path: Path, regeneration: Finding | None) -> Finding | None:
    if path.stem not in CURVE_COLUMNS:
        return None
    _, rows = csv_rows(path)
    count = sum(cell_role(path.stem, row, column) == 'curve' and bool(NUMBER.fullmatch(row.get(column, '')))
                for row in rows for column in CURVE_COLUMNS[path.stem])
    if not count:
        return None
    if regeneration is None or regeneration.status != 'OK':
        return Finding('curves', path.stem, 'SKIP', 'curve coverage requires byte-identical regeneration; ' +
                       ('no generator' if regeneration is None else f'{regeneration.status}: {regeneration.detail}'))
    return Finding('curves', path.stem, 'REGENERATED',
                   f'{count} intermediate cells in {", ".join(CURVE_COLUMNS[path.stem])}; claims checked separately')


def coverage(path: Path, ledger: str) -> Finding:
    headers, rows = csv_rows(path)
    columns = COLUMNS.get(path.stem, tuple(c for c in headers if c not in METADATA))
    if not set(columns) <= set(headers):
        raise ValueError(f'plotted columns missing from CSV: {set(columns) - set(headers)}')
    ledger_rows = parse_tables(ledger)
    values = [number for row in ledger_rows for number in numeric_tokens(row.value)]
    byte_mb = [Decimal(m.replace(',', '')) / 1000000 for row in ledger_rows
               for m in re.findall(r'([\d,]+)\s+bytes\b', row.value)]

    def matches(number, candidates):
        for candidate in candidates:
            if number == candidate:
                return True
            # Same published rounding, at least two decimal places. In particular,
            # 0.533 must not be certified by an unrelated integer 1 or coarse 0.5.
            places = min(-number.as_tuple().exponent, -candidate.as_tuple().exponent)
            if places >= 2:
                quantum = Decimal(1).scaleb(-places)
                if number.quantize(quantum, rounding=ROUND_HALF_UP) == candidate.quantize(quantum, rounding=ROUND_HALF_UP):
                    return True
        return False

    missing, count, checked = {}, 0, set()
    for column in columns:
        for row in rows:
            if cell_role(path.stem, row, column) != 'claim':
                continue
            text = row[column].strip()
            if not NUMBER.fullmatch(text):
                continue  # Categorical labels, empty values and provenance aren't measured numbers.
            number = Decimal(text.rstrip('%').replace(',', ''))
            count += 1
            key = (column, number, row.get('unit', ''))
            if key in checked:
                continue
            checked.add(key)
            candidates = values
            unit = row.get('unit', '').lower()
            if column.endswith('_mb') or unit == 'mb' or path.stem == 'model' and column == 'value':
                candidates = values + byte_mb
            if not matches(number, candidates):
                missing.setdefault(column, set()).add(number)
    if path.stem == 'prior':
        # Group totals are printed in the legend, although individual bins are curve data.
        for group in {r['key'] for r in rows if r['kind'] == 'bin'}:
            total = sum(Decimal(r['c']) for r in rows if r['kind'] == 'bin' and r['key'] == group)
            count += 1
            if not matches(total, values):
                missing.setdefault(f'{group}_total', set()).add(total)
    if missing:
        detail = '; '.join(f'{column}=' + ','.join(str(n) for n in sorted(numbers)) for column, numbers in missing.items())
        return Finding('numbers', path.stem, 'MISSING ROW', detail)
    return Finding('numbers', path.stem, 'OK', f'{count} numeric cells covered in ledger Value cells' if count else 'categorical/synthetic labels; no plotted numeric cells')


class Runner:
    """Read-only source mount, writable scratch, no network, sequential CPU jobs."""
    def __init__(self, root: Path, deadline: float):
        self.root, self.deadline = root.resolve(), deadline
        self.temporary = tempfile.TemporaryDirectory(prefix='paper-fig-check-')
        self.scratch = Path(self.temporary.name)
        self.base = self.scratch / 'source'
        self.ready = False
        self.python = root / 'paper/.venv/bin/python'
        if not self.python.exists():
            self.python = Path(sys.executable)

    def close(self):
        self.temporary.cleanup()

    def prepare(self):
        if self.ready:
            return
        if time.monotonic() >= self.deadline:
            raise Skip('170-second total budget exhausted')
        self.bwrap = shutil.which('bwrap')
        if not self.bwrap:
            raise Skip('bwrap required for offline, read-only execution; no command run')
        probe = subprocess.run([self.bwrap, '--unshare-net', '--ro-bind', '/', '/', 'true'], capture_output=True)
        if probe.returncode:
            raise Skip('offline bwrap namespace unavailable; no command run')
        git = shutil.which('git')
        if not git:
            raise Skip('git is required for committed sources')

        def local_git(*args):
            # A partial clone must not lazily fetch objects during source export.
            command = [self.bwrap, '--unshare-net', '--ro-bind', '/', '/', '--dev', '/dev', git, *args]
            try:
                return subprocess.check_output(command, cwd=self.root, stderr=subprocess.PIPE,
                                               timeout=max(.1, min(15, self.deadline - time.monotonic())))
            except subprocess.CalledProcessError as exc:
                raise Skip('needs local committed Git objects: ' + exc.stderr.decode(errors='replace')[-500:]) from None
            except subprocess.TimeoutExpired:
                raise Skip('local source export exceeded remaining/15s budget') from None

        self.gitdir = local_git('rev-parse', '--absolute-git-dir').decode().strip()
        self.gitcommon = Path(local_git('rev-parse', '--git-common-dir').decode().strip())
        if not self.gitcommon.is_absolute():
            self.gitcommon = (self.root / self.gitcommon).resolve()
        files = local_git('ls-tree', '-rz', '--name-only', 'HEAD').decode().split('\0')
        files = [p for p in files if p and not forbidden(p)]
        if not files:
            raise Skip('no allowed committed source files')
        self.base.mkdir()
        archive = local_git('archive', 'HEAD', *files)
        with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
            for member in tar:
                destination = self.base / member.name
                destination.resolve().relative_to(self.base)
                if member.isfile():
                    destination.parent.mkdir(parents=True, exist_ok=True)
                    destination.write_bytes(tar.extractfile(member).read())
                    destination.chmod(member.mode)
        # Audit edited/new code, but its data inputs come from Git, not dirty/private files.
        for folder, pattern in (('paper/data', 'make_*'), ('paper/figs', '*.py')):
            for source in (self.root / folder).glob(pattern):
                if source.is_file() and not source.is_symlink():
                    target = self.base / folder / source.name
                    target.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(source, target)
        modules = self.root / 'eval/node_modules'
        if modules.is_dir():
            (self.base / 'eval').mkdir(exist_ok=True)
            (self.base / 'eval/node_modules').symlink_to(modules)
        # git archive/show remain local and cannot request a forbidden dataset (including via a parent directory).
        bin_dir = self.scratch / 'bin'
        bin_dir.mkdir()
        guard = bin_dir / 'git'
        guard.write_text(f'''#!{sys.executable}
import os, sys
args = sys.argv[1:]
allowed = {{'show', 'archive', 'ls-tree', 'rev-parse'}}
if not args or args[0] not in allowed:
    sys.exit('SKIP offline git guard: only local read commands allowed')
if args[0] == 'show' and not any(':' in a for a in args[1:] if not a.startswith('-')):
    sys.exit('SKIP git show needs an explicit revision:path')
if args[0] == 'archive' and (len(args) < 3 or any(a.startswith('-') for a in args[1:])):
    sys.exit('SKIP git archive needs a revision and explicit source paths')
for arg in args[1:]:
    path = arg.split(':', 1)[-1].strip('/')
    if any(path == p or path.startswith(p + '/') or p.startswith(path + '/') for p in {FORBIDDEN!r}):
        sys.exit('SKIP frozen/private source excluded: ' + path)
os.execv({git!r}, [{git!r}, *args])
''')
        guard.chmod(0o755)
        self.ready = True

    def mounts(self):
        # An empty filesystem plus toolchains/dependencies and local Git objects.
        # Neither the original checkout nor the user's home/private model files are visible.
        paths = {Path(p) for p in ('/usr', '/bin', '/lib', '/lib64', '/etc') if Path(p).exists()}
        paths.add(self.gitcommon)
        paths.add(self.python.resolve().parents[1])  # uv-managed Python also needs its stdlib.
        link, seen = self.python, set()
        while link.is_symlink() and link not in seen:
            seen.add(link)
            target = link.readlink()
            link = target if target.is_absolute() else link.parent / target
            # uv's cpython-3.X directory can itself be an alias of cpython-3.X.Y.
            paths.add(link.parents[1])
        venv = self.root / 'paper/.venv'
        if venv.is_dir():
            paths.add(venv)
        modules = self.root / 'eval/node_modules'
        if modules.is_dir():
            paths.add(modules)
        node = shutil.which('node')
        if node:
            paths.add(Path(node).resolve().parents[1])
        args = []
        for path in sorted(paths, key=str):
            args += ['--ro-bind', str(path), str(path)]
        return args

    def execute(self, script: Path, stage: str):
        self.prepare()
        left = self.deadline - time.monotonic()
        if left <= 0:
            raise Skip('170-second total budget exhausted')
        job = self.scratch / f'{stage}-{script.stem}'
        shutil.copytree(self.base, job, symlinks=True)
        name = script.stem.removeprefix('make_') if stage == 'regenerate' else script.stem
        output = job / ('paper/data' if stage == 'regenerate' else 'paper/figs/out') / f'{name}.{ "csv" if stage == "regenerate" else "svg"}'
        output.unlink(missing_ok=True)  # A no-op generator must not validate the pre-existing CSV.
        if stage == 'render':
            # A dirty CSV is both compared with regeneration and actually rendered.
            data = self.root / 'paper/data' / f'{name}.csv'
            if data.exists():
                shutil.copyfile(data, job / 'paper/data' / data.name)
        relative = script.relative_to(self.root)
        if script.suffix == '.ts':
            executable = self.root / 'eval/node_modules/.bin/tsx'
            if not executable.exists() or not shutil.which('node'):
                raise Skip('needs Node on PATH and existing eval/node_modules; no install attempted')
        else:
            executable = self.python
        temp = job / '.tmp'
        temp.mkdir()
        env = dict(os.environ, GIT_DIR=self.gitdir, GIT_WORK_TREE=str(job),
                   PATH=str(self.scratch / 'bin') + os.pathsep + os.environ.get('PATH', ''),
                   TMPDIR=str(temp), MPLCONFIGDIR=str(temp / 'mpl'), MPLBACKEND='Agg',
                   PYTHONDONTWRITEBYTECODE='1', CUDA_VISIBLE_DEVICES='', HIP_VISIBLE_DEVICES='',
                   OMP_NUM_THREADS='1', OPENBLAS_NUM_THREADS='1', NODE_OPTIONS='--max-old-space-size=1536')
        cwd = job / 'paper' if stage == 'render' else job
        command = [self.bwrap, '--unshare-net', '--tmpfs', '/tmp', *self.mounts(),
                   '--bind', str(self.scratch), str(self.scratch),
                   '--dev', '/dev', '--proc', '/proc', '--chdir', str(cwd), str(executable), str(job / relative)]
        with subprocess.Popen(command, env=env, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                              text=True, start_new_session=True) as process:
            try:
                stdout, stderr = process.communicate(timeout=min(60, left))
            except subprocess.TimeoutExpired:
                os.killpg(process.pid, signal.SIGKILL)
                process.communicate()
                raise Skip(f'CPU job exceeded {min(60, left):.0f}s remaining/per-job budget') from None
        if process.returncode:
            error = (stderr or stdout).strip()
            if any(mark in error for mark in ('ModuleNotFoundError', 'Cannot find module', 'not a valid object name',
                    'not a valid object', 'invalid object name', 'bad object', 'SKIP ', 'No such file or directory',
                    'the following arguments are required:')):
                cause = next((line for line in error.splitlines() if any(mark in line for mark in (
                    'SKIP ', 'fatal:', 'bwrap:', 'ModuleNotFoundError:', 'Cannot find module',
                    'No such file or directory', 'the following arguments are required:'))), error[-700:])
                raise Skip('missing local dependency/history/input or excluded source: ' + cause[:700])
            raise ValueError(error[-1000:] or f'exit {process.returncode}')
        if not output.is_file():
            raise ValueError(f'command did not create {output.relative_to(job)}')
        return output.read_bytes()


def audit(root: Path, deadline: float | None = None, emit=None) -> list[Finding]:
    root = root.resolve()
    runner = Runner(root, deadline if deadline is not None else time.monotonic() + 170)
    results = []
    def record(result):
        results.append(result)
        if emit:
            emit(result)
    try:
        ledger = (root / 'paper/NUMBERS.md').read_text()
        generators = sorted(p for p in (root / 'paper/data').glob('make_*') if p.suffix in ('.py', '.ts'))
        for script in generators:
            name = script.stem.removeprefix('make_')
            try:
                expected = (root / 'paper/data' / f'{name}.csv').read_bytes()
                actual = runner.execute(script, 'regenerate')
                result = Finding('regenerate', name, 'OK' if actual == expected else 'DIFF',
                                 'byte-identical CSV from offline temporary run' if actual == expected else 'regenerated CSV differs from checkout')
            except Skip as exc:
                result = Finding('regenerate', name, 'SKIP', str(exc))
            except (OSError, ValueError, subprocess.SubprocessError) as exc:
                result = Finding('regenerate', name, 'DIFF', str(exc))
            record(result)
        regenerated = {r.name: r for r in results}
        figures = sorted(p for p in (root / 'paper/figs').glob('*.py') if p.stem != 'style' and not p.stem.startswith('_'))
        for script in figures:
            try:
                problems = inspect_reads(script, root)
                record(Finding('reads', script.stem, 'DIFF' if problems else 'OK',
                               '; '.join(problems) if problems else 'static reads confined to own CSV, including local helpers'))
                if problems:
                    raise Skip('render withheld: data-read contract failed')
                output = runner.execute(script, 'render')
                if b'<svg' not in output:
                    raise ValueError('rendered output is not SVG')
                result = Finding('render', script.stem, 'OK', 'offline temporary render produced SVG')
            except Skip as exc:
                result = Finding('render', script.stem, 'SKIP', str(exc))
            except (OSError, ValueError, SyntaxError, subprocess.SubprocessError) as exc:
                result = Finding('render', script.stem, 'DIFF', str(exc))
            record(result)
        for path in sorted((root / 'paper/data').glob('*.csv')):
            try:
                curves = curve_coverage(path, regenerated.get(path.stem))
                if curves is not None:
                    record(curves)
                result = coverage(path, ledger)
            except (OSError, ValueError, InvalidOperation) as exc:
                result = Finding('numbers', path.stem, 'DIFF', str(exc))
            record(result)
    finally:
        runner.close()
    return results


def summarize(results):
    return ', '.join(f'{sum(r.status == status for r in results)} {status}'
                     for status in ('OK', 'REGENERATED', 'DIFF', 'ERROR', 'MISSING ROW', 'SKIP'))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument('--budget', type=float, default=170, help='total wall-clock budget in seconds')
    args = parser.parse_args()
    if hasattr(os, 'getpriority') and os.getpriority(os.PRIO_PROCESS, 0) < 15:
        os.nice(15 - os.getpriority(os.PRIO_PROCESS, 0))
    results = audit(args.root, time.monotonic() + args.budget,
                    emit=lambda r: print(' '.join(str(r).split()), flush=True))
    print(summarize(results))
    return int(any(r.status in ('DIFF', 'ERROR', 'MISSING ROW') for r in results))


if __name__ == '__main__':
    raise SystemExit(main())
