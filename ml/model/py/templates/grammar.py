"""Compositional layout grammar (family `grammar`): screens built from random containers (lists, cards, grids,
tabs, chips, forms, key-value blocks, toolbars, bottom bars, dialogs) nested up to three deep, in EN/DE/PL.

Whether a text is personal is decided by the slot's meaning (a contact's name, a sender line, an address line),
never by where it sits or how it is written. A section's record kind is drawn independently of its container,
a record's fields are dealt to a row's or card's slots in random order (a row title is as often a status word, a
product or a plan as a name), and name-like harmless strings (allow-listed name words in a weather, colour, plan
or product sense, decoy firms) fill the same slots, Capitalised like names. What tells them apart is the meaning
the screen shows: the field label, the section header, the neighbours, the screen title.

Labels by construction, seeded and deterministic. Synthetic data only; never reads the test sets or the dumps.

Usage: python gen.py --only grammar --out <screens.jsonl> --n <screens> --seed <seed>
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import ClassVar

import lexicon as L
from gen import WIDTH, Gen, Screen, Text, text

from templates import template

FAMILY = "grammar"
HEIGHT = 1440
APP = "train.grammar"

# ---- word pools (harmless unless a slot says otherwise) -----------------------------------------------------

STATUS = {
    "en": ["Outgoing", "Incoming", "Missed", "Delivered", "Pending", "Shipped", "Declined", "Approved", "Active",
           "Paused", "Online", "Offline", "Busy", "Away", "Draft", "Sent", "Read", "Unread", "Archived", "Expired",
           "Verified", "Synced", "Connected", "In progress", "Completed", "Cancelled", "Out for delivery",
           "Waiting", "Confirmed", "On hold", "Open", "Closed", "Paid", "Due soon", "Overdue", "New", "Blocked",
           "Muted", "Favourite", "Shared", "Private", "Public", "Available", "Sold out", "Low stock"],
    "de": ["Ausgehend", "Eingehend", "Verpasst", "Zugestellt", "Ausstehend", "Versendet", "Abgelehnt",
           "Genehmigt", "Aktiv", "Pausiert", "Online", "Offline", "Beschäftigt", "Entwurf", "Gesendet", "Gelesen",
           "Ungelesen", "Archiviert", "Abgelaufen", "Bestätigt", "Verbunden", "In Bearbeitung", "Erledigt",
           "Storniert", "Bezahlt", "Überfällig", "Neu", "Blockiert", "Stumm", "Geteilt", "Privat", "Verfügbar"],
    "pl": ["Wychodzące", "Przychodzące", "Nieodebrane", "Dostarczono", "Oczekuje", "Wysłano", "Odrzucono",
           "Zatwierdzono", "Aktywne", "Wstrzymane", "Online", "Offline", "Zajęty", "Szkic", "Przeczytane",
           "Nieprzeczytane", "Zarchiwizowane", "Wygasło", "Potwierdzone", "Połączono", "W toku", "Zakończone",
           "Anulowane", "Zapłacono", "Zaległe", "Nowe", "Zablokowane", "Wyciszone", "Udostępnione", "Prywatne"],
}
CATEGORY = {
    "en": ["Groceries", "Travel", "Health", "Shopping", "Entertainment", "Utilities", "Transport", "Dining",
           "Fitness", "Education", "Work", "Family", "Kids", "Home", "Garden", "Pets", "Sports", "Music",
           "Books", "Electronics", "Clothing", "Beauty", "Gifts", "Insurance", "Savings", "Income", "Fees"],
    "de": ["Lebensmittel", "Reisen", "Gesundheit", "Einkaufen", "Freizeit", "Verkehr", "Essen", "Sport",
           "Bildung", "Arbeit", "Familie", "Kinder", "Haushalt", "Garten", "Haustiere", "Musik", "Bücher",
           "Kleidung", "Geschenke", "Versicherung", "Sparen", "Einkommen", "Gebühren"],
    "pl": ["Zakupy spożywcze", "Podróże", "Zdrowie", "Zakupy", "Rozrywka", "Transport", "Jedzenie", "Sport",
           "Edukacja", "Praca", "Rodzina", "Dzieci", "Dom", "Ogród", "Zwierzęta", "Muzyka", "Książki", "Ubrania",
           "Prezenty", "Ubezpieczenie", "Oszczędności", "Dochód", "Opłaty"],
}
PRODUCTS = {
    "en": ["Coffee beans", "Phone case", "Running shoes", "Desk lamp", "Notebook", "Tea set", "Headphones",
           "Water bottle", "Yoga mat", "Backpack", "Wall clock", "Rain jacket", "Wool socks", "Garden hose",
           "Dog food", "Olive oil", "Green tea", "Blue jeans", "Night cream", "Travel adapter", "Bike light",
           "Desk chair", "Kitchen scale", "Board game", "Puzzle"],
    "de": ["Kaffeebohnen", "Handyhülle", "Laufschuhe", "Schreibtischlampe", "Notizbuch", "Teeservice",
           "Kopfhörer", "Trinkflasche", "Rucksack", "Wanduhr", "Regenjacke", "Wollsocken", "Olivenöl", "Grüner Tee",
           "Fahrradlicht", "Bürostuhl", "Küchenwaage", "Brettspiel"],
    "pl": ["Kawa ziarnista", "Etui na telefon", "Buty do biegania", "Lampka", "Notes", "Słuchawki", "Butelka",
           "Plecak", "Zegar ścienny", "Kurtka przeciwdeszczowa", "Skarpety", "Oliwa", "Zielona herbata",
           "Krzesło biurowe", "Waga kuchenna", "Gra planszowa"],
}
PLACES = {
    "en": ["Pharmacy", "Bakery", "Gym", "Cafe", "Park", "Library", "Airport", "Train station", "Hospital",
           "Post office", "Supermarket", "Cinema", "Museum", "Beach", "Office", "Parking", "Petrol station",
           "Restaurant", "Hotel", "School", "Stadium", "Market", "Harbour", "City centre"],
    "de": ["Apotheke", "Bäckerei", "Fitnessstudio", "Café", "Park", "Bibliothek", "Flughafen", "Bahnhof",
           "Krankenhaus", "Post", "Supermarkt", "Kino", "Museum", "Strand", "Büro", "Parkplatz", "Tankstelle",
           "Restaurant", "Hotel", "Schule", "Markt", "Hafen", "Innenstadt"],
    "pl": ["Apteka", "Piekarnia", "Siłownia", "Kawiarnia", "Park", "Biblioteka", "Lotnisko", "Dworzec",
           "Szpital", "Poczta", "Supermarket", "Kino", "Muzeum", "Plaża", "Biuro", "Parking", "Stacja paliw",
           "Restauracja", "Hotel", "Szkoła", "Rynek", "Port", "Centrum"],
}
ACTIVITIES = {
    "en": ["Lunch", "Team standup", "Gym", "Dentist", "Flight", "Yoga", "Dinner", "Call", "Haircut", "Training",
           "Breakfast", "Coffee", "Review", "Planning", "Swimming", "Running", "Football", "Piano lesson",
           "Book club", "Date night", "Movie night", "Shopping", "Cleaning", "Laundry", "Meditation"],
    "de": ["Mittagessen", "Teammeeting", "Sport", "Zahnarzt", "Flug", "Yoga", "Abendessen", "Anruf", "Friseur",
           "Training", "Frühstück", "Kaffee", "Planung", "Schwimmen", "Laufen", "Fußball", "Klavierstunde",
           "Kinoabend", "Einkaufen", "Putzen", "Wäsche"],
    "pl": ["Obiad", "Spotkanie zespołu", "Siłownia", "Dentysta", "Lot", "Joga", "Kolacja", "Telefon", "Fryzjer",
           "Trening", "Śniadanie", "Kawa", "Planowanie", "Pływanie", "Bieganie", "Piłka nożna", "Lekcja pianina",
           "Wieczór filmowy", "Zakupy", "Sprzątanie", "Pranie"],
}
WEEKDAYS = {
    "en": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Monday", "Friday", "Sunday", "Weekdays", "Weekends",
           "Every day", "Never", "Today", "Yesterday", "Tomorrow", "Last week", "This month"],
    "de": ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So", "Montag", "Freitag", "Sonntag", "Werktags", "Täglich", "Nie",
           "Heute", "Gestern", "Morgen", "Letzte Woche"],
    "pl": ["Pon", "Wt", "Śr", "Czw", "Pt", "Sob", "Nd", "Poniedziałek", "Piątek", "Niedziela", "Codziennie",
           "Nigdy", "Dzisiaj", "Wczoraj", "Jutro", "Zeszły tydzień"],
}
LINES = {
    "en": ["Your order is on its way.", "Tap to see more.", "No new messages.", "Backup completed.",
           "Your storage is almost full.", "Update available.", "You're all caught up.", "Try again later.",
           "Swipe left to archive.", "This cannot be undone.", "Connected to the network.", "Free delivery today.",
           "Rain expected in the evening.", "Gold members save more.", "Summer sale ends on Sunday.",
           "Night mode turns on at sunset.", "Stay strong, keep going!", "The best deals this week."],
    "de": ["Deine Bestellung ist unterwegs.", "Tippen für mehr.", "Keine neuen Nachrichten.",
           "Sicherung abgeschlossen.", "Speicher fast voll.", "Update verfügbar.", "Später erneut versuchen.",
           "Das kann nicht rückgängig gemacht werden.", "Heute kostenloser Versand.", "Am Abend Regen."],
    "pl": ["Twoje zamówienie jest w drodze.", "Dotknij, aby zobaczyć więcej.", "Brak nowych wiadomości.",
           "Kopia zapasowa gotowa.", "Pamięć prawie pełna.", "Dostępna aktualizacja.", "Spróbuj ponownie później.",
           "Tej operacji nie można cofnąć.", "Dziś darmowa dostawa.", "Wieczorem deszcz."],
}
# A residue name word in a harmless sense: "Gold" plan, "Storm" warning, "Crystal" theme.
HOMOGRAPH_TAIL = {
    "en": ["", "", "", " theme", " mix", " edition", " plan", " collection", " mode", " pack", " series",
           " warning", " sale", " tier", " blend", " wallpaper"],
    "de": ["", "", "", " Edition", " Paket", " Modus", " Kollektion", " Tarif", " Mix"],
    "pl": ["", "", "", " edycja", " pakiet", " tryb", " kolekcja", " taryfa", " mix"],
}
FILE_EXT = [".pdf", ".jpg", ".png", ".docx", ".mp4", ".zip", ".txt"]
HONORIFIC = {"en": ["Mr", "Mrs", "Ms", "Dr"], "de": ["Herr", "Frau", "Dr."], "pl": ["Pan", "Pani", "dr"]}
WITH_NAME = {  # a harmless frame around a personal value; the frame is chrome, the name is the value
    "en": ["Shared by {}", "From {}", "Paid to {}", "Lunch with {}", "Call {}", "Gift for {}", "{} added you",
           "{} is typing…", "Message {}", "Sent to {}", "Invited by {}", "Driver: {}", "Assigned to {}",
           "{} liked your photo", "Reply to {}", "{}'s birthday", "Pay {}"],
    "de": ["Geteilt von {}", "Von {}", "Bezahlt an {}", "Mittagessen mit {}", "{} anrufen", "Geschenk für {}",
           "{} hat dich hinzugefügt", "{} schreibt…", "Gesendet an {}", "Eingeladen von {}", "Fahrer: {}"],
    "pl": ["Udostępnione przez {}", "Od {}", "Zapłacono: {}", "Obiad z {}", "Zadzwoń: {}", "Prezent dla {}",
           "{} pisze…", "Wysłano do: {}", "Zaproszenie od: {}", "Kierowca: {}"],
}

TITLE_CASE = {"chrome", "status", "category", "reference", "product", "place", "activity", "homograph", "weekday"}
PERSONAL = {"name", "given", "honorific", "handle", "with_name", "org", "phone", "email", "address", "iban",
            "idcode", "sensitive", "secret", "date", "time", "amount", "message"}

# Field labels by meaning: the meaning a label names, never the position, decides the label of the value.
LABELS: dict[str, dict[str, list[str]]] = {
    "name": {"en": ["Name", "Full name", "Recipient", "Payee", "Contact", "Owner", "Account holder", "Passenger",
                    "Guest", "Patient", "Sender", "Organiser", "Host", "Emergency contact", "Customer", "Tenant"],
             "de": ["Name", "Empfänger", "Kontoinhaber", "Absender", "Fahrgast", "Gast", "Patient", "Kunde",
                    "Ansprechpartner", "Mieter"],
             "pl": ["Imię i nazwisko", "Odbiorca", "Nadawca", "Pasażer", "Gość", "Pacjent", "Klient",
                    "Właściciel", "Najemca"]},
    "org": {"en": ["Company", "Employer", "Merchant", "Shop", "Seller", "Landlord company", "Provider"],
            "de": ["Firma", "Arbeitgeber", "Händler", "Anbieter"], "pl": ["Firma", "Pracodawca", "Sprzedawca"]},
    "phone": {"en": ["Phone", "Mobile", "Work phone"], "de": ["Telefon", "Handy", "Mobil"],
              "pl": ["Telefon", "Telefon komórkowy"]},
    "email": {"en": ["Email", "Work email"], "de": ["E-Mail"], "pl": ["E-mail", "Adres e-mail"]},
    "address": {"en": ["Address", "Delivery address", "Home address", "Billing address"],
                "de": ["Adresse", "Lieferadresse", "Anschrift"], "pl": ["Adres", "Adres dostawy"]},
    "iban": {"en": ["IBAN", "Account number"], "de": ["IBAN", "Kontonummer"], "pl": ["IBAN", "Numer konta"]},
    "idcode": {"en": ["Booking code", "Order number", "Customer number", "Ticket", "Policy number", "Member ID"],
               "de": ["Buchungsnummer", "Bestellnummer", "Kundennummer"],
               "pl": ["Numer zamówienia", "Numer klienta", "Numer biletu"]},
    "date": {"en": ["Date", "Birthday", "Due date", "Check-in"], "de": ["Datum", "Geburtstag", "Fällig am"],
             "pl": ["Data", "Data urodzenia", "Termin płatności"]},
    "time": {"en": ["Time", "Starts", "Departure"], "de": ["Uhrzeit", "Beginn", "Abfahrt"],
             "pl": ["Godzina", "Początek", "Odjazd"]},
    "amount": {"en": ["Amount", "Total", "Price", "Balance"], "de": ["Betrag", "Summe", "Preis"],
               "pl": ["Kwota", "Razem", "Cena"]},
    "sensitive": {"en": ["Reason", "Diagnosis", "Appointment type"], "de": ["Grund", "Diagnose"],
                  "pl": ["Powód", "Diagnoza"]},
    "secret": {"en": ["Door code", "Access code", "Gate code"], "de": ["Türcode", "Zugangscode"],
               "pl": ["Kod do drzwi", "Kod dostępu"]},
    "message": {"en": ["Message", "Note", "Comment"], "de": ["Nachricht", "Notiz"], "pl": ["Wiadomość", "Notatka"]},
    "status": {"en": ["Status", "State"], "de": ["Status", "Zustand"], "pl": ["Status", "Stan"]},
    "category": {"en": ["Category", "Type"], "de": ["Kategorie", "Art"], "pl": ["Kategoria", "Typ"]},
    "relation": {"en": ["Label", "Relationship", "Group"], "de": ["Beziehung", "Gruppe"], "pl": ["Relacja", "Grupa"]},
    "reference": {"en": ["Reference", "Description", "Purpose"], "de": ["Verwendungszweck", "Beschreibung"],
                  "pl": ["Tytuł", "Opis"]},
    "city": {"en": ["Region", "Country", "Time zone", "Weather location"], "de": ["Region", "Land", "Zeitzone"],
             "pl": ["Region", "Kraj", "Strefa czasowa"]},
    "app": {"en": ["App", "Source", "Opened with"], "de": ["App", "Quelle"], "pl": ["Aplikacja", "Źródło"]},
    "decoy": {"en": ["Playlist name", "Album", "Theme", "Folder", "Project", "Collection", "Board", "Product line",
                     "Font", "Plan name"],
              "de": ["Ordner", "Projekt", "Sammlung", "Motiv", "Album"], "pl": ["Folder", "Projekt", "Kolekcja",
                                                                                 "Motyw", "Album"]},
    "homograph": {"en": ["Colour", "Season", "Plan", "Tier", "Theme", "Weather", "Edition", "Mode", "Style"],
                  "de": ["Farbe", "Tarif", "Motiv", "Wetter", "Modus"], "pl": ["Kolor", "Pakiet", "Motyw", "Pogoda",
                                                                              "Tryb"]},
    "product": {"en": ["Product", "Item"], "de": ["Artikel", "Produkt"], "pl": ["Produkt", "Artykuł"]},
    "place": {"en": ["Place", "Venue"], "de": ["Ort"], "pl": ["Miejsce"]},
    "file": {"en": ["File", "Attachment"], "de": ["Datei", "Anhang"], "pl": ["Plik", "Załącznik"]},
    "activity": {"en": ["Event", "Activity", "Title"], "de": ["Ereignis", "Titel"], "pl": ["Wydarzenie", "Tytuł"]},
    "number": {"en": ["Size", "Storage", "Duration", "Rating"], "de": ["Größe", "Dauer", "Bewertung"],
               "pl": ["Rozmiar", "Czas trwania", "Ocena"]},
    "weekday": {"en": ["Day", "Repeat"], "de": ["Tag", "Wiederholen"], "pl": ["Dzień", "Powtarzaj"]},
    "chrome": {"en": ["Mode", "Option", "Action", "Setting"], "de": ["Modus", "Option"], "pl": ["Tryb", "Opcja"]},
}
for _m in ("handle", "given", "honorific", "with_name"):
    LABELS[_m] = LABELS["name"]
LABELS["prose"] = LABELS["message"]

# Record kinds: the meanings a section's rows, cards or fields draw from (weights). Container-free on purpose.
KINDS: dict[str, list[tuple[str, int]]] = {
    "person": [("name", 3), ("given", 4), ("honorific", 1), ("handle", 1), ("phone", 2), ("email", 1),
               ("relation", 3), ("status", 3), ("org", 1), ("city", 1), ("date", 1), ("homograph", 1),
               ("weekday", 1), ("chrome", 1)],
    "message": [("name", 2), ("given", 3), ("relation", 2), ("org", 1), ("time", 2), ("message", 3),
                ("status", 2), ("app", 1), ("prose", 2), ("with_name", 2), ("weekday", 1), ("decoy", 1)],
    "money": [("org", 2), ("name", 2), ("given", 1), ("prose", 1), ("reference", 3), ("amount", 3), ("date", 2), ("category", 3),
              ("status", 2), ("iban", 1), ("with_name", 1), ("homograph", 1), ("place", 1)],
    "shop": [("product", 4), ("decoy", 3), ("prose", 1), ("given", 1), ("amount", 2), ("status", 2), ("category", 2), ("homograph", 2),
             ("number", 2), ("org", 1), ("idcode", 1), ("address", 1), ("name", 1)],
    "media": [("decoy", 4), ("homograph", 4), ("prose", 1), ("given", 1), ("number", 2), ("category", 2), ("app", 1), ("chrome", 1),
              ("with_name", 1), ("weekday", 1), ("name", 1)],
    "event": [("activity", 4), ("with_name", 2), ("given", 2), ("time", 2), ("date", 2), ("address", 1), ("city", 1),
              ("place", 2), ("sensitive", 1), ("status", 1), ("name", 1), ("weekday", 1), ("homograph", 1)],
    "setting": [("chrome", 4), ("status", 3), ("prose", 1), ("given", 1), ("number", 2), ("homograph", 2), ("city", 1), ("app", 2),
                ("weekday", 1), ("with_name", 1), ("name", 1), ("decoy", 1)],
    "file": [("file", 4), ("with_name", 1), ("given", 1), ("date", 2), ("number", 2), ("decoy", 2), ("category", 1),
             ("homograph", 1), ("name", 1), ("app", 1)],
    "place": [("place", 3), ("org", 2), ("given", 1), ("prose", 1), ("address", 2), ("city", 2), ("status", 2), ("number", 1),
              ("homograph", 2), ("category", 1), ("decoy", 1)],
    "account": [("name", 2), ("given", 2), ("email", 2), ("prose", 1), ("phone", 1), ("idcode", 1), ("status", 2), ("homograph", 2),
                ("date", 1), ("chrome", 2), ("org", 1), ("secret", 1)],
    "booking": [("idcode", 2), ("name", 2), ("given", 1), ("prose", 1), ("city", 2), ("date", 2), ("time", 1), ("status", 2), ("amount", 1),
                ("category", 1), ("place", 2), ("homograph", 1), ("address", 1)],
}
HEADERS: dict[str, dict[str, list[str]]] = {
    "person": {"en": ["Contacts", "Friends", "Members", "Shared with", "Guests", "Team", "Favourites", "People"],
               "de": ["Kontakte", "Freunde", "Mitglieder", "Geteilt mit", "Gäste", "Team"],
               "pl": ["Kontakty", "Znajomi", "Członkowie", "Udostępniono", "Goście", "Zespół"]},
    "message": {"en": ["Chats", "Messages", "Inbox", "Notifications", "Activity", "Comments", "Recent"],
                "de": ["Chats", "Nachrichten", "Posteingang", "Mitteilungen", "Aktivität"],
                "pl": ["Czaty", "Wiadomości", "Odebrane", "Powiadomienia", "Aktywność"]},
    "money": {"en": ["Transactions", "Payments", "History", "Expenses", "Split bills", "Recent activity"],
              "de": ["Umsätze", "Zahlungen", "Verlauf", "Ausgaben"], "pl": ["Transakcje", "Płatności", "Historia",
                                                                        "Wydatki"]},
    "shop": {"en": ["Products", "Your cart", "Deals", "Wishlist", "Orders", "Recommended"],
             "de": ["Produkte", "Warenkorb", "Angebote", "Wunschliste", "Bestellungen"],
             "pl": ["Produkty", "Koszyk", "Promocje", "Lista życzeń", "Zamówienia"]},
    "media": {"en": ["Playlists", "Themes", "Albums", "Wallpapers", "Collections", "Fonts", "Stickers", "Plans"],
              "de": ["Playlists", "Motive", "Alben", "Hintergründe", "Sammlungen", "Tarife"],
              "pl": ["Playlisty", "Motywy", "Albumy", "Tapety", "Kolekcje", "Pakiety"]},
    "event": {"en": ["Today", "Upcoming", "Schedule", "Calendar", "This week", "Reminders"],
              "de": ["Heute", "Demnächst", "Termine", "Kalender", "Diese Woche"],
              "pl": ["Dzisiaj", "Nadchodzące", "Plan", "Kalendarz", "Ten tydzień"]},
    "setting": {"en": ["Settings", "General", "Display", "Sound", "Privacy", "Notifications", "Advanced"],
                "de": ["Einstellungen", "Allgemein", "Anzeige", "Ton", "Datenschutz"],
                "pl": ["Ustawienia", "Ogólne", "Wyświetlacz", "Dźwięk", "Prywatność"]},
    "file": {"en": ["Files", "Downloads", "Documents", "Recent files", "Attachments", "Shared files"],
             "de": ["Dateien", "Downloads", "Dokumente", "Anhänge"], "pl": ["Pliki", "Pobrane", "Dokumenty",
                                                                        "Załączniki"]},
    "place": {"en": ["Nearby", "Places", "Saved places", "Stores", "Results"],
              "de": ["In der Nähe", "Orte", "Gespeicherte Orte", "Filialen"],
              "pl": ["W pobliżu", "Miejsca", "Zapisane miejsca", "Sklepy"]},
    "account": {"en": ["Account", "Profile", "Your details", "Membership", "Sign-in"],
                "de": ["Konto", "Profil", "Deine Daten", "Mitgliedschaft"], "pl": ["Konto", "Profil", "Twoje dane",
                                                                              "Członkostwo"]},
    "booking": {"en": ["Bookings", "Trips", "Tickets", "Reservations", "Upcoming trips"],
                "de": ["Buchungen", "Reisen", "Tickets", "Reservierungen"],
                "pl": ["Rezerwacje", "Podróże", "Bilety"]},
}
NEUTRAL_HEADERS = {"en": ["Recent", "All", "Details", "More", "Overview", "Pinned", "Suggested"],
                   "de": ["Zuletzt", "Alle", "Details", "Mehr", "Übersicht"],
                   "pl": ["Ostatnie", "Wszystkie", "Szczegóły", "Więcej", "Przegląd"]}

BACK = {"en": ["Back", "Navigate up"], "de": ["Zurück"], "pl": ["Wstecz"]}
ICON_HINTS = {"en": ["More options", "Search", "Share", "Edit", "Filter"], "de": ["Mehr", "Suchen", "Teilen"],
              "pl": ["Więcej", "Szukaj", "Udostępnij"]}
SEARCH_HINTS = {"en": ["Search", "Search contacts", "Find a place", "Search products"],
                "de": ["Suchen", "Kontakte suchen"], "pl": ["Szukaj", "Szukaj kontaktów"]}
ADD = {"en": ["New", "Add"], "de": ["Neu", "Hinzufügen"], "pl": ["Nowy", "Dodaj"]}

# Container roles: equivalent ArkUI containers, drawn at random so the parent role says nothing about meaning.
ROW_ROLES = ["Row", "ListItem", "Flex", "Column", "Stack"]
LIST_ROLES = ["List", "Scroll", "Column", "ListItemGroup"]
CARD_ROLES = ["Column", "Stack", "GridItem", "Flex", "Row"]


@dataclass
class N:
    """A layout node: a leaf with text, or a container laid out as a column, a row or a grid."""

    role: str
    t: Text = field(default_factory=Text)
    flags: list[str] = field(default_factory=list)
    hint: str = ""
    kids: list[N] = field(default_factory=list)
    lay: str = "leaf"
    w: int | None = None
    h: int = 40
    cols: int = 2
    pad: int = 0
    gap: int = 8
    b: list[int] = field(default_factory=lambda: [0, 0, 0, 0])


def layout(n: N, x: int, y: int, w: int) -> int:
    if n.w is not None and n.lay != "leaf":
        w = min(w, n.w)
    inner = w - 2 * n.pad
    if n.lay == "leaf":
        h = n.h
    elif n.lay == "col":
        cy = y + n.pad
        for k in n.kids:
            cy += layout(k, x + n.pad, cy, inner) + n.gap
        h = max(cy - (n.gap if n.kids else 0) - y + n.pad, 8)
    elif n.lay == "row":
        fixed = sum(k.w for k in n.kids if k.w is not None)
        free = [k for k in n.kids if k.w is None]
        room = inner - n.gap * (len(n.kids) - 1) - 48 * len(free)
        scale = min(1.0, room / fixed) if fixed else 1.0  # fixed widths shrink to fit the row
        share = max(48, (inner - int(fixed * scale) - n.gap * (len(n.kids) - 1)) // max(1, len(free)))
        cx, hmax = x + n.pad, 0
        for k in n.kids:
            kw = max(24, int(k.w * scale)) if k.w is not None else share
            hmax = max(hmax, layout(k, cx, y + n.pad, kw))
            cx += kw + n.gap
        h = hmax + 2 * n.pad
    else:  # grid
        cw = (inner - n.gap * (n.cols - 1)) // n.cols
        cy = y + n.pad
        for i in range(0, len(n.kids), n.cols):
            rh = 0
            for j, k in enumerate(n.kids[i:i + n.cols]):
                rh = max(rh, layout(k, x + n.pad + j * (cw + n.gap), cy, cw))
            cy += rh + n.gap
        h = max(cy - n.gap - y + n.pad, 8)
    n.b = [x, y, x + w, y + h]
    return h


def flatten(kids: list[N], clip: int, overlay: list[N]) -> tuple[list[dict], list[dict]]:
    """Pre-order node list as the device dumps it (root first, parents before children), values as spans."""
    nodes = [{"id": 0, "role": "root", "text": "", "hint": "", "bounds": [0, 0, WIDTH, HEIGHT], "flags": [],
              "parent": -1}]
    values: list[dict] = []

    def visit(n: N, parent: int, limit: int) -> None:
        if n.b[1] >= limit:
            return
        nid = len(nodes)
        nodes.append({"id": nid, "role": n.role, "text": n.t.s, "hint": n.hint, "bounds": list(n.b),
                      "flags": list(n.flags), "parent": parent})
        for a, b, typ in n.t.spans:
            values.append({"node": nid, "start": a, "end": b, "type": typ})
        for k in n.kids:
            visit(k, nid, limit)

    for k in kids:
        visit(k, 0, clip)
    for k in overlay:
        visit(k, 0, HEIGHT)
    return nodes, values


def leaf(role: str, t: Text | str = "", flags=(), hint: str = "", h: int = 40, w: int | None = None) -> N:
    return N(role, text(t) if isinstance(t, str) else t, list(flags), hint, h=h, w=w)


def box(role: str, kids: list[N], lay: str = "col", flags=(), pad: int = 0, gap: int = 8, w: int | None = None,
        cols: int = 2) -> N:
    return N(role, Text(), list(flags), "", kids, lay, w=w, pad=pad, gap=gap, cols=cols)


def text_h(t: Text, chars_per_line: int = 34) -> int:
    return min(32 + 28 * (len(t.s) // chars_per_line), 120)


class Grammar:
    """One screen's worth of choices on top of a seeded `Gen` (its rng, Faker, pools, block lists, language)."""

    def __init__(self, g: Gen) -> None:
        self.g = g
        self.r = g.r
        self.lang = g.lang
        self.depth = 0
        self.framed = False  # the value being built has a label or a frame that says what it is
        self.used_words: list[str] = []  # residue words this screen used in a harmless sense
        self.used_names: list[str] = []  # residue words this screen used inside a personal value
        pool = g.p.residue_seen + (g.p.residue_unseen if g.allow_unseen else [])
        self.homographs = [w for w in pool if not g.block.search(w)]

    def L(self, d: dict[str, list[str]]) -> str:
        return self.r.choice(d[self.lang])

    # ---- meanings -> text ---------------------------------------------------------------------------------
    def given(self) -> str:
        if self.framed and self.used_words and self.r.random() < 0.35:  # same word harmless elsewhere
            w = self.r.choice(self.used_words)
            if self.g.clean(w):
                return w
        v = self.g.given()
        self._note_name(v)
        return v

    def full_name(self) -> str:
        if self.framed and self.used_words and self.r.random() < 0.25:
            w = self.r.choice(self.used_words)
            if self.g.clean(w):
                return f"{w} {self.g.surname()}"
        v = self.g.name()
        self._note_name(v)
        return v

    def _note_name(self, v: str) -> None:
        for w in v.split():
            if w.lower() in self.g.p.allow:
                self.used_names.append(w)

    def homograph(self) -> str:
        """A name word in a harmless sense. Reusing a word this screen used in a name needs a cue: a label, or
        a tail ("Kara edition") when the slot has none."""
        tail = self.L(HOMOGRAPH_TAIL)
        if self.used_names and self.r.random() < 0.35:
            w = self.r.choice(self.used_names)
            while not (tail or self.framed):
                tail = self.L(HOMOGRAPH_TAIL)
        else:
            w = self.r.choice(self.homographs).capitalize()
        self.used_words.append(w)
        return w + tail

    def decoy(self) -> str:
        """A name- or firm-shaped harmless string; name-shaped only where a label says what it is ("Playlist
        name"), since a bare person name with no cue is not harmless on any real screen."""
        return self.g.decoy() if self.framed else self.g.org()

    def framed_value(self, m: str) -> Text:
        self.framed = True
        try:
            return self.value(m)
        finally:
            self.framed = False

    def value(self, m: str) -> Text:
        t = self._value(m)
        if m in TITLE_CASE and self.lang == "en" and self.r.random() < 0.25:  # "Night Mode", "Running Shoes"
            return self.styled(t, "title")
        return t

    def _value(self, m: str) -> Text:
        g, r = self.g, self.r
        if m == "name":
            return text(("NAME", self.full_name()))
        if m == "given":
            return text(("NAME", self.given()))
        if m == "honorific":
            return text(self.L(HONORIFIC) + " ", ("NAME", g.surname()))
        if m == "handle":
            for _ in range(20):
                h = r.choice([".", "_", ""]).join(p.lower().replace(" ", "").replace("'", "")
                                                    for p in (self.given(), g.surname()))
                if g.clean(h):
                    return text("@", ("NAME", h)) if r.random() < 0.5 else text(("NAME", h))
            return text(("NAME", self.given()))
        if m == "with_name":
            frame = self.L(WITH_NAME)
            self.framed = True
            nm = self.given() if r.random() < 0.5 else self.full_name()
            self.framed = False
            a, b = frame.split("{}")
            return text(a, ("NAME", nm), b) if a or b else text(("NAME", nm))
        if m == "org":
            return text(("ORG", g.org()))
        if m == "phone":
            return text(("PHONE", g.phone()))
        if m == "email":
            return text(("EMAIL", g.email()))
        if m == "address":
            return text(("ADDRESS", g.address()))
        if m == "iban":
            return text(("IBAN", g.iban()))
        if m == "idcode":
            return text(("ID", g.code()))
        if m == "sensitive":
            s = g.sensitive()
            return text(("SENSITIVE", s.capitalize() if r.random() < 0.6 else s))
        if m == "secret":
            return text(("SECRET", str(r.randint(1000, 999999))))
        if m == "date":
            return text(("DATE", g.date()))
        if m == "time":
            return text(("DATE", g.time()))
        if m == "amount":
            return text(("AMOUNT", r.choice(["", "-", "+"]) + g.amount()))
        if m == "message":
            return g.preview()
        if m == "prose":
            return text(self.L(LINES))
        if m == "chrome":
            return text(g.chrome())
        if m == "status":
            return text(self.L(STATUS))
        if m == "category":
            return text(self.L(CATEGORY))
        if m == "relation":
            return text(g.rel())
        if m == "reference":
            return text(g.ref())
        if m == "city":
            return text(r.choice(L.CITIES))
        if m == "app":
            return text(r.choice(L.APP_NAMES))
        if m == "decoy":
            return text(self.decoy())
        if m == "homograph":
            return text(self.homograph())
        if m == "product":
            return text(self.L(PRODUCTS))
        if m == "place":
            return text(self.L(PLACES))
        if m == "activity":
            return text(self.L(ACTIVITIES))
        if m == "weekday":
            return text(self.L(WEEKDAYS))
        if m == "file":
            k = r.random()
            if k < 0.4:
                return text(r.choice(["IMG_", "Scan_", "VID_", "Screenshot_", "Doc_"]) + str(r.randint(100, 99999))
                            + r.choice(FILE_EXT))
            if k < 0.7:
                return text(self.r.choice(CATEGORY["en"] + PRODUCTS["en"]).replace(" ", "_") + r.choice(FILE_EXT))
            return text(self.homograph().replace(" ", "_") + r.choice(FILE_EXT))
        if m == "number":
            return text(r.choice([f"{r.randint(1, 128)} GB", f"{r.randint(1, 100)}%", f"{r.randint(2, 30)} items",
                                  f"{r.randint(1, 4)}.{r.randint(0, 9)} ★", f"{r.randint(1, 5)} h {r.randint(1, 59)} min",
                                  f"v{r.randint(1, 9)}.{r.randint(0, 9)}.{r.randint(0, 9)}", f"{r.randint(1, 900)} KB",
                                  f"{r.randint(2, 40)} km"]))
        raise ValueError(m)

    def meanings(self, kind: str, k: int) -> list[str]:
        """k distinct meanings of a record kind, weighted, in random order (the order deals them to slots)."""
        opts = list(KINDS[kind])
        out: list[str] = []
        while opts and len(out) < k:
            tot = sum(w for _, w in opts)
            x = self.r.random() * tot
            for i, (m, w) in enumerate(opts):
                x -= w
                if x <= 0:
                    out.append(m)
                    opts.pop(i)
                    break
        return out

    def label(self, m: str) -> str:
        return self.L(LABELS[m])

    def kind(self) -> str:
        return self.r.choice(sorted(KINDS))

    def header(self, kind: str) -> Text:
        k = self.r.random()
        if k < 0.5:
            return text(self.L(HEADERS[kind]))
        if k < 0.65:
            return text(self.L(NEUTRAL_HEADERS))
        if k < 0.85:  # a group named after a person or a firm ("Rose Hunter", "Shared by Rose")
            return self.value(self.r.choice(["with_name", "given", "name", "org"]))
        return text(self.homograph()) if self.r.random() < 0.6 else text(self.decoy())

    def styled(self, t: Text, style: str) -> Text:
        """A section's title style (UPPER or Title Case), whatever the meaning; only where lengths keep."""
        if style == "upper":
            s2 = t.s.upper()
        elif style == "title":
            s2 = " ".join(w[:1].upper() + w[1:] for w in t.s.split(" "))
        else:
            return t
        if len(s2) != len(t.s):
            return t
        out = Text()
        out.s, out.spans = s2, list(t.spans)
        return out

    # ---- containers ---------------------------------------------------------------------------------------
    def section_header(self, kind: str) -> list[N]:
        if self.r.random() < 0.25:
            return []
        return [leaf("Text", self.header(kind), h=36)]

    def row_slots(self, kind: str, style: str) -> N:
        r = self.r
        n = r.choice([1, 2, 2, 3, 3, 4])
        ms = self.meanings(kind, n)
        vals = [self.value(m) for m in ms]
        title = self.styled(vals[0], style)
        kids: list[N] = []
        lead = r.random()
        if lead < 0.3:
            ini = "".join(w[0] for w in title.s.split()[:2] if w[:1].isalpha()).upper()
            kids.append(leaf("Text", ini, h=72, w=72) if ini else leaf("Image", "", h=72, w=72))
        elif lead < 0.45:
            kids.append(leaf("Image", "", h=72, w=72))
        mid = [leaf("Text", title, h=40)]
        trail: list[N] = []
        for i, v in enumerate(vals[1:]):
            if i == 0 or r.random() < 0.6:
                mid.append(leaf("Text", v, h=text_h(v, 30)))
            else:
                trail.append(leaf("Text", v, h=32, w=160))
        kids.append(box(r.choice(["Column", "Flex", "Stack"]), mid, gap=4) if len(mid) > 1 else mid[0])
        kids += trail
        t = r.random()
        if t < 0.15:
            kids.append(leaf("Toggle", "", ["clickable", "checkable"] + (["checked"] if r.random() < 0.5 else []),
                             h=40, w=80))
        elif t < 0.25:
            kids.append(leaf("Button", self.value("chrome") if r.random() < 0.7 else self.value("with_name"),
                             ["clickable"], h=48, w=160))
        elif t < 0.35:
            kids.append(leaf("Text", "›", h=32, w=32))
        flags = ["clickable"] if r.random() < 0.7 else []
        return box(r.choice(ROW_ROLES), kids, "row", flags=flags, pad=r.choice([8, 12, 16]), gap=12)

    def list_section(self, kind: str) -> list[N]:
        r = self.r
        style = r.choices(["plain", "upper", "title"], [0.65, 0.1, 0.25])[0]
        rows = [self.row_slots(kind, style) for _ in range(r.randint(2, 7))]
        lst = box(r.choice(LIST_ROLES), rows, flags=["scrollable"] if r.random() < 0.7 else [], gap=r.choice([0, 4]))
        return self.section_header(kind) + [lst]

    def card(self, kind: str) -> N:
        r = self.r
        ms = self.meanings(kind, r.randint(1, 4))
        kids = []
        for i, m in enumerate(ms):
            if r.random() < 0.25 and i > 0:  # a labelled line inside the card
                v = self.framed_value(m)
                kids.append(self.field(m, v, r.choice(["left", "above", "inline"]), editable=False))
            else:
                v = self.value(m)
                kids.append(leaf("Text", v, h=48 if i == 0 else text_h(v)))
        if self.depth < 2 and r.random() < 0.25:
            self.depth += 1
            kids += self.section(self.kind() if r.random() < 0.5 else kind)
            self.depth -= 1
        if r.random() < 0.35:
            kids.append(box("Row", [leaf("Button", self.value("chrome"), ["clickable"], h=48, w=200)
                                    for _ in range(r.randint(1, 2))], "row"))
        return box(r.choice(CARD_ROLES), kids, flags=["clickable"] if r.random() < 0.5 else [], pad=16)

    def cards_section(self, kind: str) -> list[N]:
        r = self.r
        cards = [self.card(kind) for _ in range(r.randint(1, 4))]
        if r.random() < 0.4 and len(cards) > 1:
            body = box("Grid", cards, "grid", cols=2, gap=12)
        else:
            body = box(r.choice(LIST_ROLES), cards, gap=12)
        return self.section_header(kind) + [body]

    def field(self, m: str, v: Text, style: str, editable: bool) -> N:
        """One labelled value: label left, label above, label as the input's hint, inline "Label: value", or
        no label at all. The label names the meaning; the value's label comes from the meaning alone."""
        r = self.r
        lab = self.label(m)
        role = r.choice(["TextInput", "TextInput", "TextField"]) if editable else "Text"
        flags = ["clickable", "editable"] if editable else []
        filled = not editable or r.random() < 0.75
        val = v if filled else Text()
        if style == "inline" and not editable:
            out = Text()
            out.s = lab + ": " + v.s
            out.spans = [(a + len(lab) + 2, b + len(lab) + 2, ty) for a, b, ty in v.spans]
            return leaf("Text", out, h=text_h(out))
        if style == "hint" or (not filled and r.random() < 0.6):
            return leaf(role, val, flags, hint=lab, h=64 if editable else text_h(val))
        if style == "none":
            return leaf(role, val, flags, h=64 if editable else text_h(val))
        node = leaf(role, val, flags, hint="" if filled else lab, h=64 if editable else text_h(val))
        if style == "left":
            return box("Row", [leaf("Text", lab, h=40, w=r.choice([160, 200, 240])), node], "row", gap=16)
        return box(r.choice(["Column", "Flex"]), [leaf("Text", lab, h=32), node], gap=4)

    def form_section(self, kind: str) -> list[N]:
        r = self.r
        style = r.choice(["left", "above", "hint", "none", "mixed"])
        ms = self.meanings(kind, r.randint(2, 5))
        kids = []
        for m in ms:
            st = r.choice(["left", "above", "hint", "none"]) if style == "mixed" else style
            v = self.framed_value(m) if st != "none" else self.value(m)
            kids.append(self.field(m, v, st, editable=r.random() < 0.8))
        if r.random() < 0.3:
            kids.append(box("Row", [leaf("Text", self.value("chrome"), h=40),
                                    leaf(r.choice(["Toggle", "Checkbox"]), "", ["clickable", "checkable"], h=40,
                                         w=80)], "row"))
        kids.append(leaf("Button", self.value("chrome") if r.random() < 0.85 else self.value("with_name"),
                         ["clickable"], h=56))
        return self.section_header(kind) + [box(r.choice(["Column", "Scroll", "Flex"]), kids, gap=12)]

    def kv_section(self, kind: str) -> list[N]:
        r = self.r
        style = r.choice(["left", "above", "inline", "mixed"])
        rows = []
        for m in self.meanings(kind, r.randint(2, 6)):
            st = r.choice(["left", "above", "inline", "none"]) if style == "mixed" else style
            f = self.field(m, self.framed_value(m) if st != "none" else self.value(m), st, editable=False)
            if r.random() < 0.3:
                f = box(r.choice(ROW_ROLES), [f], flags=["clickable"], pad=8)
            rows.append(f)
        return self.section_header(kind) + [box(r.choice(LIST_ROLES), rows, gap=8)]

    def chips_section(self, kind: str) -> list[N]:
        r = self.r
        chips = [leaf("Button", self.value(m), ["clickable"] + (["checked"] if r.random() < 0.2 else []), h=48, w=200)
                 for m in self.meanings(kind, r.randint(2, 4)) if m not in ("message", "address", "iban")]
        if r.random() < 0.5:
            chips.insert(0, leaf("Button", self.L(NEUTRAL_HEADERS), ["clickable", "checked"], h=48, w=140))
        return [box(r.choice(["Row", "Flex", "Scroll"]), chips, "row", gap=8)] if chips else []

    def banner_section(self, kind: str) -> list[N]:
        r = self.r
        v = self.value(r.choice(["message", "prose", "with_name", "prose"]))
        kids = [leaf("Text", v, h=text_h(v))]
        if r.random() < 0.5:
            kids.append(leaf("Button", self.value("chrome"), ["clickable"], h=48, w=220))
        return [box(r.choice(CARD_ROLES), kids, pad=16)]

    def tabs(self, kind: str) -> N:
        r = self.r
        n = r.randint(2, 4)
        tabs = []
        for _ in range(n):
            k = r.random()
            m = "chrome" if k < 0.6 else "given" if k < 0.75 else "homograph" if k < 0.9 else "status"
            tabs.append(leaf(r.choice(["TabItem", "Button", "Text"]), self.value(m),
                             ["clickable"] + (["selected"] if not tabs else []), h=56))
        return box("Tabs", tabs, "row", gap=0)

    SECTIONS: ClassVar[dict[str, str]] = {"list": "list_section", "cards": "cards_section", "form": "form_section", "kv": "kv_section",
                                          "chips": "chips_section", "banner": "banner_section"}

    def section(self, kind: str, weights: dict[str, float] | None = None) -> list[N]:
        weights = weights or {"list": 3, "cards": 2, "kv": 2, "form": 1, "chips": 1, "banner": 1}
        if self.depth >= 1:
            weights = {k: v for k, v in weights.items() if k in ("list", "kv", "chips")} or {"kv": 1}
        names = sorted(weights)
        pick = self.r.choices(names, [weights[k] for k in names])[0]
        return getattr(self, self.SECTIONS[pick])(kind)

    # ---- screen -------------------------------------------------------------------------------------------
    def title(self, kind: str) -> Text:
        k = self.r.random()
        if k < 0.35:
            return text(self.L(HEADERS[kind]))
        if k < 0.55:
            return text(self.g.chrome())
        if k < 0.75:  # a detail page about one record: its title is the record's first field
            return self.value(self.meanings(kind, 1)[0])
        if k < 0.85:
            return text(self.homograph())
        if k < 0.92:
            return text(self.decoy())
        return text(("NAME", self.full_name()))

    def toolbar(self, kind: str) -> N:
        r = self.r
        kids = []
        if r.random() < 0.6:
            kids.append(leaf("Button", r.choice(["", "‹", self.L(BACK)]), ["clickable"], h=48, w=64,
                             hint=r.choice(["", self.L(BACK)])))
        kids.append(leaf("Text", self.title(kind), h=64))
        for _ in range(r.choice([0, 1, 1, 2, 3])):
            if r.random() < 0.5:
                kids.append(leaf("Button", "", ["clickable"], h=48, w=56,
                                 hint=self.L(ICON_HINTS)))
            else:
                kids.append(leaf("Button", self.g.chrome(), ["clickable"], h=48, w=120))
        return box(r.choice(["Row", "Navigation", "Flex"]), kids, "row", pad=16, gap=12)

    def bottom_bar(self) -> N:
        r = self.r
        items = [leaf(r.choice(["Button", "TabItem"]), self.g.chrome(), ["clickable"], h=72)
                 for _ in range(r.randint(3, 5))]
        return box(r.choice(["Row", "Tabs", "Flex"]), items, "row", gap=0)

    def dialog(self, kind: str) -> N:
        r = self.r
        kids = [leaf("Text", self.value(r.choice(["chrome", "prose", "with_name", "homograph"])), h=48)]
        body = self.value(r.choice(["prose", "with_name", "message", "name", "decoy", "prose"]))
        kids.append(leaf("Text", body, h=text_h(body)))
        if r.random() < 0.3:
            m = self.meanings(kind, 1)[0]
            kids.append(self.field(m, self.value(m), r.choice(["above", "hint"]), editable=True))
        kids.append(box("Row", [leaf("Button", self.g.chrome(), ["clickable"], h=56) for _ in range(2)], "row"))
        return box(r.choice(["Dialog", "Column", "Stack"]), kids, pad=24)

    def screen(self, weights: dict[str, float] | None = None, n_sections: tuple[int, int] = (1, 3),
               p_dialog: float = 0.12, p_tabs: float = 0.3) -> Screen:
        r = self.r
        theme = self.kind()
        body: list[N] = [self.toolbar(theme)]
        if r.random() < p_tabs:
            body.append(self.tabs(theme))
        if r.random() < 0.2:
            body.append(leaf("Search", "", ["clickable", "editable"],
                             hint=self.L(SEARCH_HINTS), h=56))
        for _ in range(r.randint(*n_sections)):
            body += self.section(theme if r.random() < 0.5 else self.kind(), weights)
        if r.random() < 0.15:
            body.append(leaf("Button", r.choice(["+", self.L(ADD)]), ["clickable"], h=72, w=96))
        col = box("Column", body, gap=12, pad=r.choice([0, 16, 24]))
        layout(col, 0, 40, WIDTH)
        bottom = self.bottom_bar() if r.random() < 0.3 else None
        clip = HEIGHT - (112 if bottom else 0)
        overlay: list[N] = []
        if bottom:
            layout(bottom, 0, HEIGHT - 104, WIDTH)
            overlay.append(bottom)
        if r.random() < p_dialog:
            d = self.dialog(theme)
            layout(d, 48, r.randint(360, 640), WIDTH - 96)
            overlay.append(d)
        nodes, values = flatten(col.kids, clip, overlay)
        s = Screen(APP)
        s.nodes, s.values = nodes, values
        return s


# ---- registered templates: (g: Gen) -> Screen -----------------------------------------------------------------
@template("grammar_mixed")
def grammar_mixed(g: Gen) -> Screen:
    return Grammar(g).screen()


@template("grammar_feed")
def grammar_feed(g: Gen) -> Screen:
    return Grammar(g).screen({"list": 5, "chips": 1, "banner": 1}, (1, 2))


@template("grammar_cards")
def grammar_cards(g: Gen) -> Screen:
    return Grammar(g).screen({"cards": 4, "banner": 1, "chips": 1}, (1, 3))


@template("grammar_form")
def grammar_form(g: Gen) -> Screen:
    return Grammar(g).screen({"form": 4, "kv": 1}, (1, 2), p_tabs=0.15)


@template("grammar_detail")
def grammar_detail(g: Gen) -> Screen:
    return Grammar(g).screen({"kv": 4, "cards": 1, "list": 1}, (1, 3), p_tabs=0.2)


@template("grammar_dialog")
def grammar_dialog(g: Gen) -> Screen:
    return Grammar(g).screen(None, (1, 2), p_dialog=1.0)
