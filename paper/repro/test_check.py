import unittest
import gzip
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from unittest.mock import Mock

from check import Context, Row, Skip, e7_summary, evaluate, named_baselines, numeric_tokens, parse_tables, summarize


class LedgerTests(unittest.TestCase):
    def test_score_columns_follow_headers_when_clock_free_column_is_added(self):
        from check import score_table
        old = '''system               threshold  values leaked  free-text leaked  nodes leaked  word-names leaked  harmless hidden  rate
floor (today)        -          4/76           4/40              4/56          3/7                88/571           15.4%
'''
        new = old.replace('free-text leaked', 'excl. clock times  free-text leaked').replace('4/40', '3/58              4/40')
        for table in (old, new):
            row = score_table(table)[('floor (today)', '-')]
            self.assertEqual(row['values leaked'], '4/76')
            self.assertEqual(row['harmless hidden'], '88/571')

    def test_duplicate_score_rows_cannot_overwrite_evidence(self):
        from check import score_table
        table = '''system  threshold  values leaked
floor   -          4/76
floor   -          5/76
'''
        with self.assertRaisesRegex(ValueError, 'duplicate'):
            score_table(table)

    def test_named_paper_models_leave_every_omitted_prediction_in_the_other_runs_group(self):
        with tempfile.TemporaryDirectory(prefix='paper-table-') as temporary:
            root = Path(temporary)
            (root / 'paper').mkdir()
            (root / 'paper/paper.typ').write_text('''table.header(
    [nothing (the floor alone)], [rules], [4], [3], [n/a], [n/a],
    [GLiNER2, screen], [1.23 GB], [1], [0], [1], [94],
    [GLiNER-PII large, span], [1.76 GB], [1], [0], [1], [94],
    [other systems#super[c]], [0.3 to 501 MB], [4], [3], [1 to 4], [90 to 133],
) <tab-dev>
''')
            predictions = root / 'ml/baselines/preds/realdev'
            predictions.mkdir(parents=True)
            for name in ('gliner2-screen', 'gliner-large-span', 'newmean-large-span'):
                (predictions / f'{name}-cuda.jsonl.gz').write_bytes(gzip.compress(b'{}\n'))
            ctx = Context(root)
            try:
                named, other = named_baselines(ctx)
                self.assertEqual(named, ['gliner2-screen', 'gliner-large-span'])
                self.assertEqual(other, ['newmean-large-span'])
            finally:
                ctx.close()

    def test_exhausted_command_budget_skips_without_starting_the_command(self):
        ctx = Context(Path(tempfile.gettempdir()))
        ctx.deadline = 0
        with self.assertRaisesRegex(Skip, 'budget'):
            ctx.run([sys.executable, '-c', 'raise RuntimeError("must not execute")'], Path(tempfile.gettempdir()))

    def test_a_timed_out_shared_measurement_is_not_retried_for_every_ledger_row(self):
        ctx = Context(Path(tempfile.gettempdir()))
        attempts = []
        def slow():
            attempts.append(1)
            raise Skip('CPU command exceeded budget')
        for _ in range(2):
            with self.assertRaises(Skip):
                ctx.once('slow', slow)
        self.assertEqual(len(attempts), 1)

    def test_failed_snapshots_skip_every_dependent_row_without_poisoning_the_next_attempt(self):
        repo = Path(__file__).resolve().parents[2]
        # Actual code archive only; no frozen data, Node, npm or network involved.
        archive = subprocess.check_output(['git', 'archive', 'c5c711a', 'core/src',
                                           'core/package.json', 'eval/src/testset'], cwd=repo)
        row = Row('Development-set floor before clock times were readable (c5c711a)',
                  '4/76; 3/7; 63/571', 'historical realdev scorer', 'Development', '', 1)
        for failure in ('outside dependency', 'missing package file'):
            with self.subTest(failure=failure), tempfile.TemporaryDirectory(prefix='n4-checkout-') as temporary:
                root = Path(temporary) / 'checkout'
                for relative in ('eval/src', 'core/test/support', 'core/test/fixtures', 'paper/repro'):
                    (root / relative).mkdir(parents=True)
                if failure == 'outside dependency':
                    outside = Path(temporary) / 'outside-modules'
                    outside.mkdir()
                    (root / 'eval/node_modules').symlink_to(outside, target_is_directory=True)
                    (root / 'eval/package.json').write_text('{}')
                ctx = Context(root)
                ctx.node_ready = Mock()  # Dependency preflight is separate; exercise snapshot failure.
                ctx.run = Mock(return_value=archive)
                try:
                    first, second = evaluate(row, ctx), evaluate(row, ctx)
                    self.assertEqual([first.status, second.status], ['SKIP', 'SKIP'])
                    self.assertEqual(first.detail, second.detail)
                    self.assertNotIn('FileExistsError', second.detail)
                    with self.assertRaises(Skip) as retry:
                        ctx.snapshot('c5c711a')
                    self.assertEqual(str(retry.exception), first.detail)
                    if failure == 'outside dependency':
                        self.assertIn('eval/node_modules', first.detail)
                        self.assertIn('outside', first.detail)
                    else:
                        self.assertIn('FileNotFoundError', first.detail)
                        self.assertIn('eval/package.json', first.detail)
                finally:
                    ctx.close()

    def test_node_preflight_rejects_external_dependencies_before_running_any_command(self):
        with tempfile.TemporaryDirectory(prefix='n4-dependency-') as temporary:
            root = Path(temporary) / 'checkout'
            (root / 'eval').mkdir(parents=True)
            outside = Path(temporary) / 'outside-modules'
            outside.mkdir()
            (root / 'eval/node_modules').symlink_to(outside, target_is_directory=True)
            ctx = Context(root)
            ctx.run = Mock(side_effect=AssertionError('must not run commands on an external dependency'))
            with self.assertRaisesRegex(Skip, 'eval/node_modules.*outside'):
                ctx.node_ready()

    def test_checker_errors_skip_but_do_not_claim_a_measured_difference(self):
        row = Row('Label distance for the field kind', '120 px', 'core/src/fieldkind.ts', 'System', '', 1)
        for error in (ValueError('constant not found'), OSError('cannot read input'), KeyError('column')):
            with self.subTest(error=type(error).__name__):
                ctx = Mock()
                ctx.constant.side_effect = error
                result = evaluate(row, ctx)
                self.assertEqual(result.status, 'SKIP', result.detail)
                self.assertIn(type(error).__name__, result.detail)

    def test_path_guard_still_rejects_frozen_inputs_and_aliases(self):
        with tempfile.TemporaryDirectory(prefix='n4-frozen-') as temporary:
            root = Path(temporary)
            (root / 'eval/testset').mkdir(parents=True)
            (root / 'alias').symlink_to(root / 'eval/testset', target_is_directory=True)
            ctx = Context(root)
            for relative in ('eval/testset/never-open-this', 'alias/never-open-this', 'eval/pairs/never-open-this'):
                with self.subTest(path=relative), self.assertRaisesRegex(Skip, 'frozen set'):
                    ctx.read(relative)

    def test_e8_replays_committed_replies_despite_the_section_gpu_provenance_and_detects_a_changed_claim(self):
        root = Path(__file__).resolve().parents[2]
        rows = parse_tables((root / 'paper/NUMBERS.md').read_text())
        row = next(r for r in rows if r.number == 'Values asked about; values with an attribute, by kind')
        self.assertIn('not from a clone', row.prologue.lower())
        ctx = Context(root)
        self.addCleanup(ctx.close)
        result = evaluate(row, ctx)
        self.assertEqual(result.status, 'OK', result.detail)
        self.assertIn('CPU replay', result.detail)
        changed = Row(row.number, '999; 47 = 21 + 14 + 5 + 7', row.source, row.section, row.prologue, row.line)
        self.assertEqual(evaluate(changed, ctx).status, 'DIFF')
        frozen = Row(row.number, row.value, 'eval/pairs/nodes.jsonl', row.section, row.prologue, row.line)
        self.assertEqual(evaluate(frozen, ctx).detail, 'frozen set: masker re-scores')

    def test_e7_timeout_fallback_is_labelled_as_transcription_not_a_completed_rerun(self):
        ctx = Context(Path(__file__).resolve().parents[2])
        ctx.e7 = Mock(side_effect=Skip('CPU command exceeded 120s budget'))
        result = e7_summary(ctx)
        self.assertEqual(result['policies']['sink-deny']['leaked'], 0)
        self.assertIn('committed-result transcription only', result['note'])
        self.assertIn('no completed E7 rerun', result['note'])

    def test_e8_and_e8b_replay_with_separate_scorers_and_detect_changed_recovery_claims(self):
        root = Path(__file__).resolve().parents[2]
        rows = parse_tables((root / 'paper/NUMBERS.md').read_text())
        ctx = Context(root)
        self.addCleanup(ctx.close)
        historical = next(r for r in rows if r.number.startswith('Values asked about;'))
        self.assertEqual(evaluate(historical, ctx).status, 'OK')
        for dataset in ('realdev', 'devhard'):
            row = next(r for r in rows if r.number.startswith(f'E8b {dataset} attacker tables:'))
            with self.subTest(dataset=dataset):
                result = evaluate(row, ctx)
                self.assertEqual(result.status, 'OK', result.detail)
                self.assertIn('all tables byte-identical', result.detail)
                changed = Row(row.number, '999/999 recovered', row.source, row.section, row.prologue, row.line)
                self.assertEqual(evaluate(changed, ctx).status, 'DIFF')

    def test_e8b_checks_the_whole_committed_table_including_nonfloor_rows(self):
        root = Path(__file__).resolve().parents[2]
        row = next(r for r in parse_tables((root / 'paper/NUMBERS.md').read_text())
                   if r.number.startswith('E8b realdev attacker tables:'))
        ctx = Context(root)
        self.addCleanup(ctx.close)
        read = ctx.read
        def changed_table(path):
            text = read(path)
            return (text.replace('| gliner2 | matched |', '| changed | matched |')
                    if path == 'ml/attack/results/realdev/tables.md' else text)
        ctx.read = Mock(side_effect=changed_table)
        result = evaluate(row, ctx)
        self.assertEqual(result.status, 'DIFF', result.detail)
        self.assertIn('differs from committed tables.md', result.detail)
        repeated = evaluate(row, ctx)
        self.assertEqual(repeated.status, 'DIFF', repeated.detail)
        self.assertEqual(repeated.detail, result.detail)

    def test_cli_reports_an_unreadable_ledger_as_skip_instead_of_a_numeric_difference(self):
        with tempfile.TemporaryDirectory(prefix='n4-ledger-') as temporary:
            root = Path(temporary)
            (root / 'paper/repro').mkdir(parents=True)
            shutil.copyfile(Path(__file__).with_name('check.py'), root / 'paper/repro/check.py')
            (root / 'paper/NUMBERS.md').write_text('not a ledger table\n')
            result = subprocess.run([sys.executable, str(root / 'paper/repro/check.py')],
                                    text=True, capture_output=True, check=False)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn('0 OK, 0 DIFF, 1 SKIP', result.stdout)
            self.assertIn('ValueError', result.stdout)

    def test_code_and_escaped_pipes_do_not_shift_the_source_cell(self):
        rows = parse_tables('''## Constants
| Number | Value | Source | In the paper |
|---|---|---|---|
| `A|B` count | 12 \\| 3 | `core/src/a.ts` | yes |
''')
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0].number, '`A|B` count')
        self.assertEqual(rows[0].value, '12 | 3')
        self.assertEqual(rows[0].source, '`core/src/a.ts`')

    def test_section_marks_are_inherited_but_do_not_leak_into_the_next_section(self):
        rows = parse_tables('''# Ledger
The phrases **run report** and **not from a clone** are defined here.
## Phone
All rows are **not from a clone**.
| Number | Value | Source |
|---|---|---|
| Phone count | 16 | row 4 |
## CPU
| Number | Value | Source |
|---|---|---|
| New quantity | 10 | committed file |
''')
        ctx = Mock()
        self.assertEqual(evaluate(rows[0], ctx).detail, 'not from a clone')
        self.assertEqual(evaluate(rows[1], ctx).detail, 'no check yet')
        self.assertEqual(ctx.mock_calls, [])

    def test_frozen_rows_are_skipped_before_even_a_registered_check_can_read_anything(self):
        row = Row('Nodes read per screen, at most', '400', '`eval/testset/nodes.jsonl`', 'Frozen test set', '', 8)
        ctx = Mock()
        self.assertEqual(evaluate(row, ctx).detail, 'frozen set: masker re-scores')
        self.assertEqual(ctx.mock_calls, [])

    def test_same_source_inherits_a_run_report_mark_without_hiding_unrelated_rows(self):
        rows = parse_tables('''## Measurements
| Number | Value | Source |
|---|---|---|
| First | 1 | **run report**, worker log |
| Second | 2 | same |
| Third | 3 | `core/src/fieldkind.ts` |
''')
        self.assertEqual(evaluate(rows[1], Mock()).detail, 'run report')
        self.assertEqual(evaluate(rows[2], Mock()).detail, 'no check yet')

    def test_changed_constant_reports_diff_and_summary_cannot_silently_pass_it(self):
        row = Row('Label distance for the field kind', '120 px', '`core/src/fieldkind.ts`', 'System', '', 7)
        ctx = Mock()
        ctx.constant.return_value = 121
        result = evaluate(row, ctx)
        self.assertEqual(result.status, 'DIFF')
        self.assertIn('120 px', result.detail)
        self.assertIn('121 px', result.detail)
        self.assertEqual(summarize([result]), '0 OK, 1 DIFF, 0 SKIP')

    def test_truncated_tables_are_errors_instead_of_disappearing_from_the_audit(self):
        with self.assertRaisesRegex(ValueError, 'cells'):
            parse_tables('''## Numbers
| Number | Value | Source |
|---|---|---|
| Missing source | 5 |
''')

    def test_thousands_separators_and_decimals_compare_as_numbers_not_fragments(self):
        self.assertEqual(numeric_tokens('1,850,114; 35.4%; 0.001'), numeric_tokens('1850114; 35.40%; .001'))
        self.assertNotEqual(numeric_tokens('-3'), numeric_tokens('3'))

    def test_cli_returns_nonzero_for_a_diff_and_only_skips_the_selected_frozen_row(self):
        with tempfile.TemporaryDirectory(prefix='paper-repro-') as temporary:
            root = Path(temporary)
            (root / 'paper/repro').mkdir(parents=True)
            (root / 'core/src').mkdir(parents=True)
            shutil.copyfile(Path(__file__).with_name('check.py'), root / 'paper/repro/check.py')
            (root / 'core/src/fieldkind.ts').write_text('const LABEL_RANGE = 121;\n')
            (root / 'paper/NUMBERS.md').write_text('''## System
| Number | Value | Source |
|---|---|---|
| Label distance for the field kind | 120 px | `core/src/fieldkind.ts` |
## Frozen test set
| Number | Value | Source |
|---|---|---|
| Label distance for the field kind | 999 px | `eval/testset/never-open-this` |
''')
            command = [sys.executable, str(root / 'paper/repro/check.py')]
            failed = subprocess.run(command, text=True, capture_output=True, check=False)
            self.assertEqual(failed.returncode, 1)
            self.assertIn('0 OK, 1 DIFF, 1 SKIP', failed.stdout)
            selected = subprocess.run(command + ['--only', 'FROZEN'], text=True, capture_output=True, check=False)
            self.assertEqual(selected.returncode, 0)
            self.assertNotIn('DIFF L', selected.stdout)
            self.assertIn('0 OK, 0 DIFF, 1 SKIP', selected.stdout)


if __name__ == '__main__':
    unittest.main()
