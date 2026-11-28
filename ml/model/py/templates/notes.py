"""Generator v1 templates, family `notes` (moved from gen.py). Synthetic data only."""

import lexicon as L
from gen import Gen, Screen, Text, text
from templates import template


@template("notes_list")
def notes_list(g: Gen) -> Screen:
    s = Screen("train.notes")
    g.header(s, g.r.choice(["Notes", "Notizen", "Notatki"]), back=False)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(2, 6)):
        row = s.row(lst, h=120)
        k = g.r.random()
        title = (text("Call ", ("NAME", g.given())) if k < 0.2 else text("Gift for ", ("NAME", g.given())) if k < 0.3
                 else text(("SENSITIVE", g.sensitive().capitalize())) if k < 0.4
                 else text(g.pick(["Shopping list", "Ideas", "Recipes", "To do", "Books to read",
                                          "Einkaufsliste", "Lista zakupów", "Packing list", "Meeting notes"])))
        s.add("Text", title, row, h=40, advance=False)
        s.y += 44
        s.add("Text", text(("DATE", g.date())), row, h=28, w=160, advance=False)
        s.add("Text", g.preview(), row, x=200, h=28, advance=False)
        s.y -= 44
        s.end_row(120)
    s.add("Button", "+", flags=["clickable"], w=96)
    return s


@template("note_detail")
def note_detail(g: Gen) -> Screen:
    s = Screen("train.notes")
    g.header(s, text(g.r.choice(["Note", "Meeting notes", "To do", "Notiz"])))
    s.add("Text", text(("DATE", g.date()), " ", ("DATE", g.time())), h=28)
    body = Text()
    for i in range(g.r.randint(1, 3)):
        m = g.message()
        off = len(body.s) + (1 if i else 0)
        body.s += ("\n" if i else "") + m.s
        body.spans += [(a + off, b + off, t) for a, b, t in m.spans]
    s.add("TextArea", body, flags=["clickable", "editable"], h=400)
    return s


@template("calendar")
def calendar(g: Gen) -> Screen:
    s = Screen("train.calendar")
    g.header(s, text(("DATE", g.date())), back=False)
    for _ in range(g.r.randint(2, 5)):
        row = s.row(0, h=100)
        s.add("Text", text(("DATE", g.time())), row, h=32, w=120, advance=False)
        k = g.r.random()
        ev = (text("Lunch with ", ("NAME", g.given())) if k < 0.25 else text("Meeting with ", ("NAME", g.name())) if k < 0.4
              else text(("SENSITIVE", g.sensitive().capitalize())) if k < 0.5
              else text(g.pick(["Team standup", "Gym", "Dentist", "Flight", "Yoga", "Dinner", "Call",
                                       "Haircut", "Training", "Zahnarzt", "Spotkanie"])))
        s.add("Text", ev, row, x=160, h=36, advance=False)
        if g.r.random() < 0.3:
            s.y += 40
            s.add("Text", text(("ADDRESS", g.address())) if g.r.random() < 0.5 else text(g.r.choice(L.CITIES)),
                  row, x=160, h=28, advance=False)
            s.y -= 40
        s.end_row(100)
    return s
