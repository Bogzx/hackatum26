"""Stock browser, Oniro and HarmonyOS styles: address bar, suggestions, tabs, bookmarks, history, downloads, saved
passwords, web forms, cookie banners and the menu.

The user's own data is labelled where the browser puts it: a name, number, address or sensitive topic in a search
query, a URL or a page title; file names with a person or a document number; saved logins and autofill profiles; the
fields of sign-in and checkout forms; and the times of visits and downloads. Site names, domains, folders, toolbar,
menu, consent and settings words, generic queries and titles, sizes and counts are not, and the same name-like string
is labelled as a person and unlabelled as a site, folder or headline brand.

Synthetic data only.
"""

from __future__ import annotations

import unicodedata

import lexicon as L
from gen import Gen, Screen, Text, text
from templates import chrome, template

CLICK = ["clickable"]
FIELD = ["clickable", "editable"]

ONIRO = "com.ohos.browser"
HARMONY = "com.huawei.hmos.browser"

DOMAINS = ["openharmony.cn", "oniroproject.org", "docs.openharmony.cn", "news.example.com", "weather.example.org",
           "shop.example.com", "wiki.example.org", "maps.example.com", "forum.example.net", "mail.example.com",
           "video.example.tv", "bank.example.com", "travel.example.eu", "recipes.example.org"]


def w(g: Gen, en: str, de: str, pl: str) -> str:
    """One of the "|"-separated words of the screen's language."""
    return g.pick({"en": en, "de": de, "pl": pl}[g.lang].split("|"))


def words(g: Gen, en: str, de: str, pl: str) -> list[str]:
    return {"en": en, "de": de, "pl": pl}[g.lang].split("|")


def box(s: Screen, role: str, parent: int = 0, flags=()) -> int:
    return s.add(role, "", parent, flags=flags, h=0, advance=False)


def status_bar(g: Gen, s: Screen) -> None:
    if g.r.random() < 0.5:
        return
    y, s.y = s.y, 8
    bar = box(s, "Row")
    clock = box(s, "Flex", bar)
    for x, piece in ((32, f"{g.r.randint(0, 23):02d}"), (70, ":"), (82, f"{g.r.randint(0, 59):02d}")):
        s.add("Text", piece, clock, x=x, w=36, h=32, advance=False)
    s.add("Text", str(g.r.randint(5, 100)), bar, x=612, w=60, h=32, advance=False)
    s.y = y


def screen(g: Gen) -> Screen:
    s = Screen(g.r.choice([ONIRO, HARMONY]))
    status_bar(g, s)
    return s


def slug(g: Gen, name: str) -> str:
    """A name as a URL or a user name writes it."""
    plain = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    if not g.clean(plain):  # dropping an accent can turn a name into a listed or held-out word ("Röck")
        plain = name
    return g.r.choice([".", "-", "+", "_", ""]).join(plain.lower().replace(".", "").replace("'", "").split()) or "user"


def domain(g: Gen) -> str:
    """A site's address: nobody's data, even when it is built like a person or a firm."""
    if g.r.random() < 0.2:
        return slug(g, g.decoy()).replace("+", "-").replace("_", "-") + g.r.choice([".com", ".de", ".pl", ".org"])
    return g.r.choice(["", "", "www.", "m."]) + g.r.choice(DOMAINS)


def doc_number(g: Gen) -> str:
    letters = "".join(g.r.choice("ABCDEFGHKLMNPRSTUVXZ") for _ in range(2))
    return g.r.choice([f"{letters}{g.r.randint(100000, 9999999)}", f"{g.r.randint(10000000, 999999999)}",
                       f"{letters}-{g.r.randint(1000, 9999)}-{g.r.randint(100, 999)}"])


def url(g: Gen) -> Text:
    r = g.r
    k = r.random()
    scheme = r.choice(["", "", "https://", "http://"])
    if k < 0.14:
        path = r.choice(["/u/", "/profile/", "/in/", "/people/", "/~"])
        return text(scheme, domain(g), path, ("NAME", slug(g, g.name())))
    if k < 0.24:
        return text(scheme, domain(g), "/search?q=", ("NAME", slug(g, g.name())))
    if k < 0.29:
        return text(scheme, domain(g), r.choice(["/account?email=", "/unsubscribe?m="]), ("EMAIL", g.email()))
    if k < 0.35:
        return text(scheme, domain(g), r.choice(["/orders/", "/track?id=", "/booking/"]), ("ID", doc_number(g)))
    page = r.choice(["", "/", "/index.html", "/en/docs/guide", "/news/today", "/settings", "/privacy", "/help",
                     "/search?q=openharmony", "/category/more", "/download", "/contacts", "/favorites"])
    return text(scheme, domain(g), page)


def generic_query(g: Gen) -> str:
    if g.r.random() < 0.15:
        return g.decoy() + w(g, " opening hours| menu| login| jobs", " Öffnungszeiten| Speisekarte| Login",
                             " godziny otwarcia| menu| logowanie")
    city = g.r.choice(L.CITIES)
    return w(g, f"weather {city}|openharmony docs|how to take a screenshot|pizza near me|train times {city}|"
                "default browser settings|english to chinese|ringtone download|contacts backup|news today|"
                "wlan not working",
             f"Wetter {city}|openharmony Doku|Screenshot machen|Pizza in der Nähe|Zugfahrplan {city}|Standardbrowser|"
             "Klingelton herunterladen|Kontakte sichern|Nachrichten heute",
             f"pogoda {city}|dokumentacja openharmony|jak zrobić zrzut ekranu|pizza w pobliżu|rozkład jazdy {city}|"
             "domyślna przeglądarka|pobierz dzwonek|kopia kontaktów|wiadomości dzisiaj")


def query(g: Gen) -> Text:
    """A search query: now and then about a person, a number, an address or a private matter."""
    k = g.r.random()
    if k < 0.2:
        tail = w(g, " phone number| address| linkedin| obituary| reviews|", " Telefonnummer| Adresse| Kontakt|",
                 " numer telefonu| adres| opinie|")
        return text(("NAME", g.name()), tail)
    if k < 0.27:
        return text(w(g, "who called ", "wer rief an ", "kto dzwonił "), ("PHONE", g.phone()))
    if k < 0.34:
        return text(w(g, "directions to ", "Route nach ", "dojazd "), ("ADDRESS", g.address()))
    if k < 0.4:
        return text(("SENSITIVE", g.sensitive()), w(g, " near me|", " in der Nähe|", " w pobliżu|"))
    if k < 0.43:
        return text(("EMAIL", g.email()))
    return text(generic_query(g))


def headline(g: Gen) -> str:
    """A title nobody's data is in."""
    if g.r.random() < 0.2:
        return g.decoy() + g.r.choice([" – Official Site", " | Home", " - Shop", ""])
    return w(g, "Getting Started - OpenHarmony Docs|Privacy Policy|Oniro Project|Weather forecast for the week|"
                "Sounds & Notifications – Help|English - Chinese Dictionary|Download Center|Contacts – Support|"
                "Advanced search|Top stories|Release notes 4.1|CI build status|Tester program|Page not found",
             "Erste Schritte - OpenHarmony Doku|Datenschutzerklärung|Wettervorhersage|Hilfe zu Benachrichtigungen|"
             "Wörterbuch Deutsch - Chinesisch|Download-Bereich|Erweiterte Suche|Top-Meldungen|Seite nicht gefunden",
             "Pierwsze kroki - dokumentacja|Polityka prywatności|Prognoza pogody|Pomoc: powiadomienia|"
             "Słownik angielsko-chiński|Centrum pobierania|Wyszukiwanie zaawansowane|Najważniejsze wiadomości|"
             "Nie znaleziono strony")


def page_title(g: Gen) -> Text:
    k = g.r.random()
    if k < 0.14:
        tail = w(g, " - Profile| – LinkedIn|| – Contact| • Photos", " - Profil| – Kontakt|| • Fotos",
                 " - Profil| – Kontakt|| • Zdjęcia")
        return text(("NAME", g.name()), tail)
    if k < 0.2:
        q = ("NAME", g.name()) if g.r.random() < 0.7 else ("SENSITIVE", g.sensitive())
        return text(q, w(g, " - Search", " - Suche", " - Szukaj"))
    if k < 0.25:
        return text(w(g, "Order ", "Bestellung ", "Zamówienie "), ("ID", doc_number(g)),
                    w(g, " – Tracking| confirmed", " – Sendung| bestätigt", " – śledzenie| potwierdzone"))
    if k < 0.28:
        return text(w(g, "Inbox - ", "Posteingang - ", "Odebrane - "), ("EMAIL", g.email()))
    return text(headline(g))


def folder(g: Gen) -> str:
    if g.r.random() < 0.15:
        return g.decoy()
    return w(g, "Favorites|Default|Personal|Work|News|Shopping|Reading list|Travel|Mobile bookmarks|Contacts|More|"
                "Sounds|Advanced|English|Tester|CI",
             "Favoriten|Standard|Privat|Arbeit|Nachrichten|Einkaufen|Leseliste|Reisen|Kontakte|Mehr|Deutsch",
             "Ulubione|Domyślne|Prywatne|Praca|Wiadomości|Zakupy|Do przeczytania|Podróże|Kontakty|Więcej|Polski")


def address_bar(g: Gen, s: Screen, parent: int, value: Text, focused: bool = False) -> None:
    bar = box(s, "Row", parent)
    if g.r.random() < 0.6:
        s.add(g.r.choice(["Image", "SymbolGlyph"]), "", bar, flags=CLICK, x=16, w=48, h=48, advance=False)
    flags = FIELD + (["focused"] if focused else [])
    s.add(g.r.choice(["TextInput", "TextInput", "Search"]), value, bar, flags=flags, x=80, w=520, h=72, advance=False,
          hint=w(g, "Search or enter address|Search or type URL|Enter a web address",
                 "Suchen oder Adresse eingeben|URL eingeben", "Wyszukaj lub wpisz adres|Wpisz adres URL"))
    if focused:
        s.add("Button", w(g, "Cancel|Go|Search", "Abbrechen|Los|Suchen", "Anuluj|Idź|Szukaj"), bar, flags=CLICK, x=612,
              w=92, h=64)
    else:
        s.add("SymbolGlyph", "", bar, flags=CLICK, x=624, w=64, h=72)


def bottom_bar(g: Gen, s: Screen) -> None:
    s.y = max(s.y, 1340)
    bar = box(s, "Row")
    for i in range(4):
        s.add("Button", "", bar, flags=CLICK, x=24 + i * 140, w=96, h=64, advance=False)
    s.add("Text", str(g.r.randint(1, 12)), bar, x=450, w=40, h=32, advance=False)
    s.add("Button", "", bar, flags=CLICK, x=608, w=88, h=64)


def web(s: Screen, parent: int = 0) -> int:
    view = s.add("Web", "", parent, flags=CLICK, x=0, w=720, h=0, advance=False)
    return s.add("rootWebArea", "", view, x=0, w=720, h=0, advance=False)


def links(g: Gen, s: Screen, parent: int, labels: list[str], role: str = "link") -> None:
    row = box(s, "genericContainer", parent)
    width = 672 // len(labels)
    for i, lab in enumerate(labels):
        s.add(role, lab, row, flags=CLICK, x=24 + i * width, w=width - 8, h=40, advance=i == len(labels) - 1)


def site_header(g: Gen, s: Screen, root: int, brand: str = "") -> None:
    brand = brand or (g.decoy() if g.r.random() < 0.5 else domain(g))
    s.add(g.r.choice(["heading", "link", "staticText"]), brand, root, h=56)
    nav = words(g, "Home|Products|Docs|Download|Community|Contacts|Sign in|More|News|Help|English",
                "Start|Produkte|Doku|Download|Community|Kontakt|Anmelden|Mehr|Hilfe|Deutsch",
                "Start|Produkty|Dokumenty|Pobierz|Społeczność|Kontakt|Zaloguj|Więcej|Pomoc|Polski")
    links(g, s, root, g.r.sample(nav, g.r.randint(3, 5)))


def cookie_banner(g: Gen, s: Screen, root: int) -> None:
    s.y = max(s.y, g.r.randint(820, 1040))
    dlg = box(s, g.r.choice(["dialog", "genericContainer"]), root)
    s.add("heading", w(g, "We value your privacy|This site uses cookies|Cookie settings",
                       "Wir schätzen Ihre Privatsphäre|Diese Seite verwendet Cookies|Cookie-Einstellungen",
                       "Cenimy Twoją prywatność|Ta strona używa plików cookie|Ustawienia cookie"), dlg, h=48)
    s.add("staticText", w(g, "We and our partners use cookies to personalise content and analyse traffic.|"
                             "Choose Accept all to consent, or manage your preferences.",
                          "Wir und unsere Partner verwenden Cookies, um Inhalte zu personalisieren.|"
                          "Wählen Sie Alle akzeptieren oder verwalten Sie Ihre Auswahl.",
                          "My i nasi partnerzy używamy plików cookie, aby personalizować treści.|"
                          "Wybierz Akceptuj wszystko lub zarządzaj zgodami."), dlg, h=96)
    for lab in words(g, "Accept all|Reject all|Manage preferences", "Alle akzeptieren|Ablehnen|Einstellungen",
                     "Akceptuj wszystko|Odrzuć|Zarządzaj")[:g.r.randint(2, 3)]:
        s.add("button", lab, dlg, flags=CLICK, h=56)


def article(g: Gen, s: Screen, root: int) -> None:
    s.add("heading", headline(g), root, h=72)
    for _ in range(g.r.randint(1, 3)):
        s.add(g.r.choice(["paragraph", "staticText"]), g.sentence(), root, h=72)
    if g.r.random() < 0.5:
        s.add("heading", w(g, "Related|Popular|Categories|Latest", "Ähnliches|Beliebt|Kategorien|Neuestes",
                           "Powiązane|Popularne|Kategorie|Najnowsze"), root, h=40)
        for _ in range(g.r.randint(2, 4)):
            s.add("link", g.decoy() if g.r.random() < 0.4 else chrome.pick(g, "category"), root, flags=CLICK, h=40)


@template("oh_browser_page")
def browser_page(g: Gen) -> Screen:
    """A web page under the address bar: site chrome, an article or a profile, sometimes a cookie banner."""
    s = screen(g)
    root_box = box(s, "Column")
    top = s.app == ONIRO or g.r.random() < 0.3
    if top:
        address_bar(g, s, root_box, url(g))
        if g.r.random() < 0.3:
            s.add("Progress", "", root_box, h=4)
    root = web(s, root_box)
    if g.r.random() < 0.3:
        person = g.name()
        # Now and then the site is called exactly like the person whose profile it shows.
        site_header(g, s, root, person if g.r.random() < 0.35 else "")
        s.add("heading", text(("NAME", person)), root, h=64)
        s.add("staticText", g.r.choice(L.CITIES), root, h=32)
        rows = [(w(g, "Email", "E-Mail", "E-mail"), text(("EMAIL", g.email()))),
                (w(g, "Phone", "Telefon", "Telefon"), text(("PHONE", g.phone()))),
                (w(g, "Address", "Adresse", "Adres"), text(("ADDRESS", g.address())))]
        for label, value in g.r.sample(rows, g.r.randint(1, 3)):
            s.add("staticText", label, root, x=32, w=160, h=36, advance=False)
            s.add(g.r.choice(["staticText", "link"]), value, root, x=200, w=488, h=36)
        links(g, s, root, words(g, "Message|Follow|Share|More", "Nachricht|Folgen|Teilen|Mehr",
                                "Wiadomość|Obserwuj|Udostępnij|Więcej"), "button")
    else:
        site_header(g, s, root)
        article(g, s, root)
    if g.r.random() < 0.35:
        cookie_banner(g, s, root)
    if not top:
        s.y = max(s.y, 1250)
        address_bar(g, s, root_box, url(g))
    bottom_bar(g, s)
    return s


@template("oh_browser_start")
def browser_start(g: Gen) -> Screen:
    """The new tab page: search box, quick links, history chips and news."""
    s = screen(g)
    c = box(s, "Column")
    s.y += g.r.randint(40, 140)
    s.add("Text", w(g, "Browser|New tab|Search the web", "Browser|Neuer Tab|Im Web suchen",
                    "Przeglądarka|Nowa karta|Szukaj w sieci"), c, h=64)
    address_bar(g, s, c, text(""))
    grid = s.add("Grid", "", c, h=0, advance=False)
    n = g.r.choice([4, 8])
    # A person searched for below, now and then named exactly like one of the quick links.
    searched = g.name() if g.r.random() < 0.3 else ""
    twin = g.r.randrange(n) if searched else -1
    for i in range(n):
        x = 32 + (i % 4) * 166
        lab = g.decoy() if g.r.random() < 0.35 else w(
            g, "Oniro|News|Weather|Shopping|Video|Maps|Mail|Favorites|Sports|Travel|More",
            "Oniro|Nachrichten|Wetter|Shopping|Video|Karten|Mail|Favoriten|Sport|Reisen|Mehr",
            "Oniro|Wiadomości|Pogoda|Zakupy|Wideo|Mapy|Poczta|Ulubione|Sport|Podróże|Więcej")
        if i == twin:
            lab = searched
        item = s.add("GridItem", "", grid, flags=CLICK, x=x, w=156, h=130, advance=False)
        s.add("Image", "", item, x=x + 38, w=80, h=80, advance=False)
        s.y += 88
        s.add("Text", lab, item, x=x, w=156, h=32, advance=False)
        s.y -= 88
        if i % 4 == 3:
            s.y += 140
    lst = s.add("List", "", c, flags=["scrollable"], h=0, advance=False)
    if searched or g.r.random() < 0.5:
        s.add("Text", w(g, "Recent searches|Continue browsing", "Letzte Suchanfragen|Weiter surfen",
                        "Ostatnie wyszukiwania|Kontynuuj"), lst, h=36)
        if searched:
            s.add("Text", text(("NAME", searched)), lst, flags=CLICK, h=44)
        for _ in range(g.r.randint(1, 3)):
            s.add("Text", query(g), lst, flags=CLICK, h=44)
    s.add("Text", w(g, "Top stories|Trending searches|For you", "Top-Meldungen|Trends|Für dich",
                    "Najważniejsze|Popularne|Dla ciebie"), lst, h=36)
    for _ in range(g.r.randint(1, 4)):
        row = s.row(lst, h=96, role="ListItem")
        s.add("Text", headline(g), row, w=480, h=40, advance=False)
        s.y += 44
        s.add("Text", domain(g), row, w=360, h=28, advance=False)
        s.y -= 44
        s.end_row(96)
    bottom_bar(g, s)
    return s


@template("oh_browser_suggest")
def browser_suggest(g: Gen) -> Screen:
    """The address bar in use: typed text, search suggestions, matching history and a keyboard."""
    s = screen(g)
    c = box(s, "Column")
    typed = query(g) if g.r.random() < 0.7 else url(g)
    address_bar(g, s, c, typed, focused=True)
    if g.r.random() < 0.3:
        engines = g.r.sample(["Bing", "DuckDuckGo", "Baidu", "Google", "Petal Search", "Ecosia"], 3)
        links(g, s, c, engines, "Button")
    lst = s.add("List", "", c, flags=["scrollable"], h=0, advance=False)
    if g.r.random() < 0.5:
        s.add("Text", w(g, "Search suggestions|History|Search history", "Suchvorschläge|Verlauf|Suchverlauf",
                        "Podpowiedzi|Historia|Historia wyszukiwania"), lst, h=36)
    for _ in range(g.r.randint(3, 7)):
        row = s.row(lst, h=96, role="ListItem")
        s.add("SymbolGlyph", "", row, w=40, h=40, advance=False)
        if g.r.random() < 0.65:
            s.add("Text", query(g), row, x=96, w=520, h=48, advance=False)
        else:
            s.add("Text", page_title(g), row, x=96, w=520, h=40, advance=False)
            s.y += 44
            s.add("Text", url(g), row, x=96, w=520, h=28, advance=False)
            s.y -= 44
        s.add("Image", "", row, flags=CLICK, x=640, w=40, h=40, advance=False)
        s.end_row(96)
    if g.r.random() < 0.3:
        s.add("Button", w(g, "Clear search history", "Suchverlauf löschen", "Wyczyść historię"), lst, flags=CLICK, h=48)
    if g.r.random() < 0.6:
        s.y = max(s.y, 1000)
        kb = box(s, "Column")
        for keys in ("qwertyuiop", "asdfghjkl", "zxcvbnm"):
            row = box(s, "Row", kb)
            left = (720 - len(keys) * 68) // 2
            for i, key in enumerate(keys):
                s.add("Text", key, row, flags=CLICK, x=left + i * 68, w=62, h=72, advance=i == len(keys) - 1)
        links(g, s, kb, ["?123", ",", w(g, "space", "Leerzeichen", "spacja"), ".",
                         w(g, "Go|Search", "Los|Suchen", "Idź|Szukaj")], "Button")
    return s


@template("oh_browser_tabs")
def browser_tabs(g: Gen) -> Screen:
    s = screen(g)
    c = box(s, "Column")
    n = g.r.randint(1, 14)
    s.add("Text", w(g, f"Tabs ({n})|{n} tabs|Tabs|Windows", f"Tabs ({n})|{n} Tabs|Tabs|Fenster",
                    f"Karty ({n})|Karty: {n}|Karty|Okna"), c, h=56)
    if g.r.random() < 0.5:
        links(g, s, c, words(g, "Normal|Private|Other devices", "Normal|Privat|Andere Geräte",
                             "Zwykłe|Prywatne|Inne urządzenia")[:g.r.randint(2, 3)], "Button")
    cards = min(n, g.r.randint(2, 4))
    two = g.r.random() < 0.6
    grid = s.add("Grid" if two else "List", "", c, flags=["scrollable"], h=0, advance=False)
    for i in range(cards):
        x, wd = (32 + (i % 2) * 336, 320) if two else (32, 656)
        item = s.add("GridItem" if two else "ListItem", "", grid, flags=CLICK, x=x, w=wd, h=380, advance=False)
        s.add("Text", page_title(g), item, x=x, w=wd - 56, h=40, advance=False)
        s.add("Button", g.r.choice(["", "×"]), item, flags=CLICK, x=x + wd - 48, w=40, h=40, advance=False)
        s.y += 48
        s.add("Image", "", item, x=x, w=wd, h=280, advance=False)
        s.y += 288
        if g.r.random() < 0.5:
            s.add("Text", url(g), item, x=x, w=wd, h=28, advance=False)
        s.y -= 336
        if not two or i % 2 == 1 or i == cards - 1:
            s.y += 390
    toolbar = box(s, "Row")
    labs = words(g, "Close all|New tab|Done|Private tab", "Alle schließen|Neuer Tab|Fertig|Privater Tab",
                 "Zamknij wszystkie|Nowa karta|Gotowe|Karta prywatna")[:g.r.randint(2, 4)]
    s.y = max(s.y, 1340)
    for i, lab in enumerate(labs):
        s.add("Button", lab, toolbar, flags=CLICK, x=24 + i * 170, w=164, h=64, advance=False)
    return s


def link_row(g: Gen, s: Screen, parent: int, title: Text, sub: Text, side: Text | str = "") -> None:
    row = s.row(parent, h=104, role="ListItem")
    s.add(g.r.choice(["Image", "SymbolGlyph"]), "", row, w=56, h=56, advance=False)
    s.add("Text", title, row, x=112, w=440, h=40, advance=False)
    if side:
        s.add("Text", side, row, x=570, w=120, h=28, advance=False)
    s.y += 44
    s.add("Text", sub, row, x=112, w=440, h=28, advance=False)
    s.y -= 44
    s.end_row(104)


def library_head(g: Gen, s: Screen, title: str, action: str) -> int:
    c = box(s, g.r.choice(["Column", "NavDestination", "Navigation"]))
    s.add("Button", "", c, flags=CLICK, x=24, w=64, h=64, advance=False)
    s.add("Text", title, c, x=112, w=360, h=64, advance=False)
    s.add("Button", action, c, flags=CLICK, x=500, w=188, h=64)
    if g.r.random() < 0.5:
        links(g, s, c, words(g, "Bookmarks|History|Downloads", "Lesezeichen|Verlauf|Downloads",
                             "Zakładki|Historia|Pobrane"), "Text")
    if g.r.random() < 0.6:
        s.add("Search", "", c, flags=FIELD, hint=w(g, "Search", "Suchen", "Szukaj"))
    return c


@template("oh_browser_bookmarks")
def browser_bookmarks(g: Gen) -> Screen:
    s = screen(g)
    if g.r.random() < 0.25:  # the add or edit dialog
        s.y = g.r.randint(300, 460)
        dlg = box(s, "Dialog", flags=CLICK)
        s.add("Text", w(g, "Add bookmark|Edit bookmark|New folder", "Lesezeichen hinzufügen|Lesezeichen bearbeiten",
                        "Dodaj zakładkę|Edytuj zakładkę"), dlg, h=56)
        for label, value in ((w(g, "Name|Title", "Name|Titel", "Nazwa|Tytuł"), page_title(g)),
                             (w(g, "Address|URL", "Adresse|URL", "Adres|URL"), url(g))):
            s.add("Text", label, dlg, h=32)
            s.add("TextInput", value, dlg, flags=FIELD, h=64)
        s.add("Text", w(g, "Folder", "Ordner", "Folder"), dlg, x=32, w=200, h=48, advance=False)
        s.add("Text", folder(g), dlg, flags=CLICK, x=240, w=448, h=48)
        links(g, s, dlg, words(g, "Cancel|Save", "Abbrechen|Speichern", "Anuluj|Zapisz"), "Button")
        return s
    c = library_head(g, s, w(g, "Bookmarks|Favorites", "Lesezeichen|Favoriten", "Zakładki|Ulubione"),
                     w(g, "Edit|New folder|More", "Bearbeiten|Neuer Ordner|Mehr", "Edytuj|Nowy folder|Więcej"))
    lst = s.add("List", "", c, flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(0, 3)):
        row = s.row(lst, h=80, role="ListItem")
        s.add("SymbolGlyph", "", row, w=48, h=48, advance=False)
        s.add("Text", folder(g) if g.r.random() < 0.9 else text(("NAME", g.name())), row, x=104, w=480, h=48,
              advance=False)
        s.add("Text", str(g.r.randint(0, 40)), row, x=620, w=60, h=48, advance=False)
        s.end_row(80)
    for _ in range(g.r.randint(2, 6)):
        link_row(g, s, lst, page_title(g), url(g))
    return s


@template("oh_browser_history")
def browser_history(g: Gen) -> Screen:
    s = screen(g)
    c = library_head(g, s, w(g, "History|Browsing history", "Verlauf|Browserverlauf", "Historia|Historia przeglądania"),
                     w(g, "Clear|Clear all|Edit", "Löschen|Alle löschen|Bearbeiten", "Wyczyść|Usuń wszystko|Edytuj"))
    lst = s.add("List", "", c, flags=["scrollable"], h=0, advance=False)
    for day in range(g.r.randint(1, 2)):
        if g.r.random() < 0.75:
            head = text(w(g, ["Today", "Yesterday"][day], ["Heute", "Gestern"][day], ["Dzisiaj", "Wczoraj"][day]))
        else:
            head = text(("DATE", g.date()))
        s.add("Text", head, lst, h=40)
        for _ in range(g.r.randint(2, 4)):
            title = page_title(g)
            if g.r.random() < 0.3:
                title = query(g).add(w(g, " - Search", " - Suche", " - Szukaj"))
            link_row(g, s, lst, title, url(g), text(("DATE", g.time())) if g.r.random() < 0.8 else "")
    if g.r.random() < 0.3:
        links(g, s, c, words(g, "Delete|Select all|Open in new tab", "Löschen|Alle auswählen|In neuem Tab öffnen",
                             "Usuń|Zaznacz wszystko|Otwórz w nowej karcie"), "Button")
    return s


def download_name(g: Gen) -> Text:
    r = g.r
    ext = r.choice([".pdf", ".pdf", ".docx", ".xlsx", ".zip", ".jpg", ".ics"])
    sep = r.choice([" ", "_", "-"])
    k = r.random()
    if k < 0.2:
        kind = w(g, "Invoice|Contract|CV|Payslip|Statement|Lab results|Boarding pass",
                 "Rechnung|Vertrag|Lebenslauf|Abrechnung|Kontoauszug|Befund|Bordkarte",
                 "Faktura|Umowa|CV|Wypłata|Wyciąg|Wyniki|Karta pokładowa")
        return text(kind, sep, ("NAME", g.name()), ext)
    if k < 0.34:
        kind = w(g, "Invoice|Ticket|Order|Policy|Booking", "Rechnung|Ticket|Bestellung|Police|Buchung",
                 "Faktura|Bilet|Zamówienie|Polisa|Rezerwacja")
        return text(kind, sep, ("ID", doc_number(g)), ext)
    v = f"{r.randint(1, 5)}.{r.randint(0, 9)}.{r.randint(0, 30)}"
    return text(r.choice([f"app-release-{v}.hap", f"oniro-sdk-{v}.zip", "setup-guide.pdf", "wallpaper.jpg",
                          "ringtone.mp3", "download.bin", "entry-default-signed.hap", "timetable.pdf",
                          "price-list.xlsx", "user-manual.pdf", "CI-report.html", "README.md"]))


@template("oh_browser_downloads")
def browser_downloads(g: Gen) -> Screen:
    s = screen(g)
    title = w(g, "Downloads|Download manager", "Downloads|Download-Manager", "Pobrane|Menedżer pobierania")
    c = library_head(g, s, title,
                     w(g, "Edit|Clear|Settings", "Bearbeiten|Leeren|Einstellungen", "Edytuj|Wyczyść|Ustawienia"))
    lst = s.add("List", "", c, flags=["scrollable"], h=0, advance=False)
    if g.r.random() < 0.4:
        s.add("Text", w(g, "In progress|Downloading|Completed", "Läuft|Wird geladen|Abgeschlossen",
                        "W toku|Pobieranie|Zakończone"), lst, h=40)
    for _ in range(g.r.randint(1, 6)):
        unit = g.r.choice(["KB", "MB", "MB", "GB"])
        size = f"{g.r.randint(1, 8 if unit == 'GB' else 900)}{g.r.choice(['', '.4', '.75'])} {unit}"
        k = g.r.random()
        if k < 0.15:
            sub = text(f"{g.r.randint(1, 99)}% · {size} · {g.r.randint(10, 900)} KB/s")
        elif k < 0.55:
            sub = text(size, " · ", domain(g))
        else:
            sub = text(size, " · ", ("DATE", g.date()))
        side = w(g, "Open|Pause|Retry|Install|Done|Failed", "Öffnen|Pause|Wiederholen|Installieren|Fertig|Fehler",
                 "Otwórz|Wstrzymaj|Ponów|Instaluj|Gotowe|Błąd")
        link_row(g, s, lst, download_name(g), sub, side)
    if g.r.random() < 0.4:
        note = w(g, "Saved to Download folder|Storage almost full", "Gespeichert in Downloads|Speicher fast voll",
                 "Zapisano w Pobranych|Mało pamięci")
        s.add("Text", note, c, h=32)
    return s


def username(g: Gen) -> Text:
    k = g.r.random()
    if k < 0.5:
        return text(("EMAIL", g.email()))
    if k < 0.65:
        return text(("PHONE", g.phone()))
    if k < 0.9:
        user = slug(g, g.name()).replace("+", ".")
        return text(("NAME", user + g.r.choice(["", "", str(g.r.randint(1, 99))])))  # the whole user name is one word
    return text(g.r.choice(["admin", "guest", "root", "tester"]))


def secret(g: Gen) -> Text:
    if g.r.random() < 0.7:
        return text("•" * g.r.randint(6, 12))
    return text(("SECRET", g.f().password(length=g.r.randint(8, 14))))


@template("oh_browser_passwords")
def browser_passwords(g: Gen) -> Screen:
    """Saved passwords: the list, one login's details, or the save-password prompt."""
    s = screen(g)
    k = g.r.random()
    if k < 0.45:
        c = library_head(g, s, w(g, "Saved passwords|Passwords|Passwords and accounts",
                                 "Gespeicherte Passwörter|Passwörter", "Zapisane hasła|Hasła"),
                         w(g, "Add|Edit|More", "Hinzufügen|Bearbeiten|Mehr", "Dodaj|Edytuj|Więcej"))
        row = s.row(c, h=80)
        s.add("Text", w(g, "Save and autofill passwords|Offer to save passwords",
                        "Passwörter speichern und ausfüllen", "Zapisuj i uzupełniaj hasła"), row, w=520, h=48,
              advance=False)
        s.add("Toggle", "", row, flags=["clickable", "checkable", "checked"], x=600, w=88, h=48, advance=False)
        s.end_row(80)
        lst = s.add("List", "", c, flags=["scrollable"], h=0, advance=False)
        for _ in range(g.r.randint(2, 6)):
            link_row(g, s, lst, text(g.decoy() if g.r.random() < 0.35 else domain(g)), username(g))
        if g.r.random() < 0.3:
            never = w(g, "Never saved|Never for these sites", "Nie speichern für", "Nigdy nie zapisuj")
            s.add("Text", never, lst, h=36)
            s.add("Text", domain(g), lst, h=44)
    elif k < 0.75:
        c = library_head(g, s, domain(g), w(g, "Edit|Delete", "Bearbeiten|Löschen", "Edytuj|Usuń"))
        for label, value in ((w(g, "Website|Site", "Website|Seite", "Witryna|Strona"), text(domain(g))),
                             (w(g, "Username|Account", "Benutzername|Konto", "Nazwa użytkownika|Konto"), username(g)),
                             (w(g, "Password", "Passwort", "Hasło"), secret(g))):
            s.add("Text", label, c, h=32)
            s.add(g.r.choice(["Text", "TextInput"]), value, c, flags=CLICK, h=56)
        links(g, s, c, words(g, "Copy|Show|Delete", "Kopieren|Anzeigen|Löschen", "Kopiuj|Pokaż|Usuń"), "Button")
    else:
        c = box(s, "Column")
        address_bar(g, s, c, url(g))
        article(g, s, web(s, c))
        s.y = max(s.y, g.r.randint(900, 1080))
        dlg = box(s, "Dialog", flags=CLICK)
        s.add("Text", w(g, "Save password?|Update password?", "Passwort speichern?|Passwort aktualisieren?",
                        "Zapisać hasło?|Zaktualizować hasło?"), dlg, h=56)
        s.add("Text", domain(g), dlg, h=32)
        s.add("TextInput", username(g), dlg, flags=FIELD, h=64)
        s.add("TextInput", secret(g), dlg, flags=FIELD + ["password"], h=64)
        answers = words(g, "Never|Not now|Save", "Nie|Nicht jetzt|Speichern", "Nigdy|Nie teraz|Zapisz")
        links(g, s, dlg, answers, "Button")
    return s


def field(s: Screen, root: int, label: str, value: Text, extra=(), h: int = 64) -> None:
    s.add("staticText", label, root, h=32)
    s.add("textField", value, root, flags=FIELD + list(extra), hint=label if not value.s else "", h=h)


@template("oh_browser_signin")
def browser_signin(g: Gen) -> Screen:
    """A sign-in or register form on a web page, sometimes with the autofill list open."""
    s = screen(g)
    c = box(s, "Column")
    address_bar(g, s, c, text(g.r.choice(["", "https://"]), domain(g), g.r.choice(["/login", "/signin", "/register"])))
    root = web(s, c)
    s.add("heading", w(g, "Sign in|Log in|Create account|Welcome back", "Anmelden|Konto erstellen|Willkommen zurück",
                       "Zaloguj się|Załóż konto|Witaj ponownie"), root, h=64)
    empty = g.r.random() < 0.2
    user = text("") if empty else username(g)
    if g.r.random() < 0.35:
        field(s, root, w(g, "Full name", "Vor- und Nachname", "Imię i nazwisko"), text(("NAME", g.name())))
    field(s, root, w(g, "Email or phone|Username|Email address", "E-Mail oder Telefon|Benutzername",
                     "E-mail lub telefon|Nazwa użytkownika"), user)
    if g.r.random() < 0.4:
        s.add("staticText", w(g, "Saved accounts|Autofill with", "Gespeicherte Konten|Ausfüllen mit",
                              "Zapisane konta|Uzupełnij"), root, h=32)
        for _ in range(g.r.randint(1, 3)):
            s.add("listItem", username(g), root, flags=CLICK, h=56)
        s.add("link", w(g, "Manage passwords", "Passwörter verwalten", "Zarządzaj hasłami"), root, flags=CLICK, h=40)
    field(s, root, w(g, "Password", "Passwort", "Hasło"), text("") if empty else secret(g), ["password"])
    if g.r.random() < 0.2:
        field(s, root, w(g, "Verification code", "Bestätigungscode", "Kod weryfikacyjny"),
              text(("SECRET", str(g.r.randint(100000, 999999)))))
    s.add("button", w(g, "Sign in|Continue|Next|Register", "Anmelden|Weiter|Registrieren",
                      "Zaloguj|Dalej|Zarejestruj"), root, flags=CLICK, h=72)
    links(g, s, root, words(g, "Forgot password?|Create account|Help", "Passwort vergessen?|Konto erstellen|Hilfe",
                            "Nie pamiętasz hasła?|Załóż konto|Pomoc"))
    links(g, s, root, words(g, "Privacy|Terms|Cookies|English", "Datenschutz|AGB|Cookies|Deutsch",
                            "Prywatność|Regulamin|Cookies|Polski"))
    if g.r.random() < 0.2:
        cookie_banner(g, s, root)
    return s


@template("oh_browser_checkout")
def browser_checkout(g: Gen) -> Screen:
    """A delivery and payment form on a shop's web page, or its order confirmation."""
    s = screen(g)
    c = box(s, "Column")
    address_bar(g, s, c, text(domain(g), g.r.choice(["/checkout", "/cart", "/payment", "/order"])))
    root = web(s, c)
    s.add("heading", g.decoy(), root, h=56)  # the shop's own name
    links(g, s, root, words(g, "Cart|Delivery|Payment|Review", "Warenkorb|Lieferung|Zahlung|Prüfen",
                            "Koszyk|Dostawa|Płatność|Podsumowanie"), "staticText")
    kind = g.r.choice(["delivery", "delivery", "payment", "done"])
    if kind == "delivery":
        s.add("heading", w(g, "Delivery address|Shipping details|Contact", "Lieferadresse|Versanddaten|Kontakt",
                           "Adres dostawy|Dane wysyłki|Kontakt"), root, h=48)
        rows = [(w(g, "Full name", "Name", "Imię i nazwisko"), text(("NAME", g.name()))),
                (w(g, "Street address", "Straße und Hausnummer", "Ulica i numer"), text(("ADDRESS", g.address()))),
                (w(g, "Postcode", "Postleitzahl", "Kod pocztowy"),
                 text(("ADDRESS", g.f().postcode()))),
                (w(g, "City", "Ort", "Miejscowość"), text(g.r.choice(L.CITIES))),
                (w(g, "Phone", "Telefon", "Telefon"), text(("PHONE", g.phone()))),
                (w(g, "Email", "E-Mail", "E-mail"), text(("EMAIL", g.email())))]
        blank = g.r.random() < 0.15
        for label, value in rows[:g.r.randint(3, 6)]:
            field(s, root, label, text("") if blank else value)
    elif kind == "payment":
        s.add("heading", w(g, "Payment method|Card details", "Zahlungsart|Kartendaten",
                           "Metoda płatności|Dane karty"), root, h=48)
        links(g, s, root, ["PayPal", w(g, "Card", "Karte", "Karta"),
                           w(g, "Bank transfer", "Überweisung", "Przelew")], "button")
        field(s, root, w(g, "Name on card", "Karteninhaber", "Posiadacz karty"), text(("NAME", g.name())))
        field(s, root, w(g, "Card number", "Kartennummer", "Numer karty"),
              text(("ID", g.f().credit_card_number())))
        field(s, root, w(g, "Expiry date", "Gültig bis", "Ważna do"),
              text(("DATE", f"{g.r.randint(1, 12):02d}/{g.r.randint(27, 34)}")))
        field(s, root, "CVV", text(("SECRET", str(g.r.randint(100, 999)))), ["password"])
    else:
        s.add("heading", w(g, "Thank you for your order|Order confirmed", "Danke für deine Bestellung|Bestellt",
                           "Dziękujemy za zamówienie|Potwierdzone"), root, h=64)
        label = w(g, "Order number: ", "Bestellnummer: ", "Numer zamówienia: ")
        s.add("staticText", text(label, ("ID", doc_number(g))), root, h=40)
        s.add("staticText", text(w(g, "A confirmation was sent to ", "Bestätigung gesendet an ",
                                   "Potwierdzenie wysłano na "), ("EMAIL", g.email())), root, h=72)
        s.add("staticText", text(("NAME", g.name())), root, h=32)
        s.add("staticText", text(("ADDRESS", g.address())), root, h=32)
    s.add("staticText", w(g, "Total|Amount due", "Gesamt|Zu zahlen", "Razem|Do zapłaty"), root, x=32, w=300, h=40,
          advance=False)
    s.add("staticText", text(("AMOUNT", g.amount())), root, x=400, w=288, h=40)
    s.add("button", w(g, "Continue|Pay now|Place order|Back to shop", "Weiter|Jetzt zahlen|Bestellen|Zum Shop",
                      "Dalej|Zapłać|Zamawiam|Wróć do sklepu"), root, flags=CLICK, h=72)
    links(g, s, root, words(g, "Help|Returns|Privacy|Contacts", "Hilfe|Rückgabe|Datenschutz|Kontakt",
                            "Pomoc|Zwroty|Prywatność|Kontakt"))
    return s


@template("oh_browser_autofill")
def browser_autofill(g: Gen) -> Screen:
    """The autofill settings: saved addresses and cards."""
    s = screen(g)
    c = library_head(g, s, w(g, "Autofill|Addresses and more|Form autofill", "Automatisches Ausfüllen|Adressen",
                             "Autouzupełnianie|Adresy"),
                     w(g, "Add|Edit|More", "Hinzufügen|Bearbeiten|Mehr", "Dodaj|Edytuj|Więcej"))
    if g.r.random() < 0.3:  # one profile being edited
        rows = [(w(g, "Name", "Name", "Imię i nazwisko"), text(("NAME", g.name()))),
                (w(g, "Company|Organisation", "Firma|Organisation", "Firma|Organizacja"), text(("ORG", g.org()))),
                (w(g, "Address", "Adresse", "Adres"), text(("ADDRESS", g.address()))),
                (w(g, "City", "Ort", "Miasto"), text(g.r.choice(L.CITIES))),
                (w(g, "Phone", "Telefon", "Telefon"), text(("PHONE", g.phone()))),
                (w(g, "Email", "E-Mail", "E-mail"), text(("EMAIL", g.email())))]
        for label, value in rows[:g.r.randint(3, 6)]:
            s.add("Text", label, c, h=32)
            s.add("TextInput", value, c, flags=FIELD, h=64)
        links(g, s, c, words(g, "Cancel|Save", "Abbrechen|Speichern", "Anuluj|Zapisz"), "Button")
        return s
    row = s.row(c, h=80)
    s.add("Text", w(g, "Autofill forms|Save addresses", "Formulare ausfüllen|Adressen speichern",
                    "Uzupełniaj formularze|Zapisuj adresy"), row, w=520, h=48, advance=False)
    s.add("Toggle", "", row, flags=["clickable", "checkable"], x=600, w=88, h=48, advance=False)
    s.end_row(80)
    lst = s.add("List", "", c, flags=["scrollable"], h=0, advance=False)
    s.add("Text", w(g, "Addresses|Contact info", "Adressen|Kontaktdaten", "Adresy|Dane kontaktowe"), lst, h=36)
    for _ in range(g.r.randint(1, 3)):
        sub = text(("ADDRESS", f"{g.address()}, {g.r.choice(L.CITIES)}"))
        if g.r.random() < 0.25:
            sub = text(("EMAIL", g.email()))
        link_row(g, s, lst, text(("NAME", g.name())), sub, "›")
    if g.r.random() < 0.6:
        s.add("Text", w(g, "Payment cards|Cards", "Zahlungskarten|Karten", "Karty płatnicze|Karty"), lst, h=36)
        for _ in range(g.r.randint(1, 2)):
            brand = g.r.choice(["Visa", "Mastercard", "Maestro"])
            link_row(g, s, lst, text(brand, " •••• ", ("ID", f"{g.r.randint(0, 9999):04d}")),
                     text(("NAME", g.name())), "›")
    return s


@template("oh_browser_menu")
def browser_menu(g: Gen) -> Screen:
    """The main menu and the browser's settings: chrome, apart from a signed-in account."""
    s = screen(g)
    signed_in = g.r.random() < 0.5
    if g.r.random() < 0.5:
        c = box(s, "Column")
        address_bar(g, s, c, url(g))
        article(g, s, web(s, c))
        s.y = max(s.y, g.r.randint(820, 960))
        menu = box(s, g.r.choice(["Sheet", "Dialog", "Menu"]), flags=CLICK)
        if signed_in:
            s.add("Text", text(("NAME", g.name())), menu, h=40)
            s.add("Text", text(("EMAIL", g.email())), menu, h=32)
        elif g.r.random() < 0.5:
            s.add("Text", w(g, "Sign in to sync", "Zum Synchronisieren anmelden", "Zaloguj, aby synchronizować"), menu,
                  h=40)
        items = g.r.sample(words(
            g, "New tab|Private tab|Bookmarks|Favorites|History|Downloads|Share|Add bookmark|Desktop site|Find on page|"
               "Translate|Night mode|Settings|Refresh|Contacts|Notifications|More",
            "Neuer Tab|Privater Tab|Lesezeichen|Favoriten|Verlauf|Downloads|Teilen|Hinzufügen|Desktopseite|"
            "Auf Seite suchen|Übersetzen|Nachtmodus|Einstellungen|Neu laden|Kontakte|Mehr",
            "Nowa karta|Karta prywatna|Zakładki|Ulubione|Historia|Pobrane|Udostępnij|Dodaj zakładkę|Wersja na komputer|"
            "Znajdź na stronie|Tłumacz|Tryb nocny|Ustawienia|Odśwież|Kontakty|Więcej"), g.r.randint(6, 12))
        grid = s.add("Grid", "", menu, h=0, advance=False)
        for i, lab in enumerate(items):
            x = 32 + (i % 4) * 166
            item = s.add("GridItem", "", grid, flags=CLICK, x=x, w=156, h=110, advance=False)
            s.add("SymbolGlyph", "", item, x=x + 54, w=48, h=48, advance=False)
            s.y += 60
            s.add("Text", lab, item, x=x, w=156, h=32, advance=False)
            s.y -= 60
            if i % 4 == 3 or i == len(items) - 1:
                s.y += 120
        return s
    c = library_head(g, s, w(g, "Settings|Browser settings", "Einstellungen", "Ustawienia"),
                     w(g, "Help|More", "Hilfe|Mehr", "Pomoc|Więcej"))
    lst = s.add("List", "", c, flags=["scrollable"], h=0, advance=False)
    if signed_in:
        link_row(g, s, lst, text(("NAME", g.name())), text(("EMAIL", g.email())), "›")
    rows = words(g, "Search engine|Home page|Autofill|Saved passwords|Privacy and security|Clear browsing data|"
                    "Notifications|Sounds|Language|Default browser|Advanced|Downloads|About",
                 "Suchmaschine|Startseite|Ausfüllen|Passwörter|Datenschutz und Sicherheit|Browserdaten löschen|"
                 "Benachrichtigungen|Töne|Sprache|Standardbrowser|Erweitert|Downloads|Info",
                 "Wyszukiwarka|Strona główna|Autouzupełnianie|Hasła|Prywatność i bezpieczeństwo|Wyczyść dane|"
                 "Powiadomienia|Dźwięki|Język|Domyślna przeglądarka|Zaawansowane|Pobrane|Informacje")
    for lab in g.r.sample(rows, g.r.randint(5, 9)):
        row = s.row(lst, h=80, role="ListItem")
        s.add("Text", lab, row, w=420, h=48, advance=False)
        if g.r.random() < 0.35:
            s.add("Text", w(g, "Default|On|Off|English|Chinese|Bing|Ask first|4.1.3 MB",
                            "Standard|Ein|Aus|Deutsch|Chinesisch|Bing|Nachfragen",
                            "Domyślnie|Wł.|Wył.|Polski|Chiński|Bing|Pytaj"), row, x=470, w=170, h=48, advance=False)
        s.add("Text", "›", row, x=650, w=38, h=48, advance=False)
        s.end_row(80)
    return s
