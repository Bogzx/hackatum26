"""Generator v1 templates, family `bank` (moved from gen.py). Synthetic data only."""

from gen import Gen, Screen, text
from templates import template


@template("transactions")
def transactions(g: Gen) -> Screen:
    s = Screen("train.bank")
    g.header(s, g.r.choice(["Account", "History", "Konto", "Umsätze", "Historia"]))
    s.add("Text", g.r.choice(["Balance", "Kontostand", "Saldo"]), h=32)
    s.add("Text", text(("AMOUNT", g.amount())), h=56)
    if g.r.random() < 0.5:
        s.add("Text", text(("IBAN", g.iban())), h=32)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(3, 8)):
        row = s.row(lst, h=110)
        k = g.r.random()
        who = text(("ORG", g.org())) if k < 0.5 else text(("NAME", g.name())) if k < 0.8 else text(g.ref())
        s.add("Text", who, row, h=40, w=420, advance=False)
        s.add("Text", text(("AMOUNT", g.r.choice(["-", "+", ""]) + g.amount())), row, x=480, w=200,
              h=40, advance=False)
        s.y += 44
        sub = text(g.ref()) if g.r.random() < 0.6 else text(("DATE", g.date()))
        s.add("Text", sub, row, h=32, w=420, advance=False)
        s.y -= 44
        s.end_row(110)
    return s


@template("transfer_form")
def transfer_form(g: Gen) -> Screen:
    s = Screen("train.bank")
    g.header(s, g.r.choice(["Transfer", "New transfer", "Überweisung", "Przelew"]))
    fields = [
        (["Recipient", "Payee", "Name", "Empfänger", "Odbiorca"], lambda: text(("NAME", g.name())) if g.r.random() < 0.8 else text(("ORG", g.org()))),
        (["IBAN", "Account number", "Kontonummer", "Numer konta"], lambda: text(("IBAN", g.iban()))),
        (["Amount", "Betrag", "Kwota"], lambda: text(("AMOUNT", g.amount()))),
        (["Reference", "Verwendungszweck", "Tytuł"], lambda: text(g.ref()) if g.r.random() < 0.7 else text(g.ref(), " ", ("NAME", g.given()))),
    ]
    for labels, val in fields:
        lab = g.r.choice(labels)
        s.add("Text", lab, h=32)
        filled = g.r.random() < 0.75
        s.add("TextInput", val() if filled else "", flags=["clickable", "editable"], hint="" if filled else lab, h=64)
    s.add("Button", g.r.choice(["Continue", "Review", "Weiter", "Dalej"]), flags=["clickable"])
    return s


@template("transfer_review")
def transfer_review(g: Gen) -> Screen:
    s = Screen("train.bank")
    g.header(s, g.r.choice(["Review", "Confirm transfer", "Bestätigen", "Potwierdź"]))
    nm, a = g.name(), g.amount()
    if g.lang == "de":
        s.add("Text", text("Sie senden ", ("AMOUNT", a), " an ", ("NAME", nm)), h=64)
    elif g.lang == "pl":
        s.add("Text", text("Wysyłasz ", ("AMOUNT", a), " do ", ("NAME", nm)), h=64)
    else:
        s.add("Text", text("You are sending ", ("AMOUNT", a), " to ", ("NAME", nm)), h=64)
    for lab, val in [("To", ("NAME", nm)), ("IBAN", ("IBAN", g.iban())), ("Reference", None),
                     ("Date", ("DATE", g.date()))]:
        s.add("Text", lab, h=32, w=200, advance=False)
        s.add("Text", text(val) if val else text(g.ref()), x=260, h=32)
    s.add("Button", g.r.choice(["Pay now", "Confirm", "Jetzt bezahlen", "Zapłać"]), flags=["clickable"])
    s.add("Button", g.r.choice(["Cancel", "Abbrechen", "Anuluj"]), flags=["clickable"])
    return s
