"""Generator v1 templates, family `apps` (moved from gen.py). Synthetic data only."""

import lexicon as L
from gen import Gen, Screen, text
from templates import template


@template("launcher")
def launcher(g: Gen) -> Screen:
    s = Screen("train.launcher")
    s.add("Text", g.time(), h=40)  # the phone's clock
    grid = s.add("Grid", "", h=0, advance=False)
    for i, app in enumerate(g.r.sample(L.APP_NAMES + L.CHROME["en"][20:40], g.r.randint(8, 16))):
        app = g.decoy() if g.r.random() < 0.25 else g.pick([app])
        s.add("Button", app, grid, flags=["clickable"], x=32 + (i % 4) * 170, w=160, h=150, advance=(i % 4 == 3))
    return s


@template("app_store")
def app_store(g: Gen) -> Screen:
    s = Screen("train.store")
    g.header(s, g.r.choice(["Top charts", "Recommended", "App Store", "Empfohlen"]), back=False)
    for _ in range(g.r.randint(3, 6)):
        row = s.row(0, h=120)
        s.add("Text", g.decoy() if g.r.random() < 0.3 else g.pick(L.APP_NAMES), row, h=36, advance=False)
        s.y += 40
        dev = text(g.pick(["Tools", "Games", "Productivity", "Music",
                                                                      "Photography", "Finance", "Education"]))
        s.add("Text", dev, row, h=28, w=300, advance=False)
        s.add("Button", g.r.choice(["Install", "Open", "Get", "Installieren"]), row, flags=["clickable"], x=520, w=160,
              h=48, advance=False)
        s.y -= 40
        s.end_row(120)
    return s


@template("files")
def files(g: Gen) -> Screen:
    s = Screen("train.files")
    g.header(s, g.r.choice(["Files", "Downloads", "Documents", "Dateien", "Pliki"]))
    for _ in range(g.r.randint(3, 7)):
        row = s.row(0, h=96)
        k = g.r.random()
        gv = g.given()
        fname = (text(("NAME", gv), "_CV.pdf") if k < 0.15 else text("Photos of ", ("NAME", gv)) if k < 0.25
                 else text(("NAME", gv), "'s birthday") if k < 0.35
                 else text(g.r.choice(["IMG_", "Screenshot_", "VID_", "Scan_"]) + str(g.r.randint(1000, 99999)) + g.r.choice([".jpg", ".png", ".mp4", ".pdf"]))
                 if k < 0.6 else text(g.decoy()) if k < 0.7 else text(g.pick(["Invoices", "Holiday", "Work", "Music", "Backup", "Recipes",
                                                     "Rechnungen", "Urlaub", "Dokumenty"])))
        s.add("Text", fname, row, h=36, advance=False)
        s.y += 40
        s.add("Text", text(("DATE", g.date())), row, h=28, w=200, advance=False)
        s.add("Text", f"{g.r.randint(1, 900)} KB", row, x=260, h=28, w=160, advance=False)
        s.y -= 40
        s.end_row(96)
    return s
