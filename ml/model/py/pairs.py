"""Same-string-in-two-slots screens: one string S private on screen A, harmless on screen B, the rest held equal
so one thing decides it. Used for training (mixed into the generator's output) and for the generated dev pairs.

Ranges (what decides): L the field label, R the row or neighbours, S only the wider screen (the title).
Kinds: `node` (identical node text, role and flags on both screens) or `word` (S inside different node texts).
Synthetic data only; never reads the frozen test set or masker's pairs set.

Usage (dev pairs): python pairs.py --out-dir <dir> --n <pairs per range> --seed <seed> [--split-seed 1234]
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

from gen import Gen, Screen, make_pools, text

TITLE_SAME = ["Details", "Recent", "All", "Favourites", "Edit", "New", "Alle", "Wszystkie"]
LABEL_PRIVATE = ["Recipient", "Payee", "Name", "Full name", "Empfänger", "Kontoinhaber", "Odbiorca", "Contact"]
LABEL_HARMLESS = ["Reference", "Playlist name", "Album name", "Theme name", "Folder name", "Verwendungszweck",
                  "Tytuł", "Product", "Category", "Wallpaper"]
TITLE_PRIVATE = ["Contacts", "Chats", "Payees", "Recipients", "Customers", "Kontakte", "Empfänger", "Kontakty",
                 "Messages", "Recent calls"]
TITLE_HARMLESS = ["Themes", "Playlists", "Wallpapers", "Fonts", "Stickers", "Ringtones", "Albums", "Apps",
                  "Designs", "Motive", "Motywy", "Collections"]


class PairGen:
    def __init__(self, g: Gen) -> None:
        self.g = g
        self.r = g.r

    def string(self) -> tuple[str, str]:
        """A residue string with at least one allow-listed word (else no model sees a candidate in it)."""
        for _ in range(50):
            typ = "ORG" if self.r.random() < 0.45 else "NAME"
            s = self.g.org() if typ == "ORG" else self.g.name()
            if any(w.lower() in self.g.p.allow for w in s.replace("-", " ").split()):
                return typ, s
        raise RuntimeError("no pair string with an allow-listed word in 50 tries")

    # each returns (A, B, items); item = (string, node_a, node_b, kind, range)
    def range_l(self) -> tuple[Screen, Screen, list]:
        typ, s = self.string()
        title = self.r.choice(TITLE_SAME)
        other = [(self.r.choice(["Amount", "Betrag", "Date"]), text(("AMOUNT", self.g.amount())))]
        out = []
        for private in (True, False):
            sc = Screen("train.form")
            self.g.header(sc, title, back=False)
            sc.add("Text", self.r.choice(LABEL_PRIVATE if private else LABEL_HARMLESS), h=32)
            node = sc.add("TextInput", text((typ, s)) if private else text(s), flags=["clickable", "editable"], h=64)
            for lab, val in other:
                sc.add("Text", lab, h=32)
                sc.add("TextInput", val, flags=["clickable", "editable"], h=64)
            sc.add("Button", "Continue", flags=["clickable"])
            out.append((sc, node))
        return out[0][0], out[1][0], [(s, out[0][1], out[1][1], "node", "L")]

    def range_r(self) -> tuple[Screen, Screen, list]:
        title = self.r.choice(TITLE_SAME)
        k = self.r.randint(1, 3)
        strings = [self.string() for _ in range(k)]
        a, b = Screen("train.list"), Screen("train.list")
        for sc in (a, b):
            self.g.header(sc, title, back=False)
        items = []
        for typ, s in strings:
            ra = a.row(0, h=100)
            if self.r.random() < 0.5:
                a.add("Text", self.g.initials(s), ra, h=72, w=72, advance=False)
            na = a.add("Text", text((typ, s)), ra, x=128, h=36, advance=False)
            a.y += 40
            sub = self.r.choice([text(("PHONE", self.g.phone())), text(("AMOUNT", "-" + self.g.amount())),
                                 text("Missed call"), text(("DATE", self.g.date())), text("Mobile")])
            a.add("Text", sub, ra, x=128, h=28, advance=False)
            a.y -= 40
            a.end_row(100)
            rb = b.row(0, h=100)
            nb = b.add("Text", text(s), rb, x=128, h=36, advance=False)
            b.y += 40
            b.add("Text", self.r.choice(["Theme", "Tools", "Wallpaper", "Playlist", "Font", "Free", "Design"]), rb,
                  x=128, h=28, advance=False)
            b.add("Button", self.r.choice(["Install", "Apply", "Get", "Open"]), rb, flags=["clickable"], x=520, w=160,
                  h=48, advance=False)
            b.y -= 40
            b.end_row(100)
            items.append((s, na, nb, "node", "R"))
        return a, b, items

    def range_s(self) -> tuple[Screen, Screen, list]:
        k = self.r.randint(2, 4)
        strings = [self.string() for _ in range(k)]
        sub = self.r.choice(["Tap to open", "Updated", "New", "View", "Neu", "Nowy", ""])
        a, b = Screen("train.list"), Screen("train.list")
        self.g.header(a, self.r.choice(TITLE_PRIVATE), back=False)
        self.g.header(b, self.r.choice(TITLE_HARMLESS), back=False)
        items = []
        nodes = {}
        for private, sc in ((True, a), (False, b)):
            for i, (typ, s) in enumerate(strings):
                row = sc.row(0, h=100)
                nodes[(private, i)] = sc.add("Text", text((typ, s)) if private else text(s), row, x=128, h=36,
                                             advance=False)
                if sub:
                    sc.y += 40
                    sc.add("Text", sub, row, x=128, h=28, advance=False)
                    sc.y -= 40
                sc.end_row(100)
        for i, (_, s) in enumerate(strings):
            items.append((s, nodes[(True, i)], nodes[(False, i)], "node", "S"))
        return a, b, items

    def word_r(self) -> tuple[Screen, Screen, list]:
        typ, s = self.string()
        a, b = Screen("train.chat"), Screen("train.store")
        self.g.header(a, self.r.choice(TITLE_SAME), back=False)
        self.g.header(b, self.r.choice(TITLE_SAME), back=False)
        pa = self.r.choice([("Lunch with ", " tomorrow?"), ("Can you call ", " back?"), ("Paid ", " for dinner."),
                            ("Ich treffe ", " morgen."), ("Spotkanie z ", " jutro.")])
        pb = self.r.choice([("The ", " theme is now available."), ("Try the new ", " font."),
                            ("", " wallpaper pack, free this week."), ("Neues Design: ", "."), ("Nowy motyw: ", ".")])
        na = a.add("Text", text(pa[0], (typ, s), pa[1]), h=96)
        nb = b.add("Text", text(pb[0], s, pb[1]), h=96)
        return a, b, [(s, na, nb, "word", "R")]

    MAKERS = {"L": "range_l", "R": "range_r", "S": "range_s", "W": "word_r"}

    def make(self, which: str):
        return getattr(self, self.MAKERS[which])()


def record(name: str, sc: Screen, template: str, lang: str) -> dict:
    return {"screen": name, "template": template, "lang": lang,
            "raw": {"kind": "ok", "app": sc.app, "nodes": sc.nodes}, "values": sc.values}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--n", type=int, default=150, help="pair groups per range (L, R, S, W)")
    ap.add_argument("--seed", type=int, default=3)
    ap.add_argument("--split-seed", type=int, default=1234)
    a = ap.parse_args()
    g = Gen(a.seed, make_pools(a.split_seed), allow_unseen=True)
    pg = PairGen(g)
    out = Path(a.out_dir)
    out.mkdir(parents=True, exist_ok=True)
    screens, pairs = [], []
    for which in ["L", "R", "S", "W"]:
        for i in range(a.n):
            g.lang = g.r.choice(["en", "en", "en", "de", "pl"])
            sa, sb, items = pg.make(which)
            while not (g.ok(sa.nodes) and g.ok(sb.nodes)):
                sa, sb, items = pg.make(which)
            na, nb = f"pair-{which}{i}-a", f"pair-{which}{i}-b"
            screens += [record(na, sa, "pair_" + which, g.lang), record(nb, sb, "pair_" + which, g.lang)]
            for j, (s, node_a, node_b, kind, rng) in enumerate(items):
                ta, tb = sa.nodes[node_a]["text"], sb.nodes[node_b]["text"]
                pairs.append({"pair": f"{which}{i}.{j}", "kind": kind, "range": rng, "string": s,
                              "a": {"id": f"{na}:{node_a}", "start": ta.index(s), "end": ta.index(s) + len(s)},
                              "b": {"id": f"{nb}:{node_b}", "start": tb.index(s), "end": tb.index(s) + len(s)}})
    with open(out / "screens.jsonl", "w", encoding="utf-8") as fh:
        for s in screens:
            fh.write(json.dumps(s, ensure_ascii=False) + "\n")
    with open(out / "pairs.jsonl", "w", encoding="utf-8") as fh:
        for p in pairs:
            fh.write(json.dumps(p, ensure_ascii=False) + "\n")
    sums = {f: hashlib.sha256((out / f).read_bytes()).hexdigest() for f in ["screens.jsonl", "pairs.jsonl"]}
    (out / "SHA256SUMS").write_text("".join(f"{h}  {f}\n" for f, h in sums.items()))
    print(f"{len(pairs)} pairs on {len(screens)} screens -> {out}")


if __name__ == "__main__":
    main()
