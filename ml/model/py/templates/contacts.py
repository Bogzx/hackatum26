"""Generator v1 templates, family `contacts` (moved from gen.py). Synthetic data only."""

import lexicon as L
from gen import Gen, Screen, text
from templates import template


@template("contacts_list")
def contacts_list(g: Gen) -> Screen:
    s = Screen("train.contacts")
    g.header(s, g.r.choice(["Contacts", "Kontakte", "Kontakty"]), back=False)
    s.add("Search", "", flags=["clickable", "editable"], hint=g.r.choice(["Search contacts", "Suchen", "Szukaj"]))
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    letter = None
    for _ in range(g.r.randint(4, 9)):
        nm = g.name() if g.r.random() < 0.8 else g.rel()
        typ = "NAME" if nm not in L.RELATIONS[g.lang] else None
        if nm[0] != letter and g.r.random() < 0.5:
            letter = nm[0]
            s.add("Text", letter, lst, h=32)
        row = s.row(lst, h=96)
        s.add("Text", g.initials(nm), row, h=72, w=72, advance=False)
        s.add("Text", text((typ, nm)) if typ else text(nm), row, x=128, h=40, advance=False)
        s.end_row(96)
    return s


@template("contact_detail")
def contact_detail(g: Gen) -> Screen:
    s = Screen("train.contacts")
    nm = g.name()
    g.header(s, text(("NAME", nm)))
    for lab, val in [("Mobile", ("PHONE", g.phone())), ("Email", ("EMAIL", g.email())),
                     ("Address", ("ADDRESS", g.address())), ("Birthday", ("DATE", g.date())),
                     ("Company", ("ORG", g.org())), ("Notes", None)]:
        if g.r.random() < 0.3:
            continue
        row = s.row(0, flags=["clickable"], h=100)
        s.add("Text", lab, row, h=32, advance=False)
        s.y += 36
        s.add("Text", text(val) if val else g.message(), row, h=40, advance=False)
        s.y -= 36
        s.end_row(100)
    for b in g.r.sample(["Call", "Message", "Video call", "Share contact", "Edit", "Block"], 3):
        s.add("Button", b, flags=["clickable"], w=200, advance=False, x=32 + 220 * (len(s.nodes) % 3))
    s.y += 80
    return s


@template("call_log")
def call_log(g: Gen) -> Screen:
    s = Screen("train.dialer")
    g.header(s, g.r.choice(["Recents", "Calls", "Anrufe", "Połączenia"]), back=False)
    for _ in range(g.r.randint(3, 8)):
        row = s.row(0, h=100)
        k = g.r.random()
        who = text(("NAME", g.name())) if k < 0.55 else text(("PHONE", g.phone())) if k < 0.8 else text(g.rel())
        s.add("Text", who, row, h=36, w=440, advance=False)
        s.add("Text", text(("DATE", g.time())), row, x=520, w=160, h=28, advance=False)
        s.y += 40
        s.add("Text", g.pick(["Missed call", "Outgoing", "Incoming", "Mobile", "Verpasst", "Nieodebrane"]), row,
              h=28, advance=False)
        s.y -= 40
        s.end_row(100)
    return s
