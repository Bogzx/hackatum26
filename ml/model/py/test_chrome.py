"""Shared chrome lexicon: well-formed pools in all three languages, words the floor lets through (else they teach
the model nothing), held-out words kept out of training files, and the overlap gates on every entry."""

import json
import re
import subprocess
from pathlib import Path

from gen import Gen, make_pools
from templates import chrome as C

EVAL = Path(__file__).resolve().parents[3] / "eval"
POOLS = make_pools(1234)
WORD = re.compile(r"[^\W\d_]+")
LANGS = ("en", "de", "pl")


def entries():
    for pool, d in C.POOLS.items():
        for lang in LANGS:
            for s in d[lang]:
                yield pool, lang, s
    for kind, words in C.NAMEISH.items():
        for s in words:
            yield "nameish:" + kind, "en", s


def test_every_pool_has_short_unique_chrome_in_every_language():
    for pool, d in C.POOLS.items():
        for lang in LANGS:
            v = d[lang]
            assert len(v) >= 15, (pool, lang)
            assert len(v) == len(set(v)), (pool, lang, sorted({x for x in v if v.count(x) > 1}))
            for s in v:
                assert s == s.strip() and s[:1].isupper(), (pool, lang, s)
                assert len(s.split()) <= 4 and len(s) <= 32, (pool, lang, s)
                assert not re.search(r"[\d@]", s), (pool, lang, s)


def test_name_like_words_are_single_capitalised_words_with_a_label_in_every_language():
    for kind, words in C.NAMEISH.items():
        assert all(" " not in w and w[:1].isupper() for w in words), kind
        assert set(C.NAMEISH_LABEL[kind]) == set(LANGS), kind


def test_most_chrome_reaches_the_model_as_floor_candidates():
    allow = POOLS.allow
    share = {}
    for lang in LANGS:
        es = [s for _, lg, s in entries() if lg == lang]
        share[lang] = sum(any(w.lower() in allow for w in WORD.findall(s)) for s in es) / len(es)
    print("\nshare of entries with an allow-listed word:", {k: round(v, 3) for k, v in share.items()})
    assert share["en"] >= 0.7 and share["de"] >= 0.5 and share["pl"] >= 0.4, share


def test_training_files_never_get_a_held_out_word_as_harmless_chrome():
    unseen = POOLS.unseen
    assert any(w.lower() in unseen for _, _, s in entries() for w in WORD.findall(s))  # the filter has work
    g = Gen(9, POOLS)
    for lang in LANGS:
        g.lang = lang
        for pool in [*C.POOLS, "nameish"]:
            for _ in range(300):
                s = C.pick(g, pool)
                assert not any(w.lower() in unseen for w in WORD.findall(s)), (lang, pool, s)


def test_dev_files_may_use_held_out_words_as_chrome():
    g = Gen(9, POOLS, allow_unseen=True)
    g.lang = "en"
    seen = {C.pick(g, "nameish") for _ in range(3000)} | {C.pick(g, "time") for _ in range(3000)}
    assert any(w.lower() in POOLS.unseen for s in seen for w in WORD.findall(s))


def stock_entries():
    for kind, words in C.REAL.items():
        for s in words:
            yield "real:" + kind, "en", s
    for kind, d in C.STOCK.items():
        for lang in LANGS:
            for s in d[lang]:
                yield "stock:" + kind, lang, s


def test_real_chrome_is_interface_text_of_the_real_stock_screens():
    texts = []
    for line in (EVAL / "train-real" / "screens.jsonl").read_text(encoding="utf-8").splitlines():
        for n in json.loads(line)["raw"]["nodes"]:
            texts += [n["text"], n["hint"]]
    for kind, words in C.REAL.items():
        assert len(words) == len(set(words)), kind
        for w in words:
            assert any(w in t for t in texts), (kind, w)


def test_stock_pools_hold_unique_entries_in_every_language_and_the_real_ones_in_english():
    for kind, d in C.STOCK.items():
        assert set(d) == set(LANGS), kind
        for lang in LANGS:
            v = d[lang]
            assert len(v) >= 10 and len(v) == len(set(v)), (kind, lang, sorted({x for x in v if v.count(x) > 1}))
            assert all(x == x.strip() and x for x in v), (kind, lang)
        if kind in C.REAL:
            assert set(C.REAL[kind]) <= set(d["en"]), kind


def test_training_files_never_get_a_held_out_word_as_harmless_stock_chrome():
    g = Gen(9, POOLS)
    for lang in LANGS:
        g.lang = lang
        for kind in C.STOCK:
            for _ in range(200):
                s = C.stock(g, kind)
                assert not any(w.lower() in POOLS.unseen for w in WORD.findall(s)), (lang, kind, s)


def test_no_chrome_entry_holds_a_test_or_pairs_value(tmp_path):
    f = tmp_path / "chrome.jsonl"
    rows = []
    for i, (pool, lang, s) in enumerate([*entries(), *stock_entries()]):
        node = {"id": 1, "role": "Text", "text": s, "hint": "", "bounds": [0, 0, 720, 40], "flags": [], "parent": 0}
        root = {"id": 0, "role": "root", "text": "", "hint": "", "bounds": [0, 0, 720, 1440], "flags": [],
                "parent": -1}
        rows.append({"screen": f"chrome-{i}", "template": pool, "lang": lang,
                     "raw": {"kind": "ok", "app": "train.chrome", "nodes": [root, node]}, "values": []})
    f.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows), encoding="utf-8")
    for script, extra in (("testset:overlap", []), ("pairs:overlap", []), ("testset:overlap", ["--dir", "realdev"])):
        r = subprocess.run(["npm", "run", "-s", script, "--", *extra, str(f)], cwd=EVAL, capture_output=True,
                           text=True, check=False)
        assert r.returncode == 0, (script, r.stdout[-2000:], r.stderr[-2000:])
