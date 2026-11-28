"""Behavioral checks using small real repositories and subprocesses, without plotting dependencies."""
from pathlib import Path
import subprocess
import shutil
import sys
import tempfile
import unittest

MODULE = Path(__file__).with_name('check_figs.py')


class FigureChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        binary = shutil.which('bwrap')
        cls.offline_runner = bool(binary and subprocess.run(
            [binary, '--unshare-net', '--ro-bind', '/', '/', 'true'], capture_output=True).returncode == 0)

    def require_runner(self):
        if not self.offline_runner:
            self.skipTest('offline bwrap namespace unavailable')

    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix='figure-check-test-')
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        for relative in ('paper/data', 'paper/figs'):
            (self.root / relative).mkdir(parents=True)
        self.write('paper/NUMBERS.md', '| Number | Value | Source |\n|---|---|---|\n| Test result | 12.34 | local result |\n')
        self.write('paper/data/newplot.csv', 'score\n12.34\n')
        self.write('paper/figs/newplot.py', """from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data' / 'newplot.csv'
rows = DATA.read_text()
out = ROOT / 'figs' / 'out'
out.mkdir(exist_ok=True)
(out / 'newplot.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg"/>')
""")
        self.write('paper/data/make_newplot.py', """from pathlib import Path
Path(__file__).with_name('newplot.csv').write_text('score\\n12.34\\n')
""")
        subprocess.run(['git', 'init', '-q', str(self.root)], check=True)
        self.commit()

    def write(self, name, text):
        (self.root / name).write_text(text)

    def commit(self):
        subprocess.run(['git','add','paper'], cwd=self.root, check=True)
        subprocess.run(['git','-c','user.name=Fixture','-c','user.email=fixture@example.test',
                        'commit','-qm','Fixture'], cwd=self.root, check=True)

    def run_check(self, *args):
        self.assertTrue(MODULE.is_file(), 'figure checker has not been implemented')
        return subprocess.run([sys.executable, str(MODULE), '--root', str(self.root), *args],
                              text=True, capture_output=True, timeout=30)

    def test_new_figure_is_discovered_and_its_generator_cannot_repair_the_checkout(self):
        self.require_runner()
        good = self.run_check()
        self.assertEqual(good.returncode, 0, good.stdout + good.stderr)
        self.assertIn('OK regenerate newplot', good.stdout)
        self.assertIn('OK reads newplot', good.stdout)
        self.assertIn('OK render newplot', good.stdout)
        self.write('paper/data/newplot.csv', 'score\n99.99\n')
        bad = self.run_check()
        self.assertEqual(bad.returncode, 1, bad.stdout + bad.stderr)
        self.assertIn('DIFF regenerate newplot', bad.stdout)
        self.assertEqual((self.root / 'paper/data/newplot.csv').read_text(), 'score\n99.99\n')

    def test_script_reading_another_csv_fails_even_inside_an_unexecuted_function(self):
        path = self.root / 'paper/figs/newplot.py'
        path.write_text(path.read_text() + "\ndef never_called():\n    return (ROOT / 'data' / 'other.csv').read_text()\n")
        result = self.run_check()
        self.assertEqual(result.returncode, 1)
        self.assertIn('DIFF reads newplot', result.stdout)
        self.assertIn('other.csv', result.stdout)

    def test_helper_open_alias_cannot_hide_an_extra_data_read(self):
        self.write('paper/figs/_helper.py', "from io import open as read_file\ndef read():\n    return read_file('another.json').read()\n")
        path = self.root / 'paper/figs/newplot.py'
        path.write_text('import _helper\n' + path.read_text())
        self.commit()
        result = self.run_check()
        self.assertEqual(result.returncode, 1)
        self.assertIn('DIFF reads newplot', result.stdout)
        self.assertIn('another.json', result.stdout)

    def test_plotted_number_without_ledger_value_is_missing_row_not_diff(self):
        self.write('paper/NUMBERS.md', '| Number | Value | Source |\n|---|---|---|\n| Unrelated | 1 | result-12.34.md |\n')
        result = self.run_check()
        self.assertEqual(result.returncode, 1)
        self.assertIn('MISSING ROW numbers newplot', result.stdout)
        self.assertIn('score=12.34', result.stdout)
        self.assertNotIn('DIFF numbers', result.stdout)

    def test_rounding_and_measured_byte_conversion_are_accepted_but_integer_rounding_is_not(self):
        self.write('paper/data/newplot.csv', 'score,size_mb\n0.533,7.44\n')
        self.write('paper/data/make_newplot.py', "from pathlib import Path\nPath(__file__).with_name('newplot.csv').write_text('score,size_mb\\n0.533,7.44\\n')\n")
        self.write('paper/NUMBERS.md', '| Number | Value | Source |\n|---|---|---|\n| AUC | 0.53 | result |\n| File | 7,439,536 bytes | result |\n')
        self.assertEqual(self.run_check().returncode, 0)
        self.write('paper/NUMBERS.md', '| Number | Value | Source |\n|---|---|---|\n| Rounded away | 1 | result |\n| File | 7,439,536 bytes | result |\n')
        result = self.run_check()
        self.assertIn('MISSING ROW numbers newplot', result.stdout)
        self.assertIn('score=0.533', result.stdout)
        self.assertNotIn('size_mb=7.44', result.stdout)

    def test_generator_must_actually_create_its_output_and_render_errors_are_failures(self):
        self.require_runner()
        self.write('paper/data/make_newplot.py', 'pass\n')
        self.write('paper/figs/newplot.py', "raise ValueError('broken plot')\n")
        result = self.run_check()
        self.assertEqual(result.returncode, 1)
        self.assertIn('DIFF regenerate newplot', result.stdout)
        self.assertIn('DIFF render newplot', result.stdout)

    def test_no_budget_skips_commands_with_a_reason(self):
        result = self.run_check('--budget', '0')
        self.assertIn('SKIP regenerate newplot', result.stdout)
        self.assertIn('budget', result.stdout)

    def test_generator_cannot_access_network(self):
        self.require_runner()
        self.write('paper/data/make_newplot.py', """import socket
from pathlib import Path
try:
    socket.create_connection(('1.1.1.1', 443), timeout=.2)
except OSError:
    Path(__file__).with_name('newplot.csv').write_text('score\\n12.34\\n')
else:
    raise RuntimeError('network was accessible')
""")
        result = self.run_check()
        self.assertIn('OK regenerate newplot', result.stdout, result.stdout + result.stderr)


    def test_only_verified_intermediate_curve_cells_are_regenerated_and_claims_stay_literal(self):
        self.require_runner()
        for folder, old, new in [('paper/data', 'newplot.csv', 'overmask.csv'),
                                  ('paper/figs', 'newplot.py', 'overmask.py'),
                                  ('paper/data', 'make_newplot.py', 'make_overmask.py')]:
            (self.root / folder / old).rename(self.root / folder / new)
        plot = self.root / 'paper/figs/overmask.py'
        plot.write_text(plot.read_text().replace('newplot', 'overmask'))
        data = 'system,matched,harmless_hidden,leaked,harmless_total,values_total\n' + \
               'floor,1,88,4,571,76\nmodel,0,123.456,2,571,76\n'
        self.write('paper/data/overmask.csv', data)
        self.write('paper/data/make_overmask.py',
                   "from pathlib import Path\nPath(__file__).with_name('overmask.csv').write_text(" + repr(data) + ")\n")
        self.write('paper/NUMBERS.md', '| Number | Value | Source |\n|---|---|---|\n| Floor | 88; 4; 571; 76 | report |\n')
        self.commit()
        good = self.run_check()
        self.assertEqual(good.returncode, 0, good.stdout + good.stderr)
        self.assertIn('REGENERATED curves overmask', good.stdout)
        self.assertFalse(any(line.startswith('MISSING ROW') for line in good.stdout.splitlines()))
        self.write('paper/data/make_overmask.py', 'pass\n')
        bad = self.run_check()
        self.assertIn('SKIP curves overmask', bad.stdout)
        self.assertNotIn('REGENERATED curves overmask', bad.stdout)
        self.write('paper/NUMBERS.md', '| Number | Value | Source |\n|---|---|---|\n| Incomplete | 4; 571; 76 | report |\n')
        self.assertIn('harmless_hidden=88', self.run_check().stdout)

    def test_generator_cannot_use_an_uncommitted_input_from_the_original_checkout(self):
        self.require_runner()
        private = self.root / 'uncommitted-model.json'
        private.write_text('not committed')
        self.write('paper/data/make_newplot.py',
                   "from pathlib import Path\nassert not Path(" + repr(str(private)) + ").exists()\n" +
                   "Path(__file__).with_name('newplot.csv').write_text('score\\n12.34\\n')\n")
        result = self.run_check()
        self.assertIn('OK regenerate newplot', result.stdout, result.stdout + result.stderr)


    def test_python_environment_symlinks_are_available_inside_the_offline_runner(self):
        self.require_runner()
        runtime = self.root / 'runtime'
        (runtime / 'bin').mkdir(parents=True)
        (runtime / 'bin/python').symlink_to(sys.executable)
        alias = self.root / 'runtime-alias'
        alias.symlink_to(runtime, target_is_directory=True)
        venv = self.root / 'paper/.venv/bin'
        venv.mkdir(parents=True)
        (venv / 'python').symlink_to(alias / 'bin/python')
        result = self.run_check()
        self.assertIn('OK regenerate newplot', result.stdout, result.stdout + result.stderr)
        self.assertIn('OK render newplot', result.stdout)


    def test_generator_uses_committed_sources_instead_of_dirty_worktree_inputs(self):
        self.require_runner()
        self.write('paper/source.txt', '12.34')
        self.write('paper/data/make_newplot.py', "from pathlib import Path\np = Path(__file__)\nvalue = (p.parents[1] / 'source.txt').read_text()\np.with_name('newplot.csv').write_text('score\\n' + value + '\\n')\n")
        self.commit()
        self.write('paper/source.txt', '99.99')
        result = self.run_check()
        self.assertIn('OK regenerate newplot', result.stdout, result.stdout + result.stderr)
        self.assertEqual((self.root / 'paper/source.txt').read_text(), '99.99')


    def test_aliased_array_loader_is_also_a_file_read(self):
        path = self.root / 'paper/figs/newplot.py'
        path.write_text(path.read_text() + "\nfrom numpy import load as read_array\ndef never_called():\n    read_array('other.npy')\n")
        result = self.run_check()
        self.assertIn('DIFF reads newplot', result.stdout, result.stdout + result.stderr)
        self.assertIn('other.npy', result.stdout)

    def test_frozen_git_source_is_excluded_before_a_generator_can_read_it(self):
        self.require_runner()
        self.write('paper/data/make_newplot.py', "import subprocess\nsubprocess.check_output(['git','show','HEAD:eval/pairs/fixture.json'])\n")
        result = self.run_check()
        self.assertIn('SKIP regenerate newplot', result.stdout)
        self.assertIn('frozen/private source excluded', result.stdout)


    def test_relative_figure_paths_use_the_same_paper_directory_as_build_sh(self):
        self.require_runner()
        self.write('paper/figs/newplot.py', "from pathlib import Path\nrows = Path('data/newplot.csv').read_text()\nout = Path('figs/out')\nout.mkdir(exist_ok=True)\n(out / 'newplot.svg').write_text('<svg/>')\n")
        result = self.run_check()
        self.assertIn('OK reads newplot', result.stdout, result.stdout + result.stderr)
        self.assertIn('OK render newplot', result.stdout)


    def test_histogram_bins_do_not_exempt_the_annotated_words_or_group_totals(self):
        self.require_runner()
        for folder, old, new in [('paper/data', 'newplot.csv', 'prior.csv'),
                                  ('paper/figs', 'newplot.py', 'prior.py'),
                                  ('paper/data', 'make_newplot.py', 'make_prior.py')]:
            (self.root / folder / old).rename(self.root / folder / new)
        plot = self.root / 'paper/figs/prior.py'
        plot.write_text(plot.read_text().replace('newplot', 'prior'))
        data = 'kind,key,a,b,c\nbin,name,0,0.5,3\nbin,other,0,0.5,7\nword,rose,0.25,111,\nmeta,words,10,,\nmeta,name_min,100,,\n'
        self.write('paper/data/prior.csv', data)
        self.write('paper/data/make_prior.py',
                   "from pathlib import Path\nPath(__file__).with_name('prior.csv').write_text(" + repr(data) + ")\n")
        self.write('paper/NUMBERS.md', '| Number | Value | Source |\n|---|---|---|\n| Counts | 10; 100; 7 | report |\n')
        self.commit()
        result = self.run_check()
        self.assertIn('REGENERATED curves prior', result.stdout)
        self.assertIn('a=0.25', result.stdout)
        self.assertIn('name_total=3', result.stdout)
        self.assertNotIn('b=111', result.stdout)  # Unplotted word-name frequency is metadata.
        self.write('paper/NUMBERS.md', '| Number | Value | Source |\n|---|---|---|\n| Claims | 10; 100; 7; 3; 0.25 | report |\n')
        self.assertEqual(self.run_check().returncode, 0)


if __name__ == '__main__':
    unittest.main()
