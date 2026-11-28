"""Travel, booking and ticket screens: flights, trains, hotels, boarding passes, maps and places.

Passengers, guests, hosts, booking and document numbers and the user's own places are labelled. Operators, venues,
stations, cities, statuses and categories are not, although many are built like names: the same venue string is a
labelled ORG on the user's reservation and unlabelled in a search result or an offer.

Synthetic data only.
"""

from __future__ import annotations

import lexicon as L
from gen import Gen, Screen, Text, text
from templates import template
from templates.german import possessive

CLICK = ["clickable"]
FIELD = ["clickable", "editable"]


def pick(g: Gen, en: list[str], de: list[str], pl: list[str]) -> str:
    return g.r.choice({"en": en, "de": de, "pl": pl}[g.lang])


def some(g: Gen, en: list[str], de: list[str], pl: list[str], lo: int, hi: int) -> list[str]:
    pool = {"en": en, "de": de, "pl": pl}[g.lang]
    return g.r.sample(pool, min(len(pool), g.r.randint(lo, hi)))


def city(g: Gen) -> str:
    return g.r.choice(L.CITIES[:20])


def station(g: Gen) -> str:
    kind = pick(g, ["Central", "Airport", "North", "Main Station", "Old Town", "Terminal 2", "Harbour"],
                ["Hbf", "Flughafen", "Nord", "Hauptbahnhof", "Altstadt", "Terminal 2", "Ost"],
                ["Główny", "Lotnisko", "Centralna", "Wschodnia", "Stare Miasto", "Terminal 2"])
    return f"{city(g)} {kind}"


def venue(g: Gen) -> str:
    """A hotel, restaurant or carrier name: built like a firm or a person, private only on the user's booking, so
    it passes the filter every labelled value passes (no blocked value, no held-out word)."""

    def build() -> str:
        k = g.r.random()
        if k < 0.45:
            return g.decoy()
        if k < 0.75:
            return f"{g.r.choice(['Hotel', 'Pension', 'Hostel', 'Villa', 'Café', 'Pizzeria'])} {g.surname()}"
        return g.r.choice(["Grand Plaza", "City Lodge", "Park View", "Station Inn", "Sky Lounge", "Old Mill",
                           "Harbour House", "Green Garden", "Royal Court", "Sunny Side"])

    return g._pick(build)


def flight_no(g: Gen) -> str:
    return f"{g.r.choice(['XQ', 'ZT', 'QN', 'RJ', 'VX'])} {g.r.randint(100, 9999)}"


def when(g: Gen) -> tuple[str, str]:
    """A clock time, labelled as the other templates label times."""
    return ("DATE", g.time())


def field(g: Gen, s: Screen, label: str, value, left: bool) -> None:
    """One form field: label above the input, label to its left, or only a hint."""
    val = "" if value is None else value
    if left:
        s.add("Text", label, h=56, w=200, advance=False)
        s.add("TextInput", val, x=250, w=430, flags=FIELD, h=56)
    elif g.r.random() < 0.25:
        s.add("TextInput", val, flags=FIELD, hint=label, h=64)
    else:
        s.add("Text", label, h=32)
        s.add("TextInput", val, flags=FIELD, hint="" if val else label, h=64)


def tabs(s: Screen, labels: list[str], h: int = 56) -> None:
    bar = s.add("Row", "", h=0, advance=False)
    w = 656 // len(labels)
    for i, lab in enumerate(labels):
        s.add("Button", lab, bar, flags=CLICK, x=32 + i * w, w=w - 8, h=h, advance=(i == len(labels) - 1))


def owned(g: Gen, who: str, rest: str) -> Text:
    """A labelled name and what follows it."""
    who, rest = possessive(g, who, rest)
    return text(("NAME", who), rest)


@template("flight_search")
def flight_search(g: Gen) -> Screen:
    s = Screen("train.travel")
    g.header(s, pick(g, ["Book a trip", "Search flights", "Find trains"], ["Reise buchen", "Flüge suchen",
                     "Verbindung suchen"], ["Szukaj połączeń", "Kup bilet", "Loty"]), back=g.r.random() < 0.5)
    tabs(s, pick(g, ["Flights|Trains|Hotels|Cars"], ["Flüge|Bahn|Hotels|Mietwagen"],
                 ["Loty|Pociągi|Hotele|Auta"]).split("|")[: g.r.randint(2, 4)])
    left = g.r.random() < 0.3
    field(g, s, pick(g, ["From", "Departure"], ["Von", "Start"], ["Skąd", "Z"]), station(g), left)
    field(g, s, pick(g, ["To", "Destination"], ["Nach", "Ziel"], ["Dokąd", "Do"]),
          station(g) if g.r.random() < 0.7 else None, left)
    field(g, s, pick(g, ["Date", "Outbound"], ["Datum", "Hinfahrt"], ["Data", "Wyjazd"]), text(("DATE", g.date())),
          left)
    if g.r.random() < 0.6:
        field(g, s, pick(g, ["Passenger", "Traveller"], ["Reisende Person", "Fahrgast"], ["Pasażer", "Podróżny"]),
              text(("NAME", g.name())), left)
    for lab in some(g, ["Direct only", "Flexible dates", "Add return", "Bike", "Pet on board"],
                    ["Nur Direktflüge", "Flexible Daten", "Rückfahrt", "Fahrrad", "Haustier"],
                    ["Tylko bezpośrednie", "Elastyczne daty", "Powrót", "Rower", "Zwierzę"], 1, 3):
        s.add("Text", lab, h=40, w=420, advance=False)
        s.add("Toggle", "", x=600, w=80, h=40, flags=["clickable", "checkable"])
    s.add("Button", pick(g, ["Search", "Show offers"], ["Suchen", "Angebote zeigen"], ["Szukaj", "Pokaż oferty"]),
          flags=CLICK)
    s.add("Text", pick(g, ["Popular destinations", "Recent searches", "Inspiration"],
                       ["Beliebte Ziele", "Letzte Suchen", "Inspiration"],
                       ["Popularne kierunki", "Ostatnie wyszukiwania", "Inspiracje"]), h=40)
    for _ in range(g.r.randint(1, 3)):
        row = s.row(0, h=96)
        s.add("Text", f"{city(g)} – {city(g)}", row, h=36, advance=False)
        s.y += 40
        s.add("Text", text(pick(g, ["from "], ["ab "], ["od "]), g.amount()), row, h=28, advance=False)
        s.y -= 40
        s.end_row(96)
    return s


@template("connections")
def connections(g: Gen) -> Screen:
    s = Screen("train.travel")
    g.header(s, f"{city(g)} → {city(g)}")
    tabs(s, pick(g, ["Cheapest|Fastest|Best"], ["Günstigste|Schnellste|Empfohlen"],
                 ["Najtańsze|Najszybsze|Polecane"]).split("|"))
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(3, 6)):
        row = s.row(lst, h=150)
        s.add("Text", text(when(g), " – ", when(g)), row, h=36, w=420, advance=False)
        s.add("Text", g.amount(), row, x=500, w=180, h=36, advance=False)  # a public fare
        s.y += 40
        operator = venue(g) if g.r.random() < 0.5 else g.r.choice(
            ["InterCity", "Regional Express", "Night Jet", "Sky Express", "Euro Lines", "Flex Air"])
        s.add("Text", operator, row, h=32, w=300, advance=False)
        s.add("Text", flight_no(g), row, x=360, w=160, h=32, advance=False)
        s.y += 36
        s.add("Text", pick(g, ["Direct", "1 stop", "2 changes", "Overnight"],
                           ["Direkt", "1 Umstieg", "2 Umstiege", "Nachtzug"],
                           ["Bezpośredni", "1 przesiadka", "Nocny"]), row, h=28, w=220, advance=False)
        s.add("Text", pick(g, ["Sold out", "Few seats left", "Delayed", "On time", "Cancelled", "Economy", "Flex"],
                           ["Ausgebucht", "Wenige Plätze", "Verspätet", "Pünktlich", "Fällt aus", "Sparpreis"],
                           ["Wyprzedane", "Ostatnie miejsca", "Opóźniony", "Punktualnie", "Odwołany"]),
              row, x=360, w=300, h=28, advance=False)
        s.y -= 76
        s.end_row(150)
    return s


@template("boarding_pass")
def boarding_pass(g: Gen) -> Screen:
    s = Screen("train.wallet")
    g.header(s, pick(g, ["Boarding pass", "Your ticket", "Mobile ticket"], ["Bordkarte", "Dein Ticket", "Handyticket"],
                     ["Karta pokładowa", "Twój bilet", "Bilet mobilny"]))
    s.add("Text", venue(g) if g.r.random() < 0.4 else g.r.choice(["Sky Express", "Flex Air", "Euro Rail"]), h=40)
    s.add("Text", f"{city(g)} → {city(g)}", h=56)
    nm = g.name()
    if g.r.random() < 0.3:
        shown = text(("NAME", nm.upper()))
    elif " " in nm and g.r.random() < 0.3:
        first, last = nm.split(" ", 1)
        shown = text(("NAME", last), "/", ("NAME", first))
    else:
        shown = text(("NAME", nm))
    cells = [
        (pick(g, ["Passenger"], ["Fahrgast", "Passagier"], ["Pasażer"]), shown),
        (pick(g, ["Flight", "Train"], ["Flug", "Zug"], ["Lot", "Pociąg"]), text(flight_no(g))),
        (pick(g, ["Gate", "Platform"], ["Gate", "Gleis"], ["Bramka", "Peron"]), text(f"{g.r.choice('ABCDK')}{g.r.randint(1, 40)}")),
        (pick(g, ["Seat"], ["Sitzplatz"], ["Miejsce"]), text(f"{g.r.randint(1, 38)}{g.r.choice('ABCDEF')}")),
        (pick(g, ["Boarding"], ["Einstieg"], ["Wejście"]), text(when(g))),
        (pick(g, ["Date"], ["Datum"], ["Data"]), text(("DATE", g.date()))),
        (pick(g, ["Booking ref", "PNR"], ["Buchungscode", "Auftragsnummer"], ["Numer rezerwacji", "Kod"]), text(("ID", g.code()))),
        (pick(g, ["Class"], ["Klasse"], ["Klasa"]), text(pick(g, ["Economy", "Business", "Second"],
              ["Economy", "2. Klasse", "Komfort"], ["Ekonomiczna", "Druga", "Biznes"]))),
        (pick(g, ["Group", "Zone"], ["Gruppe", "Zone"], ["Grupa", "Strefa"]), text(g.r.choice(["A", "B", "C", "Priority", "1", "2"]))),
    ]
    cells = cells[:1] + g.r.sample(cells[1:], g.r.randint(4, 8))
    columns = 2 if g.r.random() < 0.6 else 1
    for i, (lab, val) in enumerate(cells):
        x, w = (32 + (i % 2) * 340, 320) if columns == 2 else (32, 656)
        s.add("Text", lab, x=x, w=w, h=28, advance=False)
        s.y += 32
        s.add("Text", val, x=x, w=w, h=40, advance=False)
        s.y -= 32
        if columns == 1 or i % 2 == 1 or i == len(cells) - 1:
            s.y += 88
    s.add("Image", "", h=240)
    s.add("Button", pick(g, ["Add to wallet", "Show barcode", "Share ticket"],
                         ["Zur Wallet hinzufügen", "Barcode anzeigen", "Ticket teilen"],
                         ["Dodaj do portfela", "Pokaż kod", "Udostępnij bilet"]), flags=CLICK)
    return s


@template("my_trips")
def my_trips(g: Gen) -> Screen:
    s = Screen("train.travel")
    g.header(s, pick(g, ["My trips", "Bookings"], ["Meine Reisen", "Buchungen"], ["Moje podróże", "Rezerwacje"]),
             back=g.r.random() < 0.4)
    tabs(s, pick(g, ["Upcoming|Past|Cancelled"], ["Bevorstehend|Vergangen|Storniert"],
                 ["Nadchodzące|Minione|Anulowane"]).split("|"))
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(2, 5)):
        row = s.row(lst, h=170)
        k = g.r.random()
        title = (text(city(g)) if k < 0.4 else text(pick(g, ["Trip to "], ["Reise nach "], ["Podróż: "]), city(g))
                 if k < 0.7 else owned(g, g.given(), pick(g, ["'s wedding", " visit"], [" besuchen", "s Hochzeit"],
                                                          [" – wesele", " – wizyta"])))
        s.add("Text", title, row, h=40, w=440, advance=False)
        s.add("Text", pick(g, ["Confirmed", "Pending", "Checked in", "Refunded", "Paid"],
                           ["Bestätigt", "Ausstehend", "Eingecheckt", "Erstattet", "Bezahlt"],
                           ["Potwierdzona", "Oczekuje", "Odprawiony", "Zwrócono", "Opłacona"]),
              row, x=500, w=180, h=32, advance=False)
        s.y += 44
        s.add("Text", text(("DATE", g.date()), " – ", ("DATE", g.date())), row, h=28, advance=False)
        s.y += 36
        if g.r.random() < 0.5:
            s.add("Text", text(("ORG", venue(g))), row, h=28, w=360, advance=False)
        else:
            s.add("Text", text(pick(g, ["Travellers: "], ["Reisende: "], ["Podróżni: "]), ("NAME", g.name()), ", ",
                               ("NAME", g.given())), row, h=28, w=440, advance=False)
        s.y += 36
        s.add("Text", text(pick(g, ["Ref. "], ["Nr. "], ["Nr "]), ("ID", g.code())), row, h=28, advance=False)
        s.y -= 116
        s.end_row(170)
    s.add("Button", pick(g, ["Add booking", "Find my booking"], ["Buchung hinzufügen", "Buchung finden"],
                         ["Dodaj rezerwację", "Znajdź rezerwację"]), flags=CLICK)
    return s


@template("passenger_form")
def passenger_form(g: Gen) -> Screen:
    s = Screen("train.travel")
    g.header(s, pick(g, ["Passenger details", "Who is travelling?", "Guest details"],
                     ["Reisendendaten", "Wer reist?", "Gastdaten"], ["Dane pasażera", "Kto jedzie?", "Dane gościa"]))
    s.add("Text", pick(g, ["Adult 1", "Step 2 of 4", "As shown in the passport"],
                       ["Erwachsene 1", "Schritt 2 von 4", "Wie im Reisepass"],
                       ["Dorosły 1", "Krok 2 z 4", "Jak w paszporcie"]), h=32)
    left = g.r.random() < 0.3
    nm = g.name()
    first, last = nm.split(" ", 1) if " " in nm else (nm, g.surname())
    fields = [
        (pick(g, ["First name", "Given name"], ["Vorname"], ["Imię"]), ("NAME", first)),
        (pick(g, ["Last name", "Surname"], ["Nachname"], ["Nazwisko"]), ("NAME", last)),
        (pick(g, ["Date of birth"], ["Geburtsdatum"], ["Data urodzenia"]), ("DATE", g.date())),
        (pick(g, ["Nationality"], ["Nationalität"], ["Obywatelstwo"]), g.r.choice(L.CITIES[-6:])),
        (pick(g, ["Passport number", "ID card number"], ["Reisepassnummer", "Ausweisnummer"],
              ["Numer paszportu", "Numer dowodu"]),
         ("ID", f"{g.r.choice('CFGHJKLN')}{g.r.choice('MPRTVWXZ')}{g.r.randint(1000000, 9999999)}")),
        (pick(g, ["Email for tickets"], ["E-Mail für Tickets"], ["E-mail na bilety"]), ("EMAIL", g.email())),
        (pick(g, ["Mobile number"], ["Handynummer"], ["Telefon"]), ("PHONE", g.phone())),
        (pick(g, ["Frequent flyer no."], ["Vielfliegernummer"], ["Numer programu"]), ("ID", str(g.r.randint(10**8, 10**10)))),
        (pick(g, ["Meal", "Seat preference"], ["Mahlzeit", "Sitzwunsch"], ["Posiłek", "Miejsce"]),
         pick(g, ["Vegetarian", "Window", "Aisle", "Standard", "No preference"],
              ["Vegetarisch", "Fenster", "Gang", "Standard", "Egal"],
              ["Wegetariański", "Okno", "Przejście", "Standard", "Dowolne"])),
        (pick(g, ["Emergency contact"], ["Notfallkontakt"], ["Kontakt awaryjny"]), ("NAME", g.name())),
    ]
    for i in sorted(g.r.sample(range(len(fields)), g.r.randint(4, 7))):
        lab, val = fields[i]
        field(g, s, lab, text(val) if g.r.random() < 0.8 else None, left)
    if g.r.random() < 0.5:
        s.add("Text", pick(g, ["Save for next time"], ["Für später speichern"], ["Zapisz na później"]), h=40, w=420,
              advance=False)
        s.add("Checkbox", "", x=600, w=64, h=40, flags=["clickable", "checkable"])
    s.add("Button", pick(g, ["Continue", "Next: seats"], ["Weiter", "Weiter: Plätze"], ["Dalej", "Dalej: miejsca"]),
          flags=CLICK)
    return s


@template("hotel_results")
def hotel_results(g: Gen) -> Screen:
    s = Screen("train.hotels")
    g.header(s, pick(g, ["Stays in ", "Hotels in "], ["Unterkünfte in ", "Hotels in "], ["Noclegi: ", "Hotele: "]) + city(g))
    s.add("Search", "", flags=FIELD, hint=pick(g, ["Hotel, area or landmark"], ["Hotel, Gegend oder Ort"],
                                               ["Hotel, okolica lub miejsce"]))
    tabs(s, some(g, ["Filter", "Sort", "Map", "Breakfast", "Free cancellation", "Pool"],
                 ["Filtern", "Sortieren", "Karte", "Frühstück", "Kostenlos stornieren", "Pool"],
                 ["Filtry", "Sortuj", "Mapa", "Śniadanie", "Darmowe anulowanie", "Basen"], 3, 4), h=48)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(3, 6)):
        row = s.row(lst, h=170)
        s.add("Image", "", row, w=128, h=128, advance=False)
        s.add("Text", venue(g), row, x=176, w=340, h=36, advance=False)
        s.add("Text", g.amount(), row, x=540, w=140, h=36, advance=False)  # a public room rate
        s.y += 40
        s.add("Text", pick(g, ["Excellent", "Superb", "Very good", "Pleasant", "New"],
                           ["Hervorragend", "Fabelhaft", "Sehr gut", "Angenehm", "Neu"],
                           ["Znakomity", "Świetny", "Bardzo dobry", "Przyjemny", "Nowość"])
              + (f" {g.r.randint(6, 9)}.{g.r.randint(0, 9)}" if g.r.random() < 0.6 else ""), row, x=176, w=340, h=28,
              advance=False)
        s.y += 34
        s.add("Text", pick(g, ["Old Town", "City Centre", "Near the station", "Riverside", "Harbour District"],
                           ["Altstadt", "Innenstadt", "Am Bahnhof", "Am Fluss", "Hafenviertel"],
                           ["Stare Miasto", "Centrum", "Przy dworcu", "Nad rzeką", "Dzielnica Portowa"]),
              row, x=176, w=340, h=28, advance=False)
        s.y += 34
        s.add("Text", pick(g, ["Free Wi-Fi", "Breakfast included", "Parking", "Deal of the day", "Only 2 left"],
                           ["WLAN gratis", "Frühstück inklusive", "Parkplatz", "Tagesangebot", "Nur noch 2"],
                           ["Darmowe Wi-Fi", "Śniadanie w cenie", "Parking", "Oferta dnia", "Zostały 2"]),
              row, x=176, w=340, h=28, advance=False)
        s.y -= 108
        s.end_row(170)
    return s


@template("hotel_booking")
def hotel_booking(g: Gen) -> Screen:
    s = Screen("train.hotels")
    g.header(s, pick(g, ["Your reservation", "Booking confirmed", "Stay details"],
                     ["Deine Reservierung", "Buchung bestätigt", "Aufenthalt"],
                     ["Twoja rezerwacja", "Rezerwacja potwierdzona", "Szczegóły pobytu"]))
    surname = g.surname()
    hotel = (g._pick(lambda: f"{g.r.choice(['Hotel', 'Pension', 'Villa'])} {surname}") if g.r.random() < 0.4
             else venue(g))
    s.add("Text", text(("ORG", hotel)), h=56)
    s.add("Text", text(("ADDRESS", g.address())), h=32)
    rows = [
        (pick(g, ["Guest", "Booked by"], ["Gast", "Gebucht von"], ["Gość", "Rezerwujący"]), text(("NAME", g.name()))),
        (pick(g, ["Check-in"], ["Anreise"], ["Zameldowanie"]), text(("DATE", g.date()), ", ", when(g))),
        (pick(g, ["Check-out"], ["Abreise"], ["Wymeldowanie"]), text(("DATE", g.date()))),
        (pick(g, ["Confirmation number"], ["Bestätigungsnummer"], ["Numer potwierdzenia"]), text(("ID", g.code()))),
        (pick(g, ["Room"], ["Zimmer"], ["Pokój"]), text(pick(g, ["Double room", "Family suite", "Single, sea view"],
              ["Doppelzimmer", "Familiensuite", "Einzelzimmer"], ["Dwuosobowy", "Apartament rodzinny", "Jednoosobowy"]))),
        (pick(g, ["Total"], ["Gesamtpreis"], ["Razem"]), text(("AMOUNT", g.amount()))),
        (pick(g, ["Door code", "Key box code"], ["Türcode", "Schlüsselbox"], ["Kod do drzwi", "Kod skrytki"]),
         text(("SECRET", str(g.r.randint(1000, 999999))))),
        (pick(g, ["Your host"], ["Gastgeber"], ["Gospodarz"]), text(("NAME", g.given()))),
        (pick(g, ["Front desk"], ["Rezeption"], ["Recepcja"]), text(("PHONE", g.phone()))),
    ]
    stacked = g.r.random() < 0.5
    for i in sorted(g.r.sample(range(len(rows)), g.r.randint(4, 8))):
        lab, val = rows[i]
        if stacked:
            s.add("Text", lab, h=28)
            s.add("Text", val, h=40)
        else:
            s.add("Text", lab, h=40, w=260, advance=False)
            s.add("Text", val, x=310, w=370, h=40)
    for b in some(g, ["Get directions", "Message host", "Change dates", "Cancel booking", "Invoice"],
                  ["Route anzeigen", "Gastgeber kontaktieren", "Daten ändern", "Stornieren", "Rechnung"],
                  ["Pokaż trasę", "Napisz do gospodarza", "Zmień daty", "Anuluj rezerwację", "Faktura"], 2, 3):
        s.add("Button", b, flags=CLICK, h=48)
    if g.r.random() < 0.6:
        s.add("Text", pick(g, ["You might also like", "Nearby"], ["Das könnte dir gefallen", "In der Nähe"],
                           ["Może ci się spodobać", "W pobliżu"]), h=40)
        offers = [venue(g) for _ in range(g.r.randint(1, 2))]
        if hotel.endswith(surname):  # the host's surname again, now as part of a public venue's name
            offers[0] = f"{g.r.choice(['Café', 'Pizzeria', 'Bar'])} {surname}"
        for offer in offers:
            row = s.row(0, h=96)
            s.add("Text", offer, row, h=36, advance=False)
            s.y += 40
            s.add("Text", pick(g, ["Restaurant", "Museum", "Tour", "Spa"], ["Restaurant", "Museum", "Führung", "Wellness"],
                               ["Restauracja", "Muzeum", "Wycieczka", "Spa"]), row, h=28, advance=False)
            s.y -= 40
            s.end_row(96)
    return s


@template("map_search")
def map_search(g: Gen) -> Screen:
    s = Screen("train.maps")
    s.add("Search", "", flags=FIELD, hint=pick(g, ["Search here", "Where to?"], ["Hier suchen", "Wohin?"],
                                               ["Szukaj tutaj", "Dokąd?"]))
    tabs(s, some(g, ["Restaurants", "Fuel", "Pharmacy", "Parking", "ATMs", "Groceries", "Coffee", "Hotels"],
                 ["Restaurants", "Tanken", "Apotheke", "Parken", "Geldautomat", "Supermarkt", "Kaffee", "Hotels"],
                 ["Restauracje", "Paliwo", "Apteka", "Parking", "Bankomaty", "Sklepy", "Kawa", "Hotele"], 3, 4), h=48)
    s.add("Map", "", flags=["scrollable"], h=360)
    saved = g.r.random() < 0.6
    if saved:
        s.add("Text", pick(g, ["Saved places", "Recent"], ["Gespeicherte Orte", "Zuletzt"], ["Zapisane miejsca", "Ostatnie"]), h=40)
        for _ in range(g.r.randint(1, 3)):
            row = s.row(0, h=100)
            who = g.given()
            label = g.r.choice([
                text(pick(g, ["Home", "Work", "Gym"], ["Zuhause", "Arbeit", "Fitnessstudio"], ["Dom", "Praca", "Siłownia"])),
                owned(g, who, pick(g, ["'s place", "’s flat"], [" Wohnung", "s WG"], [" – mieszkanie", " – dom"])),
                text(("NAME", g.name())),
            ])
            s.add("Text", label, row, h=36, advance=False)
            s.y += 40
            s.add("Text", text(("ADDRESS", g.address())), row, h=28, advance=False)
            s.y -= 40
            s.end_row(100)
    s.add("Text", pick(g, ["Explore nearby", "Results"], ["In der Nähe entdecken", "Ergebnisse"],
                       ["Odkryj w pobliżu", "Wyniki"]), h=40)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(2, 4)):
        row = s.row(lst, h=100)
        s.add("Text", venue(g) if g.r.random() < 0.75 else station(g), row, h=36, w=480, advance=False)
        s.add("Text", f"{g.r.randint(1, 950)} m" if g.r.random() < 0.5 else f"{g.r.randint(1, 20)} min", row, x=540,
              w=140, h=28, advance=False)
        s.y += 40
        s.add("Text", pick(g, ["Open", "Closed", "Closes soon", "Popular now", "Wheelchair access"],
                           ["Geöffnet", "Geschlossen", "Schließt bald", "Gut besucht", "Barrierefrei"],
                           ["Otwarte", "Zamknięte", "Wkrótce zamknięcie", "Popularne teraz", "Dostępne"]),
              row, h=28, w=260, advance=False)
        s.add("Button", pick(g, ["Route", "Save"], ["Route", "Merken"], ["Trasa", "Zapisz"]), row, flags=CLICK, x=520,
              w=160, h=48, advance=False)
        s.y -= 40
        s.end_row(100)
    return s


@template("route_detail")
def route_detail(g: Gen) -> Screen:
    """A route or a ride: public stops, and the user's own start, end, driver and shared contacts."""
    s = Screen("train.maps")
    g.header(s, pick(g, ["Route", "Your ride", "Directions"], ["Route", "Deine Fahrt", "Wegbeschreibung"],
                     ["Trasa", "Twój przejazd", "Wskazówki"]))
    for lab in [pick(g, ["Start", "Pick-up"], ["Start", "Abholung"], ["Start", "Odbiór"]),
                pick(g, ["Destination", "Drop-off"], ["Ziel", "Ankunft"], ["Cel", "Wysiadka"])]:
        s.add("Text", lab, h=28)
        k = g.r.random()
        val = (text(("ADDRESS", g.address())) if k < 0.55 else text(station(g)) if k < 0.8
               else text(pick(g, ["My location", "Home"], ["Mein Standort", "Zuhause"], ["Moja lokalizacja", "Dom"])))
        s.add("TextInput", val, flags=FIELD, h=56)
    tabs(s, pick(g, ["Drive|Transit|Walk|Bike"], ["Auto|ÖPNV|Zu Fuß|Rad"], ["Auto|Komunikacja|Pieszo|Rower"]).split("|"), h=48)
    if g.r.random() < 0.5:
        s.add("Text", text(pick(g, ["Driver: "], ["Fahrer: "], ["Kierowca: "]), ("NAME", g.given())), h=40, w=420, advance=False)
        s.add("Text", f"★ 4.{g.r.randint(0, 9)}", x=500, w=180, h=40)
        s.add("Text", text(pick(g, ["Plate "], ["Kennzeichen "], ["Tablice "]),
                           ("ID", f"{g.r.choice(['M', 'B', 'WA', 'KR'])} {g.r.choice('ABKLX')}{g.r.choice('CDMNR')} {g.r.randint(100, 9999)}")), h=32)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(2, 5)):
        row = s.row(lst, h=100)
        s.add("Text", pick(g, ["Walk to ", "Take the bus from ", "Change at ", "Turn left at "],
                           ["Zu Fuß bis ", "Bus ab ", "Umstieg in ", "Links bei "],
                           ["Pieszo do ", "Autobus z ", "Przesiadka: ", "W lewo przy "])
              + (station(g) if g.r.random() < 0.6 else venue(g)), row, h=36, advance=False)
        s.y += 40
        s.add("Text", text(when(g), f" · {g.r.randint(1, 45)} min"), row, h=28, advance=False)
        s.y -= 40
        s.end_row(100)
    if g.r.random() < 0.5:
        s.add("Button", text(pick(g, ["Share trip with "], ["Fahrt teilen mit "], ["Udostępnij: "]), ("NAME", g.given())),
              flags=CLICK)
    s.add("Button", pick(g, ["Start", "Request ride", "Save route"], ["Los", "Fahrt anfragen", "Route speichern"],
                         ["Ruszaj", "Zamów przejazd", "Zapisz trasę"]), flags=CLICK)
    return s


@template("ticket_shop")
def ticket_shop(g: Gen) -> Screen:
    """Transit tickets: fare products (Title Case rows, no value) and the holder of a pass."""
    s = Screen("train.transit")
    g.header(s, pick(g, ["Tickets", "Buy a ticket", "Fares"], ["Tickets", "Fahrkarten", "Tarife"],
                     ["Bilety", "Kup bilet", "Taryfy"]), back=g.r.random() < 0.5)
    holder = g.r.random() < 0.6
    if holder:
        row = s.row(0, h=130)
        nm = g.name()
        s.add("Text", pick(g, ["Monthly pass", "Student pass"], ["Monatskarte", "Studententicket"],
                           ["Bilet miesięczny", "Bilet studencki"]), row, h=36, advance=False)
        s.y += 40
        s.add("Text", text(("NAME", nm)), row, h=32, advance=False)
        s.y += 36
        s.add("Text", text(pick(g, ["Valid until "], ["Gültig bis "], ["Ważny do "]), ("DATE", g.date())), row, h=28,
              advance=False)
        s.y -= 76
        s.end_row(130)
    for section in some(g, ["Single tickets", "Day passes", "Groups", "Add-ons"],
                        ["Einzelfahrten", "Tageskarten", "Gruppen", "Extras"],
                        ["Jednorazowe", "Dobowe", "Grupowe", "Dodatki"], 1, 2):
        s.add("Text", section, h=40)
        for name in some(g, ["Short Hop", "City Day", "Night Owl", "Family Saver", "Bike Add-on", "All Zones",
                             "Airport Link", "Weekend Free", "Senior", "Child"],
                         ["Kurzstrecke", "City Tag", "Nachtschwärmer", "Familienkarte", "Fahrradkarte", "Alle Zonen",
                          "Flughafen Linie", "Wochenende", "Senioren", "Kind"],
                         ["Krótka trasa", "Dzień w mieście", "Nocny", "Rodzinny", "Rowerowy", "Wszystkie strefy",
                          "Linia lotniskowa", "Weekendowy", "Senior", "Dziecko"], 2, 4):
            row = s.row(0, h=96)
            s.add("Text", name, row, h=36, w=440, advance=False)
            s.add("Text", g.amount(), row, x=500, w=180, h=36, advance=False)  # a public fare
            s.y += 40
            s.add("Text", pick(g, ["Zone A+B", "Adult", "Valid 24 hours", "Reduced"],
                               ["Zone A+B", "Erwachsene", "24 Stunden gültig", "Ermäßigt"],
                               ["Strefa A+B", "Normalny", "Ważny 24 godziny", "Ulgowy"]), row, h=28, advance=False)
            s.y -= 40
            s.end_row(96)
    return s
