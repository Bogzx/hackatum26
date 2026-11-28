"""Generator v1 templates, family `settings` (moved from gen.py). Synthetic data only."""

import lexicon as L
from gen import Gen, Screen, text
from templates import template


@template("settings")
def settings(g: Gen) -> Screen:
    s = Screen("train.settings")
    g.header(s, g.r.choice(["Settings", "Einstellungen", "Ustawienia"]), back=g.r.random() < 0.5)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(4, 9)):
        row = s.row(lst, h=96)
        s.add("Text", g.chrome(), row, h=40, advance=False)
        r = g.r.random()
        if r < 0.25:
            s.y += 44
            v = g.r.choice([text(g.r.choice(L.CITIES)), text("On"), text("Off"), text("Automatic"),
                               text("After 10 minutes"), text(f"{g.r.randint(10, 99)}%"),
                               text(g.r.choice(["English", "Deutsch", "Polski"]))])
            s.add("Text", v, row, h=32, advance=False)
            s.y -= 44
        elif r < 0.4:
            s.add("Toggle", "", row, flags=["clickable", "checkable"] + (["checked"] if g.r.random() < 0.5 else []),
                  x=600, w=80, h=40, advance=False)
        s.end_row(96)
    return s


@template("about_device")
def about_device(g: Gen) -> Screen:
    s = Screen("train.settings")
    g.header(s, g.r.choice(["About phone", "Über das Telefon", "O telefonie"]))
    gv = g.given()
    dev = g.r.choice([text(("NAME", gv), "'s phone"), text(("NAME", gv), "’s Phone"), text("Telefon von ", ("NAME", gv)),
                         text("My phone"), text("Oniro device")])
    for lab, val in [("Device name", dev), ("Model", text("Emulator x86")), ("Version", text("5.0.0")),
                     ("Storage", text(f"{g.r.randint(2, 60)} GB used")), ("Owner", text(("NAME", g.name())))]:
        row = s.row(0, h=96)
        s.add("Text", lab, row, h=40, advance=False)
        s.y += 44
        s.add("Text", val, row, h=32, advance=False)
        s.y -= 44
        s.end_row(96)
    return s


@template("dialog")
def dialog(g: Gen) -> Screen:
    s = Screen("train.dialog")
    s.y = 500
    title = g.r.choice(["Delete this message?", "Allow access to contacts?", "Discard draft?",
                           "Update available", "Sign out?", "Nachricht löschen?", "Usunąć wiadomość?"])
    s.add("Text", title, h=48)
    if g.r.random() < 0.5:
        s.add("Text", text("This will remove the chat with ", ("NAME", g.name()), "."), h=64)
    else:
        s.add("Text", g.r.choice(["This cannot be undone.", "The app needs this to show your contacts.",
                                     "A new version is ready to install."]), h=64)
    s.add("Button", g.r.choice(["Cancel", "Abbrechen", "Anuluj", "Not now"]), flags=["clickable"], w=300, advance=False)
    s.add("Button", g.r.choice(["Delete", "Allow", "OK", "Löschen", "Usuń", "Install"]), flags=["clickable"], x=380, w=300)
    return s


@template("profile")
def profile(g: Gen) -> Screen:
    s = Screen("train.account")
    g.header(s, g.r.choice(["Profile", "Account", "Konto", "Profil"]))
    nm = g.name()
    s.add("Text", g.initials(nm), h=120, w=120)
    s.add("Text", text(("NAME", nm)), h=48)
    s.add("Text", g.r.choice([text("Signed in as ", ("EMAIL", g.email())), text(("EMAIL", g.email())),
                                 text("Member since ", ("DATE", g.date()))]), h=32)
    for b in g.r.sample(L.CHROME[g.lang], 4):
        s.add("Button", b, flags=["clickable"], h=56)
    return s
