import unittest
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from unittest.mock import Mock

from check import Row, evaluate, numeric_tokens, parse_tables, summarize


class LedgerTests(unittest.TestCase):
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
