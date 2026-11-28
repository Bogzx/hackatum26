"""Family `wallet`: digital IDs and passes, ticket wallets, loyalty cards, parking and transit cards, government
service apps and parcel pickup codes, in EN/DE/PL. Synthetic data only.

Labels by construction, decided by the slot: the holder's name, numbers and codes, and the firms whose cards or
parcels the user has, are labelled; the same strings in a catalogue of programmes, events, themes or issuers to
add are not.
"""

from __future__ import annotations

from gen import Gen, Screen, Text, text
from templates import template

RECENT = 24  # how many of the user's strings stay available to harmless slots


# ---- same-string pool ----------------------------------------------------------------------------------------
def _remember(g: Gen, value: str) -> str:
    if not hasattr(g, "wallet_recent"):
        g.wallet_recent = []
    g.wallet_recent.append(value)
    del g.wallet_recent[:-RECENT]
    return value


def lookalike(g: Gen) -> str:
    """A name-like string for a harmless slot: half the time one that was the user's a few screens ago."""
    pool = getattr(g, "wallet_recent", [])
    if pool and g.r.random() < 0.5:
        return g.r.choice(pool)
    return _remember(g, g.decoy())


def person(g: Gen) -> tuple[str, str]:
    return "NAME", _remember(g, g.name())


def firm(g: Gen) -> tuple[str, str]:
    return "ORG", _remember(g, g.org())


# ---- values and layout pieces --------------------------------------------------------------------------------
def tr(g: Gen, en: str, de: str, pl: str) -> str:
    return {"en": en, "de": de, "pl": pl}[g.lang]


def pick(g: Gen, en: str, de: str, pl: str) -> str:
    """One of the "|"-separated options of the screen's language."""
    return g.r.choice(tr(g, en, de, pl).split("|"))


def some(g: Gen, k: int, en: str, de: str, pl: str) -> list[str]:
    return g.r.sample(tr(g, en, de, pl).split("|"), k)


def number(g: Gen) -> str:
    """A card or document number."""
    k = g.r.random()
    if k < 0.35:
        return " ".join(str(g.r.randint(1000, 9999)) for _ in range(g.r.randint(2, 4)))
    if k < 0.55:
        return "•••• " + str(g.r.randint(1000, 9999))
    return g.code()


def plate(g: Gen) -> str:
    letters = "".join(g.r.choice("BDFGHKLMNPRSTWXZ") for _ in range(g.r.randint(1, 3)))
    return f"{letters} {g.r.choice('ABCEKMR')}{g.r.choice('ABCEKMR')} {g.r.randint(100, 9999)}"


def pickup_code(g: Gen) -> str:
    d = f"{g.r.randint(0, 999999):06d}"
    return g.r.choice([d, f"{d[:3]} {d[3:]}", d[:4]])


def status(g: Gen) -> str:
    return pick(g, "Active|Expired|Valid|Used|Pending|Ready for pickup|In transit|Suspended|Renew soon|Offline",
                "Aktiv|Abgelaufen|Gültig|Entwertet|Ausstehend|Abholbereit|Unterwegs|Gesperrt|Bald erneuern",
                "Aktywny|Wygasł|Ważny|Wykorzystany|Oczekuje|Gotowa do odbioru|W drodze|Zawieszony|Wkrótce wygasa")


def event(g: Gen) -> str:
    return pick(g, "Summer Open Air|Jazz Night|City Marathon|Food Festival|Museum Pass|Cinema Evening|Winter Market|"
                   "Comedy Club|Day Ticket",
                "Sommer Open Air|Jazzabend|Stadtlauf|Street Food Fest|Museumspass|Kinoabend|Weihnachtsmarkt|Tageskarte",
                "Letni Festiwal|Wieczór Jazzowy|Bieg Miejski|Festiwal Smaków|Karnet Muzealny|Wieczór Filmowy|"
                "Jarmark|Bilet Dzienny")


def topbar(g: Gen, s: Screen, title: str | Text, back: bool = True) -> None:
    g.header(s, title, back=back and g.r.random() < 0.8)


def tabs(g: Gen, s: Screen, labels: list[str]) -> None:
    for i, label in enumerate(labels):
        s.add("Button", label, flags=["clickable"], x=32 + i * 220, w=200, h=48, advance=i == len(labels) - 1)


def pairs(g: Gen, s: Screen, rows: list[tuple[str, Text]], layout: str) -> None:
    """Label and value rows: "above" one over the other, "left" side by side, "grid" two columns of label/value."""
    for i, (label, value) in enumerate(rows):
        if layout == "left":
            s.add("Text", label, w=240, h=40, advance=False)
            s.add("Text", value, x=288, w=400, h=40)
        elif layout == "grid":
            x = 32 + (i % 2) * 340
            s.add("Text", label, x=x, w=320, h=28, advance=False)
            s.y += 32
            s.add("Text", value, x=x, w=320, h=40, advance=False)
            s.y -= 32
            if i % 2 or i == len(rows) - 1:
                s.y += 84
        else:
            s.add("Text", label, h=28)
            s.add("Text", value, h=40)


def buttons(g: Gen, s: Screen, k: int, en: str, de: str, pl: str) -> None:
    for label in some(g, k, en, de, pl):
        s.add("Button", label, flags=["clickable"], h=56)


def item(g: Gen, s: Screen, lst: int, head: Text | str, sub: Text | str, tag: Text | str = "", icon: str = "") -> None:
    row = s.row(lst, h=110)
    if icon:
        s.add("Text", icon, row, h=72, w=72, advance=False)
    x = 128 if icon else 32
    s.add("Text", head, row, x=x, h=40, w=520 - x, advance=False)
    if tag:
        s.add("Text", tag, row, x=540, w=150, h=32, advance=False)
    s.y += 44
    s.add("Text", sub, row, x=x, h=32, advance=False)
    s.y -= 44
    s.end_row(110)


def scroll_list(s: Screen) -> int:
    return s.add("List", "", flags=["scrollable"], h=0, advance=False)


# ---- templates -----------------------------------------------------------------------------------------------
@template("wallet_home")
def wallet_home(g: Gen) -> Screen:
    s = Screen("train.wallet")
    topbar(g, s, pick(g, "Wallet|My Wallet|Passes", "Wallet|Meine Karten|Brieftasche", "Portfel|Moje Karty"), back=False)
    if g.r.random() < 0.4:
        s.add("Text", text(pick(g, "Hi |Welcome back, ", "Hallo |Willkommen zurück, ", "Cześć |Witaj ponownie, "),
                           ("NAME", g.given())), h=40)
    tabs(g, s, some(g, 3, "All|Cards|Tickets|IDs|Passes|Archive", "Alle|Karten|Tickets|Ausweise|Pässe|Archiv",
                    "Wszystkie|Karty|Bilety|Dokumenty|Przepustki|Archiwum"))
    lst = scroll_list(s)
    for _ in range(g.r.randint(3, 6)):
        k = g.r.random()
        if k < 0.3:  # a payment or member card the user holds
            item(g, s, lst, text(firm(g)), text(("ID", number(g))), status(g))
        elif k < 0.5:
            item(g, s, lst, pick(g, "Identity Card|Driving Licence|Health Insurance Card|Student Card|Library Card",
                                 "Personalausweis|Führerschein|Gesundheitskarte|Studierendenausweis|Bibliotheksausweis",
                                 "Dowód Osobisty|Prawo Jazdy|Karta Zdrowia|Legitymacja Studencka|Karta Biblioteczna"),
                 text(person(g)), status(g))
        elif k < 0.7:
            item(g, s, lst, event(g), text(("DATE", g.date()), " · ", ("DATE", g.time())), status(g))
        else:  # an offer: name-like, nobody's data
            item(g, s, lst, lookalike(g), pick(g, "New design|Offer|Tap to add|Featured|Partner programme",
                                               "Neues Design|Angebot|Hinzufügen|Empfohlen|Partnerprogramm",
                                               "Nowy motyw|Oferta|Dotknij, aby dodać|Polecane|Program partnerski"),
                 pick(g, "Add|Free|Get|New", "Hinzufügen|Gratis|Neu", "Dodaj|Darmowe|Nowość"))
    s.add("Button", pick(g, "Add to Wallet|Scan card|+", "Karte hinzufügen|Karte scannen|+",
                         "Dodaj kartę|Zeskanuj|+"), flags=["clickable"])
    return s


@template("wallet_digital_id")
def wallet_digital_id(g: Gen) -> Screen:
    s = Screen("train.eid")
    kind = pick(g, "Identity Card|Driving Licence|Residence Permit|Student ID",
                "Personalausweis|Führerschein|Aufenthaltstitel|Studierendenausweis",
                "Dowód Osobisty|Prawo Jazdy|Karta Pobytu|Legitymacja")
    topbar(g, s, kind)
    s.add("Text", pick(g, "REPUBLIC DOCUMENT|Digital credential|Verified|Specimen layout",
                       "Digitaler Nachweis|Verifiziert|Amtliches Dokument",
                       "Dokument cyfrowy|Zweryfikowano|Dokument urzędowy"), h=32)
    s.add("Image", "", h=200, w=160)
    full = g.name()
    parts = full.split(" ", 1)
    split = len(parts) == 2 and g.r.random() < 0.5
    rows: list[tuple[str, Text]] = []
    if split:
        rows += [(pick(g, "Given names|First name", "Vornamen|Vorname", "Imiona|Imię"), text(("NAME", parts[0]))),
                 (pick(g, "Surname|Family name", "Name|Familienname", "Nazwisko"),
                  text(("NAME", parts[1].upper() if g.r.random() < 0.5 else parts[1])))]
    else:
        rows.append((pick(g, "Name|Holder", "Name|Inhaber", "Imię i nazwisko|Posiadacz"), text(("NAME", _remember(g, full)))))
    rest = [(pick(g, "Date of birth", "Geburtsdatum", "Data urodzenia"), text(("DATE", g.date()))),
            (pick(g, "Document number|Card No.", "Dokumentennummer|Ausweisnr.", "Numer dokumentu|Seria i numer"),
             text(("ID", g.code()))),
            (pick(g, "Valid until|Date of expiry", "Gültig bis|Ablaufdatum", "Ważny do|Data ważności"),
             text(("DATE", g.date()))),
            (pick(g, "Address|Residence", "Anschrift|Wohnort", "Adres|Miejsce zamieszkania"),
             text(("ADDRESS", g.address()))),
            (pick(g, "Nationality", "Staatsangehörigkeit", "Obywatelstwo"),
             text(pick(g, "British|German|Polish|Austrian", "Deutsch|Österreichisch|Polnisch",
                       "Polskie|Niemieckie|Austriackie"))),
            (pick(g, "Issuing authority|Issued by", "Behörde|Ausgestellt von", "Organ wydający|Wydane przez"),
             text(pick(g, "Citizen Office|Licensing Agency|Home Office", "Bürgeramt|Landratsamt|Meldebehörde",
                       "Urząd Miasta|Starostwo|Urząd Wojewódzki"))),
            (pick(g, "Category|Class", "Klasse|Kategorie", "Kategoria"), text(g.r.choice(["B", "A2, B", "BE", "AM"])))]
    rows += g.r.sample(rest, g.r.randint(3, 5))
    pairs(g, s, rows, g.r.choice(["above", "left", "grid"]))
    buttons(g, s, 2, "Show QR code|Share proof of age|Verify|Update document|Remove",
            "QR-Code zeigen|Alter nachweisen|Prüfen|Aktualisieren|Entfernen",
            "Pokaż kod QR|Potwierdź wiek|Zweryfikuj|Zaktualizuj|Usuń")
    return s


@template("wallet_pass_detail")
def wallet_pass_detail(g: Gen) -> Screen:
    s = Screen("train.wallet")
    topbar(g, s, pick(g, "Ticket|Pass details|Entry pass", "Ticket|Passdetails|Eintrittskarte",
                      "Bilet|Szczegóły|Wejściówka"))
    # the title of an event or pass is a thing's name, even when it reads like a person or firm
    s.add("Text", lookalike(g) if g.r.random() < 0.35 else event(g), h=64)
    s.add("Text", status(g), h=32, w=240)
    rows = [(pick(g, "Ticket holder|Attendee|Passenger", "Inhaber|Teilnehmer|Fahrgast",
                  "Posiadacz|Uczestnik|Pasażer"), text(person(g))),
            (pick(g, "Date", "Datum", "Data"), text(("DATE", g.date()))),
            (pick(g, "Doors open|Starts", "Einlass|Beginn", "Wejście od|Początek"), text(("DATE", g.time()))),
            (pick(g, "Booking code|Ticket number|Order", "Buchungscode|Ticketnummer|Bestellung",
                  "Kod rezerwacji|Numer biletu|Zamówienie"), text(("ID", g.code()))),
            (pick(g, "Price|Paid", "Preis|Bezahlt", "Cena|Zapłacono"), text(("AMOUNT", g.amount()))),
            (pick(g, "Seat|Entrance|Block", "Platz|Eingang|Block", "Miejsce|Wejście|Sektor"),
             text(pick(g, "Row 4, Seat 12|Gate B|Standing|North Stand|General",
                       "Reihe 4, Platz 12|Tor B|Stehplatz|Nordtribüne|Freie Wahl",
                       "Rząd 4, miejsce 12|Brama B|Stojące|Trybuna Północna|Dowolne"))),
            (pick(g, "Category|Fare", "Kategorie|Tarif", "Kategoria|Taryfa"),
             text(pick(g, "Adult|Student|Child|Early Bird|VIP", "Erwachsene|Ermäßigt|Kind|Frühbucher|VIP",
                       "Normalny|Ulgowy|Dziecięcy|Przedsprzedaż|VIP")))]
    pairs(g, s, rows[:1] + g.r.sample(rows[1:], g.r.randint(3, 6)), g.r.choice(["above", "left", "grid"]))
    s.add("Image", "", h=240, w=240, x=240)
    if g.r.random() < 0.4:
        s.add("Text", text(pick(g, "Shared with |Transferred from ", "Geteilt mit |Übertragen von ",
                                "Udostępniono: |Przekazane od: "), person(g)), h=40)
    buttons(g, s, 2, "Add to calendar|Transfer ticket|Directions|Refund|Brightness up",
            "In den Kalender|Ticket übertragen|Route|Erstatten|Heller",
            "Dodaj do kalendarza|Przekaż bilet|Dojazd|Zwrot|Rozjaśnij")
    return s


@template("wallet_ticket_list")
def wallet_ticket_list(g: Gen) -> Screen:
    s = Screen("train.tickets")
    topbar(g, s, pick(g, "My Tickets|Ticket Wallet", "Meine Tickets|Ticketspeicher", "Moje Bilety|Schowek"), back=False)
    tabs(g, s, some(g, 3, "Upcoming|Past|Shared|Gifts|Season", "Demnächst|Vergangen|Geteilt|Geschenke|Dauerkarten",
                    "Nadchodzące|Minione|Udostępnione|Prezenty|Karnety"))
    lst = scroll_list(s)
    mode = g.r.choice(["holders", "holders", "events"])
    for _ in range(g.r.randint(3, 6)):
        if mode == "holders":  # one event, several holders: the row title is a person
            item(g, s, lst, text(person(g)), text(event(g), " · ", ("DATE", g.date())), status(g))
        else:
            head = lookalike(g) if g.r.random() < 0.4 else event(g)
            sub = (text(("DATE", g.date()), " · ", pick(g, "2 tickets|Mobile entry|Print at home",
                                                         "2 Tickets|Mobiler Einlass|Zum Ausdrucken",
                                                         "2 bilety|Wejście mobilne|Do druku")))
            item(g, s, lst, head, sub, status(g))
    buttons(g, s, 1, "Import ticket|Find events|Help", "Ticket importieren|Events finden|Hilfe",
            "Importuj bilet|Szukaj wydarzeń|Pomoc")
    return s


@template("wallet_loyalty_cards")
def wallet_loyalty_cards(g: Gen) -> Screen:
    s = Screen("train.loyalty")
    mine = g.r.random() < 0.55
    topbar(g, s, pick(g, "My Cards|Loyalty Cards", "Meine Karten|Kundenkarten", "Moje Karty|Karty Lojalnościowe")
           if mine else pick(g, "Add a Card|All Programmes|Partners", "Karte hinzufügen|Alle Programme|Partner",
                             "Dodaj Kartę|Wszystkie Programy|Partnerzy"))
    s.add("Search", "", flags=["clickable", "editable"],
          hint=pick(g, "Search cards|Find a shop", "Karten suchen|Geschäft finden", "Szukaj kart|Znajdź sklep"))
    if not mine:
        for i, label in enumerate(some(g, 3, "Popular|Grocery|Fashion|Fuel|Pharmacy|Lunch",
                                       "Beliebt|Lebensmittel|Mode|Tanken|Apotheke|Mittagessen",
                                       "Popularne|Spożywcze|Moda|Paliwo|Apteka|Obiady")):
            s.add("Button", label, flags=["clickable"], x=32 + i * 220, w=200, h=48, advance=i == 2)
    lst = scroll_list(s)
    for _ in range(g.r.randint(3, 7)):
        if mine:  # a firm the user is a member of
            who = firm(g)
            sub = (text(("ID", number(g))) if g.r.random() < 0.5 else
                   text(str(g.r.randint(10, 4000)), tr(g, " points", " Punkte", " punktów")))
            item(g, s, lst, text(who), sub, icon=g.initials(who[1]) if g.r.random() < 0.5 else "")
        else:
            name = lookalike(g)
            item(g, s, lst, name, pick(g, "Grocery|Fashion|Bakery|Collect points|Digital card",
                                       "Lebensmittel|Mode|Bäckerei|Punkte sammeln|Digitale Karte",
                                       "Spożywcze|Moda|Piekarnia|Zbieraj punkty|Karta cyfrowa"),
                 pick(g, "Join|Add|New", "Beitreten|Hinzufügen|Neu", "Dołącz|Dodaj|Nowy"),
                 icon=g.initials(name) if g.r.random() < 0.5 else "")
    return s


@template("wallet_loyalty_detail")
def wallet_loyalty_detail(g: Gen) -> Screen:
    s = Screen("train.loyalty")
    topbar(g, s, text(firm(g)))
    s.add("Image", "", h=160)
    s.add("Text", text(("ID", number(g))), h=48)
    rows = [(pick(g, "Member|Cardholder", "Mitglied|Karteninhaber", "Klient|Właściciel karty"), text(person(g))),
            (pick(g, "Points|Balance", "Punkte|Guthaben", "Punkty|Saldo"),
             text(str(g.r.randint(0, 9000))) if g.r.random() < 0.5 else text(("AMOUNT", g.amount()))),
            (pick(g, "Member since", "Mitglied seit", "Klient od"), text(("DATE", g.date()))),
            (pick(g, "Tier|Level", "Stufe|Status", "Poziom|Status"),
             text(pick(g, "Silver|Gold|Basic|Plus|Premium", "Silber|Gold|Basis|Plus|Premium",
                       "Srebrny|Złoty|Podstawowy|Plus|Premium"))),
            (pick(g, "Home store|Favourite branch", "Stammfiliale|Lieblingsfiliale", "Ulubiony sklep|Mój punkt"),
             text(("ADDRESS", g.address()))),
            (pick(g, "Email", "E-Mail", "E-mail"), text(("EMAIL", g.email())))]
    pairs(g, s, g.r.sample(rows, g.r.randint(3, 5)), g.r.choice(["above", "left", "grid"]))
    head = pick(g, "Coupons|Rewards|Offers", "Coupons|Prämien|Angebote", "Kupony|Nagrody|Oferty")
    s.add("Text", head.upper() if g.r.random() < 0.3 else head, h=36)
    for _ in range(g.r.randint(1, 3)):
        offer = lookalike(g) if g.r.random() < 0.3 else pick(
            g, "Free Coffee|10% off Bakery|Double Points|Lunch Deal|Birthday Treat",
            "Gratis Kaffee|10% auf Backwaren|Doppelte Punkte|Mittagsangebot|Geburtstagsgeschenk",
            "Kawa Gratis|10% na Pieczywo|Podwójne Punkty|Zestaw Obiadowy|Prezent Urodzinowy")
        s.add("Text", offer, h=40, w=440, advance=False)
        s.add("Button", pick(g, "Activate|Redeem|Details", "Aktivieren|Einlösen|Details", "Aktywuj|Odbierz|Szczegóły"),
              flags=["clickable"], x=520, w=160, h=48)
    return s


@template("wallet_parking")
def wallet_parking(g: Gen) -> Screen:
    s = Screen("train.parking")
    topbar(g, s, pick(g, "Parking|Active session|Parking permit", "Parken|Laufender Parkvorgang|Parkausweis",
                      "Parkowanie|Trwający postój|Abonament"))
    if g.r.random() < 0.5:
        rows = [(pick(g, "Licence plate|Vehicle", "Kennzeichen|Fahrzeug", "Rejestracja|Pojazd"), text(("ID", plate(g)))),
                (pick(g, "Location|Street", "Standort|Straße", "Lokalizacja|Ulica"), text(("ADDRESS", g.address()))),
                (pick(g, "Zone", "Zone", "Strefa"),
                 text(pick(g, "Zone A|Central|Green Zone|Garage P2", "Zone A|Innenstadt|Kurzparkzone|Parkhaus P2",
                           "Strefa A|Śródmieście|Strefa Zielona|Parking P2"))),
                (pick(g, "Started|Ends", "Beginn|Ende", "Start|Koniec"), text(("DATE", g.time()))),
                (pick(g, "Cost so far|Total", "Bisher|Summe", "Naliczono|Razem"), text(("AMOUNT", g.amount()))),
                (pick(g, "Permit holder|Registered to", "Inhaber|Zugelassen auf", "Posiadacz|Zarejestrowany na"),
                 text(person(g)))]
        pairs(g, s, g.r.sample(rows, g.r.randint(3, 6)), g.r.choice(["above", "left", "grid"]))
        buttons(g, s, 2, "Extend|Stop parking|Add vehicle|Receipt|Report problem",
                "Verlängern|Parken beenden|Fahrzeug hinzufügen|Beleg|Problem melden",
                "Przedłuż|Zakończ postój|Dodaj pojazd|Paragon|Zgłoś problem")
        return s
    head = pick(g, "My vehicles|Recent sessions", "Meine Fahrzeuge|Letzte Parkvorgänge",
                "Moje pojazdy|Ostatnie postoje")
    s.add("Text", head, h=36)
    lst = scroll_list(s)
    for _ in range(g.r.randint(2, 6)):
        if head in ("My vehicles", "Meine Fahrzeuge", "Moje pojazdy"):
            # the nickname of a car is a name or a car-like word
            nick = (text(("NAME", g.given()), tr(g, "'s car", "s Auto", " (auto)")) if g.r.random() < 0.4 else
                    text(pick(g, "Family Car|Work Van|Scooter|Rental", "Familienauto|Firmenwagen|Roller|Mietwagen",
                              "Auto Rodzinne|Służbowy|Skuter|Wynajem")))
            if nick.spans and g.lang == "de":  # the genitive s belongs to the name
                a, b, typ = nick.spans[0]
                nick.spans[0] = (a, b + 1, typ)
            item(g, s, lst, nick, text(("ID", plate(g))),
                 pick(g, "Default|Electric|Select", "Standard|Elektro|Wählen", "Domyślny|Elektryczny|Wybierz"))
        else:
            item(g, s, lst, text(("ADDRESS", g.address())), text(("DATE", g.date()), " · ", ("ID", plate(g))),
                 text(("AMOUNT", g.amount())))
    buttons(g, s, 1, "Start parking|Add vehicle", "Parken starten|Fahrzeug hinzufügen", "Rozpocznij postój|Dodaj pojazd")
    return s


@template("wallet_transit_card")
def wallet_transit_card(g: Gen) -> Screen:
    s = Screen("train.transit")
    topbar(g, s, pick(g, "Transit Card|Travel Pass|City Ticket", "Fahrkarte|Abo-Karte|Deutschlandticket",
                      "Karta Miejska|Bilet Okresowy|Karta Przejazdowa"))
    if g.r.random() < 0.3:
        s.add("Text", lookalike(g), h=48)  # the card design's title
    s.add("Text", status(g), h=32, w=240)
    rows = [(pick(g, "Passenger|Holder", "Fahrgast|Inhaber", "Pasażer|Właściciel"), text(person(g))),
            (pick(g, "Card number", "Kartennummer", "Numer karty"), text(("ID", number(g)))),
            (pick(g, "Balance|Credit", "Guthaben|Restwert", "Saldo|Środki"), text(("AMOUNT", g.amount()))),
            (pick(g, "Valid until", "Gültig bis", "Ważny do"), text(("DATE", g.date()))),
            (pick(g, "Zones|Network", "Tarifzonen|Netz", "Strefy|Sieć"),
             text(pick(g, "Zone 1-2|All zones|Night network|Regional", "Zone AB|Gesamtnetz|Nachtnetz|Regional",
                       "Strefa 1-2|Wszystkie strefy|Linie nocne|Aglomeracja")))]
    pairs(g, s, g.r.sample(rows, g.r.randint(3, 5)), g.r.choice(["above", "left", "grid"]))
    s.add("Text", pick(g, "Recent trips|Activity|History", "Letzte Fahrten|Aktivität|Verlauf",
                       "Ostatnie przejazdy|Aktywność|Historia"), h=36)
    lst = scroll_list(s)
    for _ in range(g.r.randint(2, 5)):
        stop = pick(g, "Central Station|Airport Express|Market Square|Line 4|Bus 120|Harbour Gate",
                    "Hauptbahnhof|Flughafenlinie|Marktplatz|Linie 4|Bus 120|Rathausplatz",
                    "Dworzec Główny|Linia Lotniskowa|Rynek|Linia 4|Autobus 120|Plac Centralny")
        item(g, s, lst, stop, text(("DATE", g.date()), " ", ("DATE", g.time())),
             text(("AMOUNT", "-" + g.amount())) if g.r.random() < 0.5 else
             pick(g, "Check-in|Check-out|Top-up|Included", "Check-in|Check-out|Aufladung|Inklusive",
                  "Wejście|Wyjście|Doładowanie|W cenie"))
    buttons(g, s, 1, "Top up|Block card|Renew", "Aufladen|Karte sperren|Erneuern", "Doładuj|Zablokuj kartę|Odnów")
    return s


@template("wallet_gov_app")
def wallet_gov_app(g: Gen) -> Screen:
    s = Screen("train.gov")
    topbar(g, s, pick(g, "My Government|Public Services|Inbox of authorities", "Mein Bürgerkonto|Verwaltung|Behördenpost",
                      "Mój Urząd|Usługi Publiczne|Skrzynka Urzędowa"), back=False)
    if g.r.random() < 0.7:
        s.add("Text", text(person(g)), h=40)
        s.add("Text", text(pick(g, "Personal number: |Tax ID: ", "Steuer-ID: |Bürger-ID: ", "PESEL: |NIP: "),
                           ("ID", str(g.r.randint(10**9, 10**11 - 1)))), h=32)
    grid = s.add("Grid", "", h=0, advance=False)
    tiles = some(g, 4, "Documents|Vehicles|Taxes|Penalty Points|Health|Elections|Benefits|e-Signature",
                 "Dokumente|Fahrzeuge|Steuern|Punktekonto|Gesundheit|Wahlen|Leistungen|Signatur",
                 "Dokumenty|Pojazdy|Podatki|Punkty Karne|Zdrowie|Wybory|Świadczenia|Podpis Zaufany")
    for i, tile in enumerate(tiles):
        s.add("Button", tile, grid, flags=["clickable"], x=32 + (i % 2) * 340, w=320, h=120, advance=i % 2 == 1)
    s.add("Text", pick(g, "Messages|Notices|Services for you", "Nachrichten|Bescheide|Für dich",
                       "Wiadomości|Powiadomienia|Dla ciebie"), h=36)
    lst = scroll_list(s)
    for _ in range(g.r.randint(2, 4)):
        k = g.r.random()
        if k < 0.3:
            item(g, s, lst, pick(g, "Tax notice|Fine issued|Permit approved|Reminder",
                                 "Steuerbescheid|Bußgeld|Genehmigung erteilt|Erinnerung",
                                 "Decyzja podatkowa|Mandat|Zgoda wydana|Przypomnienie"),
                 text(pick(g, "Amount: |Due: ", "Betrag: |Fällig: ", "Kwota: |Do zapłaty: "), ("AMOUNT", g.amount())),
                 text(("DATE", g.date())))
        elif k < 0.5:
            item(g, s, lst, text(pick(g, "Certificate for |Child: ", "Bescheinigung für |Kind: ",
                                      "Zaświadczenie dla |Dziecko: "), person(g)),
                 pick(g, "Ready to download|Signed|Processing", "Zum Download|Unterschrieben|In Bearbeitung",
                      "Do pobrania|Podpisane|W realizacji"))
        else:  # a campaign or service with a name-like title
            item(g, s, lst, lookalike(g), pick(g, "New service|Public consultation|Learn more|Pilot programme",
                                               "Neuer Dienst|Bürgerbeteiligung|Mehr erfahren|Pilotprojekt",
                                               "Nowa usługa|Konsultacje|Dowiedz się więcej|Pilotaż"))
    return s


@template("wallet_parcel_pickup")
def wallet_parcel_pickup(g: Gen) -> Screen:
    s = Screen("train.parcel")
    if g.r.random() < 0.6:
        topbar(g, s, pick(g, "Pickup code|Collect parcel|Locker", "Abholcode|Paket abholen|Packstation",
                          "Kod odbioru|Odbierz paczkę|Paczkomat"))
        s.add("Text", status(g), h=32, w=260)
        s.add("Image", "", h=240, w=240, x=240)
        s.add("Text", pick(g, "Show this code|Enter at the locker", "Code vorzeigen|Am Automaten eingeben",
                           "Pokaż kod|Wpisz na ekranie paczkomatu"), h=32)
        s.add("Text", text(("SECRET", pickup_code(g))), h=72)
        rows = [(pick(g, "Recipient", "Empfänger", "Odbiorca"), text(person(g))),
                (pick(g, "Sender|From", "Absender|Von", "Nadawca|Od"),
                 text(firm(g) if g.r.random() < 0.6 else person(g))),
                (pick(g, "Tracking number", "Sendungsnummer", "Numer przesyłki"),
                 text(("ID", str(g.r.randint(10**11, 10**14))))),
                (pick(g, "Pickup point|Locker address", "Abholort|Adresse", "Punkt odbioru|Adres"),
                 text(("ADDRESS", g.address()))),
                (pick(g, "Collect by", "Abholen bis", "Odbierz do"), text(("DATE", g.date()))),
                (pick(g, "Size|Compartment", "Größe|Fach", "Rozmiar|Skrytka"),
                 text(pick(g, "Small|Medium|Large|Locker 14", "Klein|Mittel|Groß|Fach 14",
                           "Mała|Średnia|Duża|Skrytka 14")))]
        pairs(g, s, g.r.sample(rows, g.r.randint(3, 5)), g.r.choice(["above", "left"]))
        buttons(g, s, 2, "Open locker|Share code|Extend time|Directions|Help",
                "Fach öffnen|Code teilen|Frist verlängern|Route|Hilfe",
                "Otwórz skrytkę|Udostępnij kod|Przedłuż|Nawiguj|Pomoc")
        return s
    topbar(g, s, pick(g, "Parcels|Deliveries", "Pakete|Sendungen", "Paczki|Przesyłki"), back=False)
    tabs(g, s, some(g, 3, "Incoming|Sent|Returns|Archive", "Eingehend|Versendet|Retouren|Archiv",
                    "Przychodzące|Nadane|Zwroty|Archiwum"))
    lst = scroll_list(s)
    for _ in range(g.r.randint(2, 6)):
        head = text(firm(g) if g.r.random() < 0.6 else person(g))
        sub = (text(pick(g, "Code: |PIN: ", "Code: |PIN: ", "Kod: |PIN: "), ("SECRET", pickup_code(g)))
               if g.r.random() < 0.5 else
               text(pick(g, "Arrives |Delivered ", "Ankunft |Zugestellt ", "Dostawa |Doręczono "), ("DATE", g.date())))
        item(g, s, lst, head, sub, status(g))
    if g.r.random() < 0.5:  # an advert row: a shop's or theme's name, nobody's parcel
        s.add("Text", pick(g, "Discover|Sponsored", "Entdecken|Anzeige", "Odkryj|Reklama"), h=32)
        s.add("Text", lookalike(g), h=40)
    return s
