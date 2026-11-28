"""Home and services family: smart home, utilities and bills, rentals and listings, ride-hailing and service
appointments, EN/DE/PL.

The slot's meaning decides the label. What identifies the user or a person they deal with is labelled: names of
household members, landlords, agents, drivers and technicians, street addresses, contact data, customer, contract and
meter numbers, licence plates, door codes, and the firms the user has a contract or an appointment with.
Rooms, devices, scenes, tariffs, districts, ride classes, services on offer, status words and buttons are not, even
when they are built like a name or a firm; neither is a provider listed in a public catalogue. The same generators
fill both kinds of slot, so one string occurs on either side.

Synthetic data only.
"""

from __future__ import annotations

import lexicon as L
from gen import Gen, Screen, Text, text
from templates import template
from templates.german import possessive

WORDS: dict[str, dict[str, list[str]]] = {
    "en": {
        "rooms": ["Living room", "Kitchen", "Bedroom", "Bathroom", "Hallway", "Garage", "Garden", "Office",
                  "Nursery", "Basement", "Balcony", "Guest room"],
        "devices": ["Ceiling light", "Thermostat", "Front door lock", "Floor lamp", "Smart plug", "Air purifier",
                    "Robot vacuum", "Blinds", "Camera", "Doorbell", "Speaker", "Heater", "Washing machine",
                    "Smoke detector", "Motion sensor"],
        "states": ["On", "Off", "Locked", "Unlocked", "Open", "Closed", "Standby", "Offline", "Charging", "Idle",
                   "Heating", "Running", "Low battery", "Armed", "Disarmed"],
        "scenes": ["Good morning", "Movie night", "Away", "Night mode", "Dinner", "Relax", "All off", "Vacation"],
        "tabs": ["Home", "Rooms", "Devices", "Scenes", "Automations", "Activity", "Energy", "Settings", "Bills",
                 "Search", "Saved", "Inbox", "Trips", "Bookings", "Account", "Help"],
        "events": ["unlocked the front door", "locked the front door", "disarmed the alarm", "opened the garage",
                   "turned off all lights", "arrived home", "left home"],
        "utilities": ["Electricity", "Gas", "Water", "Internet", "Heating", "Waste collection", "Mobile",
                      "TV licence", "Service charge"],
        "bill_states": ["Paid", "Due", "Overdue", "Scheduled", "Estimated", "Processing", "Autopay on", "Disputed"],
        "tariffs": ["Fixed 12 months", "Flexible", "Green energy", "Night saver", "Basic", "Fibre 300", "Family"],
        "features": ["Balcony", "Lift", "Furnished", "Parking", "Pets allowed", "New build", "Garden access",
                     "Cellar", "Dishwasher", "Quiet area"],
        "listing_badges": ["New", "Price reduced", "Viewing today", "Verified", "Reserved", "Top listing", "Rented"],
        "homes": ["Studio", "1-bed flat", "2-bed flat", "Terraced house", "Loft", "Room in shared flat"],
        "districts": ["Old Town", "Riverside", "City Centre", "North Quarter", "Harbour District", "University Area",
                      "Market Square", "Station Quarter"],
        "rides": ["Economy", "Comfort", "XL", "Green", "Premium", "Taxi", "Pool", "Pet friendly"],
        "cars": ["Skoda Octavia", "Toyota Corolla", "VW Passat", "Kia Ceed", "Tesla Model 3", "Ford Focus"],
        "saved": ["Home", "Work", "Gym", "School", "Airport", "Central station", "Mum's", "Shopping centre"],
        "ride_states": ["Finding a driver", "Driver on the way", "Arriving now", "Trip in progress", "Completed",
                        "Cancelled"],
        "services": ["Cleaning", "Plumbing", "Haircut", "Massage", "Window cleaning", "Electrician", "Gardening",
                     "Car wash", "Locksmith", "Moving help", "Dog walking", "Painting"],
        "slots": ["Morning", "Afternoon", "Evening", "Today", "Tomorrow", "Next week", "Any time", "Fully booked"],
        "buttons": ["Book", "Details", "Edit", "Share", "Manage", "Add", "Filter", "Sort", "Contact", "History",
                    "Download", "Report issue", "Reschedule", "See all"],
    },
    "de": {
        "rooms": ["Wohnzimmer", "Küche", "Schlafzimmer", "Bad", "Flur", "Garage", "Garten", "Büro", "Kinderzimmer",
                  "Keller", "Balkon", "Gästezimmer"],
        "devices": ["Deckenlicht", "Thermostat", "Türschloss", "Stehlampe", "Steckdose", "Luftreiniger",
                    "Saugroboter", "Rollläden", "Kamera", "Türklingel", "Lautsprecher", "Heizung",
                    "Waschmaschine", "Rauchmelder", "Bewegungsmelder"],
        "states": ["An", "Aus", "Verriegelt", "Entriegelt", "Offen", "Geschlossen", "Bereit", "Offline", "Lädt",
                   "Heizt", "Läuft", "Akku schwach", "Scharf", "Unscharf"],
        "scenes": ["Guten Morgen", "Filmabend", "Abwesend", "Nachtmodus", "Abendessen", "Entspannen", "Alles aus",
                   "Urlaub"],
        "tabs": ["Start", "Räume", "Geräte", "Szenen", "Automationen", "Verlauf", "Energie", "Einstellungen",
                 "Rechnungen", "Suche", "Merkliste", "Postfach", "Fahrten", "Termine", "Konto", "Hilfe"],
        "events": ["hat die Haustür entriegelt", "hat die Haustür verriegelt", "hat den Alarm ausgeschaltet",
                   "hat die Garage geöffnet", "hat alle Lichter ausgeschaltet", "ist angekommen",
                   "hat das Haus verlassen"],
        "utilities": ["Strom", "Gas", "Wasser", "Internet", "Fernwärme", "Müllabfuhr", "Mobilfunk",
                      "Rundfunkbeitrag", "Nebenkosten"],
        "bill_states": ["Bezahlt", "Fällig", "Überfällig", "Geplant", "Geschätzt", "In Bearbeitung", "Lastschrift",
                        "Widersprochen"],
        "tariffs": ["Fest 12 Monate", "Flexibel", "Ökostrom", "Nachttarif", "Basis", "Glasfaser 300", "Familie"],
        "features": ["Balkon", "Aufzug", "Möbliert", "Stellplatz", "Haustiere erlaubt", "Neubau",
                     "Gartennutzung", "Keller", "Spülmaschine", "Ruhige Lage"],
        "listing_badges": ["Neu", "Preis gesenkt", "Besichtigung heute", "Geprüft", "Reserviert", "Top-Anzeige",
                           "Vermietet"],
        "homes": ["Apartment", "2-Zimmer-Wohnung", "3-Zimmer-Wohnung", "Reihenhaus", "Loft", "WG-Zimmer"],
        "districts": ["Altstadt", "Südstadt", "Zentrum", "Nordviertel", "Hafenviertel", "Univiertel", "Marktplatz",
                      "Bahnhofsviertel"],
        "rides": ["Economy", "Komfort", "XL", "Öko", "Premium", "Taxi", "Sammelfahrt", "Haustierfreundlich"],
        "cars": ["Skoda Octavia", "Toyota Corolla", "VW Passat", "Kia Ceed", "Tesla Model 3", "Ford Focus"],
        "saved": ["Zuhause", "Arbeit", "Fitnessstudio", "Schule", "Flughafen", "Hauptbahnhof", "Bei Mama",
                  "Einkaufszentrum"],
        "ride_states": ["Fahrer wird gesucht", "Fahrer unterwegs", "Gleich da", "Fahrt läuft", "Abgeschlossen",
                        "Storniert"],
        "services": ["Reinigung", "Klempner", "Haarschnitt", "Massage", "Fensterputzen", "Elektriker",
                     "Gartenpflege", "Autowäsche", "Schlüsseldienst", "Umzugshilfe", "Gassi-Service", "Malerarbeiten"],
        "slots": ["Vormittag", "Nachmittag", "Abend", "Heute", "Morgen", "Nächste Woche", "Jederzeit", "Ausgebucht"],
        "buttons": ["Buchen", "Details", "Bearbeiten", "Teilen", "Verwalten", "Hinzufügen", "Filtern", "Sortieren",
                    "Kontakt", "Verlauf", "Herunterladen", "Problem melden", "Verschieben", "Alle anzeigen"],
    },
    "pl": {
        "rooms": ["Salon", "Kuchnia", "Sypialnia", "Łazienka", "Przedpokój", "Garaż", "Ogród", "Gabinet",
                  "Pokój dziecięcy", "Piwnica", "Balkon", "Pokój gościnny"],
        "devices": ["Lampa sufitowa", "Termostat", "Zamek w drzwiach", "Lampa podłogowa", "Gniazdko",
                    "Oczyszczacz", "Odkurzacz", "Rolety", "Kamera", "Dzwonek", "Głośnik", "Grzejnik", "Pralka",
                    "Czujnik dymu", "Czujnik ruchu"],
        "states": ["Włączone", "Wyłączone", "Zamknięte na klucz", "Otwarte", "Zamknięte", "Czuwanie", "Offline",
                   "Ładowanie", "Grzeje", "Pracuje", "Słaba bateria", "Uzbrojony", "Rozbrojony"],
        "scenes": ["Dzień dobry", "Wieczór filmowy", "Poza domem", "Tryb nocny", "Kolacja", "Relaks",
                   "Wszystko wyłącz", "Urlop"],
        "tabs": ["Start", "Pokoje", "Urządzenia", "Sceny", "Automatyzacje", "Aktywność", "Energia", "Ustawienia",
                 "Rachunki", "Szukaj", "Zapisane", "Skrzynka", "Przejazdy", "Wizyty", "Konto", "Pomoc"],
        "events": ["otworzył(a) drzwi", "zamknął(ęła) drzwi", "wyłączył(a) alarm", "otworzył(a) garaż",
                   "zgasił(a) wszystkie światła", "jest w domu", "wyszedł(ła) z domu"],
        "utilities": ["Prąd", "Gaz", "Woda", "Internet", "Ogrzewanie", "Wywóz odpadów", "Telefon", "Abonament RTV",
                      "Czynsz administracyjny"],
        "bill_states": ["Opłacone", "Do zapłaty", "Po terminie", "Zaplanowane", "Prognoza", "W realizacji",
                        "Polecenie zapłaty", "Reklamacja"],
        "tariffs": ["Stała 12 miesięcy", "Elastyczna", "Zielona energia", "Nocna", "Podstawowa", "Światłowód 300",
                    "Rodzinna"],
        "features": ["Balkon", "Winda", "Umeblowane", "Parking", "Zwierzęta mile widziane", "Nowe budownictwo",
                     "Ogródek", "Komórka", "Zmywarka", "Cicha okolica"],
        "listing_badges": ["Nowe", "Obniżka", "Oglądanie dziś", "Sprawdzone", "Rezerwacja", "Wyróżnione",
                           "Wynajęte"],
        "homes": ["Kawalerka", "2 pokoje", "3 pokoje", "Dom szeregowy", "Loft", "Pokój w mieszkaniu"],
        "districts": ["Stare Miasto", "Śródmieście", "Centrum", "Północ", "Dzielnica portowa", "Kampus", "Rynek",
                      "Okolice dworca"],
        "rides": ["Ekonomiczny", "Komfort", "XL", "Eko", "Premium", "Taxi", "Współdzielony", "Ze zwierzakiem"],
        "cars": ["Skoda Octavia", "Toyota Corolla", "VW Passat", "Kia Ceed", "Tesla Model 3", "Ford Focus"],
        "saved": ["Dom", "Praca", "Siłownia", "Szkoła", "Lotnisko", "Dworzec Główny", "U mamy", "Galeria handlowa"],
        "ride_states": ["Szukamy kierowcy", "Kierowca w drodze", "Zaraz będzie", "Przejazd trwa", "Zakończony",
                        "Anulowany"],
        "services": ["Sprzątanie", "Hydraulik", "Strzyżenie", "Masaż", "Mycie okien", "Elektryk", "Ogrodnik",
                     "Myjnia", "Ślusarz", "Przeprowadzki", "Wyprowadzanie psa", "Malowanie"],
        "slots": ["Rano", "Po południu", "Wieczór", "Dzisiaj", "Jutro", "Przyszły tydzień", "Dowolnie",
                  "Brak terminów"],
        "buttons": ["Rezerwuj", "Szczegóły", "Edytuj", "Udostępnij", "Zarządzaj", "Dodaj", "Filtruj", "Sortuj",
                    "Kontakt", "Historia", "Pobierz", "Zgłoś problem", "Przełóż", "Zobacz wszystko"],
    },
}

UI: dict[str, dict[str, str]] = {
    "en": {
        "my_home": "My home", "scenes": "Scenes", "owner_of": "'s room", "access": "Access", "members": "People",
        "activity": "Recent activity", "door_code": "Door code", "invite": "Invite person", "admin": "Admin",
        "guest": "Guest", 
        "bill": "Bill", "amount_due": "Amount due",
        "due": "Due on ", "customer": "Customer number", "contract": "Contract number", "meter": "Meter number",
        "supply": "Supply address", "holder": "Account holder", "pay": "Pay now", "bills": "Bills",
        "from_acc": "Debited from", 
        "rentals": "Rentals", "search_area": "Search area or street", "per_month": " / month",
        "landlord": "Landlord", "agent": "Your agent", "listed_by": "Listed by ", "viewing": "Request viewing",
        "your_name": "Your name", "your_phone": "Your phone", "your_email": "Your email", "msg": "Message",
        "msg_body": ("Hello ", ", is the flat still available? ", " here."), "send": "Send",
        "where": "Where to?", "pickup": "Pickup", "dropoff": "Destination", "confirm_ride": "Confirm ride",
        "recent": "Recent places", "driver": "Your driver", "plate": "Plate", "call": "Call driver",
        "share_trip": "Share trip", "arrival": "Arrival ", "min": "min", "services": "Services",
        "providers": "Available providers", "choose_time": "Choose a time", "with": "With ", "at": " at ",
        "booking": "Your booking", "address": "Address", "phone": "Phone", 
        "ref": "Booking reference",
        "confirmed": "Appointment confirmed", "provider": "Provider", "technician": "Technician",
        "cancel": "Cancel appointment", "ready_q": " is on the way.",
    },
    "de": {
        "my_home": "Mein Zuhause", "scenes": "Szenen", "owner_of": "s Zimmer", "access": "Zutritt",
        "members": "Personen", "activity": "Letzte Aktivität", "door_code": "Türcode", "invite": "Person einladen",
        "admin": "Admin", "guest": "Gast", 
        "bill": "Rechnung",
        "amount_due": "Offener Betrag", "due": "Fällig am ", "customer": "Kundennummer",
        "contract": "Vertragsnummer", "meter": "Zählernummer", "supply": "Lieferstelle", "holder": "Kontoinhaber",
        "pay": "Jetzt bezahlen", "bills": "Rechnungen", "from_acc": "Abbuchung von", 
        "rentals": "Mietangebote",
        "search_area": "Ort oder Straße suchen", "per_month": " / Monat", "landlord": "Vermieter",
        "agent": "Ihr Ansprechpartner", "listed_by": "Anbieter: ", "viewing": "Besichtigung anfragen",
        "your_name": "Ihr Name", "your_phone": "Ihre Telefonnummer", "your_email": "Ihre E-Mail",
        "msg": "Nachricht", "msg_body": ("Hallo ", ", ist die Wohnung noch frei? Gruß, ", ""), "send": "Senden",
        "where": "Wohin?", "pickup": "Abholung", "dropoff": "Ziel", "confirm_ride": "Fahrt bestellen",
        "recent": "Letzte Orte", "driver": "Ihr Fahrer", "plate": "Kennzeichen", "call": "Fahrer anrufen",
        "share_trip": "Fahrt teilen", "arrival": "Ankunft ", "min": "Min.", "services": "Dienstleistungen",
        "providers": "Verfügbare Anbieter", "choose_time": "Termin wählen", "with": "Bei ", "at": " um ",
        "booking": "Ihre Buchung", "address": "Adresse", "phone": "Telefon",
        "ref": "Buchungsnummer",
        "confirmed": "Termin bestätigt", "provider": "Anbieter", "technician": "Techniker",
        "cancel": "Termin absagen", "ready_q": " ist unterwegs.",
    },
    "pl": {
        "my_home": "Mój dom", "scenes": "Sceny", "owner_of": " – pokój", "access": "Dostęp", "members": "Osoby",
        "activity": "Ostatnia aktywność", "door_code": "Kod do drzwi", "invite": "Zaproś osobę",
        "admin": "Administrator", "guest": "Gość", 
        "bill": "Faktura",
        "amount_due": "Do zapłaty", "due": "Termin: ", "customer": "Numer klienta", "contract": "Numer umowy",
        "meter": "Numer licznika", "supply": "Punkt poboru", "holder": "Właściciel konta", "pay": "Zapłać teraz",
        "bills": "Rachunki", "from_acc": "Pobrano z", 
        "rentals": "Wynajem", "search_area": "Szukaj dzielnicy lub ulicy",
        "per_month": " / mies.", "landlord": "Wynajmujący", "agent": "Twój agent", "listed_by": "Ogłoszenie: ",
        "viewing": "Umów oglądanie", "your_name": "Twoje imię i nazwisko", "your_phone": "Twój telefon",
        "your_email": "Twój e-mail", "msg": "Wiadomość",
        "msg_body": ("Dzień dobry ", ", czy mieszkanie jest aktualne? Pozdrawiam, ", ""), "send": "Wyślij",
        "where": "Dokąd?", "pickup": "Odbiór", "dropoff": "Cel", "confirm_ride": "Zamów przejazd",
        "recent": "Ostatnie miejsca", "driver": "Twój kierowca", "plate": "Rejestracja",
        "call": "Zadzwoń do kierowcy", "share_trip": "Udostępnij przejazd", "arrival": "Przyjazd ", "min": "min",
        "services": "Usługi", "providers": "Dostępni wykonawcy", "choose_time": "Wybierz termin",
        "with": "U: ", "at": " o ", "booking": "Twoja rezerwacja", "address": "Adres", 
        "phone": "Telefon", 
        "ref": "Numer rezerwacji", "confirmed": "Wizyta potwierdzona", "provider": "Wykonawca",
        "technician": "Technik", "cancel": "Odwołaj wizytę", "ready_q": " jest w drodze.",
    },
}


# ---- helpers ----------------------------------------------------------------------------------------------------
def word(g: Gen, group: str) -> str:
    return g.r.choice(WORDS[g.lang][group])


def some(g: Gen, group: str, lo: int, hi: int) -> list[str]:
    pool = WORDS[g.lang][group]
    return g.r.sample(pool, min(len(pool), g.r.randint(lo, hi)))


def firm(g: Gen) -> str:
    """A provider, agency or business, personal or not by the slot it goes into."""
    return g.org() if g.r.random() < 0.85 else g.surname()


def device(g: Gen) -> str:
    """A device or scene name, never labelled; some are named like a person or a firm."""
    k = g.r.random()
    if k < 0.75:
        return word(g, "devices")
    if k < 0.9:
        return f"{g.residue_word()} {word(g, 'devices')}"
    return g.decoy()


def street(g: Gen) -> Text:
    """A street address, sometimes followed by a district (not part of it) or its city (part of it)."""
    value = g.address()
    k = g.r.random()
    if k < 0.6:
        return text(("ADDRESS", value))
    if k < 0.8:
        return text(("ADDRESS", value), ", ", word(g, "districts"))
    return text(("ADDRESS", f"{value}, {g.r.choice(L.CITIES)}"))


def number(g: Gen) -> str:
    return g.r.choice([g.code(), f"{g.r.randint(10_000_000, 999_999_999)}",
                       f"{g.r.choice(['KD', 'VT', 'CN', 'EL'])}-{g.r.randint(100000, 999999)}",
                       f"1EMH00{g.r.randint(1_000_000, 9_999_999)}"])


def plate(g: Gen) -> str:
    letters = "".join(g.r.choice("ABDEGKMRSTWZ") for _ in range(2))
    return f"{g.r.choice(['B', 'M', 'WA', 'KR', 'HH'])} {letters} {g.r.randint(100, 9999)}"


def money(g: Gen, suffix: str = "") -> Text:
    return text(("AMOUNT", g.amount()), suffix)


def button(s: Screen, label: str, parent: int = 0, **kw) -> int:
    return s.add("Button", label, parent, flags=["clickable"], **kw)


def field(s: Screen, label: str, value: Text | str) -> None:
    """A form field with its label above it; an empty one repeats the label as its hint."""
    s.add("Text", label, h=32)
    s.add("TextInput", value, flags=["clickable", "editable"], hint="" if value else label, h=64)


def pair_line(s: Screen, left: str | Text, right: str | Text, parent: int = 0) -> None:
    s.add("Text", left, parent, h=32, w=300, advance=False)
    s.add("Text", right, parent, x=348, w=340, h=32)


def item_row(s: Screen, parent: int, head: str | Text, sub: str | Text, side: str | Text) -> int:
    row = s.row(parent, h=110)
    s.add("Text", head, row, h=36, w=460, advance=False)
    s.add("Text", side, row, x=520, w=168, h=28, advance=False)
    s.y += 40
    s.add("Text", sub, row, h=32, advance=False)
    s.y -= 40
    s.end_row(110)
    return row


def tab_bar(g: Gen, s: Screen) -> None:
    items = some(g, "tabs", 3, 5)
    step = 656 // len(items)
    for i, item in enumerate(items):
        button(s, item, x=32 + i * step, w=step - 8, advance=False)
    s.y += 64


def scroll_list(s: Screen) -> int:
    return s.add("List", "", flags=["scrollable"], h=0, advance=False)


# ---- smart home -------------------------------------------------------------------------------------------------
@template("home_devices")
def home_devices(g: Gen) -> Screen:
    s, ui = Screen("train.smarthome"), UI[g.lang]
    head = text(ui["my_home"]) if g.r.random() < 0.6 else street(g)
    g.header(s, head, back=False)
    for i, scene in enumerate(some(g, "scenes", 3, 4)):
        button(s, scene, x=32 + i * 168, w=160, h=48, advance=False)
    s.y += 56
    grid = s.add("Grid", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(1, 3)):
        if g.r.random() < 0.25:
            owner, suffix = possessive(g, g.given(), ui["owner_of"])
            room = text(("NAME", owner), suffix)
        else:
            room = text(word(g, "rooms") if g.r.random() < 0.85 else g.decoy())
        s.add("Text", room, grid, h=40)
        for col in range(g.r.randint(2, 4)):
            x = 32 + (col % 2) * 340
            top = s.y
            tile = s.add("Column", "", grid, flags=["clickable"], x=x, w=316, h=150, advance=False)
            s.add("Text", device(g), tile, x=x, w=316, h=36)
            s.add("Text", word(g, "states") if g.r.random() < 0.8 else f"{g.r.randint(15, 26)} °C", tile, x=x,
                  w=200, h=28)
            s.add("Toggle", "", tile, flags=["clickable", "checkable"] + (["checked"] if g.r.random() < 0.5 else []),
                  x=x + 220, w=80, h=40)
            if col % 2 == 0:
                s.y = top
        s.y += 8
    tab_bar(g, s)
    return s


@template("home_access")
def home_access(g: Gen) -> Screen:
    s, ui = Screen("train.smarthome"), UI[g.lang]
    g.header(s, device(g) if g.r.random() < 0.5 else ui["access"])
    s.add("Text", word(g, "states"), h=56)
    if g.r.random() < 0.7:
        pair_line(s, ui["door_code"], text(("SECRET", str(g.r.randint(1000, 999999)))))
    s.add("Text", ui["members"], h=36)
    people = [g.name() if g.r.random() < 0.6 else g.given() for _ in range(g.r.randint(1, 3))]
    for who in people:
        row = s.row(0, h=96)
        s.add("Text", g.initials(who), row, h=64, w=64, advance=False)
        s.add("Text", text(("NAME", who)), row, x=112, w=400, h=36, advance=False)
        s.add("Text", ui["admin"] if g.r.random() < 0.4 else ui["guest"], row, x=520, w=168, h=28, advance=False)
        s.y += 40
        s.add("Text", text(("EMAIL", g.email())) if g.r.random() < 0.4 else word(g, "states"), row, x=112, h=28,
              advance=False)
        s.y -= 40
        s.end_row(96)
    s.add("Text", ui["activity"], h=36)
    lst = scroll_list(s)
    for _ in range(g.r.randint(2, 4)):
        if g.r.random() < 0.65:
            head = text(("NAME", g.r.choice(people)), " ", word(g, "events"))
        else:
            head = text(device(g), " · ", word(g, "states"))
        item_row(s, lst, head, word(g, "rooms"), text(("DATE", g.time())))
    button(s, ui["invite"])
    return s


# ---- utilities and bills ----------------------------------------------------------------------------------------
@template("home_bill")
def home_bill(g: Gen) -> Screen:
    s, ui = Screen("train.utilities"), UI[g.lang]
    g.header(s, f"{ui['bill']} · {word(g, 'utilities')}")
    s.add("Text", text(("ORG", firm(g))), h=48)
    s.add("Text", ui["amount_due"], h=28)
    s.add("Text", money(g), h=64)
    s.add("Text", text(ui["due"], ("DATE", g.date())), h=32, w=420, advance=False)
    s.add("Text", word(g, "bill_states"), x=480, w=200, h=32)
    lines = [
        (ui["holder"], lambda: text(("NAME", g.name()))),
        (ui["supply"], lambda: street(g)),
        (ui["customer"], lambda: text(("ID", number(g)))),
        (ui["contract"], lambda: text(("ID", number(g)))),
        (ui["meter"], lambda: text(("ID", number(g)))),
        (ui["from_acc"], lambda: text(("IBAN", g.iban()))),
    ]
    for label, value in g.r.sample(lines, g.r.randint(3, 6)):
        pair_line(s, label, value())
    pair_line(s, word(g, "tariffs"), money(g, UI[g.lang]["per_month"]))
    button(s, ui["pay"])
    for i, b in enumerate(some(g, "buttons", 2, 2)):
        button(s, b, x=32 + i * 340, w=316, advance=False)
    s.y += 64
    return s


@template("home_bills")
def home_bills(g: Gen) -> Screen:
    s, ui = Screen("train.utilities"), UI[g.lang]
    g.header(s, ui["bills"], back=g.r.random() < 0.5)
    if g.r.random() < 0.5:
        s.add("Text", street(g), h=32)
    for i, state in enumerate(some(g, "bill_states", 3, 3)):
        button(s, state, x=32 + i * 220, w=200, h=48, advance=False)
    s.y += 56
    lst = scroll_list(s)
    for _ in range(g.r.randint(3, 6)):
        k = g.r.random()
        head = text(("ORG", firm(g))) if k < 0.55 else text(word(g, "utilities"))
        sub = Text()
        if k < 0.55:
            sub = text(word(g, "utilities"), " · ", ("DATE", g.date()))
        elif k < 0.75:
            sub = text(("ORG", firm(g)))
        else:
            sub = text(word(g, "tariffs"))
        row = item_row(s, lst, head, sub, money(g))
        end = s.y
        s.y = end - 74
        s.add("Text", word(g, "bill_states"), row, x=520, w=168, h=24)
        s.y = end
    tab_bar(g, s)
    return s


# ---- rentals ----------------------------------------------------------------------------------------------------
@template("home_listings")
def home_listings(g: Gen) -> Screen:
    s, ui = Screen("train.rentals"), UI[g.lang]
    g.header(s, ui["rentals"], back=False)
    s.add("Search", "" if g.r.random() < 0.7 else word(g, "districts"), flags=["clickable", "editable"],
          hint=ui["search_area"])
    for i, feature in enumerate(some(g, "features", 3, 3)):
        button(s, feature, x=32 + i * 220, w=200, h=48, advance=False)
    s.y += 56
    lst = scroll_list(s)
    for _ in range(g.r.randint(2, 4)):
        row = s.row(lst, h=250)
        top = s.y
        s.add("Image", "", row, h=96)
        title = f"{word(g, 'homes')} · {word(g, 'districts')}" if g.r.random() < 0.75 else f"{g.decoy()}"
        s.add("Text", title, row, h=36, w=460, advance=False)
        s.add("Text", word(g, "listing_badges"), row, x=520, w=168, h=28)
        s.add("Text", g.amount() + ui["per_month"], row, h=32, w=300, advance=False)  # a public rent
        s.add("Text", f"{g.r.randint(18, 140)} m²", row, x=360, w=140, h=28)
        s.add("Text", street(g) if g.r.random() < 0.35 else text(word(g, "features"), " · ", word(g, "features")),
              row, h=28)
        s.add("Text", firm(g), row, h=28)
        s.y = top
        s.end_row(250)
    tab_bar(g, s)
    return s


@template("home_listing_contact")
def home_listing_contact(g: Gen) -> Screen:
    s, ui = Screen("train.rentals"), UI[g.lang]
    g.header(s, f"{word(g, 'homes')} · {word(g, 'districts')}")
    s.add("Image", "", h=200)
    s.add("Text", g.amount() + ui["per_month"], h=48)  # the ad's public rent
    s.add("Text", street(g), h=32)
    for i, feature in enumerate(some(g, "features", 2, 3)):
        s.add("Text", feature, x=32 + i * 220, w=200, h=32, advance=False)
    s.y += 40
    contact, mine = g.name(), g.name()
    s.add("Text", ui["landlord"] if g.r.random() < 0.5 else ui["agent"], h=32)
    row = s.row(0, h=96)
    s.add("Text", g.initials(contact), row, h=64, w=64, advance=False)
    s.add("Text", text(("NAME", contact)), row, x=112, h=36, advance=False)
    s.y += 40
    s.add("Text", text(("PHONE", g.phone())) if g.r.random() < 0.6 else text(ui["listed_by"], firm(g)), row, x=112,
          h=28, advance=False)
    s.y -= 40
    s.end_row(96)
    if g.r.random() < 0.7:
        before, middle, after = ui["msg_body"]
        field(s, ui["your_name"], text(("NAME", mine)))
        field(s, ui["your_phone"], text(("PHONE", g.phone())) if g.r.random() < 0.7 else "")
        if g.r.random() < 0.5:
            field(s, ui["your_email"], text(("EMAIL", g.email())))
        s.add("Text", ui["msg"], h=32)
        body = text(before, ("NAME", contact.split()[0]), middle, ("NAME", mine.split()[0]), after)
        s.add("TextArea", body, flags=["clickable", "editable"], h=140)
        button(s, ui["send"])
    else:
        button(s, ui["viewing"])
    return s


# ---- ride-hailing -----------------------------------------------------------------------------------------------
@template("home_ride_request")
def home_ride_request(g: Gen) -> Screen:
    s, ui = Screen("train.rides"), UI[g.lang]
    g.header(s, ui["where"], back=g.r.random() < 0.6)
    s.add("Image", "", h=200)
    pickup = street(g) if g.r.random() < 0.75 else text(word(g, "saved"))
    if g.r.random() < 0.5:
        field(s, ui["pickup"], pickup)
        field(s, ui["dropoff"], street(g) if g.r.random() < 0.5 else "")
    else:  # no labels: only the hints say which is which
        for label, value in ((ui["pickup"], pickup), (ui["dropoff"], street(g) if g.r.random() < 0.5 else "")):
            s.add("TextInput", value, flags=["clickable", "editable"], hint=label, h=64)
    if g.r.random() < 0.6:
        s.add("Text", ui["recent"], h=36)
        for _ in range(g.r.randint(2, 4)):
            k = g.r.random()
            if k < 0.25:
                head, sub = text(("NAME", g.given())), street(g)
            elif k < 0.65:
                head, sub = text(word(g, "saved")), street(g)
            else:
                head, sub = text(firm(g) if g.r.random() < 0.5 else word(g, "districts")), text(g.r.choice(L.CITIES))
            item_row(s, 0, head, sub, f"{g.r.randint(1, 30)} km")
    else:
        for ride in some(g, "rides", 2, 4):
            item_row(s, 0, ride, f"{g.r.randint(1, 15)} {ui['min']}", g.amount())  # a public fare quote
        button(s, ui["confirm_ride"])
    return s


@template("home_ride_driver")
def home_ride_driver(g: Gen) -> Screen:
    s, ui = Screen("train.rides"), UI[g.lang]
    g.header(s, word(g, "ride_states"))
    s.add("Image", "", h=220)
    driver = g.given() if g.r.random() < 0.6 else g.name()
    s.add("Text", text(ui["arrival"], ("DATE", g.time())), h=48)
    if g.r.random() < 0.4:
        s.add("Text", text(("NAME", driver), ui["ready_q"]), h=32)
    s.add("Text", ui["driver"], h=32)
    row = s.row(0, h=110)
    s.add("Text", g.initials(driver), row, h=72, w=72, advance=False)
    s.add("Text", text(("NAME", driver)), row, x=128, w=380, h=36, advance=False)
    s.add("Text", f"★ {g.r.randint(40, 50) / 10}", row, x=520, w=160, h=28, advance=False)
    s.y += 40
    s.add("Text", word(g, "cars"), row, x=128, w=380, h=28, advance=False)
    s.add("Text", text(("ID", plate(g))), row, x=520, w=168, h=28, advance=False)
    s.y -= 40
    s.end_row(110)
    pair_line(s, ui["pickup"], street(g))
    pair_line(s, ui["dropoff"], street(g) if g.r.random() < 0.7 else text(word(g, "saved")))
    pair_line(s, word(g, "rides"), money(g))
    button(s, ui["call"], w=316, advance=False)
    button(s, ui["share_trip"], x=372, w=316)
    return s


# ---- service appointments ---------------------------------------------------------------------------------------
@template("home_service_browse")
def home_service_browse(g: Gen) -> Screen:
    s, ui = Screen("train.booking"), UI[g.lang]
    g.header(s, ui["services"], back=False)
    for i, service in enumerate(some(g, "services", 4, 4)):
        button(s, service, x=32 + (i % 2) * 340, w=316, h=64, advance=bool(i % 2))
    if g.r.random() < 0.6:  # the user's own next appointment, in rows shaped like the catalogue's
        s.add("Text", ui["booking"], h=36)
        item_row(s, 0, text(("ORG", firm(g))), text(ui["technician"], ": ", ("NAME", g.name())),
                 text(("DATE", g.date())))
    s.add("Text", ui["providers"], h=36)
    lst = scroll_list(s)
    for _ in range(g.r.randint(2, 5)):
        # A public catalogue: the businesses on offer are not the user's data.
        item_row(s, lst, firm(g),
                 f"{word(g, 'services')} · ★ {g.r.randint(35, 50) / 10} · {word(g, 'districts')}", word(g, "slots"))
    for i, slot in enumerate(some(g, "slots", 3, 3)):
        button(s, slot, x=32 + i * 220, w=200, h=48, advance=False)
    s.y += 56
    tab_bar(g, s)
    return s


@template("home_appointment")
def home_appointment(g: Gen) -> Screen:
    s, ui = Screen("train.booking"), UI[g.lang]
    g.header(s, ui["booking"])
    s.add("Text", ui["confirmed"], h=48)
    business, who = firm(g), g.name()
    s.add("Text", text(ui["with"], ("ORG", business), ui["at"], ("DATE", g.time())), h=64)
    pair_line(s, word(g, "services"), text(("DATE", g.date())))
    pair_line(s, ui["provider"], text(("ORG", business)))
    pair_line(s, ui["technician"], text(("NAME", who)))
    pair_line(s, ui["address"], street(g))
    pair_line(s, ui["ref"], text(("ID", g.code())))
    if g.r.random() < 0.5:
        pair_line(s, ui["phone"], text(("PHONE", g.phone())))
    for i, b in enumerate(some(g, "buttons", 2, 2)):
        button(s, b, x=32 + i * 340, w=316, advance=False)
    s.y += 64
    button(s, ui["cancel"])
    return s
