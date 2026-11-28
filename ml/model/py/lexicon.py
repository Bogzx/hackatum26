"""Word pools for the training-screen generator. Written for training only, without the test set.

Synthetic data: every value the generator builds is made up (Faker plus these pools).
"""

import re
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
CORE_DATA = REPO / "core" / "src" / "data"
# Values a training file must not hold (orchestrator, 2026-11-28 14:50: disjoint from the frozen test set and
# the pairs set, case-insensitive whole word). Only the value lists are read, never the labelled nodes.
BLOCK_FILES = [REPO / "eval" / "testset" / "values.txt", REPO / "eval" / "pairs" / "values.txt"]
NOT_BLOCKED_TYPES = {"DATE", "AMOUNT"}  # times and amounts like "09:41" or "25.00 EUR" are generic


def _entries() -> list[tuple[str, str]]:
    out = []
    for f in BLOCK_FILES:
        for line in f.read_text(encoding="utf-8").splitlines():
            parts = line.split("\t")
            if len(parts) == 2 and parts[0] not in NOT_BLOCKED_TYPES and parts[1].strip():
                out.append((parts[0], parts[1].strip().lower()))
    return out


def blocked_values(identifying_only: bool = False) -> list[str]:
    """Every listed value; with identifying_only, the ones the two overlap gates look for in any text: multi-word
    values, values with a digit or '@', and the pairs set's unseen names (a lone ordinary word like "will" is in
    any text, so it is blocked only as a generated value, never as a word)."""
    out: set[str] = set()
    for cls, v in _entries():
        if identifying_only and not (" " in v or "@" in v or any(c.isdigit() for c in v) or cls == "unseen"):
            continue
        out.add(v)
    return sorted(out)


def block_pattern(identifying_only: bool = False) -> re.Pattern:
    """Whole-word match of the blocked values; with identifying_only, the pairs set's unseen names match anywhere
    (its gate matches substrings, so "Rosa" inside "Rosario" counts)."""
    vals = blocked_values(identifying_only)
    unseen = {v for cls, v in _entries() if cls == "unseen"} if identifying_only else set()
    words = "|".join(re.escape(v) for v in sorted(set(vals) - unseen, key=len, reverse=True))
    parts = [r"(?<!\w)(?:" + words + r")(?!\w)"]
    if unseen:
        parts.append("|".join(re.escape(v) for v in sorted(unseen, key=len, reverse=True)))
    return re.compile("|".join(parts), re.IGNORECASE)


def allow_list() -> set[str]:
    """The floor's allow-list (core/src/data/words_*.ts), lowercased."""
    out: set[str] = set()
    for f in sorted(CORE_DATA.glob("words_*.ts")):
        s = f.read_text(encoding="utf-8")
        s = s[s.index("=") :]
        for chunk in re.findall(r"'([^']*)'", s):
            out.update(chunk.split())
    return out


def allow_lists() -> dict[str, list[str]]:
    """The allow-list per source file: en, de, pl, ui (for filler phrases made of words the floor lets through)."""
    out: dict[str, list[str]] = {}
    for f in sorted(CORE_DATA.glob("words_*.ts")):
        s = f.read_text(encoding="utf-8")
        s = s[s.index("=") :]
        words: list[str] = []
        for chunk in re.findall(r"'([^']*)'", s):
            words.extend(w for w in chunk.split() if w.isalpha() and len(w) > 1)
        out[f.stem.split("_")[1]] = sorted(set(words))
    return out


# Ordinary words that are also given names or surnames (EN, DE, PL). Only those on the allow-list matter: they
# are the words the floor lets through.
WORD_NAMES = """
will art mark bill rose may june april hope faith grace joy summer autumn dawn young green hall brown white black
king wood hill stone lake banks field fields moss bell rivers fox hunter baker cook miller smith taylor mason carter
parker price long little sharp strong rich noble swift frost snow storm rain sky river forest brook holly ivy daisy
lily violet iris ruby pearl amber crystal jade ray guy pat sue rob jack frank earnest patience chase gene drew lane
dale glen cliff rod penny sunny melody star angel bishop knight page cash gold silver rock bay ford marsh wells
west north south east day night love best good wise short power powers golden bright duke prince lord
klein lange wolf fuchs weiss schwarz braun krause koch bauer richter meister fischer becker jung hahn vogel stein
berg sommer winter graf kaiser könig schmied wagner zimmermann schneider sauer stark knapp hoffmann
lis wilk kot sowa wróbel kowal baran kogut gołąb mróz zima lato maj dąb kamień góra las kwiatek
""".split()

# Words that name a merchant or firm when they follow one or two other words ("Corner Market"-style).
ORG_TYPES = """
market shop store cafe bakery studio salon garage pharmacy clinic kitchen bar pub restaurant hotel gym school academy
books flowers pizza sushi travel tours services solutions consulting design media labs works group partners
bäckerei laden markt apotheke praxis werkstatt sklep piekarnia apteka kawiarnia
""".split()

ORG_WORDS = """
corner golden blue green red north south east west city park river lake hill sun moon star happy little big old new
fresh urban royal silver bright smart quick best good first central village garden harbour bridge oak pine maple
""".split()

# Policy negatives: relationship labels the user chose (not private), payment references and transaction
# descriptions (not private), cities and countries on their own (not private).
RELATIONS = {
    "en": "Landlord Mom Dad Mum Boss Grandma Grandpa Sister Brother Plumber Doctor Dentist Neighbour Babysitter "
    "Coach Teacher Office Work Home Wife Husband Partner Uncle Aunt Roommate Driver".split(),
    "de": "Vermieter Mama Papa Chef Oma Opa Schwester Bruder Nachbar Arzt Zahnarzt Büro Arbeit Zuhause Onkel Tante".split(),
    "pl": "Mama Tata Szef Babcia Dziadek Siostra Brat Sąsiad Lekarz Dentysta Praca Dom Wujek Ciocia".split(),
}

REFERENCES = {
    "en": ["Rent", "Rent December", "Birthday gift", "Dinner", "Concert tickets", "Electricity", "Water bill",
           "Insurance", "Phone bill", "Gym membership", "Groceries", "Refund", "Deposit", "Holiday", "Books",
           "Parking", "Taxi", "Coffee", "Lunch", "Internet", "Subscription", "Savings", "Transfer", "Salary"],
    "de": ["Miete", "Miete Dezember", "Geburtstag", "Strom", "Versicherung", "Einkauf", "Rückzahlung", "Kaution",
           "Urlaub", "Gehalt", "Abo", "Essen"],
    "pl": ["Czynsz", "Prezent", "Prąd", "Ubezpieczenie", "Zakupy", "Zwrot", "Kaucja", "Wakacje", "Pensja",
           "Obiad"],
}

CITIES = ["Berlin", "Munich", "Hamburg", "Warsaw", "Krakow", "London", "Paris", "Vienna", "Madrid", "Rome",
          "Helsinki", "Oslo", "Prague", "Lisbon", "Dublin", "Zurich", "Amsterdam", "Brussels", "Copenhagen",
          "Stockholm", "United Kingdom", "Germany", "Poland", "Austria", "France", "Spain"]

# Sensitive phrases (health, legal, relationship). Written for training; none is a test or pairs value
# (test_gen checks it against the block list).
SENSITIVE = ["oncology appointment", "rehab clinic", "divorce lawyer", "antidepressants", "pregnancy test",
             "court hearing", "probation meeting", "STD clinic", "insulin pump", "psychiatrist", "AA meeting",
             "custody hearing", "biopsy results", "IVF clinic", "bankruptcy filing", "methadone", "dialysis",
             "marriage counselling", "eating disorder clinic", "HIV medication refill", "Therapie", "Scheidung",
             "Entzugsklinik", "terapia", "rozwód", "psychiatra"]

# Short UI strings: hard negatives (Title Case, UPPER, lower).
CHROME = {
    "en": ["Settings", "Search", "Cancel", "OK", "Done", "Save", "Edit", "Delete", "Share", "Back", "Next", "Send",
           "Reply", "Forward", "More", "Close", "Open", "Add", "New", "All", "Recent", "Favourites", "Contacts",
           "Messages", "Chats", "Calls", "Camera", "Gallery", "Files", "Notes", "Calendar", "Clock", "Weather",
           "Music", "Videos", "Photos", "Downloads", "Documents", "Display", "Sound", "Battery", "Storage",
           "Privacy", "Security", "Accounts", "Notifications", "Wi-Fi", "Bluetooth", "Mobile network",
           "About phone", "System", "Language", "Date and time", "Accessibility", "Apps", "Home", "Profile",
           "Help", "Feedback", "Sign out", "Sign in", "Log in", "Create account", "Forgot password", "Continue",
           "Confirm", "Review", "Pay now", "Transfer", "Accounts", "Cards", "Payments", "History", "Statements",
           "Balance", "Available", "Pending", "Today", "Yesterday", "This week", "Last month", "Mark as read",
           "Select all", "Copy", "Paste", "Undo", "Retry", "Allow", "Deny", "Skip", "Get started", "Learn more",
           "Dark mode", "Brightness", "Wallpaper", "Ringtone", "Vibration", "Do not disturb", "Airplane mode",
           "Location", "Backup", "Update", "Install", "Uninstall", "Open app", "Top charts", "Categories",
           "Recommended", "New message", "Type a message", "Write a note", "Add contact", "Call", "Message",
           "Video call", "Block", "Report", "Archive", "Mute", "Pin", "Unread", "Starred", "Inbox", "Sent",
           "Drafts", "Spam", "Trash", "Free", "Install now", "Rating", "Reviews", "Version", "Size"],
    "de": ["Einstellungen", "Suchen", "Abbrechen", "Fertig", "Speichern", "Bearbeiten", "Löschen", "Teilen",
           "Zurück", "Weiter", "Senden", "Antworten", "Mehr", "Schließen", "Öffnen", "Hinzufügen", "Neu", "Alle",
           "Kontakte", "Nachrichten", "Anrufe", "Kamera", "Galerie", "Dateien", "Notizen", "Kalender", "Uhr",
           "Musik", "Fotos", "Anzeige", "Ton", "Akku", "Speicher", "Datenschutz", "Sicherheit", "Konten",
           "Benachrichtigungen", "Sprache", "Hilfe", "Abmelden", "Anmelden", "Bestätigen", "Überweisen",
           "Überweisung", "Kontostand", "Verfügbar", "Heute", "Gestern", "Als gelesen markieren", "Kopieren",
           "Erlauben", "Ablehnen", "Überspringen", "Dunkler Modus", "Helligkeit", "Standort", "Aktualisieren"],
    "pl": ["Ustawienia", "Szukaj", "Anuluj", "Gotowe", "Zapisz", "Edytuj", "Usuń", "Udostępnij", "Wstecz", "Dalej",
           "Wyślij", "Odpowiedz", "Więcej", "Zamknij", "Otwórz", "Dodaj", "Nowy", "Wszystkie", "Kontakty",
           "Wiadomości", "Połączenia", "Aparat", "Galeria", "Pliki", "Notatki", "Kalendarz", "Zegar", "Muzyka",
           "Zdjęcia", "Wyświetlacz", "Dźwięk", "Bateria", "Pamięć", "Prywatność", "Bezpieczeństwo", "Konta",
           "Powiadomienia", "Język", "Pomoc", "Wyloguj", "Zaloguj", "Potwierdź", "Przelew", "Saldo", "Dostępne",
           "Dzisiaj", "Wczoraj", "Kopiuj", "Zezwól", "Odrzuć", "Pomiń", "Tryb ciemny", "Jasność", "Lokalizacja"],
}

# App names on a launcher or store: Title Case, not private.
APP_NAMES = ["Weather Plus", "Photo Studio", "Music Player", "Bank App", "Fitness Tracker", "Recipe Book",
             "Travel Guide", "News Today", "Sky Map", "Book Reader", "Cloud Drive", "Smart Home", "Video Editor",
             "Sleep Sounds", "Daily Planner", "Word Game", "Chess Master", "Calculator", "Compass", "Flashlight",
             "Voice Recorder", "File Manager", "App Store", "Mail", "Maps", "Translate", "Podcasts", "Wallet"]
