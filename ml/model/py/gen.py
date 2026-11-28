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


class Gen:
    def __init__(self, seed: int, pools: Pools, allow_unseen: bool = False, templates: list[str] | None = None) -> None:
        self.templates = templates or self.TEMPLATES
        self.allow_unseen = allow_unseen  # dev/eval files: held-out words may be positives (the unseen slice)
        self.r = random.Random(seed)
        self.p = pools
        self.fk = {loc: Faker(loc) for locs in LOCALES.values() for loc in locs}
        for i, f in enumerate(self.fk.values()):
            f.seed_instance(seed * 31 + i)
        self.lang = "en"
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
        return self.r.choice(L.CHROME[self.lang])

    def code(self) -> str:
        return self.r.choice([f"{self.r.randint(100000, 999999)}", f"{self.r.choice('ABCDEFGHJK')}"
                              f"{self.r.choice('LMNPQRSTUV')}{self.r.randint(1000, 9999)}"])

    # ---- prose ----------------------------------------------------------------------------------------------
    def message(self) -> Text:
        r = self.r
        g, n = ("NAME", self.given()), ("NAME", self.name())
        o, a, d = ("ORG", self.org()), ("AMOUNT", self.amount()), ("DATE", self.date())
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
                ("I'll bring ", g, " and ", ("NAME", self.given()), " along."),
                ("Ask ", g, " about the ", ("SENSITIVE", self.sensitive()), "."),
                (n, " from ", o, " sent the contract."),
            ]
        return text(*r.choice(opts))

    def preview(self) -> Text:
        t = self.message()
        if len(t.s) > 40 and self.r.random() < 0.5:  # a cut preview, as list rows show
            cut = 40
            t2 = Text()
            t2.s = t.s[:cut] + "…"
            t2.spans = [(a, a + len(t.s[a:min(b, cut)].rstrip()), ty) for a, b, ty in t.spans
                        if a < cut and t.s[a:min(b, cut)].strip()]
            return t2
        return t

    def initials(self, nm: str) -> str:
        return "".join(w[0] for w in nm.split()[:2]).upper()

    # ---- templates ------------------------------------------------------------------------------------------
    def header(self, s: Screen, title: str | Text, back: bool = True) -> None:
        if back:
            s.add("Button", self.r.choice(["Back", "‹", ""]) or "", flags=["clickable"], h=48, w=64, advance=False)
        s.add("Text", title, x=112, h=64)

    def chat_list(self) -> Screen:
        s = Screen("train.chat")
        self.header(s, self.r.choice(["Chats", "Messages", "Nachrichten", "Wiadomości"]), back=False)
        lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
        for _ in range(self.r.randint(3, 7)):
            row = s.row(lst)
            kind = self.r.random()
            if kind < 0.6:
                who = text(("NAME", self.name()))
            elif kind < 0.8:
                who = text(self.rel())
            else:
                who = text(("ORG", self.org()))
            if self.r.random() < 0.6:
                s.add("Text", self.initials(who.s), row, h=88, w=88, advance=False)
            s.add("Text", who, row, x=144, h=40, w=420, advance=False)
            s.add("Text", text(("DATE", self.time())) if self.r.random() < 0.7 else text(self.r.choice(["Yesterday", "Mon", "Gestern", "Wczoraj"])),
                  row, x=580, h=32, w=100, advance=False)
            s.y += 44
            s.add("Text", self.preview(), row, x=144, h=36, advance=False)
            s.y -= 44
            s.end_row()
        s.add("Button", self.r.choice(["New message", "+", "Neue Nachricht"]), flags=["clickable"])
        return s

    def chat_thread(self) -> Screen:
        s = Screen("train.chat")
        who = self.r.random()
        title = text(("NAME", self.name())) if who < 0.65 else text(self.rel()) if who < 0.85 else text(("ORG", self.org()))
        self.header(s, title)
        for _ in range(self.r.randint(2, 6)):
            mine = self.r.random() < 0.4
            s.add("Text", self.message(), x=200 if mine else 32, w=480, h=96)
            if self.r.random() < 0.4:
                s.add("Text", text(("DATE", self.time())), x=200 if mine else 32, w=120, h=28)
        s.add("TextInput" if self.r.random() < 0.5 else "TextArea", "", flags=["clickable", "editable", "focused"],
              hint=self.r.choice(["Message", "Type a message", "Nachricht", "Wiadomość"]), w=560, advance=False)
        s.add("Button", self.r.choice(["Send", "Senden", "Wyślij"]), flags=["clickable"], x=600, w=88)
        return s

    def contacts_list(self) -> Screen:
        s = Screen("train.contacts")
        self.header(s, self.r.choice(["Contacts", "Kontakte", "Kontakty"]), back=False)
        s.add("Search", "", flags=["clickable", "editable"], hint=self.r.choice(["Search contacts", "Suchen", "Szukaj"]))
        lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
        letter = None
        for _ in range(self.r.randint(4, 9)):
            nm = self.name() if self.r.random() < 0.8 else self.rel()
            typ = "NAME" if nm not in L.RELATIONS[self.lang] else None
            if nm[0] != letter and self.r.random() < 0.5:
                letter = nm[0]
                s.add("Text", letter, lst, h=32)
            row = s.row(lst, h=96)
            s.add("Text", self.initials(nm), row, h=72, w=72, advance=False)
            s.add("Text", text((typ, nm)) if typ else text(nm), row, x=128, h=40, advance=False)
            s.end_row(96)
        return s

    def contact_detail(self) -> Screen:
        s = Screen("train.contacts")
        nm = self.name()
        self.header(s, text(("NAME", nm)))
        for lab, val in [("Mobile", ("PHONE", self.phone())), ("Email", ("EMAIL", self.email())),
                         ("Address", ("ADDRESS", self.address())), ("Birthday", ("DATE", self.date())),
                         ("Company", ("ORG", self.org())), ("Notes", None)]:
            if self.r.random() < 0.3:
                continue
            row = s.row(0, flags=["clickable"], h=100)
            s.add("Text", lab, row, h=32, advance=False)
            s.y += 36
            s.add("Text", text(val) if val else self.message(), row, h=40, advance=False)
            s.y -= 36
            s.end_row(100)
        for b in self.r.sample(["Call", "Message", "Video call", "Share contact", "Edit", "Block"], 3):
            s.add("Button", b, flags=["clickable"], w=200, advance=False, x=32 + 220 * (len(s.nodes) % 3))
        s.y += 80
        return s

    def transactions(self) -> Screen:
        s = Screen("train.bank")
        self.header(s, self.r.choice(["Account", "History", "Konto", "Umsätze", "Historia"]))
        s.add("Text", self.r.choice(["Balance", "Kontostand", "Saldo"]), h=32)
        s.add("Text", text(("AMOUNT", self.amount())), h=56)
        if self.r.random() < 0.5:
            s.add("Text", text(("IBAN", self.iban())), h=32)
        lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
        for _ in range(self.r.randint(3, 8)):
            row = s.row(lst, h=110)
            k = self.r.random()
            who = text(("ORG", self.org())) if k < 0.5 else text(("NAME", self.name())) if k < 0.8 else text(self.ref())
            s.add("Text", who, row, h=40, w=420, advance=False)
            s.add("Text", text(("AMOUNT", self.r.choice(["-", "+", ""]) + self.amount())), row, x=480, w=200,
                  h=40, advance=False)
            s.y += 44
            sub = text(self.ref()) if self.r.random() < 0.6 else text(("DATE", self.date()))
            s.add("Text", sub, row, h=32, w=420, advance=False)
            s.y -= 44
            s.end_row(110)
        return s

    def transfer_form(self) -> Screen:
        s = Screen("train.bank")
        self.header(s, self.r.choice(["Transfer", "New transfer", "Überweisung", "Przelew"]))
        fields = [
            (["Recipient", "Payee", "Name", "Empfänger", "Odbiorca"], lambda: text(("NAME", self.name())) if self.r.random() < 0.8 else text(("ORG", self.org()))),
            (["IBAN", "Account number", "Kontonummer", "Numer konta"], lambda: text(("IBAN", self.iban()))),
            (["Amount", "Betrag", "Kwota"], lambda: text(("AMOUNT", self.amount()))),
            (["Reference", "Verwendungszweck", "Tytuł"], lambda: text(self.ref()) if self.r.random() < 0.7 else text(self.ref(), " ", ("NAME", self.given()))),
        ]
        for labels, val in fields:
            lab = self.r.choice(labels)
            s.add("Text", lab, h=32)
            filled = self.r.random() < 0.75
            s.add("TextInput", val() if filled else "", flags=["clickable", "editable"], hint="" if filled else lab, h=64)
        s.add("Button", self.r.choice(["Continue", "Review", "Weiter", "Dalej"]), flags=["clickable"])
        return s

    def transfer_review(self) -> Screen:
        s = Screen("train.bank")
        self.header(s, self.r.choice(["Review", "Confirm transfer", "Bestätigen", "Potwierdź"]))
        nm, a = self.name(), self.amount()
        if self.lang == "de":
            s.add("Text", text("Sie senden ", ("AMOUNT", a), " an ", ("NAME", nm)), h=64)
        elif self.lang == "pl":
            s.add("Text", text("Wysyłasz ", ("AMOUNT", a), " do ", ("NAME", nm)), h=64)
        else:
            s.add("Text", text("You are sending ", ("AMOUNT", a), " to ", ("NAME", nm)), h=64)
        for lab, val in [("To", ("NAME", nm)), ("IBAN", ("IBAN", self.iban())), ("Reference", None),
                         ("Date", ("DATE", self.date()))]:
            s.add("Text", lab, h=32, w=200, advance=False)
            s.add("Text", text(val) if val else text(self.ref()), x=260, h=32)
        s.add("Button", self.r.choice(["Pay now", "Confirm", "Jetzt bezahlen", "Zapłać"]), flags=["clickable"])
        s.add("Button", self.r.choice(["Cancel", "Abbrechen", "Anuluj"]), flags=["clickable"])
        return s

    def settings(self) -> Screen:
        s = Screen("train.settings")
        self.header(s, self.r.choice(["Settings", "Einstellungen", "Ustawienia"]), back=self.r.random() < 0.5)
        lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
        for _ in range(self.r.randint(4, 9)):
            row = s.row(lst, h=96)
            s.add("Text", self.chrome(), row, h=40, advance=False)
            r = self.r.random()
            if r < 0.25:
                s.y += 44
                v = self.r.choice([text(self.r.choice(L.CITIES)), text("On"), text("Off"), text("Automatic"),
                                   text("After 10 minutes"), text(f"{self.r.randint(10, 99)}%"),
                                   text(self.r.choice(["English", "Deutsch", "Polski"]))])
                s.add("Text", v, row, h=32, advance=False)
                s.y -= 44
            elif r < 0.4:
                s.add("Toggle", "", row, flags=["clickable", "checkable"] + (["checked"] if self.r.random() < 0.5 else []),
                      x=600, w=80, h=40, advance=False)
            s.end_row(96)
        return s

    def about_device(self) -> Screen:
        s = Screen("train.settings")
        self.header(s, self.r.choice(["About phone", "Über das Telefon", "O telefonie"]))
        g = self.given()
        dev = self.r.choice([text(("NAME", g), "'s phone"), text(("NAME", g), "’s Phone"), text("Telefon von ", ("NAME", g)),
                             text("My phone"), text("Oniro device")])
        for lab, val in [("Device name", dev), ("Model", text("Emulator x86")), ("Version", text("5.0.0")),
                         ("Storage", text(f"{self.r.randint(2, 60)} GB used")), ("Owner", text(("NAME", self.name())))]:
            row = s.row(0, h=96)
            s.add("Text", lab, row, h=40, advance=False)
            s.y += 44
            s.add("Text", val, row, h=32, advance=False)
            s.y -= 44
            s.end_row(96)
        return s

    def notes_list(self) -> Screen:
        s = Screen("train.notes")
        self.header(s, self.r.choice(["Notes", "Notizen", "Notatki"]), back=False)
        lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
        for _ in range(self.r.randint(2, 6)):
            row = s.row(lst, h=120)
            k = self.r.random()
            title = (text("Call ", ("NAME", self.given())) if k < 0.2 else text("Gift for ", ("NAME", self.given())) if k < 0.3
                     else text(("SENSITIVE", self.sensitive().capitalize())) if k < 0.4
                     else text(self.r.choice(["Shopping list", "Ideas", "Recipes", "To do", "Books to read",
                                              "Einkaufsliste", "Lista zakupów", "Packing list", "Meeting notes"])))
            s.add("Text", title, row, h=40, advance=False)
            s.y += 44
            s.add("Text", text(("DATE", self.date())), row, h=28, w=160, advance=False)
            s.add("Text", self.preview(), row, x=200, h=28, advance=False)
            s.y -= 44
            s.end_row(120)
        s.add("Button", "+", flags=["clickable"], w=96)
        return s

    def note_detail(self) -> Screen:
        s = Screen("train.notes")
        self.header(s, text(self.r.choice(["Note", "Meeting notes", "To do", "Notiz"])))
        s.add("Text", text(("DATE", self.date()), " ", ("DATE", self.time())), h=28)
        body = Text()
        for i in range(self.r.randint(1, 3)):
            m = self.message()
            off = len(body.s) + (1 if i else 0)
            body.s += ("\n" if i else "") + m.s
            body.spans += [(a + off, b + off, t) for a, b, t in m.spans]
        s.add("TextArea", body, flags=["clickable", "editable"], h=400)
        return s

    def notifications(self) -> Screen:
        s = Screen("train.systemui")
        s.add("Text", text(("DATE", self.time())), h=40)
        for _ in range(self.r.randint(2, 5)):
            row = s.row(0, h=130)
            app = self.r.choice(["Messages", "Mail", "Bank", "Calendar", "Nachrichten", "Wiadomości"])
            s.add("Text", app, row, h=28, advance=False)
            s.y += 32
            k = self.r.random()
            ttl = (text("New message from ", ("NAME", self.name())) if k < 0.4 else text(("NAME", self.name())) if k < 0.6
                   else text("Payment received") if k < 0.8 else text(("ORG", self.org())))
            s.add("Text", ttl, row, h=36, advance=False)
            s.y += 40
            s.add("Text", self.preview(), row, h=36, advance=False)
            s.y -= 72
            s.end_row(130)
        s.add("Button", self.r.choice(["Clear all", "Alle löschen", "Wyczyść"]), flags=["clickable"])
        return s

    def inbox(self) -> Screen:
        s = Screen("train.mail")
        self.header(s, self.r.choice(["Inbox", "Posteingang", "Odebrane"]), back=False)
        lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
        for _ in range(self.r.randint(3, 7)):
            row = s.row(lst, h=130)
            sender = text(("NAME", self.name())) if self.r.random() < 0.6 else text(("ORG", self.org()))
            s.add("Text", sender, row, h=36, w=460, advance=False)
            s.add("Text", text(("DATE", self.date())), row, x=520, w=160, h=28, advance=False)
            s.y += 40
            subj = self.r.choice([text("Invoice ", ("ID", self.code())), text("Your order has shipped"),
                                  text("Meeting tomorrow"), text("Re: ", ("NAME", self.given()), "'s party"),
                                  text("Newsletter"), text("Password reset"), text("Your booking ", ("ID", self.code()))])
            s.add("Text", subj, row, h=32, advance=False)
            s.y += 36
            s.add("Text", self.preview(), row, h=32, advance=False)
            s.y -= 76
            s.end_row(130)
        return s

    def calendar(self) -> Screen:
        s = Screen("train.calendar")
        self.header(s, text(("DATE", self.date())), back=False)
        for _ in range(self.r.randint(2, 5)):
            row = s.row(0, h=100)
            s.add("Text", text(("DATE", self.time())), row, h=32, w=120, advance=False)
            k = self.r.random()
            ev = (text("Lunch with ", ("NAME", self.given())) if k < 0.25 else text("Meeting with ", ("NAME", self.name())) if k < 0.4
                  else text(("SENSITIVE", self.sensitive().capitalize())) if k < 0.5
                  else text(self.r.choice(["Team standup", "Gym", "Dentist", "Flight", "Yoga", "Dinner", "Call",
                                           "Haircut", "Training", "Zahnarzt", "Spotkanie"])))
            s.add("Text", ev, row, x=160, h=36, advance=False)
            if self.r.random() < 0.3:
                s.y += 40
                s.add("Text", text(("ADDRESS", self.address())) if self.r.random() < 0.5 else text(self.r.choice(L.CITIES)),
                      row, x=160, h=28, advance=False)
                s.y -= 40
            s.end_row(100)
        return s

    def files(self) -> Screen:
        s = Screen("train.files")
        self.header(s, self.r.choice(["Files", "Downloads", "Documents", "Dateien", "Pliki"]))
        for _ in range(self.r.randint(3, 7)):
            row = s.row(0, h=96)
            k = self.r.random()
            g = self.given()
            fname = (text(("NAME", g), "_CV.pdf") if k < 0.15 else text("Photos of ", ("NAME", g)) if k < 0.25
                     else text(("NAME", g), "'s birthday") if k < 0.35
                     else text(self.r.choice(["IMG_", "Screenshot_", "VID_", "Scan_"]) + str(self.r.randint(1000, 99999)) + self.r.choice([".jpg", ".png", ".mp4", ".pdf"]))
                     if k < 0.6 else text(self.decoy()) if k < 0.7 else text(self.r.choice(["Invoices", "Holiday", "Work", "Music", "Backup", "Recipes",
                                                         "Rechnungen", "Urlaub", "Dokumenty"])))
            s.add("Text", fname, row, h=36, advance=False)
            s.y += 40
            s.add("Text", text(("DATE", self.date())), row, h=28, w=200, advance=False)
            s.add("Text", f"{self.r.randint(1, 900)} KB", row, x=260, h=28, w=160, advance=False)
            s.y -= 40
            s.end_row(96)
        return s

    def dialog(self) -> Screen:
        s = Screen("train.dialog")
        s.y = 500
        title = self.r.choice(["Delete this message?", "Allow access to contacts?", "Discard draft?",
                               "Update available", "Sign out?", "Nachricht löschen?", "Usunąć wiadomość?"])
        s.add("Text", title, h=48)
        if self.r.random() < 0.5:
            s.add("Text", text("This will remove the chat with ", ("NAME", self.name()), "."), h=64)
        else:
            s.add("Text", self.r.choice(["This cannot be undone.", "The app needs this to show your contacts.",
                                         "A new version is ready to install."]), h=64)
        s.add("Button", self.r.choice(["Cancel", "Abbrechen", "Anuluj", "Not now"]), flags=["clickable"], w=300, advance=False)
        s.add("Button", self.r.choice(["Delete", "Allow", "OK", "Löschen", "Usuń", "Install"]), flags=["clickable"], x=380, w=300)
        return s

    def launcher(self) -> Screen:
        s = Screen("train.launcher")
        s.add("Text", text(("DATE", self.time())), h=40)
        grid = s.add("Grid", "", h=0, advance=False)
        for i, app in enumerate(self.r.sample(L.APP_NAMES + L.CHROME["en"][20:40], self.r.randint(8, 16))):
            app = self.decoy() if self.r.random() < 0.25 else app
            s.add("Button", app, grid, flags=["clickable"], x=32 + (i % 4) * 170, w=160, h=150, advance=(i % 4 == 3))
        return s

    def app_store(self) -> Screen:
        s = Screen("train.store")
        self.header(s, self.r.choice(["Top charts", "Recommended", "App Store", "Empfohlen"]), back=False)
        for _ in range(self.r.randint(3, 6)):
            row = s.row(0, h=120)
            s.add("Text", self.decoy() if self.r.random() < 0.3 else self.r.choice(L.APP_NAMES), row, h=36, advance=False)
            s.y += 40
            dev = text(self.r.choice(["Tools", "Games", "Productivity", "Music",
                                                                          "Photography", "Finance", "Education"]))
            s.add("Text", dev, row, h=28, w=300, advance=False)
            s.add("Button", self.r.choice(["Install", "Open", "Get", "Installieren"]), row, flags=["clickable"], x=520, w=160,
                  h=48, advance=False)
            s.y -= 40
            s.end_row(120)
        return s

    def call_log(self) -> Screen:
        s = Screen("train.dialer")
        self.header(s, self.r.choice(["Recents", "Calls", "Anrufe", "Połączenia"]), back=False)
        for _ in range(self.r.randint(3, 8)):
            row = s.row(0, h=100)
            k = self.r.random()
            who = text(("NAME", self.name())) if k < 0.55 else text(("PHONE", self.phone())) if k < 0.8 else text(self.rel())
            s.add("Text", who, row, h=36, w=440, advance=False)
            s.add("Text", text(("DATE", self.time())), row, x=520, w=160, h=28, advance=False)
            s.y += 40
            s.add("Text", self.r.choice(["Missed call", "Outgoing", "Incoming", "Mobile", "Verpasst", "Nieodebrane"]), row,
                  h=28, advance=False)
            s.y -= 40
            s.end_row(100)
        return s

    def profile(self) -> Screen:
        s = Screen("train.account")
        self.header(s, self.r.choice(["Profile", "Account", "Konto", "Profil"]))
        nm = self.name()
        s.add("Text", self.initials(nm), h=120, w=120)
        s.add("Text", text(("NAME", nm)), h=48)
        s.add("Text", self.r.choice([text("Signed in as ", ("EMAIL", self.email())), text(("EMAIL", self.email())),
                                     text("Member since ", ("DATE", self.date()))]), h=32)
        for b in self.r.sample(L.CHROME[self.lang], 4):
            s.add("Button", b, flags=["clickable"], h=56)
        return s

    def order(self) -> Screen:
        s = Screen("train.shop")
        self.header(s, text("Order ", ("ID", self.code())))
        s.add("Text", self.r.choice(["Out for delivery", "Delivered", "Shipped", "Zugestellt"]), h=40)
        for _ in range(self.r.randint(1, 3)):
            s.add("Text", self.decoy() if self.r.random() < 0.5 else self.r.choice(["Coffee beans", "Phone case",
                  "Running shoes", "Desk lamp", "Notebook", "Tea set", "Headphones"]), h=32, w=440, advance=False)
            s.add("Text", text(("AMOUNT", self.amount())), x=500, w=180, h=32)
        s.add("Text", "Delivery address", h=32)
        s.add("Text", text(("NAME", self.name())), h=32)
        s.add("Text", text(("ADDRESS", self.address())), h=32)
        s.add("Text", text("Courier: ", ("NAME", self.given())), h=32)
        s.add("Text", text("Total ", ("AMOUNT", self.amount())), h=32)
        s.add("Button", self.r.choice(["Track", "Contact seller", "Help"]), flags=["clickable"])
        return s

    TEMPLATES = ["chat_list", "chat_thread", "contacts_list", "contact_detail", "transactions", "transfer_form",
                 "transfer_review", "settings", "about_device", "notes_list", "note_detail", "notifications",
                 "inbox", "calendar", "files", "dialog", "launcher", "app_store", "call_log", "profile", "order"]

    def ok(self, nodes: list[dict]) -> bool:
        """No blocked test or pairs value anywhere on the screen, also across pieces ("Mrs " + "Price")."""
        return not any(self.screen_block.search(n["text"]) or self.screen_block.search(n["hint"]) for n in nodes)

    def screen(self, i: int) -> dict:
        for _ in range(50):
            rec = self._screen(i)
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
        s: Screen = getattr(self, name)()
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
    ap.add_argument("--only", default="", help="comma-separated templates to use (held-out-layout experiments)")
    ap.add_argument("--exclude", default="", help="comma-separated templates to leave out")
    ap.add_argument("--pair-rate", type=float, default=0.25,
                    help="share of steps that emit a same-string pair (screens A and B, pairs.py) instead of one screen")
    a = ap.parse_args()
    pools = make_pools(a.split_seed)
    templates = [t for t in (a.only.split(",") if a.only else Gen.TEMPLATES) if t not in a.exclude.split(",")]
    g = Gen(a.seed, pools, a.allow_unseen, templates)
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
