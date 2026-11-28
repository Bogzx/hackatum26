"""Generator checks: labels by construction, the unseen-word split, determinism, no test-README phrases."""

import json

import lexicon as L
from gen import Gen, make_pools

POOLS = make_pools(1234)


def screens(n=400, seed=7):
    g = Gen(seed, POOLS)
    return [g.screen(i) for i in range(n)]


def test_every_label_covers_a_nonblank_value_inside_its_node():
    for s in screens():
        texts = {n["id"]: n["text"] for n in s["raw"]["nodes"]}
        for v in s["values"]:
            t = texts[v["node"]]
            piece = t[v["start"]:v["end"]]
            assert piece.strip() == piece and piece, (s["screen"], v, t)


def test_held_out_residue_words_never_appear_inside_a_personal_value():
    unseen = POOLS.unseen
    for s in screens(1500):
        texts = {n["id"]: n["text"] for n in s["raw"]["nodes"]}
        for v in s["values"]:
            words = texts[v["node"]][v["start"]:v["end"]].replace("-", " ").split()
            assert not any(w.lower().strip(".,'’") in unseen for w in words), (s["screen"], v)


def test_same_seed_gives_the_same_screens():
    a = [json.dumps(x, sort_keys=True) for x in screens(50, seed=3)]
    b = [json.dumps(x, sort_keys=True) for x in screens(50, seed=3)]
    assert a == b


def test_sensitive_phrases_are_no_test_or_pairs_value():
    block = L.block_pattern()
    assert not [p for p in L.SENSITIVE if block.search(p)]


def test_harmless_slots_carry_unlabelled_name_like_strings():
    # The same kind of string is private in a contact slot and harmless as an app name: both must occur.
    found = False
    for s in screens(1500):
        if s["template"] in ("launcher", "app_store"):
            labelled = {v["node"] for v in s["values"]}
            for n in s["raw"]["nodes"]:
                if n["id"] not in labelled and n["text"] and n["text"] not in L.APP_NAMES + L.CHROME["en"]:
                    found = True
    assert found


def test_no_test_or_pairs_value_in_the_generator_sources_or_its_screens():
    from pathlib import Path

    block = L.block_pattern(identifying_only=True)
    here = Path(__file__).parent
    for src in ["lexicon.py", "gen.py", "pairs.py"]:
        body = (here / src).read_text(encoding="utf-8")
        body = body[body.index("WORD_NAMES"):] if src == "lexicon.py" else body
        assert not block.search(body), (src, block.search(body))
    for s in screens(1500):
        for n in s["raw"]["nodes"]:
            assert not block.search(n["text"]), (s["screen"], n["text"])


def test_no_listed_value_becomes_a_generated_name_or_firm():
    block = L.block_pattern()
    for s in screens(1500):
        texts = {n["id"]: n["text"] for n in s["raw"]["nodes"]}
        for v in s["values"]:
            if v["type"] in ("NAME", "ORG", "ADDRESS"):
                piece = texts[v["node"]][v["start"]:v["end"]]
                assert not block.search(piece), (s["screen"], piece)


def test_a_cut_preview_never_keeps_part_of_a_value():
    # A list row shows the first 40 characters of a message; a value the cut runs through is cut off whole,
    # so a labelled piece is always a whole value (never "Northwind Ha" labelled ORG).
    from gen import text

    g = Gen(0, POOLS)
    msg = text("Paid 25 EUR at the shop, then to ", ("ORG", "Northwind Harbour Labs"), " today.")
    assert msg.spans[0][0] < 40 < msg.spans[0][1]
    g.message = lambda: msg
    for _ in range(40):
        t = g.preview()
        for a, b, _typ in t.spans:
            assert t.s[a:b] == "Northwind Harbour Labs"
        assert "Northwind" not in t.s or t.spans


def test_a_billing_month_and_the_word_iban_in_a_payment_message_stay_harmless():
    # On the phone the model hid "IBAN" and "November" in a landlord's payment message, which broke the plan.
    from gen import MONTHS

    seen = 0
    for lang in ("en", "de", "pl"):
        g = Gen(11, POOLS)
        g.lang = lang
        for _ in range(3000):
            t = g.message()
            if "IBAN" not in t.s or not any(m in t.s for m in MONTHS[lang]):
                continue
            seen += 1
            labelled = [t.s[a:b] for a, b, _ in t.spans]
            assert any(typ == "IBAN" for _, _, typ in t.spans), t.s
            assert not any("IBAN" in p or any(m in p for m in MONTHS[lang]) for p in labelled), (t.s, labelled)
    assert seen > 30
