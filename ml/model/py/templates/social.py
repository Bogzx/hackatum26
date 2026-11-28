"""Community and marketplace screens: forum boards, threads and member pages, classifieds results and listings,
group and event pages, comment sections and review pages, in EN, DE and PL.

Synthetic data only, labelled by construction. Authors, sellers, members, reviewers and their handles are
labelled; boards, categories, ranks, badges, item titles, venues, filters and buttons are not, even when they look
like a name. Most templates also put one of the screen's personal strings into such a harmless slot
(`Cast.harmless`), so the same text is labelled in one place and not in another.
"""

from __future__ import annotations

import lexicon as L
from gen import Gen, Screen, Text, text

from templates import template
from templates.comms import Cast, Words, buttons, handle, item, pick, some

BOARDS: Words = (
    [
        "General Discussion",
        "Introductions",
        "Help and Support",
        "Show and Tell",
        "Buy and Sell",
        "Off Topic",
        "Announcements",
        "Garden Corner",
        "Home Repair",
        "Local News",
        "Lost and Found",
        "Ride Sharing",
        "Cooking",
        "Photography",
    ],
    [
        "Allgemeines",
        "Vorstellungen",
        "Hilfe und Support",
        "Zeig her",
        "Suche und Biete",
        "Plauderecke",
        "Ankündigungen",
        "Gartenecke",
        "Heimwerken",
        "Lokales",
        "Fundbüro",
        "Mitfahrgelegenheit",
        "Kochen",
    ],
    [
        "Dyskusje ogólne",
        "Przywitaj się",
        "Pomoc",
        "Pochwal się",
        "Kupię i sprzedam",
        "Luźne rozmowy",
        "Ogłoszenia",
        "Ogród",
        "Majsterkowanie",
        "Sprawy lokalne",
        "Biuro rzeczy",
        "Wspólne przejazdy",
        "Kuchnia",
    ],
)
TOPICS: Words = (
    [
        "Best way to repot tomatoes?",
        "Rules for new members",
        "Weekly open thread",
        "Looking for a plumber",
        "Bike stolen near the station",
        "Recipe swap",
        "Which router should I buy?",
        "Street party this summer",
        "Parking changes",
        "Found keys at the playground",
        "Camera advice wanted",
    ],
    [
        "Tomaten richtig umtopfen?",
        "Regeln für neue Mitglieder",
        "Wochenthread",
        "Klempner gesucht",
        "Fahrrad am Bahnhof gestohlen",
        "Rezepttausch",
        "Welcher Router?",
        "Straßenfest im Sommer",
        "Neue Parkregeln",
        "Schlüssel am Spielplatz gefunden",
        "Kameraberatung",
    ],
    [
        "Jak przesadzić pomidory?",
        "Zasady dla nowych",
        "Wątek tygodnia",
        "Szukam hydraulika",
        "Skradziony rower przy dworcu",
        "Wymiana przepisów",
        "Jaki router kupić?",
        "Festyn uliczny latem",
        "Zmiany w parkowaniu",
        "Znalezione klucze",
        "Porada o aparacie",
    ],
)
RANKS: Words = (
    [
        "Newbie",
        "Member",
        "Senior Member",
        "Moderator",
        "Admin",
        "Top Contributor",
        "Regular",
        "Trusted Seller",
        "Original Poster",
        "Local Guide",
        "Verified",
    ],
    [
        "Neuling",
        "Mitglied",
        "Stammgast",
        "Moderator",
        "Admin",
        "Top-Beitragende",
        "Vielschreiber",
        "Geprüfter Verkäufer",
        "Themenstarter",
        "Ortskundig",
        "Verifiziert",
    ],
    [
        "Nowicjusz",
        "Użytkownik",
        "Stały bywalec",
        "Moderator",
        "Administrator",
        "Aktywny autor",
        "Weteran",
        "Zaufany sprzedawca",
        "Autor wątku",
        "Lokalny ekspert",
        "Zweryfikowany",
    ],
)
THREAD_ACTIONS: Words = (
    ["Reply", "Quote", "Report", "Share", "Follow thread", "Bookmark", "Thank", "Mark as solved"],
    ["Antworten", "Zitieren", "Melden", "Teilen", "Thema folgen", "Merken", "Danke", "Als gelöst"],
    ["Odpowiedz", "Cytuj", "Zgłoś", "Udostępnij", "Obserwuj wątek", "Zapisz", "Dziękuję", "Rozwiązane"],
)
SORTS: Words = (
    ["Newest", "Oldest", "Top", "Unanswered", "Hot", "Following", "Pinned", "Solved"],
    ["Neueste", "Älteste", "Beste", "Unbeantwortet", "Beliebt", "Abonniert", "Angepinnt", "Gelöst"],
    [
        "Najnowsze",
        "Najstarsze",
        "Najlepsze",
        "Bez odpowiedzi",
        "Gorące",
        "Obserwowane",
        "Przypięte",
        "Rozwiązane",
    ],
)
CATEGORIES: Words = (
    [
        "Furniture",
        "Electronics",
        "Vehicles",
        "Baby and Kids",
        "Garden",
        "Sports",
        "Books",
        "Clothing",
        "Free Stuff",
        "Pets",
        "Services",
        "Housing",
        "Jobs",
        "Collectibles",
    ],
    [
        "Möbel",
        "Elektronik",
        "Fahrzeuge",
        "Baby und Kind",
        "Garten",
        "Sport",
        "Bücher",
        "Kleidung",
        "Zu verschenken",
        "Haustiere",
        "Dienstleistungen",
        "Wohnen",
        "Jobs",
        "Sammeln",
    ],
    [
        "Meble",
        "Elektronika",
        "Motoryzacja",
        "Dla dzieci",
        "Ogród",
        "Sport",
        "Książki",
        "Ubrania",
        "Oddam za darmo",
        "Zwierzęta",
        "Usługi",
        "Mieszkania",
        "Praca",
        "Kolekcje",
    ],
)
ITEMS: Words = (
    [
        "Oak dining table",
        "Mountain bike",
        "Baby stroller",
        "Gaming chair",
        "Vintage lamp",
        "Washing machine",
        "Acoustic guitar",
        "Bookshelf",
        "Winter tyres",
        "Coffee machine",
        "Kids desk",
        "Camping tent",
    ],
    [
        "Esstisch Eiche",
        "Mountainbike",
        "Kinderwagen",
        "Gamingstuhl",
        "Vintage Lampe",
        "Waschmaschine",
        "Akustikgitarre",
        "Bücherregal",
        "Winterreifen",
        "Kaffeemaschine",
        "Kinderschreibtisch",
        "Zelt",
    ],
    [
        "Stół dębowy",
        "Rower górski",
        "Wózek dziecięcy",
        "Fotel gamingowy",
        "Lampa retro",
        "Pralka",
        "Gitara akustyczna",
        "Regał",
        "Opony zimowe",
        "Ekspres do kawy",
        "Biurko dziecięce",
        "Namiot",
    ],
)
CONDITIONS: Words = (
    [
        "Like new",
        "Used",
        "Good condition",
        "New with tags",
        "For parts",
        "Negotiable",
        "Pickup only",
        "Shipping available",
        "Reserved",
        "Sold",
    ],
    [
        "Wie neu",
        "Gebraucht",
        "Guter Zustand",
        "Neu mit Etikett",
        "Defekt",
        "Verhandlungsbasis",
        "Nur Abholung",
        "Versand möglich",
        "Reserviert",
        "Verkauft",
    ],
    [
        "Jak nowy",
        "Używany",
        "Stan dobry",
        "Nowy z metką",
        "Na części",
        "Do negocjacji",
        "Odbiór osobisty",
        "Wysyłka",
        "Rezerwacja",
        "Sprzedane",
    ],
)
LISTING_ACTIONS: Words = (
    [
        "Message seller",
        "Make an offer",
        "Save",
        "Share",
        "Report listing",
        "Show number",
        "Buy now",
        "Follow seller",
    ],
    [
        "Nachricht senden",
        "Angebot machen",
        "Merken",
        "Teilen",
        "Anzeige melden",
        "Nummer zeigen",
        "Direkt kaufen",
        "Folgen",
    ],
    [
        "Napisz",
        "Złóż ofertę",
        "Zapisz",
        "Udostępnij",
        "Zgłoś ogłoszenie",
        "Pokaż numer",
        "Kup teraz",
        "Obserwuj",
    ],
)
EVENTS: Words = (
    [
        "Spring Cleanup",
        "Board Game Night",
        "Morning Run",
        "Open Mic",
        "Neighbourhood Picnic",
        "Repair Workshop",
        "Book Swap",
        "Charity Bake Sale",
        "Beginner Salsa",
    ],
    [
        "Frühjahrsputz",
        "Spieleabend",
        "Morgenlauf",
        "Offene Bühne",
        "Nachbarschaftspicknick",
        "Reparaturcafé",
        "Büchertausch",
        "Kuchenbasar",
        "Salsa für Anfänger",
    ],
    [
        "Wiosenne porządki",
        "Wieczór planszówek",
        "Poranny bieg",
        "Otwarta scena",
        "Piknik sąsiedzki",
        "Warsztat naprawczy",
        "Wymiana książek",
        "Kiermasz ciast",
        "Salsa od podstaw",
    ],
)
VENUES: Words = (
    [
        "Community Hall",
        "Central Park",
        "Public Library",
        "Online",
        "Sports Centre",
        "Market Square",
        "Youth Club",
    ],
    ["Gemeindehaus", "Stadtpark", "Stadtbücherei", "Online", "Sporthalle", "Marktplatz", "Jugendzentrum"],
    ["Dom kultury", "Park miejski", "Biblioteka", "Online", "Hala sportowa", "Rynek", "Klub młodzieżowy"],
)
RSVP: Words = (
    ["Going", "Interested", "Maybe", "Can't go", "Invite", "Share event", "Add to calendar"],
    ["Zusagen", "Interessiert", "Vielleicht", "Absagen", "Einladen", "Termin teilen", "Zum Kalender"],
    ["Wezmę udział", "Zainteresowany", "Może", "Nie mogę", "Zaproś", "Udostępnij", "Do kalendarza"],
)
GROUP_TABS: Words = (
    ["About", "Discussion", "Events", "Members", "Photos", "Files", "Rules"],
    ["Info", "Beiträge", "Termine", "Mitglieder", "Fotos", "Dateien", "Regeln"],
    ["Informacje", "Dyskusja", "Wydarzenia", "Członkowie", "Zdjęcia", "Pliki", "Regulamin"],
)
COMMENT_ACTIONS: Words = (
    ["Reply", "Like", "Hide", "Report", "View replies", "Edit", "Pin comment", "Translate"],
    [
        "Antworten",
        "Gefällt mir",
        "Ausblenden",
        "Melden",
        "Antworten anzeigen",
        "Bearbeiten",
        "Anheften",
        "Übersetzen",
    ],
    ["Odpowiedz", "Lubię to", "Ukryj", "Zgłoś", "Zobacz odpowiedzi", "Edytuj", "Przypnij", "Przetłumacz"],
)
REVIEW_TITLES: Words = (
    [
        "Great service",
        "Would come again",
        "Not worth it",
        "Friendly staff",
        "Quick delivery",
        "As described",
        "Disappointed",
        "Highly recommended",
    ],
    [
        "Toller Service",
        "Gerne wieder",
        "Lohnt nicht",
        "Nettes Personal",
        "Schnelle Lieferung",
        "Wie beschrieben",
        "Enttäuscht",
        "Sehr empfehlenswert",
    ],
    [
        "Świetna obsługa",
        "Wrócę na pewno",
        "Nie warto",
        "Miła załoga",
        "Szybka dostawa",
        "Zgodne z opisem",
        "Rozczarowanie",
        "Bardzo polecam",
    ],
)
REVIEW_FILTERS: Words = (
    ["Most relevant", "With photos", "5 stars", "1 star", "Verified purchase", "Recent", "Critical"],
    ["Relevanteste", "Mit Fotos", "5 Sterne", "1 Stern", "Verifizierter Kauf", "Aktuell", "Kritisch"],
    [
        "Najtrafniejsze",
        "Ze zdjęciami",
        "5 gwiazdek",
        "1 gwiazdka",
        "Zweryfikowany zakup",
        "Ostatnie",
        "Krytyczne",
    ],
)
AGO: Words = (
    ["2 hours ago", "yesterday", "3 days ago", "last week", "just now", "a month ago"],
    ["vor 2 Stunden", "gestern", "vor 3 Tagen", "letzte Woche", "gerade eben", "vor einem Monat"],
    ["2 godziny temu", "wczoraj", "3 dni temu", "tydzień temu", "przed chwilą", "miesiąc temu"],
)


def author(g: Gen, c: Cast) -> Text:
    """A member as a community shows them: a full name, a first name or a handle."""
    k = g.r.random()
    if k < 0.45:
        return text(c.name())
    if k < 0.65:
        return text(c.given())
    return text(c._keep("NAME", handle(g)))


def when(g: Gen) -> Text:
    return text(("DATE", g.date())) if g.r.random() < 0.4 else text(pick(g, AGO))


def count(g: Gen, words: Words) -> str:
    return f"{g.r.randint(1, 900)} {pick(g, words)}"


def tabs(g: Gen, s: Screen, words: Words, lo: int = 2, hi: int = 4) -> None:
    buttons(g, s, some(g, words, lo, hi), s.row(0, flags=(), h=56), 48)


def chips(g: Gen, s: Screen, c: Cast, words: Words) -> None:
    """Tag chips; one may repeat a personal string of the screen, as a tag or board named alike would."""
    labels = some(g, words, 1, 2)
    if g.r.random() < 0.5:
        labels.append(c.harmless(words))
    buttons(g, s, labels, h=40)


@template("forum_board")
def forum_board(g: Gen) -> Screen:
    s = Screen("train.forum")
    c = Cast(g)
    g.header(s, pick(g, BOARDS), back=g.r.random() < 0.6)
    s.add(
        "Search",
        "",
        flags=["clickable", "editable"],
        hint=pick(g, (["Search the forum"], ["Forum durchsuchen"], ["Szukaj na forum"])),
    )
    tabs(g, s, SORTS)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    started = pick(g, (["by ", "Started by ", ""], ["von ", "Erstellt von ", ""], ["przez ", "Autor: ", ""]))
    for _ in range(g.r.randint(3, 6)):
        by = author(g, c)
        line = text(started + by.s)
        line.spans = [(a + len(started), b + len(started), t) for a, b, t in by.spans]
        topic = pick(g, TOPICS)
        lines: list[Text | str] = [
            line,
            count(g, (["replies", "views"], ["Antworten", "Aufrufe"], ["odpowiedzi", "wyświetleń"])),
        ]
        if g.r.random() < 0.3:
            lines.append(pick(g, SORTS) if g.r.random() < 0.5 else pick(g, BOARDS))
        item(
            g,
            s,
            lst,
            topic,
            lines,
            when(g),
            avatar=g.initials(by.s.lstrip("@")) if g.r.random() < 0.4 else "",
        )
    if g.r.random() < 0.7:
        s.add(
            "Text",
            pick(
                g,
                (
                    ["Other boards", "Subforums"],
                    ["Weitere Foren", "Unterforen"],
                    ["Inne działy", "Poddziały"],
                ),
            ),
            h=32,
        )
        for _ in range(g.r.randint(1, 3)):
            item(
                g,
                s,
                0,
                c.harmless(BOARDS),
                [count(g, (["topics", "posts"], ["Themen", "Beiträge"], ["tematów", "postów"]))],
            )
    s.add(
        "Button",
        pick(
            g,
            (
                ["New topic", "Ask a question"],
                ["Neues Thema", "Frage stellen"],
                ["Nowy temat", "Zadaj pytanie"],
            ),
        ),
        flags=["clickable"],
        x=440,
        w=248,
    )
    return s


@template("forum_thread")
def forum_thread(g: Gen) -> Screen:
    s = Screen("train.forum")
    c = Cast(g)
    g.header(s, pick(g, TOPICS))
    chips_first = g.r.random() < 0.3
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    op: Text | None = None
    for i in range(g.r.randint(2, 4)):
        by = author(g, c)
        op = op or by
        post = s.add("Column", "", lst, h=0, advance=False)
        s.add("Text", g.initials(by.s.lstrip("@")), post, w=72, h=72, advance=False)
        s.add("Text", by, post, x=120, w=380, h=36, advance=False)
        s.add("Text", f"#{i + 1}", post, x=620, w=60, h=28, advance=False)
        s.y += 40
        s.add("Text", pick(g, RANKS), post, x=120, w=260, h=28, advance=False)
        s.add("Text", when(g), post, x=400, w=200, h=28)
        s.y += 16
        if i and g.r.random() < 0.3:
            quote = text(pick(g, (["Quote from "], ["Zitat von "], ["Cytat: "])))
            quote.add(op.s, "NAME")
            s.add("Text", quote, post, x=64, h=32)
        body = g.message()
        if g.r.random() < 0.25:
            body.add(" @").add(c.given()[1], "NAME")
        s.add("Text", body, post, h=96)
        if g.r.random() < 0.25:
            s.add("Text", text("-- ", c.given()), post, h=28)
        buttons(g, s, some(g, THREAD_ACTIONS, 2, 3), post, 40)
    if chips_first or g.r.random() < 0.6:
        chips(g, s, c, BOARDS)
    s.add(
        "TextArea",
        "",
        flags=["clickable", "editable"],
        h=120,
        hint=pick(g, (["Write a reply"], ["Antwort schreiben"], ["Napisz odpowiedź"])),
    )
    s.add("Button", pick(g, (["Post reply"], ["Absenden"], ["Opublikuj"])), flags=["clickable"], x=440, w=248)
    return s


@template("forum_member")
def member_page(g: Gen) -> Screen:
    s = Screen("train.forum")
    c = Cast(g)
    nick = c._keep("NAME", handle(g)) if g.r.random() < 0.5 else c.name()
    g.header(
        s,
        text(nick)
        if g.r.random() < 0.5
        else text(pick(g, (["Member profile"], ["Mitgliederprofil"], ["Profil użytkownika"]))),
    )
    s.add("Image", "", w=160, h=160)
    s.add("Text", text(nick), h=48)
    s.add("Text", pick(g, RANKS), h=32)
    rows = [
        (pick(g, (["Real name"], ["Name"], ["Imię i nazwisko"])), text(c.name())),
        (pick(g, (["Location"], ["Wohnort"], ["Miejscowość"])), text(g.r.choice(L.CITIES))),
        (pick(g, (["Joined"], ["Registriert"], ["Dołączył"])), text(("DATE", g.date()))),
        (pick(g, (["Posts"], ["Beiträge"], ["Posty"])), text(str(g.r.randint(1, 4000)))),
        (pick(g, (["Email"], ["E-Mail"], ["E-mail"])), text(("EMAIL", g.email()))),
        (pick(g, (["Signature"], ["Signatur"], ["Podpis"])), text(c.given())),
        (pick(g, (["Favourite board"], ["Lieblingsforum"], ["Ulubiony dział"])), text(c.harmless(BOARDS))),
        (pick(g, (["Referred by"], ["Geworben von"], ["Polecony przez"])), author(g, c)),
    ]
    for label, value in g.r.sample(rows, g.r.randint(3, 6)):
        row = s.row(0, flags=(), h=72)
        s.add("Text", label, row, w=240, h=32, advance=False)
        s.add("Text", value, row, x=296, w=392, h=32, advance=False)
        s.end_row(72)
    buttons(
        g,
        s,
        some(
            g,
            (
                ["Send message", "Follow", "Ignore", "Report", "View posts"],
                ["Nachricht", "Folgen", "Ignorieren", "Melden", "Beiträge ansehen"],
                ["Wyślij wiadomość", "Obserwuj", "Ignoruj", "Zgłoś", "Zobacz posty"],
            ),
            2,
            3,
        ),
    )
    s.add(
        "Text",
        pick(
            g, (["Badges", "Recent topics"], ["Abzeichen", "Letzte Themen"], ["Odznaki", "Ostatnie tematy"])
        ),
        h=32,
    )
    for _ in range(g.r.randint(1, 3)):
        item(g, s, 0, pick(g, RANKS) if g.r.random() < 0.5 else pick(g, TOPICS), [when(g)])
    return s


@template("classifieds_results")
def classifieds_results(g: Gen) -> Screen:
    s = Screen("train.market")
    c = Cast(g)
    g.header(s, pick(g, CATEGORIES), back=g.r.random() < 0.5)
    s.add(
        "Search",
        "",
        flags=["clickable", "editable"],
        hint=pick(g, (["Search listings"], ["Anzeigen suchen"], ["Szukaj ogłoszeń"])),
    )
    tabs(g, s, CATEGORIES)
    if g.r.random() < 0.6:
        s.add("Text", f"{g.r.choice(L.CITIES)} · {g.r.randint(2, 50)} km", h=32)
    grid = s.add(g.r.choice(["List", "Grid"]), "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(3, 6)):
        card = s.add("Column", "", grid, flags=["clickable"], h=0, advance=False)
        title = pick(g, ITEMS)
        if g.r.random() < 0.2:
            title = c.harmless(ITEMS)  # a product or brand line named like a person or firm
        s.add("Text", title, card, w=460, h=36, advance=False)
        s.add("Text", g.amount(), card, x=500, w=188, h=36)  # an ad's public price
        s.add("Text", pick(g, CONDITIONS), card, w=300, h=28, advance=False)
        s.add("Text", g.r.choice(L.CITIES), card, x=360, w=180, h=28, advance=False)
        s.add("Text", when(g), card, x=548, w=140, h=28)
        if g.r.random() < 0.75:
            s.add(
                "Text",
                text(c.sender(0.75)) if g.r.random() < 0.75 else author(g, c),
                card,
                w=420,
                h=28,
                advance=False,
            )
            s.add("Text", f"★ {g.r.randint(30, 50) / 10} ({g.r.randint(1, 300)})", card, x=500, w=188, h=28)
        s.y += 12
    s.add(
        "Button",
        pick(
            g,
            (
                ["Post an ad", "Sell something"],
                ["Anzeige aufgeben", "Verkaufen"],
                ["Dodaj ogłoszenie", "Sprzedaj"],
            ),
        ),
        flags=["clickable"],
        x=440,
        w=248,
    )
    return s


@template("classifieds_listing")
def classifieds_listing(g: Gen) -> Screen:
    s = Screen("train.market")
    c = Cast(g)
    g.header(s, pick(g, CATEGORIES))
    s.add("Image", "", h=240)
    s.add("Text", pick(g, ITEMS), h=48)
    s.add("Text", g.amount(), h=48)  # the ad's public price
    buttons(g, s, some(g, CONDITIONS, 1, 3), h=40)
    s.add("Text", g.message(), h=96)
    if g.r.random() < 0.6:
        line = text(
            pick(g, (["Ask for ", "Call "], ["Fragt nach ", "Ruft an: "], ["Pytać o ", "Kontakt: "])),
            c.given(),
        )
        if g.r.random() < 0.6:
            line.add(", ").add(g.phone(), "PHONE")
        s.add("Text", line, h=48)
    if g.r.random() < 0.6:
        s.add("Text", pick(g, (["Pickup location"], ["Abholort"], ["Miejsce odbioru"])), h=32)
        s.add("Text", text(("ADDRESS", g.address())) if g.r.random() < 0.6 else g.r.choice(L.CITIES), h=40)
    s.add(
        "Text",
        pick(g, (["Seller", "Offered by"], ["Anbieter", "Angeboten von"], ["Sprzedający", "Ogłoszenie od"])),
        h=32,
    )
    seller = c.sender(0.75)
    item(
        g,
        s,
        0,
        text(seller),
        [
            text(pick(g, (["Member since "], ["Aktiv seit "], ["Na portalu od "])), ("DATE", g.date())),
            pick(g, RANKS),
        ],
        avatar=g.initials(seller[1]),
    )
    buttons(g, s, some(g, LISTING_ACTIONS, 2, 3))
    s.add(
        "Text",
        pick(
            g,
            (
                ["Similar listings", "More like this"],
                ["Ähnliche Anzeigen", "Mehr davon"],
                ["Podobne ogłoszenia", "Zobacz też"],
            ),
        ),
        h=32,
    )
    for _ in range(g.r.randint(1, 3)):
        item(g, s, 0, c.harmless(ITEMS), [pick(g, CONDITIONS)], text(g.amount()))
    return s


@template("group_event")
def group_event(g: Gen) -> Screen:
    s = Screen("train.community")
    c = Cast(g)
    g.header(
        s, pick(g, (["Event", "Event details"], ["Termin", "Veranstaltung"], ["Wydarzenie", "Szczegóły"]))
    )
    s.add("Image", "", h=200)
    s.add("Text", pick(g, EVENTS), h=56)
    s.add("Text", text(("DATE", g.date()), " · ", ("DATE", g.time())), h=32)
    private = g.r.random() < 0.35
    s.add("Text", text(("ADDRESS", g.address())) if private else pick(g, VENUES), h=32)
    host = c.sender(0.7)
    s.add("Text", text(pick(g, (["Hosted by "], ["Veranstaltet von "], ["Organizator: "])), host), h=32)
    buttons(g, s, some(g, RSVP, 2, 3))
    s.add("Text", g.message(), h=96)
    going = (["going", "interested"], ["Zusagen", "interessiert"], ["weźmie udział", "zainteresowanych"])
    s.add("Text", count(g, going), h=32)
    if g.r.random() < 0.4:
        line = text(c.given(), ", ", c.given())
        line.add(pick(g, ([" and 12 others"], [" und 12 weitere"], [" i 12 innych"])))
        s.add("Text", line, h=32)
    for _ in range(g.r.randint(2, 5)):
        who = author(g, c)
        item(
            g, s, 0, who, [pick(g, RSVP)], avatar=g.initials(who.s.lstrip("@")) if g.r.random() < 0.6 else ""
        )
    if g.r.random() < 0.6:
        s.add(
            "Text",
            pick(
                g,
                (
                    ["Bring along", "More events"],
                    ["Mitbringen", "Weitere Termine"],
                    ["Zabierz ze sobą", "Więcej wydarzeń"],
                ),
            ),
            h=32,
        )
        for _ in range(g.r.randint(1, 3)):
            item(g, s, 0, c.harmless(EVENTS), [pick(g, VENUES)])
    return s


@template("group_page")
def group_page(g: Gen) -> Screen:
    s = Screen("train.community")
    c = Cast(g)
    name = pick(g, BOARDS)
    g.header(s, name)
    s.add("Image", "", h=160)
    s.add("Text", name, h=48)
    public = (
        ["Public group", "Private group"],
        ["Öffentliche Gruppe", "Private Gruppe"],
        ["Grupa publiczna", "Grupa prywatna"],
    )
    members = (["members"], ["Mitglieder"], ["członków"])
    s.add("Text", f"{pick(g, public)} · {count(g, members)}", h=32)
    buttons(
        g,
        s,
        some(
            g,
            (
                ["Join group", "Invite", "Leave", "Notifications", "Share"],
                ["Beitreten", "Einladen", "Verlassen", "Mitteilungen", "Teilen"],
                ["Dołącz", "Zaproś", "Opuść", "Powiadomienia", "Udostępnij"],
            ),
            2,
            3,
        ),
    )
    tabs(g, s, GROUP_TABS, 3, 4)
    if g.r.random() < 0.5:  # member list
        s.add(
            "Text",
            pick(
                g,
                (
                    ["Admins and moderators", "New members"],
                    ["Admins", "Neue Mitglieder"],
                    ["Administratorzy", "Nowi członkowie"],
                ),
            ),
            h=32,
        )
        for _ in range(g.r.randint(3, 6)):
            who = author(g, c)
            item(
                g,
                s,
                0,
                who,
                [pick(g, RANKS)],
                pick(g, (["Add", "Message"], ["Hinzufügen", "Schreiben"], ["Dodaj", "Napisz"])),
                avatar=g.initials(who.s.lstrip("@")) if g.r.random() < 0.5 else "",
            )
    else:  # posts
        for _ in range(g.r.randint(2, 3)):
            by = author(g, c)
            post = s.add("Column", "", flags=["clickable"], h=0, advance=False)
            s.add("Text", by, post, w=420, h=36, advance=False)
            s.add("Text", when(g), post, x=500, w=188, h=28)
            s.y += 8
            s.add("Text", g.message(), post, h=96)
            buttons(g, s, some(g, COMMENT_ACTIONS, 2, 3), post, 40)
    s.add("Text", pick(g, (["Related groups"], ["Ähnliche Gruppen"], ["Podobne grupy"])), h=32)
    for _ in range(g.r.randint(1, 3)):
        item(g, s, 0, c.harmless(BOARDS), [count(g, members)])
    return s


@template("comment_section")
def comment_section(g: Gen) -> Screen:
    s = Screen("train.community")
    c = Cast(g)
    g.header(s, f"{g.r.randint(2, 300)} " + pick(g, (["comments"], ["Kommentare"], ["komentarzy"])))
    tabs(g, s, SORTS, 2, 3)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(3, 5)):
        reply = g.r.random() < 0.3
        x = 112 if reply else 32
        by = author(g, c)
        box = s.add("Column", "", lst, h=0, advance=False)
        s.add("Text", by, box, x=x, w=360, h=32, advance=False)
        if g.r.random() < 0.3:
            s.add("Text", pick(g, RANKS), box, x=x + 368, w=120, h=28, advance=False)
        s.add("Text", when(g), box, x=548, w=140, h=28)
        body = g.message()
        if reply:
            to = c.given()[1]
            out = text(("NAME", to), " ")
            off = len(out.s)
            out.s += body.s
            out.spans += [(a + off, b + off, t) for a, b, t in body.spans]
            body = out
        s.add("Text", body, box, x=x, w=688 - x, h=72)
        buttons(g, s, some(g, COMMENT_ACTIONS, 2, 3), box, 40)
    if g.r.random() < 0.5:
        chips(g, s, c, CATEGORIES)
    hint = pick(
        g,
        (
            ["Add a comment", "Comment as "],
            ["Kommentar schreiben", "Kommentieren als "],
            ["Dodaj komentarz", "Komentuj jako "],
        ),
    )
    if hint.endswith(" "):
        s.add("Text", text(hint, c.name()), h=32)
        hint = ""
    s.add("TextInput", "", flags=["clickable", "editable"], hint=hint, h=64, w=520, advance=False)
    s.add("Button", pick(g, (["Post"], ["Posten"], ["Dodaj"])), flags=["clickable"], x=568, w=120, h=64)
    return s


@template("review_page")
def review_page(g: Gen) -> Screen:
    s = Screen("train.reviews")
    c = Cast(g)
    business = c.org() if g.r.random() < 0.7 else c.name()
    g.header(
        s,
        text(business)
        if g.r.random() < 0.5
        else text(pick(g, (["Reviews", "Ratings"], ["Bewertungen", "Rezensionen"], ["Opinie", "Oceny"]))),
    )
    s.add("Text", text(business), h=48)
    reviews = (["reviews", "ratings"], ["Bewertungen", "Rezensionen"], ["opinii", "ocen"])
    s.add("Text", f"★ {g.r.randint(20, 50) / 10} · {count(g, reviews)}", h=32)
    tabs(g, s, REVIEW_FILTERS, 2, 4)
    if g.r.random() < 0.6:
        chips(g, s, c, CATEGORIES)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(2, 4)):
        by = author(g, c)
        box = s.add("Column", "", lst, h=0, advance=False)
        s.add("Text", by, box, w=420, h=36, advance=False)
        s.add("Text", "★" * g.r.randint(1, 5), box, x=500, w=188, h=32)
        s.add("Text", pick(g, REVIEW_TITLES), box, w=420, h=32, advance=False)
        s.add("Text", when(g), box, x=500, w=188, h=28)
        s.add("Text", g.message() if g.r.random() < 0.7 else pick(g, REVIEW_TITLES) + ".", box, h=72)
        if g.r.random() < 0.3:
            s.add(
                "Text",
                text(pick(g, (["Response from "], ["Antwort von "], ["Odpowiedź od "])), business),
                box,
                x=64,
                h=32,
            )
            s.add(
                "Text",
                text(pick(g, (["Thank you, "], ["Vielen Dank, "], ["Dziękujemy, "])), c.given(), "!"),
                box,
                x=64,
                h=32,
            )
        buttons(
            g,
            s,
            some(
                g,
                (
                    ["Helpful", "Report", "Share", "Translate"],
                    ["Hilfreich", "Melden", "Teilen", "Übersetzen"],
                    ["Pomocne", "Zgłoś", "Udostępnij", "Przetłumacz"],
                ),
                2,
                3,
            ),
            box,
            40,
        )
    s.add(
        "Button",
        pick(g, (["Write a review"], ["Bewertung schreiben"], ["Dodaj opinię"])),
        flags=["clickable"],
        x=400,
        w=288,
    )
    return s
