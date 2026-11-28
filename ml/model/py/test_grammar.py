"""Grammar family: labels by construction, determinism, the overlap gates, and the property it exists for: on its
screens a word's position (role, flags, parent, first-in-container slot, first word of the node) does not predict
whether it is personal. The measure is printed next to the hand-written families' (run with -s)."""

import json
import re
import subprocess
from collections import defaultdict
from pathlib import Path

from gen import Gen, make_pools
from templates import families, load_all

EVAL = Path(__file__).resolve().parents[3] / "eval"
POOLS = make_pools(1234)
load_all()
GRAMMAR = families()["grammar"]
STOCK = [t for t in GRAMMAR if t.startswith("grammar_stock_")]
COMPOSED = [t for t in GRAMMAR if t not in STOCK]
OTHERS = [t for f, ts in families().items() if f != "grammar" for t in ts]
RULE_TYPES = {"IBAN", "EMAIL", "PHONE", "DATE", "AMOUNT"}
WORD = re.compile(r"[^\W\d_]+")


def build(names, n, seed=11):
    g = Gen(seed, POOLS, templates=names)
    return [g.screen(i) for i in range(n)]


def candidates(rec, allow):
    """The floor's candidates, roughly: allow-listed words outside rule spans; label = inside a personal span."""
    nodes = rec["raw"]["nodes"]
    by_id = {n["id"]: n for n in nodes}
    spans = defaultdict(list)
    for v in rec["values"]:
        spans[v["node"]].append((v["start"], v["end"], v["type"]))
    first_in_parent = {}
    for n in nodes:
        if n["text"].strip():
            p, key = n["parent"], (n["bounds"][1], n["bounds"][0])
            if p not in first_in_parent or key < first_in_parent[p][0]:
                first_in_parent[p] = (key, n["id"])
    labels = label_nodes(nodes)
    out = []
    for n in nodes:
        if not n["text"] or "password" in n["flags"]:
            continue
        par = by_id.get(n["parent"], {"role": "", "flags": [], "parent": -1})
        grand = by_id.get(par.get("parent", -1), {"flags": []})
        click_up = "clickable" in par["flags"] or "clickable" in grand["flags"]
        slot_first = first_in_parent.get(n["parent"], (None, -1))[1] == n["id"]
        for i, m in enumerate(WORD.finditer(n["text"])):
            a, b, w = m.start(), m.end(), m.group()
            if w.lower() not in allow:
                continue
            inside = [t for s, e, t in spans[n["id"]] if s <= a and b <= e]
            if any(t in RULE_TYPES for t in inside):
                continue
            shape = "Xx" if w[0].isupper() and not w.isupper() else "X" if w.isupper() else "x"
            pos = (n["role"].lower(), "editable" in n["flags"], "clickable" in n["flags"], par["role"].lower(),
                   click_up, slot_first, i == 0)
            content = n["role"].lower() not in ("button", "tabitem") and n["id"] not in labels
            out.append((pos, shape, bool(inside), content))
    return out


def label_nodes(nodes):
    """Text nodes that name a field, found from the layout alone (works on any generator's screens): the
    nearest text above or left of an input within 120 px, or the first of a container's two texts."""
    out = set()
    texts = [n for n in nodes if n["text"].strip() and "editable" not in n["flags"]]
    for inp in (n for n in nodes if "editable" in n["flags"]):
        x1, y1, x2, _ = inp["bounds"]
        best, dist = None, 121
        for o in texts:
            ox1, oy1, ox2, oy2 = o["bounds"]
            above = y1 - oy2 if ox1 < x2 and x1 < ox2 else 999
            left = x1 - ox2 if abs(oy1 - y1) < 40 else 999
            d = min(d for d in (above, left) if d >= 0) if min(above, left) >= 0 or max(above, left) >= 0 else 999
            if 0 <= d < dist:
                best, dist = o["id"], d
        if best is not None:
            out.add(best)
    kids = defaultdict(list)
    for n in nodes[1:]:
        kids[n["parent"]].append(n)
    for ks in kids.values():
        if len(ks) == 2 and all(k["text"].strip() for k in ks):
            out.add(ks[0]["id"])
    return out


def auc(scores, labels):
    pairs = sorted(zip(scores, labels))
    pos = sum(labels)
    neg = len(labels) - pos
    if not pos or not neg:
        return 0.5
    rank, i, total = 1, 0, 0.0
    while i < len(pairs):
        j = i
        while j < len(pairs) and pairs[j][0] == pairs[i][0]:
            j += 1
        avg = (rank + rank + (j - i) - 1) / 2
        total += avg * sum(1 for k in range(i, j) if pairs[k][1])
        rank += j - i
        i = j
    return (total - pos * (pos + 1) / 2) / (pos * neg)


def phi(xs, ys):
    n11 = sum(1 for x, y in zip(xs, ys) if x and y)
    n10 = sum(1 for x, y in zip(xs, ys) if x and not y)
    n01 = sum(1 for x, y in zip(xs, ys) if not x and y)
    n00 = len(xs) - n11 - n10 - n01
    d = ((n11 + n10) * (n01 + n00) * (n11 + n01) * (n10 + n00)) ** 0.5
    return (n11 * n00 - n10 * n01) / d if d else 0.0


def position_stats(recs):
    """Held-out AUC of predicting the label from position alone (label rate per key, fit on even screens, scored
    on odd ones), the same with the word's shape added, and phi of "Capitalised first word in the first slot
    of a clickable container" against the label among Capitalised candidates."""
    allow = POOLS.allow
    fit, held = [], []
    for i, r in enumerate(recs):
        (fit if i % 2 == 0 else held).extend(candidates(r, allow))
    out = {"candidates": len(fit) + len(held), "personal": sum(c[2] for c in fit + held) / max(1, len(fit + held))}
    for name, key, keep in (("pos", lambda c: c[0], lambda c: True),
                            ("pos+shape", lambda c: (c[0], c[1]), lambda c: True),
                            ("content_pos", lambda c: c[0], lambda c: c[3]),
                            ("content_pos+shape", lambda c: (c[0], c[1]), lambda c: c[3])):
        f, h = [c for c in fit if keep(c)], [c for c in held if keep(c)]
        cnt = defaultdict(lambda: [0, 0])
        for c in f:
            cnt[key(c)][0] += c[2]
            cnt[key(c)][1] += 1
        base = sum(c[2] for c in f) / max(1, len(f))
        scores = [(cnt[key(c)][0] + base) / (cnt[key(c)][1] + 1) for c in h]
        out[f"auc_{name}"] = round(auc(scores, [c[2] for c in h]), 3)
    cap = [c for c in fit + held if c[1] == "Xx" and c[3]]
    out["personal"] = round(out["personal"], 3)
    out["phi_title_slot"] = round(phi([c[0][4] and c[0][5] and c[0][6] for c in cap], [c[2] for c in cap]), 3)
    return out


def test_every_label_covers_a_nonblank_value_inside_its_node():
    for s in build(GRAMMAR, 600):
        texts = {n["id"]: n["text"] for n in s["raw"]["nodes"]}
        for v in s["values"]:
            piece = texts[v["node"]][v["start"]:v["end"]]
            assert piece and piece.strip() == piece, (s["screen"], v, texts[v["node"]])


def test_a_value_is_labelled_exactly_when_its_slot_means_something_personal():
    from templates.grammar import KINDS, PERSONAL, Grammar

    g = Gen(2, POOLS)
    meanings = sorted({m for ms in KINDS.values() for m, _ in ms})
    for lang in ("en", "de", "pl"):
        g.lang = lang
        gr = Grammar(g)
        for m in meanings:
            for _ in range(40):
                spans = gr.value(m).spans
                if m in PERSONAL and m != "message":  # a message may hold no value ("See you soon!")
                    assert spans, (lang, m)
                elif m not in PERSONAL:
                    assert not spans, (lang, m)


def test_children_sit_after_their_parent_and_inside_the_screen_width():
    for s in build(GRAMMAR, 300):
        for n in s["raw"]["nodes"][1:]:
            assert n["parent"] < n["id"], s["screen"]
            x1, y1, x2, y2 = n["bounds"]
            assert 0 <= x1 <= x2 <= 720 and y1 <= y2, (s["screen"], n)


def test_held_out_residue_words_never_appear_inside_a_personal_value():
    unseen = POOLS.unseen
    for s in build(GRAMMAR, 1500):
        texts = {n["id"]: n["text"] for n in s["raw"]["nodes"]}
        for v in s["values"]:
            words = WORD.findall(texts[v["node"]][v["start"]:v["end"]])
            assert not any(w.lower() in unseen for w in words), (s["screen"], v)


def test_same_seed_gives_the_same_screens():
    a = [json.dumps(x, sort_keys=True) for x in build(GRAMMAR, 60, seed=3)]
    b = [json.dumps(x, sort_keys=True) for x in build(GRAMMAR, 60, seed=3)]
    assert a == b


def test_the_same_name_word_is_personal_in_one_slot_and_harmless_in_another():
    personal, harmless = set(), set()
    for s in build(GRAMMAR, 1500):
        texts = {n["id"]: n["text"] for n in s["raw"]["nodes"]}
        inside = defaultdict(list)
        for v in s["values"]:
            inside[v["node"]].append((v["start"], v["end"]))
        for nid, t in texts.items():
            for m in WORD.finditer(t):
                w = m.group().lower()
                if w in POOLS.residue_seen:
                    lab = any(a <= m.start() and m.end() <= b for a, b in inside[nid])
                    (personal if lab else harmless).add(w)
    both = personal & harmless
    assert len(both) > len(POOLS.residue_seen) // 2, (len(both), len(POOLS.residue_seen))


def test_position_does_not_predict_the_label_on_composed_grammar_screens():
    """The composed templates' job. The stock templates copy the stock apps' trees, where a keyboard key or a
    list's section header is chrome on every real screen too; their properties are tested below."""
    g = position_stats(build(COMPOSED, 3000))
    base = position_stats(build(OTHERS, 3000))
    print(f"\ngrammar: {g}\nother families: {base}")
    assert g["auc_content_pos"] < 0.65, g
    assert abs(g["phi_title_slot"]) < 0.1, g
    assert g["auc_content_pos"] < base["auc_content_pos"], (g, base)


def test_no_grammar_screen_holds_a_test_or_pairs_value(tmp_path):
    f = tmp_path / "grammar.jsonl"
    with open(f, "w", encoding="utf-8") as fh:
        fh.writelines(json.dumps(s, ensure_ascii=False) + "\n" for s in build(GRAMMAR, 3000))
    for script in ("testset:overlap", "pairs:overlap"):
        r = subprocess.run(["npm", "run", "-s", script, "--", str(f)], cwd=EVAL, capture_output=True, text=True,
                           check=False)
        assert r.returncode == 0, (script, r.stdout[-2000:], r.stderr[-2000:])


def spans_by_node(s):
    out = defaultdict(list)
    for v in s["values"]:
        out[v["node"]].append((v["start"], v["end"], v["type"]))
    return out


def test_stock_row_titles_hold_personal_values_as_often_as_stock_chrome_does():
    """A clickable row's first text is a contact's name on one stock page and "Airplane mode" on the next; if it
    were nearly always one of them, the model would learn the slot instead of the meaning."""
    lab = tot = 0
    for s in build(STOCK, 1500):
        nodes = s["raw"]["nodes"]
        sp = spans_by_node(s)
        rows = {n["id"] for n in nodes if n["role"] == "Row" and "clickable" in n["flags"]}
        cols = {n["id"]: n["parent"] for n in nodes if n["parent"] in rows and not n["text"]}
        seen = set()
        for n in nodes:
            row = n["parent"] if n["parent"] in rows else cols.get(n["parent"])
            if row is None or row in seen or not n["text"] or n["role"] != "Text" or len(n["text"]) < 3:
                continue
            seen.add(row)
            tot += 1
            lab += bool(sp[n["id"]])
    print(f"\nstock row titles: {tot}, personal share {lab / tot:.3f}")
    assert 0.2 < lab / tot < 0.6, (lab, tot)


def test_a_container_that_repeats_its_childs_text_carries_the_same_labels():
    """A title bar repeats its title and a tab's container its label: a contact's name in the title bar is
    labelled in both nodes, else the copy teaches that the name is harmless."""
    copies = 0
    for s in build(STOCK, 600):
        sp = spans_by_node(s)
        nodes = s["raw"]["nodes"]
        for n in nodes[1:]:
            par = nodes[n["parent"]]
            if n["text"] and par["text"] == n["text"]:
                copies += 1
                assert sorted(sp[n["id"]]) == sorted(sp[par["id"]]), (s["screen"], n["text"])
    assert copies > 600


def test_stock_chrome_the_real_screens_showed_is_taught_as_harmless():
    """The words R1 hid on the real stock screens (score up to 1.00) appear in stock slots unlabelled."""
    words = ["Favorites", "Contacts", "English", "Ringtones", "Notifications", "WLAN", "Advanced", "More",
             "Default", "Personal", "Tester", "CI", "KB", "MB", "Sound", "Phone"]
    words = [w for w in words if w.lower() not in POOLS.unseen]  # held out: positives only, in dev files
    assert len(words) >= 14
    harmless = defaultdict(int)
    for s in build(STOCK, 3000, seed=13):
        if s["lang"] != "en":
            continue
        sp = spans_by_node(s)
        for n in s["raw"]["nodes"]:
            for m in re.finditer(r"[\w-]+", n["text"]):
                if m.group() in words and not any(a <= m.start() < b for a, b, _ in sp[n["id"]]):
                    harmless[m.group()] += 1
    print("\nharmless uses:", dict(harmless))
    assert all(harmless[w] >= 10 for w in words), {w: harmless[w] for w in words}
