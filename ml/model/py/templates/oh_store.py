"""The stock Oniro app store: discover home, search with the soft keyboard, app lists, categories, app detail,
ratings and reviews, the library with updates, the account page, the review form and the offline and dialog states.

The layouts follow the stock store (Navigation containers, a bottom tab bar with badge nodes, app rows with an
icon, developer, "category · size" and an action button, the status bar clock). Most of such a screen is public:
app names, developers (a person's name or a handle too), categories, sizes in KB and MB, versions, "Tester" and
"CI" chrome. The user's own data is labelled: the account's name, email, phone, address and device names,
reviewers and what they write about people, and the name the user posts a review under. The same string is a
labelled NAME as a reviewer or account owner and unlabelled as a developer or app.

Synthetic data only.
"""

from __future__ import annotations

from gen import Gen, Screen, Text, text
from templates import chrome, template
from templates.german import possessive

APP = "train.store"
CLICK = ["clickable"]
FIELD = ["clickable", "editable"]
SCROLL = ["scrollable"]


def L(g: Gen, en: str, de: str, pl: str) -> str:
    return {"en": en, "de": de, "pl": pl}[g.lang]


def words(g: Gen, en: str, de: str, pl: str) -> list[str]:
    """The `|`-separated options of the screen's language."""
    return L(g, en, de, pl).split("|")


def one(g: Gen, en: str, de: str, pl: str) -> str:
    return g.r.choice(words(g, en, de, pl))


def categories(g: Gen) -> list[str]:
    return words(
        g,
        "Utility|Essential Apps|Casual Game|Official Example|System Tool|Weather|Browser|Game|Health|Video|"
        "App Center|Music|Reading|Education|Productivity|Social|Photography|Finance|Developer Tools|Tester|"
        "Puzzle|Maps|Office|Security",
        "Dienstprogramm|Wichtige Apps|Gelegenheitsspiel|Offizielles Beispiel|Systemtool|Wetter|Browser|Spiel|"
        "Gesundheit|Video|App-Center|Musik|Lesen|Bildung|Produktivität|Soziales|Fotografie|Finanzen|"
        "Entwicklertools|Tester|Puzzle|Karten|Büro|Sicherheit",
        "Narzędzia|Niezbędne aplikacje|Gra zręcznościowa|Oficjalny przykład|Narzędzie systemowe|Pogoda|"
        "Przeglądarka|Gra|Zdrowie|Wideo|Centrum aplikacji|Muzyka|Czytanie|Edukacja|Produktywność|Społeczność|"
        "Fotografia|Finanse|Dla programistów|Tester|Łamigłówki|Mapy|Biuro|Bezpieczeństwo")


def size(g: Gen) -> str:
    if g.r.random() < 0.6:
        return f"{g.r.randint(40, 999)} KB"
    v = f"{g.r.randint(1, 180)}.{g.r.randint(0, 9)}"
    return (v if g.lang == "en" else v.replace(".", ",")) + " MB"


def version(g: Gen) -> str:
    v = f"{g.r.randint(0, 9)}.{g.r.randint(0, 20)}.{g.r.randint(0, 9)}"
    return v + g.r.choice(["", "", "", "-beta", " (CI)"])


def app_name(g: Gen) -> str:
    """A public app name: platform-style compounds, short acronyms, or built like a person or a firm."""
    k = g.r.random()
    if k < 0.25:
        stem = g.r.choice(["HW", "UI", "CI", "KB", "NFC", "USB", "API", "Sensor", "Camera", "Network", "Display"])
        return g.r.choice(["Oniro ", "Open ", "OH ", ""]) + stem + " " + g.r.choice(
            ["Tester", "Demo", "Monitor", "Kit", "Inspector", "Sample", "Tool", "Lab"])
    if k < 0.5:
        return g.r.choice(["Oniro ", "Open", "My", "Easy", "Pocket ", "Super "]) + g.r.choice(
            ["Browser", "Notes", "Clock", "Radio", "Reader", "Files", "Weather", "Chess", "Paint", "Terminal",
             "Scanner", "Player", "Gallery", "Calc", "Keyboard", "Compass"])
    if k < 0.65:
        return g.r.choice(["Sudoku", "Minesweeper", "Snake", "Mahjong", "Breakout", "Reversi", "2048", "Memory",
                           "Checkers", "Flashlight", "Metronome", "Stopwatch", "Dictionary", "Unit Converter"])
    if k < 0.75:
        return "".join(g.r.choice("BCDFGHKLMPRSTVX") for _ in range(g.r.randint(2, 4)))
    return g.decoy()


def developer(g: Gen) -> str:
    """A developer's public listing: a person, a firm, a foundation or a handle."""
    k = g.r.random()
    if k < 0.35:
        return g.name()
    if k < 0.5:
        return g.org()
    if k < 0.65:
        return g.r.choice(["Eclipse Oniro for OpenHarmony", "OpenHarmony SIG", "Oniro Project",
                           "Oniro App Store Team", "OpenHarmony Community", "Eclipse Foundation"])
    low = "".join(c for c in g.surname().lower() if c.isalpha())[:9] or "dev"
    return g.r.choice(["@" + low, low[:3] + "-" + low[3:] + "dev", low + str(g.r.randint(2, 99)), low + "-labs"])


def button(g: Gen) -> str:
    return one(g, "Get|Get|Open|Update|Installed|Install|Cancel", "Laden|Laden|Öffnen|Aktualisieren|Installiert|"
               "Installieren|Abbrechen", "Pobierz|Pobierz|Otwórz|Aktualizuj|Zainstalowano|Zainstaluj|Anuluj")


def status_bar(g: Gen, s: Screen) -> None:
    bar = s.add("WindowScene", "", h=0, advance=False)
    h, m = f"{g.r.randint(0, 23):02d}", f"{g.r.randint(0, 59):02d}"
    flex = s.add("Flex", f"{h}, :, {m}", bar, x=32, w=90, h=40, advance=False)
    for i, piece in enumerate((h, ":", m)):
        s.add("Text", piece, flex, x=32 + i * 30, w=28, h=36, advance=False)
    s.add("Text", str(g.r.randint(5, 100)), bar, x=612, w=60, h=32)


def page(g: Gen, title: str | Text = "", back: bool = True) -> tuple[Screen, int]:
    s = Screen(APP)
    nav = s.add("Navigation", "", h=0, advance=False)
    body = s.add("NavDestinationContent" if back else "NavBarContent", "", nav, h=0, advance=False)
    if back:
        b = s.add("Button", "", body, flags=CLICK, x=8, w=80, h=80, advance=False)
        s.add("SymbolGlyph", "", b, x=36, w=24, h=44, advance=False)
        if title:
            s.add("Text", title, body, x=96, w=600, h=48, advance=False)
        s.y += 88
    return s, body


def section(g: Gen, s: Screen, parent: int, title: str, more: bool) -> None:
    s.add("Text", title, parent, w=480, h=42, advance=not more)
    if more:
        row = s.add("Row", "", parent, flags=CLICK, x=560, w=130, h=46, advance=False)
        s.add("Text", one(g, "See all|More", "Alle ansehen|Mehr", "Zobacz wszystko|Więcej"), row, x=570, w=90, h=42)


def app_row(g: Gen, s: Screen, parent: int, name: str | Text = "", dev: str | Text = "", action: str = "",
            meta: str = "") -> None:
    row = s.row(parent, h=148)
    s.add("Image", "", row, x=32, w=112, h=112, advance=False)
    s.add("Text", name or app_name(g), row, x=168, w=320, h=38, advance=False)
    s.y += 44
    s.add("Text", dev or developer(g), row, x=168, w=330, h=30, advance=False)
    s.add("SymbolGlyph", "", row, x=506, w=24, h=26, advance=False)
    s.y += 36
    if not meta:
        meta = size(g) if g.r.random() < 0.35 else f"{g.r.choice(categories(g))}  ·  {size(g)}"
    s.add("Text", meta, row, x=168, w=320, h=28, advance=False)
    s.y -= 80
    s.add("Button", action or button(g), row, flags=CLICK, x=536, w=152, h=64, advance=False)
    s.end_row(148)


def tab_bar(g: Gen, s: Screen) -> None:
    bar = s.add("TabBar", "", h=0, advance=False)
    labels = words(g, "Discover|Apps|Games|Library", "Entdecken|Apps|Spiele|Bibliothek",
                   "Odkrywaj|Aplikacje|Gry|Biblioteka")
    selected = g.r.randrange(4)
    for i, lab in enumerate(labels):
        col = s.add("Column", "", bar, flags=CLICK + (["selected"] if i == selected else []), x=i * 180, w=180,
                    h=116, advance=False)
        badge = s.add("Badge", str(g.r.choice([0, 0, 0, 1, 2, 3])), col, x=i * 180 + 62, w=56, h=56, advance=False)
        s.add("SymbolGlyph", "", badge, x=i * 180 + 62, w=56, h=56, advance=False)
        s.y += 72
        s.add("Text", lab, col, x=i * 180 + 40, w=100, h=26, advance=False)
        s.y -= 72
    s.y += 124


def keyboard(g: Gen, s: Screen) -> None:
    board = s.add("Column", "", h=0, advance=False)
    for line in ("1q 2w 3e 4r 5t 6y 7u 8i 9o 0p", "~a !s @d #f %g 'h &j *k ?l", "Hz Ix ¯c _v :b ;n /m"):
        keys = line.split()
        row = s.add("Row", "", board, h=0, advance=False)
        for i, k in enumerate(keys):
            x = 8 + i * (704 // len(keys))
            s.add("Text", k[0], row, x=x, w=48, h=28, advance=False)
            s.y += 28
            s.add("Text", k[1], row, x=x, w=48, h=48, advance=False)
            s.y -= 28
        s.y += 84
    row = s.add("Row", "", board, h=0, advance=False)
    bottom = ["?123", ",", L(g, "space", "Leerzeichen", "spacja"), ".", L(g, "Search", "Suchen", "Szukaj")]
    for i, lab in enumerate(bottom):
        s.add("Text", lab, row, x=16 + i * 140, w=120, h=56, advance=False)
    s.y += 64


@template("oh_store_home")
def home(g: Gen) -> Screen:
    s, body = page(g, back=False)
    scroll = s.add("Scroll", "", body, flags=SCROLL, h=0, advance=False)
    s.add("Image", "", scroll, x=72, w=56, h=56, advance=False)
    s.add("Text", one(g, "Oniro App Store|App Store", "Oniro App Store|App Store", "Oniro App Store|Sklep z aplikacjami"),
          scroll, x=144, w=440, h=32, advance=False)
    s.add("Button", "", scroll, flags=CLICK, x=600, w=72, h=72)
    s.add("Text", one(g, "Open apps for your device|Apps you can trust|Made for open devices",
                      "Offene Apps für dein Gerät|Apps, denen du vertrauen kannst",
                      "Otwarte aplikacje na twoje urządzenie|Aplikacje godne zaufania"), scroll, h=112)
    n = g.r.randint(3, 400)
    s.add("Text", L(g, f"{n} apps and games, ready to install", f"{n} Apps und Spiele, bereit zur Installation",
                    f"{n} aplikacji i gier gotowych do instalacji"), scroll, h=36)
    search = s.add("Row", "", scroll, flags=CLICK, h=0, advance=False)
    s.add("Text", L(g, "Search apps and games", "Apps und Spiele suchen", "Szukaj aplikacji i gier"), search,
          x=160, w=480, h=40)
    if g.r.random() < 0.6:
        u = g.r.randint(1, 9)
        row = s.add("Row", "", scroll, flags=CLICK, h=0, advance=False)
        s.add("Text", L(g, f"{u} update{'s' * (u > 1)} available", f"Verfügbare Updates: {u}",
                        f"Dostępne aktualizacje: {u}"), row, x=148, w=430, h=32)
    if g.r.random() < 0.25:  # the signed-in greeting names the account's owner
        s.add("Text", text(L(g, "Welcome back, ", "Willkommen zurück, ", "Witaj ponownie, "), ("NAME", g.given())),
              scroll, h=40)
    section(g, s, scroll, one(g, "Popular|New and updated|Essential Apps|Recommended|Editor's choice",
                              "Beliebt|Neu und aktualisiert|Wichtige Apps|Empfohlen|Auswahl der Redaktion",
                              "Popularne|Nowe i zaktualizowane|Niezbędne aplikacje|Polecane|Wybór redakcji"), True)
    lst = s.add("List", "", scroll, flags=SCROLL, h=0, advance=False)
    for _ in range(g.r.randint(3, 4)):
        app_row(g, s, lst)
    if g.r.random() < 0.2:
        installed = app_name(g)
        msg = L(g, f"{installed} installed", f"{installed} installiert", f"Zainstalowano {installed}")
        toast = s.add("Toast", msg, h=0, advance=False)
        s.add("Text", msg, toast, x=160, w=400, h=64)
    tab_bar(g, s)
    status_bar(g, s)
    return s


@template("oh_store_search")
def search(g: Gen) -> Screen:
    s, body = page(g, back=True)
    query = "" if g.r.random() < 0.55 else g.r.choice([app_name(g), g.r.choice(categories(g)), developer(g)])
    box = s.add("Search", "", body, flags=FIELD, x=96, w=592, h=80, advance=False)
    s.add("SearchField", query, box, flags=["clickable", "scrollable"], x=168, w=456, h=80,
          hint=L(g, "Search apps and games", "Apps und Spiele suchen", "Szukaj aplikacji i gier"))
    scroll = s.add("Scroll", "", body, flags=SCROLL, h=0, advance=False)
    if not query:
        s.add("Text", one(g, "Suggested|Recent searches|Trending", "Vorschläge|Letzte Suchen|Im Trend",
                          "Sugerowane|Ostatnie wyszukiwania|Na czasie"), scroll, h=32)
        chips = g.r.sample(categories(g), g.r.randint(5, 9))
        for i, lab in enumerate(chips):
            col = i % 3
            row = s.add("Row", "", scroll, flags=CLICK, x=32 + col * 228, w=212, h=68, advance=False)
            s.add("Text", lab, row, x=48 + col * 228, w=180, h=32, advance=(col == 2 or i == len(chips) - 1))
        s.add("Text", one(g, "Popular|Top results", "Beliebt|Top-Ergebnisse", "Popularne|Najlepsze wyniki"), scroll, h=54)
    elif g.r.random() < 0.5:
        n = g.r.randint(1, 30)
        s.add("Text", L(g, f"{n} results", f"{n} Ergebnisse", f"Wyniki: {n}"), scroll, h=44)
    if query and g.r.random() < 0.15:
        s.add("Text", text(L(g, "No results for “", "Keine Ergebnisse für „", "Brak wyników dla „"), query,
                           L(g, "”", "“", "”")), scroll, h=60)
        s.add("Text", one(g, "Check the spelling or try another word.", "Prüfe die Schreibweise oder suche anders.",
                          "Sprawdź pisownię lub użyj innego słowa."), scroll, h=44)
    else:
        for _ in range(g.r.randint(2, 4)):
            app_row(g, s, scroll)
    if g.r.random() < 0.6:
        keyboard(g, s)
    status_bar(g, s)
    return s


@template("oh_store_list")
def app_list(g: Gen) -> Screen:
    cats = categories(g)
    head = g.r.choice(cats + words(g, "Popular|New|Top charts", "Beliebt|Neu|Charts", "Popularne|Nowe|Rankingi"))
    dev_page = g.r.random() < 0.25
    owner = developer(g)
    s, body = page(g, owner if dev_page else head)
    lst = s.add("List", "", body, flags=SCROLL, h=0, advance=False)
    n = g.r.randint(2, 240)
    s.add("Text", L(g, f"{n} apps", f"{n} Apps", f"Aplikacje: {n}"), lst, w=200, h=44)
    if g.r.random() < 0.3:
        bar = s.add("Row", "", lst, h=0, advance=False)
        for i, lab in enumerate(words(g, "Popular|Newest|A–Z|Size", "Beliebt|Neueste|A–Z|Größe",
                                      "Popularne|Najnowsze|A–Z|Rozmiar")):
            s.add("Button", lab, bar, flags=CLICK, x=32 + i * 168, w=152, h=56, advance=(i == 3))
    for _ in range(g.r.randint(4, 7)):
        app_row(g, s, lst, dev=owner if dev_page else "")
    status_bar(g, s)
    return s


@template("oh_store_categories")
def category_grid(g: Gen) -> Screen:
    s, body = page(g, back=False)
    s.add("Text", one(g, "Apps|Games|Categories", "Apps|Spiele|Kategorien", "Aplikacje|Gry|Kategorie"), body, h=72)
    grid = s.add("Grid" if g.r.random() < 0.5 else "List", "", body, flags=SCROLL, h=0, advance=False)
    chosen = g.r.sample(categories(g), g.r.randint(6, 11))
    two = g.r.random() < 0.5
    for i, lab in enumerate(chosen):
        n = g.r.randint(1, 90)
        count = L(g, f"{n} apps", f"{n} Apps", f"Aplikacje: {n}")
        if two:
            col = i % 2
            cell = s.add("GridItem", "", grid, flags=CLICK, x=32 + col * 336, w=320, h=120, advance=False)
            s.add("Text", lab, cell, x=56 + col * 336, w=272, h=36, advance=False)
            s.y += 44
            s.add("Text", count, cell, x=56 + col * 336, w=200, h=28, advance=False)
            s.y += -44 if col == 0 and i < len(chosen) - 1 else 88
        else:
            row = s.row(grid, h=100)
            s.add("SymbolGlyph", "", row, x=32, w=48, h=48, advance=False)
            s.add("Text", lab, row, x=104, w=420, h=40, advance=False)
            s.add("Text", count, row, x=540, w=140, h=32, advance=False)
            s.end_row(100)
    tab_bar(g, s)
    status_bar(g, s)
    return s


def about(g: Gen) -> str:
    cat = g.r.choice(categories(g))
    return one(g, "Browse, install and update apps on Oniro and OpenHarmony devices.|"
                  f"{cat} app for OpenHarmony hardware features.|A small open-source tool. No ads, no tracking.|"
                  "Test app built by CI. Reports sensor, display and network status.",
               "Apps auf Oniro- und OpenHarmony-Geräten suchen, installieren und aktualisieren.|"
               f"{cat}: App für OpenHarmony.|Ein kleines Open-Source-Werkzeug. Ohne Werbung, ohne Tracking.",
               "Przeglądaj, instaluj i aktualizuj aplikacje na urządzeniach Oniro i OpenHarmony.|"
               f"{cat}: aplikacja dla OpenHarmony.|Małe narzędzie open source. Bez reklam i śledzenia.")


@template("oh_store_detail")
def detail(g: Gen) -> Screen:
    s, body = page(g)
    scroll = s.add("Scroll", "", body, flags=SCROLL, h=0, advance=False)
    name = app_name(g)
    s.add("Image", "", scroll, x=32, w=192, h=192, advance=False)
    s.add("Text", name, scroll, x=256, w=432, h=52)
    link = s.add("__Common__", "", scroll, flags=CLICK, x=256, w=432, h=36, advance=False)
    s.add("Text", developer(g), link, x=256, w=380, h=36)
    s.add("Text", g.r.choice(categories(g)), scroll, flags=CLICK, x=256, w=220, h=28)
    s.y += 60
    s.add("Button", button(g), scroll, flags=CLICK, h=88)
    n = g.r.randint(2, 9000)
    stats = [(str(n) if n < 1000 else f"{n / 1000:.1f}K", L(g, "Downloads", "Downloads", "Pobrania")),
             (size(g), L(g, "Size", "Größe", "Rozmiar")),
             (version(g), L(g, "Version", "Version", "Wersja")),
             (f"{g.r.randint(9, 26)}+", L(g, "API level", "API-Level", "Poziom API"))]
    if g.r.random() < 0.35:
        stats[g.r.choice([0, 3])] = (f"{g.r.randint(30, 50) / 10} ★", L(g, "Rating", "Bewertung", "Ocena"))
    for i, (value, label) in enumerate(stats):
        s.add("Text", value, scroll, x=40 + i * 170, w=130, h=38, advance=False)
        s.y += 42
        s.add("Text", label, scroll, x=40 + i * 170, w=130, h=28, advance=False)
        s.y -= 42
        if i < 3:
            s.add("Divider", "", scroll, x=190 + i * 170, w=2, h=60, advance=False)
    s.y += 92
    if g.r.random() < 0.3:
        s.add("Text", one(g, "What's new", "Neuigkeiten", "Co nowego"), scroll, h=60)
        s.add("Text", text(L(g, f"Version {version(g)} · Updated ", f"Version {version(g)} · Aktualisiert am ",
                             f"Wersja {version(g)} · Aktualizacja "), ("DATE", g.date())), scroll, h=32)
    s.add("Text", one(g, "About this app", "Über diese App", "O aplikacji"), scroll, h=90)
    s.add("Text", about(g), scroll, flags=CLICK, h=110)
    if g.r.random() < 0.5:
        chip = s.add("Row", "", scroll, x=32, w=140, h=68, advance=False)
        s.add("Text", g.r.choice(categories(g)), chip, x=56, w=110, h=32)
    s.add("Text", one(g, "Trust & safety|Information", "Vertrauen & Sicherheit|Informationen",
                      "Zaufanie i bezpieczeństwo|Informacje"), scroll, h=90)
    commit = "".join(g.r.choice("0123456789abcdef") for _ in range(7))
    trust = [
        (L(g, "Verified developer", "Verifizierter Entwickler", "Zweryfikowany deweloper"),
         L(g, "The store has confirmed who publishes this app.", "Der Store hat bestätigt, wer diese App anbietet.",
           "Sklep potwierdził, kto publikuje tę aplikację.")),
        (L(g, "Built from source", "Aus dem Quellcode gebaut", "Zbudowano ze źródeł"),
         L(g, f"Built by CI from commit {commit}.", f"Von der CI aus Commit {commit} gebaut.",
           f"Zbudowane przez CI z commita {commit}.")),
        (L(g, "Checked before install", "Vor der Installation geprüft", "Sprawdzane przed instalacją"),
         L(g, "The download is matched against the SHA-256 the store published.",
           "Der Download wird mit der SHA-256 des Stores verglichen.",
           "Pobrany plik jest porównywany z sumą SHA-256 opublikowaną przez sklep.")),
        (L(g, "Permissions", "Berechtigungen", "Uprawnienia"),
         one(g, "Network, storage|No special permissions|Camera, location", "Netzwerk, Speicher|Keine besonderen",
             "Sieć, pamięć|Brak specjalnych uprawnień")),
    ]
    for title, sub in g.r.sample(trust, g.r.randint(2, 4)):
        row = s.add("Column", "", scroll, flags=CLICK, h=0, advance=False)
        s.add("SymbolGlyph", "", row, x=64, w=48, h=48, advance=False)
        s.add("Text", title, row, x=136, w=460, h=36)
        s.add("Text", sub, row, x=136, w=470, h=60)
        s.add("Divider", "", row, x=136, w=552, h=2)
    status_bar(g, s)
    return s


def review_text(g: Gen) -> Text:
    name = ("NAME", g.given())
    k = g.r.random()
    if k < 0.3:
        return text(L(g, "My colleague ", "Mein Kollege ", "Kolega "), name,
                    L(g, " recommended it, works well.", " hat sie empfohlen, läuft gut.", " ją polecił, działa dobrze."))
    if k < 0.4:
        return text(L(g, "Please send the invoice to ", "Rechnung bitte an ", "Proszę o fakturę na "),
                    ("EMAIL", g.email()), ".")
    return text(one(g, "Works great on my board.|Crashes after the last update.|Simple and fast, thanks!|"
                       "Needs a dark mode.|The Tester screen shows KB instead of MB.|Does what it says.",
                    "Läuft super auf meinem Board.|Stürzt seit dem letzten Update ab.|Einfach und schnell, danke!|"
                    "Ein dunkles Design fehlt.|Tut, was sie soll.",
                    "Działa świetnie na mojej płytce.|Po aktualizacji się zawiesza.|Prosta i szybka, dzięki!|"
                    "Brakuje ciemnego motywu.|Robi to, co powinna."))


@template("oh_store_reviews")
def reviews(g: Gen) -> Screen:
    s, body = page(g, one(g, "Ratings & reviews|Reviews", "Bewertungen und Rezensionen|Rezensionen",
                          "Oceny i opinie|Opinie"))
    lst = s.add("List", "", body, flags=SCROLL, h=0, advance=False)
    shown, shown_dev = g.name(), developer(g)
    s.add("Text", app_name(g), lst, w=460, h=44)
    twin = g.r.random() < 0.3  # the developer's public name is also a reviewer's name
    s.add("Text", shown if twin else shown_dev, lst, w=460, h=32)
    s.add("Text", f"{g.r.randint(20, 50) / 10}", lst, w=140, h=88, advance=False)
    n = g.r.randint(2, 4000)
    s.add("Text", L(g, f"{n} ratings", f"{n} Bewertungen", f"Oceny: {n}"), lst, x=200, w=300, h=88)
    bar = s.add("Row", "", lst, h=0, advance=False)
    for i, lab in enumerate(words(g, "Most helpful|Newest|Critical", "Hilfreichste|Neueste|Kritische",
                                  "Najbardziej pomocne|Najnowsze|Krytyczne")):
        s.add("Button", lab, bar, flags=CLICK, x=32 + i * 220, w=204, h=56, advance=(i == 2))
    for i in range(g.r.randint(2, 4)):
        who = shown if i == 0 else g.name()
        row = s.add("Column", "", lst, h=0, advance=False)
        s.add("Text", g.initials(who) if g.r.random() < 0.5 else "", row, w=64, h=56, advance=False)
        s.add("Text", text(("NAME", who)), row, x=112, w=360, h=32, advance=False)
        s.add("Text", text(("DATE", g.date())), row, x=500, w=188, h=28)
        stars = g.r.randint(1, 5)
        s.add("Text", "★" * stars + "☆" * (5 - stars), row, x=112, w=200, h=28)
        s.add("Text", review_text(g), row, h=72)
        s.add("Button", one(g, "Helpful|Report|Reply", "Hilfreich|Melden|Antworten", "Pomocne|Zgłoś|Odpowiedz"), row,
              flags=CLICK, w=180, h=48)
        if g.r.random() < 0.2:
            s.add("Text", L(g, "Developer response", "Antwort des Entwicklers", "Odpowiedź dewelopera"), row, h=28)
            s.add("Text", text(L(g, "Hi ", "Hallo ", "Cześć "), ("NAME", who.split()[0]),
                               L(g, ", this is fixed in the next version.", ", das ist in der nächsten Version behoben.",
                                 ", poprawimy to w następnej wersji.")), row, h=60)
    s.add("Button", one(g, "Write a review", "Rezension schreiben", "Napisz opinię"), body, flags=CLICK, h=72)
    status_bar(g, s)
    return s


@template("oh_store_library")
def library(g: Gen) -> Screen:
    s, body = page(g, back=False)
    s.add("Text", one(g, "Library|Updates|My apps", "Bibliothek|Updates|Meine Apps",
                      "Biblioteka|Aktualizacje|Moje aplikacje"), body, h=72)
    if g.r.random() < 0.35:
        s.add("Text", text(("NAME", g.name())), body, h=40)
        s.add("Text", text(("EMAIL", g.email())), body, flags=CLICK, h=32)
    lst = s.add("List", "", body, flags=SCROLL, h=0, advance=False)
    u = g.r.randint(1, 6)
    s.add("Text", L(g, f"Updates ({u})", f"Updates ({u})", f"Aktualizacje ({u})"), lst, w=400, h=44, advance=False)
    s.add("Button", one(g, "Update all", "Alle aktualisieren", "Aktualizuj wszystko"), lst, flags=CLICK, x=480,
          w=208, h=56)
    for _ in range(g.r.randint(1, 3)):
        meta = (f"{version(g)} → {version(g)}  ·  {size(g)}" if g.r.random() < 0.6
                else f"{g.r.choice(categories(g))}  ·  {size(g)}")
        app_row(g, s, lst, action=L(g, "Update", "Aktualisieren", "Aktualizuj"), meta=meta)
    s.add("Text", one(g, "Installed|On this device|Recently updated", "Installiert|Auf diesem Gerät|Kürzlich aktualisiert",
                      "Zainstalowane|Na tym urządzeniu|Ostatnio zaktualizowane"), lst, h=44)
    for _ in range(g.r.randint(2, 4)):
        if g.r.random() < 0.25:
            meta = L(g, "Updated ", "Aktualisiert am ", "Zaktualizowano ")
            app_row(g, s, lst, action=L(g, "Open", "Öffnen", "Otwórz"))
            s.add("Text", text(meta, ("DATE", g.date())), lst, x=168, w=360, h=28)
        else:
            app_row(g, s, lst, action=L(g, "Open", "Öffnen", "Otwórz"))
    tab_bar(g, s)
    status_bar(g, s)
    return s


def setting_rows(g: Gen, s: Screen, parent: int, rows: list[tuple[str, str | Text]]) -> None:
    for title, value in rows:
        row = s.row(parent, h=100)
        s.add("Text", title, row, x=48, w=300, h=40, advance=False)
        if value:
            s.add("Text", value, row, x=368, w=280, h=40, advance=False)
        s.add("SymbolGlyph", "", row, x=660, w=24, h=40, advance=False)
        s.end_row(100)


def owned(g: Gen, who: str, rest: str) -> Text:
    """A labelled name and what follows it."""
    who, rest = possessive(g, who, rest)
    return text(("NAME", who), rest)


@template("oh_store_account")
def account(g: Gen) -> Screen:
    s, body = page(g, one(g, "Account|My account|Profile", "Konto|Mein Konto|Profil", "Konto|Moje konto|Profil"))
    scroll = s.add("Scroll", "", body, flags=SCROLL, h=0, advance=False)
    who = g.name()
    s.add("Text", g.initials(who), scroll, x=32, w=112, h=100, advance=False)
    s.add("Text", text(("NAME", who)), scroll, x=168, w=520, h=48)
    s.add("Text", text(("EMAIL", g.email())), scroll, x=168, w=520, h=36)
    personal = [
        (L(g, "Phone number", "Telefonnummer", "Numer telefonu"), text(("PHONE", g.phone()))),
        (L(g, "Billing address", "Rechnungsadresse", "Adres rozliczeniowy"), text(("ADDRESS", g.address()))),
        (L(g, "Payment method", "Zahlungsart", "Metoda płatności"),
         text(L(g, "Card ending ", "Karte mit Endung ", "Karta zakończona "), ("ID", str(g.r.randint(1000, 9999))))),
        (L(g, "Device name", "Gerätename", "Nazwa urządzenia"),
         owned(g, g.given(), L(g, "'s phone", "s Handy", " – telefon"))),
        (L(g, "Family sharing", "Familienfreigabe", "Udostępnianie rodzinie"), text(("NAME", g.name()))),
        (L(g, "Account balance", "Guthaben", "Saldo konta"), text(("AMOUNT", g.amount()))),
    ]
    setting_rows(g, s, scroll, g.r.sample(personal, g.r.randint(2, 5)))
    s.add("Text", one(g, "Settings|Preferences|Developer", "Einstellungen|Optionen|Entwickler",
                      "Ustawienia|Preferencje|Dla programistów"), scroll, h=48)
    plain = [
        (L(g, "Auto-update apps", "Apps automatisch aktualisieren", "Aktualizuj automatycznie"),
         one(g, "Wi-Fi only|Always|Never|On", "Nur über WLAN|Immer|Nie|Ein", "Tylko Wi-Fi|Zawsze|Nigdy|Wł.")),
        (L(g, "Notifications", "Benachrichtigungen", "Powiadomienia"), one(g, "On|Off", "Ein|Aus", "Wł.|Wył.")),
        (L(g, "Language", "Sprache", "Język"), one(g, "English|Chinese|German", "Englisch|Deutsch|Chinesisch",
                                                   "Angielski|Polski|Chiński")),
        (L(g, "Default channel", "Standardkanal", "Kanał domyślny"), g.r.choice(["Stable", "Beta", "CI", "Tester"])),
        (L(g, "Cache size", "Cache-Größe", "Rozmiar pamięci podręcznej"), size(g)),
        (L(g, "Store version", "Store-Version", "Wersja sklepu"), version(g)),
        (L(g, "Favorites", "Favoriten", "Ulubione"), str(g.r.randint(0, 30))),
        (L(g, "Help & feedback", "Hilfe und Feedback", "Pomoc i opinie"), ""),
        (L(g, "Privacy", "Datenschutz", "Prywatność"), ""),
        (L(g, "About", "Info", "Informacje"), ""),
    ]
    setting_rows(g, s, scroll, g.r.sample(plain, g.r.randint(3, 6)))
    s.add("Button", one(g, "Sign out|Switch account", "Abmelden|Konto wechseln", "Wyloguj|Przełącz konto"), scroll,
          flags=CLICK, h=72)
    status_bar(g, s)
    return s


@template("oh_store_review_form")
def review_form(g: Gen) -> Screen:
    s, body = page(g, one(g, "Write a review", "Rezension schreiben", "Napisz opinię"))
    s.add("Text", app_name(g), body, h=48)
    s.add("Text", developer(g), body, h=32)
    s.add("Rating", "", body, flags=CLICK, h=72)
    s.add("Text", one(g, "Posting publicly as|Your name|Display name", "Öffentlich posten als|Dein Name|Anzeigename",
                      "Publikujesz jako|Twoje imię|Nazwa wyświetlana"), body, h=32)
    s.add("TextInput", text(("NAME", g.name())), body, flags=FIELD, h=80)
    if g.r.random() < 0.4:
        s.add("Text", one(g, "Email for the developer's reply", "E-Mail für die Antwort", "E-mail do odpowiedzi"), body, h=32)
        s.add("TextInput", text(("EMAIL", g.email())), body, flags=FIELD, h=80,
              hint=L(g, "Email", "E-Mail", "E-mail"))
    filled = g.r.random() < 0.6
    s.add("TextArea", review_text(g) if filled else "", body, flags=FIELD, h=200,
          hint=one(g, "Tell others what you think|Your review (optional)", "Was denkst du?|Deine Rezension (optional)",
                   "Napisz, co sądzisz|Twoja opinia (opcjonalnie)"))
    s.add("Text", one(g, "Reviews are public and include your account name.", "Rezensionen sind öffentlich.",
                      "Opinie są publiczne i zawierają nazwę konta."), body, h=44)
    s.add("Button", one(g, "Submit|Post", "Absenden|Posten", "Wyślij|Opublikuj"), body, flags=CLICK, h=72)
    s.add("Button", one(g, "Cancel|Discard", "Abbrechen|Verwerfen", "Anuluj|Odrzuć"), body, flags=CLICK, h=72)
    if g.r.random() < 0.4:
        keyboard(g, s)
    status_bar(g, s)
    return s


@template("oh_store_state")
def state(g: Gen) -> Screen:
    """Offline, loading and confirmation states: store chrome with next to nothing personal."""
    if g.r.random() < 0.5:
        s, body = page(g)
        query = g.r.choice(["", app_name(g), g.r.choice(categories(g)).lower()])
        box = s.add("Search", "", body, flags=FIELD, x=96, w=592, h=80, advance=False)
        s.add("SearchField", query, box, flags=["clickable", "scrollable"], x=168, w=456, h=80,
              hint=L(g, "Search apps and games", "Apps und Spiele suchen", "Szukaj aplikacji i gier"))
        s.y += 200
        s.add("SymbolGlyph", "", body, x=324, w=72, h=72)
        s.add("Text", one(g, "Can't reach the store|Something went wrong|No connection",
                          "Store nicht erreichbar|Etwas ist schiefgelaufen|Keine Verbindung",
                          "Brak dostępu do sklepu|Coś poszło nie tak|Brak połączenia"), body, h=44)
        s.add("Text", one(g, "Check your connection and try again.|Try again in a moment.",
                          "Prüfe deine Verbindung und versuche es erneut.|Versuche es gleich noch einmal.",
                          "Sprawdź połączenie i spróbuj ponownie.|Spróbuj za chwilę."), body, h=40)
        s.add("Button", one(g, "Try again|Retry", "Erneut versuchen", "Spróbuj ponownie"), body, flags=CLICK, x=248,
              w=224, h=80)
    else:
        s, body = page(g, app_name(g))
        app_row(g, s, body)
        dialog = s.add("Dialog", "", h=0, advance=False)
        name = app_name(g)
        s.add("Text", one(g, f"Uninstall {name}?|Install {name}?|Cancel the download?",
                          f"{name} deinstallieren?|{name} installieren?|Download abbrechen?",
                          f"Odinstalować {name}?|Zainstalować {name}?|Anulować pobieranie?"), dialog, h=56)
        if g.r.random() < 0.3:
            s.add("Text", text(L(g, "Installing for ", "Installation für ", "Instalacja dla "), ("NAME", g.given())),
                  dialog, h=40)
        else:
            s.add("Text", chrome.pick(g, "menu"), dialog, h=40)
        s.add("Button", one(g, "Cancel|Not now", "Abbrechen|Nicht jetzt", "Anuluj|Nie teraz"), dialog, flags=CLICK,
              w=320, h=72, advance=False)
        s.add("Button", one(g, "OK|Uninstall|Install|Allow", "OK|Deinstallieren|Installieren|Erlauben",
                            "OK|Odinstaluj|Zainstaluj|Zezwól"), dialog, flags=CLICK, x=368, w=320, h=72)
    status_bar(g, s)
    return s
