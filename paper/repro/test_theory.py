"""Check the theory without a model, network access or frozen evaluation data.

Run from the repository root: python3 -m unittest discover -s paper/repro -p test_theory.py -v
Development predictions provide numerical logits, not evidence about E6 performance.
The pair manifest is the committed devpairs-cut fixture; no eval/pairs file is read.
"""

from collections import Counter
import contextlib
import gzip
import importlib.util
import io
import json
import math
from pathlib import Path
import random
import sys
import tarfile
import tempfile
import unittest
from unittest.mock import patch
import zipfile


ROOT = Path(__file__).resolve().parents[2]
PRIOR = ROOT / "ml/model/py/prior"
CUT = ROOT / "ml/tests/data/devpairs-cut"


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


build_pi = load_module("build_pi", PRIOR / "build_pi.py")
build_v2 = load_module("build_pi_v2", PRIOR / "build_pi_v2.py")
pair_score = load_module("theory_pair_score", ROOT / "ml/model/py/pairs_score.py")


def records(path):
    opener = gzip.open if path.suffix == ".gz" else open
    with opener(path, "rt", encoding="utf-8") as stream:
        return [json.loads(line) for line in stream if line.strip()]


def entropy(rows):
    counts = Counter(rows)
    return -sum((n / len(rows)) * math.log(n / len(rows)) for n in counts.values())


class TheoryTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pairs = records(CUT / "pairs.jsonl")
        cls.screens = {s["screen"]: s for s in records(CUT / "screens.jsonl")}
        cls.pred = {r["id"]: r["spans"] for r in records(
            ROOT / "ml/baselines/preds/devpairs-v2/judge-judge-v3p-screen.jsonl.gz")}

    def test_bayes_sum_and_interaction_residual(self):
        # Positive toy distributions: check the identity, not a fitted independence estimate.
        for conditional in ({0: [[.12, .18], [.28, .42]], 1: [[.42, .28], [.18, .12]]},
                            {0: [[.1, .2], [.3, .4]], 1: [[.4, .1], [.2, .3]]}):
            base = .3
            for w in range(2):
                for c in range(2):
                    joint = [conditional[y][w][c] for y in (0, 1)]
                    pw = [sum(conditional[y][w]) for y in (0, 1)]
                    pc = [sum(conditional[y][v][c] for v in range(2)) for y in (0, 1)]
                    posterior = base * joint[1] / (base * joint[1] + (1 - base) * joint[0])
                    additive = math.log(base / (1 - base)) + math.log(pw[1] / pw[0]) + math.log(pc[1] / pc[0])
                    residual = math.log(joint[1] / (pw[1] * pc[1])) - math.log(joint[0] / (pw[0] * pc[0]))
                    self.assertAlmostEqual(math.log(posterior / (1 - posterior)), additive + residual)
                    if conditional[0][0][0] == .12:
                        self.assertAlmostEqual(residual, 0)

    def test_same_word_prior_cancels_on_committed_development_logits(self):
        checked = 0
        for pair in self.pairs:
            for side in (pair["a"], pair["b"]):
                screen, node = side["id"].rsplit(":", 1)
                text = next(n["text"] for n in self.screens[screen]["raw"]["nodes"] if n["id"] == int(node))
                self.assertEqual(text[side["start"]:side["end"]], pair["string"])
            a, b = (self.pred[pair[side]["id"]] for side in ("a", "b"))
            self.assertEqual([(s["start"], s["end"]) for s in a], [(s["start"], s["end"]) for s in b])
            for plus, minus in zip(a, b):
                pp, pm = plus["score"], minus["score"]
                self.assertTrue(0 < pp < 1 and 0 < pm < 1)
                gp, gm = math.log(pp / (1 - pp)), math.log(pm / (1 - pm))
                for pn, pw in ((0, 0), (1e-4, 1e-6), (1e-8, 1e-2)):
                    prior = build_pi.prior(pn, pw)
                    for beta in (-1, 0, .5, 2):
                        sp, sm = beta * prior + gp, beta * prior + gm
                        self.assertAlmostEqual(sp - sm, gp - gm, places=12)
                        self.assertEqual(pair_score.credit(sp, sm), pair_score.credit(gp, gm))
                        self.assertEqual(pair_score.credit(beta * prior, beta * prior), .5)
                checked += 1
        self.assertGreater(checked, 0)

    def test_multiword_minimum_can_change_the_ranking_despite_per_word_cancellation(self):
        # Explicit counterexample: common prior shifts select different limiting words.
        gp, gm, prior = (0, 4), (2, 1), (3, -3)
        self.assertLess(min(gp), min(gm))
        self.assertGreater(min(p + g for p, g in zip(prior, gp)), min(p + g for p, g in zip(prior, gm)))
        for p, a, b in zip(prior, gp, gm):
            self.assertEqual((p + a) - (p + b), a - b)

    def test_fixed_string_supplies_no_label_information_within_development_pairs(self):
        # Sample a pair, then either member uniformly; C identifies the member's screen.
        rows = [(y, p["string"], p[side]["id"], p["pair"])
                for p in self.pairs for y, side in ((1, "a"), (0, "b"))]
        h = lambda *cols: entropy([tuple(r[c] for c in cols) for r in rows])
        i_y_wc = h(0) + h(1, 2) - h(0, 1, 2)
        i_y_w = h(0) + h(1) - h(0, 1)
        i_y_c_given_w = h(0, 1) + h(1, 2) - h(1) - h(0, 1, 2)
        i_y_w_given_pair = h(0, 3) + h(1, 3) - h(3) - h(0, 1, 3)
        self.assertAlmostEqual(i_y_wc, i_y_w + i_y_c_given_w)
        self.assertAlmostEqual(i_y_w_given_pair, 0)
        self.assertAlmostEqual(h(0, 3) - h(3), math.log(2))

    def test_pair_bootstrap_resamples_matched_credits_and_preserves_the_tie_identity(self):
        # Use all paired development prediction rows to obtain nonconstant bootstrap inputs.
        # This checks the interval algorithm, not a newly reported accuracy or E6 result.
        credits = []
        for key, spans in self.pred.items():
            other = key.replace("-a:", "-b:")
            if other == key or other not in self.pred or not spans or not self.pred[other]:
                continue
            credits.append(pair_score.credit(min(s["score"] for s in spans),
                                             min(s["score"] for s in self.pred[other])))
        self.assertGreater(len(set(credits)), 1)
        # Reconstruct percentile order statistics independently of interval().
        rng = random.Random(0)
        means = sorted(sum(credits[rng.randrange(len(credits))] for _ in credits) / len(credits)
                       for _ in range(1000))
        self.assertEqual(pair_score.interval(credits), (means[25], means[974]))
        self.assertEqual(pair_score.interval([.5 for _ in credits]), (.5, .5))
        # Matched-pair AUC is not the pooled two-sample AUC across unrelated pairs.
        plus, minus = (2, 4), (1, 3)
        matched = sum(pair_score.credit(a, b) for a, b in zip(plus, minus)) / len(plus)
        pooled = sum(pair_score.credit(a, b) for a in plus for b in minus) / (len(plus) * len(minus))
        self.assertNotEqual(matched, pooled)

    def test_prior_smoothing_is_an_equal_addition_to_frequencies_not_count_laplace_smoothing(self):
        self.assertEqual(build_pi.EPS, 1e-7)
        for pn in (0, 1e-12, 1e-7, .01, 1):
            for pw in (0, 1e-12, 1e-7, .01, 1):
                expected = math.log((pn + 1e-7) / (pw + 1e-7))
                self.assertAlmostEqual(build_pi.prior(pn, pw), expected, places=12)
        self.assertEqual(build_pi.prior(0, 0), build_pi.DEFAULT)

    def test_v2_builder_uses_language_maxima_then_name_firm_max_and_rounds_components(self):
        # Reuse the builder's real-format parser fixtures. Substitute only input I/O;
        # main() still computes language shares, maxima, smoothing and serialization.
        v1_examples = load_module("theory_v1_examples", PRIOR / "test_build_pi.py")
        v2_examples = load_module("theory_v2_examples", PRIOR / "test_build_pi_v2.py")
        words = ["mary", "piotr", "felix", "market", "the", "absent"]
        with tempfile.TemporaryDirectory(prefix="theory-prior-") as temporary:
            root = Path(temporary)
            sources = {}
            for name in build_pi.SOURCES:
                text = (v1_examples.CENSUS_LINES if name.startswith("census") else
                        v1_examples.PESEL_FIRST if name.endswith("first") else v1_examples.PESEL_LAST)
                sources[name] = root / name
                sources[name].write_text(text, encoding="utf-8")
            for year in build_v2.MUNICH_FILES:
                sources[f"munich_{year}"] = root / f"munich_{year}"
                sources[f"munich_{year}"].write_text(v2_examples.MUNICH, encoding="utf-8")
            sources["gleif_elf"] = root / "elf.csv"
            sources["gleif_elf"].write_text(v2_examples.ELF, encoding="utf-8")
            sources["gleif_lei2"] = root / "firms.zip"
            with zipfile.ZipFile(sources["gleif_lei2"], "w") as archive:
                archive.writestr("firms.csv", ",".join(v2_examples.GLEIF_HEADER) +
                                 "\n1,Corner Market Sp. z o.o.,PL,RBHP\n")
            for lang, (corpus, _) in build_v2.LEIPZIG_CORPORA.items():
                sources[f"leipzig_{lang}"] = root / f"{lang}.tar.gz"
                with tarfile.open(sources[f"leipzig_{lang}"], "w:gz") as archive:
                    text = v2_examples.LEIPZIG
                    if lang == "de":
                        text = text.replace("Market\t4000", "Market\t8000")
                    blob = text.encode("utf-8")
                    item = tarfile.TarInfo(f"{corpus}/{corpus}-words.txt")
                    item.size = len(blob)
                    archive.addfile(item, io.BytesIO(blob))
            out = root / "out"
            with patch.object(build_v2, "fetch_path", side_effect=lambda name, *_: sources[name]), \
                 patch.object(build_pi, "allow_list", return_value=(words, {})), \
                 patch.object(sys, "argv", ["build_pi_v2", "--out", str(out), "--cache", str(root)]), \
                 contextlib.redirect_stderr(io.StringIO()):
                build_v2.main()
            table = json.loads((out / "pi-v2.json").read_text())
            components = json.loads((out / "pi-v2.components.json").read_text())
            name = {"mary": .02629, "piotr": .5 * 682516 / (682516 + 631898),
                    "felix": .5 * 89 / (89 + 81 + 3)}
            firm, word = {"market": .5}, {"market": 8000 / 1008000, "the": 1000000 / 1004000}
            for w in words:
                n, f, d = name.get(w, 0), firm.get(w, 0), word.get(w, 0)
                smooth = lambda p: round(math.log((p + 1e-7) / (d + 1e-7)), 3)
                self.assertEqual(table[w], smooth(max(n, f)))
                self.assertEqual(components[w], [smooth(n), smooth(f)])


if __name__ == "__main__":
    unittest.main()
