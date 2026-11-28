"""Training screens for the PII reviewer: template screens shaped like the device's RawScreen, filled with
Faker values and residue values (names and firms made of allow-listed words), labelled by construction.

Synthetic data only. Never reads the frozen test set.

Usage: python gen.py --out <screens.jsonl> --n <screens> --seed <seed> [--split-seed <seed>]
Each line: {"screen", "template", "lang", "raw": RawScreen, "values": [{"node", "start", "end", "type"}]};
offsets are code points into the node's text. `--split-seed` picks the residue words held out as positives
(the unseen-word split); it must be the same for train and dev files.
"""

from __future__ import annotations

import argparse
import json
import random
from dataclasses import dataclass, field

from faker import Faker

import lexicon as L

LOCALES = {"en": ["en_US", "en_GB"], "de": ["de_DE", "de_AT"], "pl": ["pl_PL"]}
LANG_WEIGHTS = [("en", 0.65), ("de", 0.2), ("pl", 0.15)]
WIDTH = 720


@dataclass
class Pools:
    allow: set[str]
    residue_seen: list[str]
    residue_unseen: list[str]
    org_words: list[str]

    @property
    def unseen(self) -> set[str]:
        return set(self.residue_unseen)


def make_pools(split_seed: int) -> Pools:
    allow = L.allow_list()
    names: set[str] = set(L.WORD_NAMES)
    for loc in ["en_US", "en_GB", "de_DE", "pl_PL"]:
        f = Faker(loc)
        for p in f.factories[0].providers:
            for attr in ("first_names", "last_names", "first_names_female", "first_names_male"):
                v = getattr(p, attr, None)
                if v:
                    names.update(str(n).lower() for n in v)
    block = L.block_pattern()
    residue = sorted(n for n in names if n in allow and n.isalpha() and len(n) > 1 and not block.search(n))
    rng = random.Random(split_seed)
    rng.shuffle(residue)
    half = len(residue) // 2
    seen, unseen = sorted(residue[:half]), sorted(residue[half:])
    org_words = sorted(w for w in set(L.ORG_WORDS) if w in allow)
    return Pools(allow, seen, unseen, org_words)


class Text:
    """Text built from pieces; typed pieces become labelled spans (code points)."""

    def __init__(self) -> None:
        self.s = ""
        self.spans: list[tuple[int, int, str]] = []

    def add(self, piece: str, typ: str | None = None) -> Text:
        if typ is not None and piece:
            self.spans.append((len(self.s), len(self.s) + len(piece), typ))
        self.s += piece
        return self


def text(*parts: str | tuple[str, str]) -> Text:
    t = Text()
    for p in parts:
        if isinstance(p, tuple):
            t.add(p[1], p[0])
        else:
            t.add(p)
    return t


@dataclass
class Screen:
    app: str
    nodes: list[dict] = field(default_factory=list)
    values: list[dict] = field(default_factory=list)
    y: int = 80

    def __post_init__(self) -> None:
        self.nodes.append(self._n("root", "", -1, [], "", [0, 0, WIDTH, 1440]))

    def _n(self, role, txt, parent, flags, hint, bounds) -> dict:
        return {"id": len(self.nodes), "role": role, "text": txt, "hint": hint, "bounds": bounds,
                "flags": list(flags), "parent": parent}

    def add(self, role: str, t: Text | str = "", parent: int = 0, flags=(), hint: str = "",
            h: int = 56, x: int = 32, w: int | None = None, advance: bool = True) -> int:
        if isinstance(t, str):
            t = text(t)
        x2 = WIDTH - 32 if w is None else x + w
        n = self._n(role, t.s, parent, flags, hint, [x, self.y, x2, self.y + h])
        self.nodes.append(n)
        for a, b, typ in t.spans:
            self.values.append({"node": n["id"], "start": a, "end": b, "type": typ})
        if advance:
            self.y += h + 8
        return n["id"]

    def row(self, parent: int = 0, flags=("clickable",), h: int = 120, role: str = "Row") -> int:
        n = self._n(role, "", parent, flags, "", [0, self.y, WIDTH, self.y + h])
        self.nodes.append(n)
        return n["id"]

    def end_row(self, h: int = 120) -> None:
        self.y += h + 4


MONTHS = {
    "en": ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
           "November", "December"],
    "de": ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober",
           "November", "Dezember"],
    "pl": ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień",
           "październik", "listopad", "grudzień"],
}


class Gen:
    def __init__(self, seed: int, pools: Pools, allow_unseen: bool = False, templates: list[str] | None = None) -> None:
        from templates import resolve  # the family files import this module

        self.templates = templates or resolve()
        self.aug = 0.0
        self.allow_unseen = allow_unseen  # dev/eval files: held-out words may be positives (the unseen slice)
        self.r = random.Random(seed)
        self.p = pools
        self.fk = {loc: Faker(loc) for locs in LOCALES.values() for loc in locs}
        for i, f in enumerate(self.fk.values()):
            f.seed_instance(seed * 31 + i)
        self.lang = "en"
        self.filler = 0.0
        block_any = L.block_pattern()
        self.words = {k: [w for w in v if not block_any.search(w)] for k, v in L.allow_lists().items()}
        self.block = L.block_pattern()  # generated values: no listed value at all
        self.screen_block = L.block_pattern(identifying_only=True)  # any screen text: no identifying value

    # ---- values -------------------------------------------------------------------------------------------
    def f(self) -> Faker:
        return self.fk[self.r.choice(LOCALES[self.lang])]

    def clean(self, value: str) -> bool:
        """A value must hold no blocked test or pairs value, and (training files) no held-out residue word."""
        if self.block.search(value):
            return False
        if self.allow_unseen:
            return True
        unseen = self.p.unseen
        return not any(w.lower().strip(".,'") in unseen for w in value.replace("-", " ").split())

    def _pick(self, gen) -> str:
        for _ in range(20):
            v = gen()
            if self.clean(v):
                return v
        raise RuntimeError("no unblocked value in 20 tries")

    def residue_word(self) -> str:
        return self.r.choice(self.p.residue_seen).capitalize()

    def given(self) -> str:
        return self._pick(lambda: self.residue_word() if self.r.random() < 0.45 else self.f().first_name())

    def surname(self) -> str:
        return self._pick(lambda: self.residue_word() if self.r.random() < 0.45 else self.f().last_name())

    def name(self) -> str:
        m = self.r.random()
        if m < 0.45:  # residue: at least one allow-listed part
            def residue() -> str:
                if self.r.random() < 0.5:
                    return f"{self.residue_word()} {self.surname()}"
                return f"{self.given()} {self.residue_word()}"
            return self._pick(residue)
        if m < 0.8:
            return self._pick(lambda: f"{self.f().first_name()} {self.f().last_name()}")
        return self.given()

    def org(self) -> str:
        if self.r.random() < 0.6:
            def residue() -> str:
                words = [self.r.choice(self.p.org_words).capitalize()]
                if self.r.random() < 0.3:
                    second = self.r.choice(self.p.org_words).capitalize()
                    if second != words[0]:
                        words.append(second)
                if self.r.random() < 0.3:
                    words = [self.residue_word()] + words[:1]
                return " ".join(words + [self.r.choice(L.ORG_TYPES).capitalize()])
            return self._pick(residue)
        return self._pick(lambda: self.f().company())

    def address(self) -> str:
        return self._pick(lambda: self.f().street_address())

    def amount(self) -> str:
        v = self.r.choice([self.r.randint(1, 99), self.r.randint(100, 2000)]) + self.r.choice([0, 0.5, 0.99, 0.25])
        cur = self.r.choice(["EUR", "PLN", "GBP", "USD"])
        s = f"{v:,.2f}" if self.r.random() < 0.7 else f"{int(v)}"
        return self.r.choice([f"{s} {cur}", f"€{s}", f"{s} €"])

    def date(self) -> str:
        d, mth = self.r.randint(1, 28), self.r.randint(1, 12)
        return self.r.choice([f"{d:02d}.{mth:02d}.", f"{d:02d}.{mth:02d}.2026", f"2026-{mth:02d}-{d:02d}",
                              f"{d}/{mth}/2026"])

    def time(self) -> str:
        return f"{self.r.randint(0, 23):02d}:{self.r.randint(0, 59):02d}"

    def phone(self) -> str:
        return self._pick(lambda: self.f().phone_number())

    def email(self) -> str:
        return self._pick(lambda: self.f().email())

    def iban(self) -> str:
        raw = self._pick(lambda: self.f().iban())
        return " ".join(raw[i:i + 4] for i in range(0, len(raw), 4)) if self.r.random() < 0.6 else raw

    def decoy(self) -> str:
        """A string built like a residue name or firm, for a harmless slot (an app, folder or product name): the
        same strings are private in a contact or transaction slot, so only the slot tells them apart."""
        return self.org() if self.r.random() < 0.6 else self.name()

    def sensitive(self) -> str:
        return self.r.choice(L.SENSITIVE)

    def rel(self) -> str:
        return self.r.choice(L.RELATIONS[self.lang])

    def ref(self) -> str:
        return self.r.choice(L.REFERENCES[self.lang])

    def chrome(self) -> str:
        return self.pick(L.CHROME[self.lang])

    def phrase(self) -> str:
        """1-3 allow-listed words of the screen's language (or UI words), Title Case, Capitalised or lower: chrome
        and content text the generator's own lists never use, so every allow-listed word is seen as a negative."""
        pool = self.words[self.lang] if self.r.random() < 0.8 else self.words["ui"]
        ws = [self.r.choice(pool) for _ in range(self.r.choice([1, 1, 2, 2, 3]))]
        c = self.r.random()
        if c < 0.4:
            ws = [w.capitalize() for w in ws]
        elif c < 0.85:
            ws[0] = ws[0].capitalize()
        return " ".join(ws)

    def sentence(self) -> str:
        pool = self.words[self.lang]
        ws = [self.r.choice(pool) for _ in range(self.r.randint(4, 9))]
        return " ".join([ws[0].capitalize()] + ws[1:]) + self.r.choice([".", "!", "?", ""])

    def pick(self, options: list[str]) -> str:
        """One of the given options, or (filler share of the time) an allow-list phrase."""
        return self.phrase() if self.r.random() < self.filler else self.r.choice(options)

    def code(self) -> str:
        return self.r.choice([f"{self.r.randint(100000, 999999)}", f"{self.r.choice('ABCDEFGHJK')}"
                              f"{self.r.choice('LMNPQRSTUV')}{self.r.randint(1000, 9999)}"])

    # ---- prose ----------------------------------------------------------------------------------------------
    def message(self) -> Text:
        r = self.r
        if r.random() < self.filler * 0.3:
            return text(self.sentence())
        g, n = ("NAME", self.given()), ("NAME", self.name())
        o, a, d = ("ORG", self.org()), ("AMOUNT", self.amount()), ("DATE", self.date())
        mo, ib = r.choice(MONTHS[self.lang]), ("IBAN", self.iban())  # a month as the billing period is not a date
        if self.lang == "de":
            opts = [
                ("Hallo ", g, ", die Miete von ", a, " ist am ", d, " fällig."),
                ("Kannst du das an ", n, " schicken?"),
                ("Treffen mit ", n, " bei ", o, " morgen um ", ("DATE", self.time()), "."),
                ("Danke ", g, "!",),
                ("Ruf mich an: ", ("PHONE", self.phone())),
                ("Ich wohne jetzt in ", ("ADDRESS", self.address()), "."),
                ("Bin heute beim ", ("SENSITIVE", self.sensitive()), ", melde mich später."),
                ("Bis später, ich bin unterwegs.",),
                ("Der Schlüssel liegt unter der Matte.",),
                ("Herr ", ("NAME", self.surname()), " hat angerufen."),
                ("Frau ", ("NAME", self.surname()), " kommt um ", ("DATE", self.time()), "."),
                ("Überweisung an ", n, " erledigt.",),
                ("Gute Nacht und bis morgen!",),
                ("Die Miete für ", mo, " (", a, ") bitte an die IBAN ", ib, "."),
                ("Rechnung ", mo, ": ", a, ", IBAN ", ib, ", Verwendungszweck Miete ", mo, "."),
            ]
        elif self.lang == "pl":
            opts = [
                ("Cześć ", g, ", czynsz ", a, " do ", d, "."),
                ("Możesz wysłać to do ", n, "?"),
                ("Spotkanie z ", n, " w ", o, " jutro."),
                ("Dzięki ", g, "!"),
                ("Zadzwoń: ", ("PHONE", self.phone())),
                ("Pan ", ("NAME", self.surname()), " dzwonił."),
                ("Pani ", ("NAME", self.surname()), " przyjdzie o ", ("DATE", self.time()), "."),
                ("Do zobaczenia jutro!",),
                ("Klucze są pod wycieraczką.",),
                ("Przelew dla ", n, " wysłany."),
                ("Czynsz za ", mo, ": ", a, ", numer IBAN ", ib, "."),
                ("Faktura za ", mo, " to ", a, ". IBAN: ", ib, "."),
            ]
        else:
            opts = [
                ("Hi ", g, ", the rent of ", a, " is due on ", d, "."),
                ("Can you send it to ", n, "?"),
                ("Meeting with ", n, " at ", o, " tomorrow at ", ("DATE", self.time()), "."),
                ("Thanks ", g, "!"),
                ("Call me at ", ("PHONE", self.phone()), " when you are free."),
                ("My new address is ", ("ADDRESS", self.address()), "."),
                ("I'm at the ", ("SENSITIVE", self.sensitive()), ", will call later."),
                (g, " said the keys are under the mat."),
                (g, ", are you coming to dinner?"),
                ("Dear ", g, ", thank you for the flowers."),
                ("Mr ", ("NAME", self.surname()), " called about the invoice."),
                ("Mrs ", ("NAME", self.surname()), " will be there at ", ("DATE", self.time()), "."),
                ("Paid ", a, " to ", o, "."),
                ("Your code is ", ("ID", self.code()), ". Do not share it."),
                ("Booking ", ("ID", self.code()), " confirmed for ", d, "."),
                ("The door code is ", ("SECRET", str(r.randint(1000, 9999))), "."),
                ("Send the IBAN ", ("IBAN", self.iban()), " to ", n, "."),
                ("Email me at ", ("EMAIL", self.email()), "."),
                ("See you soon!",),
                ("Running late, sorry.",),
                ("Happy birthday! Have a great day.",),
                ("Can you pick up some bread on the way home?",),
                ("The meeting moved to next week.",),
                ("Good morning! The weather is great today.",),
                ("Will you be home tonight?",),
                ("May I call you later?",),
                ("Hope you are well. Long time no see.",),
                ("Grace period ends on Friday, so pay the bill soon.",),
                ("Mark the date in your calendar.",),
                ("Rent for December is paid.",),
                ("Hi, the ", mo, " rent of ", a, " goes to the IBAN ", ib, "."),
                ("Please pay ", a, " for ", mo, " to IBAN ", ib, ", reference: rent ", mo, "."),
                ("Your ", mo, " invoice is ", a, ". Our IBAN: ", ib, "."),
                ("I'll bring ", g, " and ", ("NAME", self.given()), " along."),
                ("Ask ", g, " about the ", ("SENSITIVE", self.sensitive()), "."),
                (n, " from ", o, " sent the contract."),
            ]
        return text(*r.choice(opts))

    def preview(self) -> Text:
        t = self.message()
        if len(t.s) > 40 and self.r.random() < 0.5:  # a cut preview, as list rows show
            cut = 40
            for a, b, _ in t.spans:  # never inside a value: cut before it, so every label is a whole value
                if a < cut < b:
                    cut = a
            t2 = Text()
            t2.s = t.s[:cut].rstrip() + "…"
            t2.spans = [(a, b, ty) for a, b, ty in t.spans if b <= cut]
            return t2
        return t

    def initials(self, nm: str) -> str:
        return "".join(w[0] for w in nm.split()[:2]).upper()

    # ---- templates ------------------------------------------------------------------------------------------
    def header(self, s: Screen, title: str | Text, back: bool = True) -> None:
        if back:
            s.add("Button", self.r.choice(["Back", "‹", ""]) or "", flags=["clickable"], h=48, w=64, advance=False)
        s.add("Text", title, x=112, h=64)


    ROW_ROLES = ["Row", "ListItem", "Column", "Flex", "Stack", "GridItem"]
    WRAP_ROLES = ["Column", "Row", "Stack", "Flex", "RelativeContainer"]
    BADGES = ["New", "3", "12", "›", "•", "✓", "Pinned", "Neu", "Nowy", "Draft", "1/2"]

    def augment(self, nodes: list[dict], rate: float) -> None:
        """Layout noise, so no template's exact tree is learnt: container roles renamed, wrapper containers put
        between a container and its children, small chrome badges added to rows. Node ids of values stay."""
        if rate <= 0:
            return
        parents = {n["parent"] for n in nodes}
        for n in list(nodes):
            if n["id"] in parents and n["parent"] >= 0 and not n["text"] and self.r.random() < rate:
                n["role"] = self.r.choice(self.ROW_ROLES)
        for n in list(nodes):
            if n["parent"] > 0 and self.r.random() < rate * 0.5:
                w = {"id": len(nodes), "role": self.r.choice(self.WRAP_ROLES), "text": "", "hint": "",
                     "bounds": list(n["bounds"]), "flags": [], "parent": n["parent"]}
                nodes.append(w)
                n["parent"] = w["id"]
        for p in sorted(parents):
            if p > 0 and self.r.random() < rate * 0.3:
                b = next(x["bounds"] for x in nodes if x["id"] == p)
                nodes.append({"id": len(nodes), "role": "Text", "text": self.r.choice(self.BADGES), "hint": "",
                              "bounds": [b[2] - 60, b[1], b[2] - 8, b[1] + 28] if len(b) == 4 else [],
                              "flags": [], "parent": p})

    def ok(self, nodes: list[dict]) -> bool:
        """No blocked test or pairs value anywhere on the screen, also across pieces ("Mrs " + "Price")."""
        return not any(self.screen_block.search(n["text"]) or self.screen_block.search(n["hint"]) for n in nodes)

    def screen(self, i: int) -> dict:
        for _ in range(50):
            rec = self._screen(i)
            self.augment(rec["raw"]["nodes"], self.aug)
            if self.ok(rec["raw"]["nodes"]):
                return rec
        raise RuntimeError("no unblocked screen in 50 tries")

    def _screen(self, i: int) -> dict:
        r = self.r.random()
        acc = 0.0
        for lang, w in LANG_WEIGHTS:
            acc += w
            if r < acc:
                self.lang = lang
                break
        name = self.r.choice(self.templates)
        from templates import REGISTRY

        s: Screen = REGISTRY[name].fn(self)
        raw = {"kind": "ok", "app": s.app, "nodes": s.nodes}
        return {"screen": f"{name}-{i}", "template": name, "lang": self.lang, "raw": raw, "values": s.values}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--n", type=int, default=1000)
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--split-seed", type=int, default=1234)
    ap.add_argument("--start", type=int, default=0, help="first screen index (for sharded runs)")
    ap.add_argument("--allow-unseen", action="store_true", help="dev files: held-out words may be positives")
    ap.add_argument("--only", default="", help="comma-separated families or templates to use (templates/)")
    ap.add_argument("--exclude", default="", help="comma-separated families or templates to leave out")
    ap.add_argument("--filler", type=float, default=0.0, help="share of chrome/content slots filled with allow-list phrases")
    ap.add_argument("--aug", type=float, default=0.0, help="layout noise rate (Gen.augment), single screens only")
    ap.add_argument("--pair-rate", type=float, default=0.25,
                    help="share of steps that emit a same-string pair (screens A and B, pairs.py) instead of one screen")
    a = ap.parse_args()
    pools = make_pools(a.split_seed)
    from templates import resolve

    templates = resolve(a.only, a.exclude)
    g = Gen(a.seed, pools, a.allow_unseen, templates)
    g.aug = a.aug
    g.filler = a.filler
    from pairs import PairGen, record  # pairs.py builds on this module

    pg = PairGen(g)
    with open(a.out, "w", encoding="utf-8") as fh:
        for i in range(a.start, a.start + a.n):
            if g.r.random() < a.pair_rate:
                g.lang = g.r.choice(["en", "en", "en", "de", "pl"])
                which = g.r.choice(["L", "R", "S", "W"])
                sa, sb, _ = pg.make(which)
                while not (g.ok(sa.nodes) and g.ok(sb.nodes)):
                    sa, sb, _ = pg.make(which)
                for side, sc in (("a", sa), ("b", sb)):
                    rec = record(f"pair_{which}-{i}{side}", sc, "pair_" + which, g.lang)
                    fh.write(json.dumps(rec, ensure_ascii=False) + "\n")
            else:
                fh.write(json.dumps(g.screen(i), ensure_ascii=False) + "\n")
    with open(a.out + ".split.json", "w", encoding="utf-8") as fh:
        json.dump({"split_seed": a.split_seed, "seen": pools.residue_seen, "unseen": pools.residue_unseen}, fh)


if __name__ == "__main__":
    main()
