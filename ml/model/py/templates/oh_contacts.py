"""The stock OpenHarmony Contacts and Phone apps and the permission dialogs around them, in EN, DE and PL:
contact list with section letters and the A-Z index, favourites, groups, contact detail, the new-contact sheet
with the soft keyboard, the dialer, the call log and call detail, the contact picker, the blocked and speed-dial
lists, and the permission and confirm dialogs.

Node roles and nesting follow what the stock apps report (TitleBar with a child Text, SymbolGlyph icon buttons,
bottom tab columns, a status bar). Synthetic data only, labelled by construction. A person, firm, number, email,
address or date is labelled where the slot holds one. Field labels, tabs, buttons, call states, durations, cities
behind a number, relationship labels, group and ringtone names are not, even when one reads like a name; most
templates repeat one of the screen's own personal strings in such a slot.
"""

from __future__ import annotations

import lexicon as L
from gen import Gen, Screen, Text, text

from templates import template

# Every UI string list is (en, de, pl); `word` takes the screen's language.
Words = tuple[list[str], list[str], list[str]]

CONTACTS: Words = (["Contacts"], ["Kontakte"], ["Kontakty"])
TABS: Words = (
    ["Phone", "Contacts", "Favorites"],
    ["Telefon", "Kontakte", "Favoriten"],
    ["Telefon", "Kontakty", "Ulubione"],
)
SEARCH_COUNT = ("Search {n} contacts", "{n} Kontakte durchsuchen", "Szukaj wśród {n} kontaktów")
NO_CONTACTS: Words = (
    ["No contacts", "No results", "No favorites"],
    ["Keine Kontakte", "Keine Ergebnisse", "Keine Favoriten"],
    ["Brak kontaktów", "Brak wyników", "Brak ulubionych"],
)
EMPTY_ACTIONS: Words = (
    ["New contact", "Import contacts", "Add favorites", "Import from SIM"],
    ["Neuer Kontakt", "Kontakte importieren", "Favoriten hinzufügen", "Von SIM importieren"],
    ["Nowy kontakt", "Importuj kontakty", "Dodaj ulubione", "Importuj z SIM"],
)
LIST_HEADERS: Words = (
    ["My card", "Groups", "Favorites", "Frequently contacted", "All contacts", "Saved to Phone", "Emergency"],
    ["Meine Karte", "Gruppen", "Favoriten", "Häufig kontaktiert", "Alle Kontakte", "Im Telefon", "Notfall"],
    ["Moja wizytówka", "Grupy", "Ulubione", "Częste kontakty", "Wszystkie kontakty", "W telefonie", "Alarmowe"],
)
GROUPS: Words = (
    ["Family", "Friends", "Work", "School", "Favorites", "Neighbours", "Football", "VIP", "Colleagues", "Ungrouped"],
    ["Familie", "Freunde", "Arbeit", "Schule", "Favoriten", "Nachbarn", "Fußball", "VIP", "Kollegen", "Ohne Gruppe"],
    ["Rodzina", "Znajomi", "Praca", "Szkoła", "Ulubione", "Sąsiedzi", "Piłka", "VIP", "Koledzy", "Bez grupy"],
)
PHONE_LABELS: Words = (
    ["Mobile", "Work", "Home", "Main", "Other", "Work mobile", "Pager", "Home fax", "Company", "Assistant"],
    ["Mobil", "Arbeit", "Privat", "Zentrale", "Sonstige", "Diensthandy", "Pager", "Fax privat", "Firma"],
    ["Komórka", "Praca", "Dom", "Główny", "Inne", "Służbowy", "Pager", "Faks domowy", "Firma"],
)
PLACES: Words = (
    ["Unknown"],
    ["Unbekannt"],
    ["Nieznany"],
)
FIELD_LABELS = {
    "EMAIL": (["Email", "Home email", "Work email"], ["E-Mail", "E-Mail privat", "E-Mail Arbeit"], ["E-mail"]),
    "ADDRESS": (["Address", "Home address", "Work address"], ["Adresse", "Privatadresse"], ["Adres", "Adres domowy"]),
    "DATE": (["Birthday", "Anniversary"], ["Geburtstag", "Jahrestag"], ["Urodziny", "Rocznica"]),
    "ORG": (["Company", "Organization"], ["Firma", "Organisation"], ["Firma", "Organizacja"]),
    "NAME": (["Spouse", "Nickname", "Assistant", "Referred by"], ["Partner", "Spitzname"], ["Małżonek", "Pseudonim"]),
}
EMPTY_FIELDS: Words = (
    [
        "Name",
        "Phone number",
        "Company",
        "Position",
        "Email",
        "Address",
        "Birthday",
        "Notes",
        "Website",
        "Nickname",
        "Instant messaging",
        "Related person",
    ],
    [
        "Name",
        "Telefonnummer",
        "Firma",
        "Position",
        "E-Mail",
        "Adresse",
        "Geburtstag",
        "Notizen",
        "Webseite",
        "Spitzname",
        "Messenger",
        "Beziehung",
    ],
    [
        "Imię i nazwisko",
        "Numer telefonu",
        "Firma",
        "Stanowisko",
        "E-mail",
        "Adres",
        "Urodziny",
        "Notatki",
        "Strona",
        "Pseudonim",
        "Komunikator",
        "Powiązana osoba",
    ],
)
JOBS: Words = (
    ["Engineer", "Manager", "Designer", "Teacher", "Director", "Consultant", "Electrician", "Sales"],
    ["Ingenieur", "Leitung", "Designer", "Lehrkraft", "Direktion", "Beratung", "Elektriker", "Vertrieb"],
    ["Inżynier", "Kierownik", "Projektant", "Nauczyciel", "Dyrektor", "Konsultant", "Elektryk", "Sprzedaż"],
)
DETAIL_ROWS: Words = (
    [
        "Ringtone",
        "Default",
        "Send to voicemail",
        "Share contact",
        "Add to home screen",
        "Add to blocklist",
        "Delete contact",
        "QR code",
        "Link contacts",
        "Add to favorites",
        "Send message",
        "More",
    ],
    [
        "Klingelton",
        "Standard",
        "An Mailbox leiten",
        "Kontakt teilen",
        "Zum Startbildschirm",
        "Blockieren",
        "Kontakt löschen",
        "QR-Code",
        "Kontakte verknüpfen",
        "Zu Favoriten",
        "Nachricht senden",
        "Mehr",
    ],
    [
        "Dzwonek",
        "Domyślny",
        "Do poczty głosowej",
        "Udostępnij kontakt",
        "Dodaj do ekranu",
        "Zablokuj",
        "Usuń kontakt",
        "Kod QR",
        "Połącz kontakty",
        "Dodaj do ulubionych",
        "Wyślij wiadomość",
        "Więcej",
    ],
)
RINGTONES: Words = (
    ["Default", "Harmony", "Aurora", "Breeze", "Chime", "Echo", "Melody", "Ripple"],
    ["Standard", "Harmonie", "Aurora", "Brise", "Glocke", "Echo", "Melodie"],
    ["Domyślny", "Harmonia", "Zorza", "Bryza", "Dzwoneczek", "Echo", "Melodia"],
)
STATES: Words = (
    ["Outgoing", "Missed", "Incoming", "Rejected", "Blocked", "Voicemail", "Canceled", "Not connected"],
    ["Ausgehend", "Verpasst", "Eingehend", "Abgelehnt", "Blockiert", "Mailbox", "Abgebrochen", "Nicht verbunden"],
    ["Wychodzące", "Nieodebrane", "Przychodzące", "Odrzucone", "Zablokowane", "Poczta głosowa", "Anulowane"],
)
CALL_TABS: Words = (
    ["All", "Missed", "Calls", "Messages"],
    ["Alle", "Verpasst", "Anrufe", "Nachrichten"],
    ["Wszystkie", "Nieodebrane", "Połączenia", "Wiadomości"],
)
CALL_TITLES: Words = (
    ["Phone", "Recents", "Call log"],
    ["Telefon", "Anrufliste", "Letzte Anrufe"],
    ["Telefon", "Ostatnie", "Rejestr połączeń"],
)
DAYS: Words = (
    ["Today", "Yesterday", "Monday", "Tuesday", "Friday", "Earlier", "This week"],
    ["Heute", "Gestern", "Montag", "Dienstag", "Freitag", "Früher", "Diese Woche"],
    ["Dzisiaj", "Wczoraj", "Poniedziałek", "Wtorek", "Piątek", "Wcześniej", "Ten tydzień"],
)
UNKNOWN_CALLERS: Words = (
    ["Unknown number", "Private number", "Voicemail", "Emergency call"],
    ["Unbekannte Nummer", "Unterdrückte Nummer", "Mailbox", "Notruf"],
    ["Numer nieznany", "Numer prywatny", "Poczta głosowa", "Połączenie alarmowe"],
)
DETAIL_ACTIONS: Words = (
    [
        "Create new contact",
        "Add to existing contact",
        "Copy number",
        "Edit before calling",
        "Block",
        "Delete",
        "Clear call log",
        "Send message",
        "Video call",
        "Report spam",
    ],
    [
        "Neuen Kontakt erstellen",
        "Zu Kontakt hinzufügen",
        "Nummer kopieren",
        "Vor Anruf bearbeiten",
        "Blockieren",
        "Löschen",
        "Anrufliste leeren",
        "Nachricht senden",
        "Videoanruf",
        "Spam melden",
    ],
    [
        "Nowy kontakt",
        "Dodaj do kontaktu",
        "Kopiuj numer",
        "Edytuj przed połączeniem",
        "Zablokuj",
        "Usuń",
        "Wyczyść rejestr",
        "Wyślij wiadomość",
        "Wideorozmowa",
        "Zgłoś spam",
    ],
)
KEYPAD_ACTIONS: Words = (
    ["Create new contact", "Add to contacts", "Send message", "Call", "SIM 1", "SIM 2", "Video call"],
    ["Neuer Kontakt", "Zu Kontakten", "Nachricht senden", "Anrufen", "SIM 1", "SIM 2", "Videoanruf"],
    ["Nowy kontakt", "Dodaj do kontaktów", "Wyślij wiadomość", "Zadzwoń", "SIM 1", "SIM 2", "Wideorozmowa"],
)
PICKER_TITLES: Words = (
    ["Select contacts", "Choose a contact", "Add members", "Share contacts", "Add to favorites", "New group"],
    ["Kontakte auswählen", "Kontakt wählen", "Mitglieder hinzufügen", "Kontakte teilen", "Neue Gruppe"],
    ["Wybierz kontakty", "Wybierz kontakt", "Dodaj członków", "Udostępnij kontakty", "Nowa grupa"],
)
PICKER_ACTIONS: Words = (
    ["Cancel", "OK", "Done", "Select all", "Share", "Add"],
    ["Abbrechen", "OK", "Fertig", "Alle auswählen", "Teilen", "Hinzufügen"],
    ["Anuluj", "OK", "Gotowe", "Zaznacz wszystko", "Udostępnij", "Dodaj"],
)
SETTING_ROWS: Words = (
    [
        "Import contacts",
        "Export contacts",
        "Merge duplicates",
        "SIM contacts",
        "Blocked numbers",
        "Speed dial",
        "Display options",
        "Sort by",
        "First name",
        "Call settings",
        "Quick replies",
        "Delete all contacts",
        "Accounts",
        "Privacy",
        "About",
        "Advanced",
        "Contacts to display",
    ],
    [
        "Kontakte importieren",
        "Kontakte exportieren",
        "Duplikate zusammenführen",
        "SIM-Kontakte",
        "Blockierte Nummern",
        "Kurzwahl",
        "Anzeigeoptionen",
        "Sortieren nach",
        "Vorname",
        "Anrufeinstellungen",
        "Kurzantworten",
        "Konten",
        "Datenschutz",
        "Info",
        "Erweitert",
    ],
    [
        "Importuj kontakty",
        "Eksportuj kontakty",
        "Scal duplikaty",
        "Kontakty SIM",
        "Zablokowane numery",
        "Szybkie wybieranie",
        "Opcje wyświetlania",
        "Sortuj według",
        "Imię",
        "Ustawienia połączeń",
        "Szybkie odpowiedzi",
        "Konta",
        "Prywatność",
        "Informacje",
        "Zaawansowane",
    ],
)
BLOCK_TITLES: Words = (
    ["Blocked numbers", "Speed dial", "Blocklist", "Emergency contacts"],
    ["Blockierte Nummern", "Kurzwahl", "Sperrliste", "Notfallkontakte"],
    ["Zablokowane numery", "Szybkie wybieranie", "Lista blokad", "Kontakty alarmowe"],
)
# Permission dialogs: (question with the app's name, reason).
APPS: Words = (
    ["Contacts", "Phone", "Messages", "Camera", "Gallery", "Files", "Notes", "Weather", "Maps", "Clock"],
    ["Kontakte", "Telefon", "Nachrichten", "Kamera", "Galerie", "Dateien", "Notizen", "Wetter", "Karten", "Uhr"],
    ["Kontakty", "Telefon", "Wiadomości", "Aparat", "Galeria", "Pliki", "Notatki", "Pogoda", "Mapy", "Zegar"],
)
PERMISSIONS = (
    [
        ("access your contacts", "Used to manage contacts."),
        ("make and manage phone calls", "Used to make calls."),
        ("access your call logs", "Used to show recent calls."),
        ("access your location", "Used to show nearby places."),
        ("use the camera", "Used to take a contact photo."),
        ("access your photos", "Used to set a contact photo."),
        ("record audio", "Used to record voice notes."),
        ("send and view SMS messages", "Used to send messages."),
    ],
    [
        ("auf deine Kontakte zugreifen", "Zum Verwalten von Kontakten."),
        ("Anrufe tätigen", "Zum Telefonieren."),
        ("auf die Anrufliste zugreifen", "Zum Anzeigen letzter Anrufe."),
        ("die Kamera verwenden", "Für Kontaktfotos."),
        ("auf deinen Standort zugreifen", "Zum Anzeigen von Orten in der Nähe."),
    ],
    [
        ("dostęp do kontaktów", "Do zarządzania kontaktami."),
        ("wykonywanie połączeń", "Do dzwonienia."),
        ("dostęp do rejestru połączeń", "Do pokazania ostatnich połączeń."),
        ("użycie aparatu", "Do zdjęć kontaktów."),
        ("dostęp do lokalizacji", "Do pokazania miejsc w pobliżu."),
    ],
)
PERMISSION_BUTTONS: Words = (
    ["Deny", "Allow", "While using the app", "Only this time", "Don't allow", "Always allow"],
    ["Ablehnen", "Zulassen", "Bei Nutzung der App", "Nur dieses Mal", "Nicht zulassen", "Immer zulassen"],
    ["Odmów", "Zezwól", "Podczas używania aplikacji", "Tylko tym razem", "Nie zezwalaj", "Zawsze zezwalaj"],
)
# Confirm dialogs naming a person or a number: (title before, title after, body, confirm button).
CONFIRMS = (
    [
        ("Delete ", "?", "This contact will be removed from your device.", "Delete"),
        ("Block ", "?", "You will no longer receive calls or messages from this number.", "Block"),
        ("Call ", "?", "Carrier charges may apply.", "Call"),
        ("Remove ", " from favorites?", "The contact stays in your list.", "Remove"),
    ],
    [
        ("", " löschen?", "Der Kontakt wird vom Gerät entfernt.", "Löschen"),
        ("", " blockieren?", "Du erhältst keine Anrufe mehr von dieser Nummer.", "Blockieren"),
        ("", " anrufen?", "Es können Gebühren anfallen.", "Anrufen"),
    ],
    [
        ("Usunąć ", "?", "Kontakt zostanie usunięty z urządzenia.", "Usuń"),
        ("Zablokować ", "?", "Nie będziesz otrzymywać połączeń z tego numeru.", "Zablokuj"),
        ("Zadzwonić do: ", "?", "Mogą obowiązywać opłaty.", "Zadzwoń"),
    ],
)
TOASTS: Words = (
    ["Contact saved", "Number copied", "Contact deleted", "Added to favorites", "No SIM card"],
    ["Kontakt gespeichert", "Nummer kopiert", "Kontakt gelöscht", "Zu Favoriten hinzugefügt", "Keine SIM-Karte"],
    ["Zapisano kontakt", "Skopiowano numer", "Usunięto kontakt", "Dodano do ulubionych", "Brak karty SIM"],
)
KEY_LETTERS = ["", "ABC", "DEF", "GHI", "JKL", "MNO", "PQRS", "TUV", "WXYZ"]


def word(g: Gen, words: Words) -> str:
    return g.pick(words[("en", "de", "pl").index(g.lang)])


def fixed(g: Gen, words: Words) -> list[str]:
    return words[("en", "de", "pl").index(g.lang)]


def some(g: Gen, words: Words, lo: int, hi: int) -> list[str]:
    opts = fixed(g, words)
    return g.r.sample(opts, min(len(opts), g.r.randint(lo, hi)))


class People:
    """The names and firms one screen has shown, so a harmless slot can repeat one of them."""

    def __init__(self, g: Gen) -> None:
        self.g = g
        self.seen: list[str] = []

    def name(self) -> str:
        v = self.g.name()
        self.seen.append(v)
        return v

    def org(self) -> str:
        v = self.g.org()
        self.seen.append(v)
        return v

    def harmless(self, otherwise: Words) -> str:
        """For a group or ringtone slot: a personal string of this screen (each repeated once at most), a string
        built like one, or a stock label."""
        k = self.g.r.random()
        if self.seen and k < 0.3:
            return self.seen.pop(self.g.r.randrange(len(self.seen)))
        if k < 0.45:
            return self.g.decoy()
        return word(self.g, otherwise)


def number(g: Gen) -> str:
    """A phone number as the stock apps show one: mostly international or national digit groups."""
    if g.r.random() < 0.5:
        return g.phone()
    d = lambda n: "".join(str(g.r.randint(0, 9)) for _ in range(n))
    return g._pick(
        lambda: g.r.choice(
            [
                f"+49 1{d(2)} {d(7)}",
                f"+48 {d(3)} {d(3)} {d(3)}",
                f"+31 6 {d(4)} {d(4)}",
                f"+44 7{d(3)} {d(6)}",
                f"+1 {d(3)}-{d(3)}-{d(4)}",
                f"0{d(3)} {d(7)}",
                f"{d(3)} {d(3)} {d(3)}",
                f"+358 4{d(1)} {d(7)}",
            ]
        )
    )


def status_bar(g: Gen, s: Screen) -> None:
    """The system status bar every stock dump ends with: the clock in three nodes and the battery level."""
    h, m = f"{g.r.randint(0, 23):02d}", f"{g.r.randint(0, 59):02d}"
    keep = s.y
    s.y = 0
    bar = s.add("Stack", "", h=78, x=0, w=720, advance=False)
    clock = s.add("Flex", f"{h}, :, {m}", bar, x=32, w=84, h=48, advance=False)
    for i, piece in enumerate((h, ":", m)):
        s.add("Text", piece, clock, x=32 + i * 30, w=28, h=40, advance=False)
    s.add("Text", str(g.r.choice([100, g.r.randint(5, 99)])), bar, x=612, w=58, h=40, advance=False)
    s.y = keep


def icon_button(s: Screen, x: int, parent: int = 0) -> None:
    b = s.add("Button", "", parent, flags=["clickable"], x=x, w=80, h=80, advance=False)
    s.add("SymbolGlyph", "", b, x=x + 16, w=48, h=48, advance=False)


def title_bar(g: Gen, s: Screen, title: str | Text) -> None:
    """The large stock title bar: a TitleBar node and its Text both carry the title."""
    t = title if isinstance(title, Text) else text(title)
    s.y = 78
    bar = s.add("TitleBar", t, x=0, w=720, h=224, advance=False)
    for x in g.r.sample([512, 608], g.r.randint(0, 2)):
        icon_button(s, x, bar)
    s.y = 212
    s.add("Text", text(*[(typ, t.s[a:b]) for a, b, typ in t.spans]) if t.spans else t.s, bar, x=32, w=440, h=70)
    s.y = 310


def back_bar(g: Gen, s: Screen, title: str = "") -> None:
    s.y = 94
    icon_button(s, 32)
    if title:
        s.add("Text", title, x=128, w=420, h=48, advance=False)
    if g.r.random() < 0.5:
        icon_button(s, 608)
    s.y = 190


def search(g: Gen, s: Screen, query: str | None = None) -> None:
    n = g.r.choice([0, g.r.randint(1, 20), g.r.randint(21, 400)])
    hint = SEARCH_COUNT[("en", "de", "pl").index(g.lang)].format(n=n)
    box = s.add("Search", "", flags=["clickable", "editable"], h=80, advance=False)
    field = text(("NAME", query)) if query else ""
    s.add(
        "SearchField",
        field,
        box,
        flags=["clickable", "scrollable"],
        hint="" if query else hint,
        x=104,
        w=520,
        h=80,
        advance=False,
    )
    s.add("SymbolGlyph", "", box, flags=["clickable"], x=56, w=32, h=32)
    s.y += 56


def bottom_tabs(g: Gen, s: Screen, selected: int) -> None:
    s.y = 1288
    bar = s.row(0, flags=(), h=96, role="TabBar")
    for i, label in enumerate(fixed(g, TABS)):
        flags = ["clickable", "selected"] if i == selected else ["clickable"]
        col = s.add("Column", "", bar, flags=flags, x=i * 240, w=240, h=96, advance=False)
        s.y += 60
        s.add("Text", label, col, x=i * 240 + 70, w=100, h=28, advance=False)
        s.y -= 60


def letter_index(g: Gen, s: Screen) -> None:
    """The A-Z index down the right edge."""
    keep = s.y
    s.y = 340
    col = s.add("AlphabetIndexer", "", flags=["clickable"], x=672, w=48, h=864, advance=False)
    letters = ["#"] + [chr(c) for c in range(ord("A"), ord("Z") + 1)]
    if g.r.random() < 0.35:
        letters = sorted(g.r.sample(letters, g.r.randint(6, 14)))
    for c in letters:
        s.add("Text", c, col, flags=["clickable"], x=680, w=32, h=24, advance=False)
        s.y += 32
    s.y = keep


def keyboard(g: Gen, s: Screen) -> None:
    s.y = max(s.y, 940)
    board = s.add("Column", "", x=0, w=720, h=380, advance=False)
    rows = [("1234567890", "qwertyuiop"), ("~!@#%'&*?", "asdfghjkl"), ("HI¯_:;/", "zxcvbnm")]
    for r, (upper, lower) in enumerate(rows):
        indent = 24 + r * 44
        for i, (u, c) in enumerate(zip(upper, lower)):
            key = s.add("Stack", "", board, flags=["clickable"], x=indent + i * 68, w=64, h=88, advance=False)
            s.add("Text", u, key, x=indent + i * 68 + 8, w=14, h=20, advance=False)
            s.y += 24
            s.add("Text", c, key, x=indent + i * 68 + 18, w=28, h=46, advance=False)
            s.y -= 24
        s.y += 96
    space = {"en": "space", "de": "Leerzeichen", "pl": "spacja"}[g.lang]
    for label, x, w in (("?123", 16, 90), (",", 130, 30), (space, 270, 140), (".", 500, 30)):
        s.add("Text", label, board, flags=["clickable"], x=x, w=w, h=44, advance=False)
    s.y += 60


def contact_rows(
    g: Gen,
    s: Screen,
    p: People,
    parent: int,
    count: int,
    *,
    sub: float = 0.0,
    check: bool = False,
    letters: bool = False,
) -> None:
    """Contact list rows: avatar initial, then the name (or a relationship label, a firm, a bare number) and
    sometimes a number below."""
    entries: list[tuple[str, str | None]] = []
    for _ in range(count):
        k = g.r.random()
        if k < 0.72:
            entries.append((p.name(), "NAME"))
        elif k < 0.8:
            entries.append((g.rel(), None))
        elif k < 0.9:
            entries.append((p.org(), "ORG"))
        else:
            entries.append((number(g), "PHONE"))
    if letters:
        entries.sort()
    last = None
    for value, typ in entries:
        if s.y > 1180:
            break
        if letters and value[0].upper() != last:
            last = value[0].upper()
            s.add("Text", last if last.isalpha() else "#", parent, x=48, w=40, h=36)
        two = g.r.random() < sub
        h = 128 if two else 100
        row = s.row(parent, h=h, role=g.r.choice(["ListItem", "ListItem", "Row"]))
        top = s.y
        s.add("Text", value[0].upper() if value[0].isalpha() else "#", row, x=48, w=64, h=64, advance=False)
        s.y += 12
        s.add("Text", text((typ, value)) if typ else value, row, x=136, w=460, h=40, advance=False)
        if two:
            s.y += 48
            second = text(("PHONE", number(g))) if g.r.random() < 0.75 else text(word(g, PHONE_LABELS))
            s.add("Text", second, row, x=136, w=460, h=32, advance=False)
        if check:
            s.add("Checkbox", "", row, flags=["clickable", "checkable"], x=600, w=48, h=48, advance=False)
        s.y = top
        s.end_row(h)


def label_row(g: Gen, s: Screen, parent: int, title: str | Text, trailing: str | Text = "", h: int = 112) -> None:
    row = s.row(parent, h=h, role="ListItem")
    top = s.y
    s.y += (h - 40) // 2
    s.add("Text", title, row, x=56, w=400, h=40, advance=False)
    if trailing:
        s.add("Text", trailing, row, x=470, w=170, h=40, advance=False)
    if g.r.random() < 0.6:
        s.add("SymbolGlyph", "", row, x=648, w=24, h=40, advance=False)
    s.y = top
    s.end_row(h)


def two_lines(s: Screen, parent: int, first: str | Text, second: str | Text, trailing: str | Text = "") -> int:
    row = s.row(parent, h=128, role="ListItem")
    top = s.y
    s.y += 20
    s.add("Text", first, row, x=56, w=470, h=40, advance=False)
    if trailing:
        s.add("Text", trailing, row, x=540, w=140, h=32, advance=False)
    s.y += 52
    if second:
        s.add("Text", second, row, x=56, w=470, h=32, advance=False)
    s.y = top
    s.end_row(128)
    return row


@template("ohc_contact_list")
def contact_list(g: Gen) -> Screen:
    s = Screen("train.contacts")
    p = People(g)
    status_bar(g, s)
    title_bar(g, s, word(g, CONTACTS))
    query = g.given() if g.r.random() < 0.15 else None
    search(g, s, query)
    lst = s.add("List", "", flags=["scrollable"], x=0, w=720, h=0, advance=False)
    if g.r.random() < 0.3:
        s.add("Text", fixed(g, LIST_HEADERS)[0], lst, x=48, h=36)
        two_lines(s, lst, text(("NAME", p.name())), text(("PHONE", number(g))))
    if g.r.random() < 0.4:
        label_row(g, s, lst, fixed(g, LIST_HEADERS)[1], str(g.r.randint(0, 9)))
    if g.r.random() < 0.3:
        s.add("Text", word(g, LIST_HEADERS), lst, x=48, h=36)
    contact_rows(g, s, p, lst, g.r.randint(3, 9), sub=g.r.choice([0, 0, 0.3, 0.8]), letters=g.r.random() < 0.7)
    if g.r.random() < 0.65:
        letter_index(g, s)
    if g.r.random() < 0.15:
        s.add("Text", word(g, TOASTS), x=200, w=320, h=48)
    bottom_tabs(g, s, 1)
    return s


@template("ohc_favorites")
def favorites(g: Gen) -> Screen:
    """The Favorites and Contacts tabs, often with nothing saved yet: chrome only."""
    s = Screen("train.contacts")
    p = People(g)
    status_bar(g, s)
    tab = g.r.choice([1, 2, 2])
    title_bar(g, s, fixed(g, TABS)[tab])
    if g.r.random() < 0.6:
        search(g, s)
    if g.r.random() < 0.4:
        s.y = 900
        s.add("Image", "", x=240, w=240, h=16)
        s.add("Text", word(g, NO_CONTACTS), x=240, w=240, h=32)
        for label in some(g, EMPTY_ACTIONS, 0, 2):
            s.add("Button", label, flags=["clickable"], x=160, w=400, h=72)
    else:
        lst = s.add("List", "", flags=["scrollable"], x=0, w=720, h=0, advance=False)
        s.add("Text", word(g, LIST_HEADERS), lst, x=48, h=36)
        contact_rows(g, s, p, lst, g.r.randint(1, 5), sub=0.5)
        if g.r.random() < 0.6 and s.y < 1100:
            s.add("Text", word(g, LIST_HEADERS), lst, x=48, h=36)
            for _ in range(g.r.randint(1, 3)):
                label_row(g, s, lst, p.harmless(GROUPS), str(g.r.randint(1, 30)), h=96)
    bottom_tabs(g, s, tab)
    return s


@template("ohc_contact_detail")
def contact_detail(g: Gen) -> Screen:
    s = Screen("train.contacts")
    p = People(g)
    status_bar(g, s)
    back_bar(g, s)
    nm = p.name() if g.r.random() < 0.85 else None
    who = text(("NAME", nm)) if nm else text(g.rel())
    avatar = s.add("Column", "", x=240, w=240, h=240)
    s.add("Text", (nm or who.s)[0].upper(), avatar, x=318, w=86, h=112, advance=False)
    s.add("Text", who, x=100, w=520, h=88)
    if g.r.random() < 0.3:
        s.add("Text", text(("ORG", p.org())), x=100, w=520, h=36)
    grid = s.add("GridRow", "", h=112, advance=False)
    for x in (200, 408):
        icon_button(s, x, grid)
    s.y += 140
    for _ in range(g.r.choice([1, 1, 2, 3])):
        kind = word(g, PHONE_LABELS)
        if g.r.random() < 0.6:
            place = word(g, PLACES) if g.r.random() < 0.6 else g.r.choice(L.CITIES)
            kind = f"{kind} - {place}"
        two_lines(s, 0, text(("PHONE", number(g))), kind)
    for typ in g.r.sample(["EMAIL", "ADDRESS", "DATE", "ORG", "NAME"], g.r.choice([0, 0, 1, 2, 3])):
        if s.y > 1000:
            break
        value = {"EMAIL": g.email, "ADDRESS": g.address, "DATE": g.date, "ORG": p.org, "NAME": p.name}[typ]()
        two_lines(s, 0, text((typ, value)), word(g, FIELD_LABELS[typ]))
    if g.r.random() < 0.15:
        two_lines(s, 0, g.message(), word(g, (["Notes"], ["Notizen"], ["Notatki"])))
    ringtone = p.harmless(RINGTONES) if g.r.random() < 0.5 else fixed(g, DETAIL_ROWS)[1]
    two_lines(s, 0, ringtone, fixed(g, DETAIL_ROWS)[0])
    for label in some(g, DETAIL_ROWS, 0, 3):
        if s.y > 1280:
            break
        label_row(g, s, 0, label, h=96)
    return s


@template("ohc_contact_new")
def contact_new(g: Gen) -> Screen:
    """The new or edit contact sheet over the list: empty or half filled, often with the keyboard up."""
    s = Screen("train.contacts")
    p = People(g)
    status_bar(g, s)
    if g.r.random() < 0.5:  # the list page under the sheet stays in the tree
        title_bar(g, s, word(g, CONTACTS))
        search(g, s)
    s.y = 126
    sheet = s.add("SheetPage", "", x=0, w=720, h=0, advance=False)
    icon_button(s, 32, sheet)
    title = word(
        g,
        (["New contact", "Edit contact"], ["Neuer Kontakt", "Kontakt bearbeiten"], ["Nowy kontakt", "Edytuj kontakt"]),
    )
    s.add("Text", title, sheet, x=128, w=420, h=48, advance=False)
    icon_button(s, 608, sheet)
    s.y = 238
    circle = s.add("RelativeContainer", "", sheet, flags=["clickable"], x=304, w=112, h=112, advance=False)
    s.add("Image", "", circle, x=304, w=112, h=112)
    save = word(
        g,
        (
            ["Save to: Phone", "Save to: SIM 1"],
            ["Speichern in: Telefon", "Speichern in: SIM 1"],
            ["Zapisz w: Telefon", "Zapisz w: SIM 1"],
        ),
    )
    s.add("Text", save, sheet, x=250, w=220, h=44)
    fields = fixed(g, EMPTY_FIELDS)
    filled = g.r.random() < 0.65
    typed_name = filled or g.r.random() < 0.15
    s.add(
        "TextInput",
        text(("NAME", p.name())) if typed_name else "",
        sheet,
        flags=["clickable", "editable"],
        hint=fields[0],
        w=584,
        h=96,
    )
    if filled and g.r.random() < 0.85:
        for _ in range(g.r.choice([1, 1, 2])):
            row = s.row(sheet, flags=(), h=96, role="ListItemGroup")
            s.add("Button", word(g, PHONE_LABELS), row, flags=["clickable"], w=160, h=80, advance=False)
            s.add(
                "TextInput",
                text(("PHONE", number(g))),
                row,
                flags=["clickable", "editable"],
                hint=fields[1],
                x=210,
                w=420,
                h=80,
                advance=False,
            )
            s.end_row(96)
    else:
        s.add("Button", fields[1], sheet, flags=["clickable"], h=80)
    if g.r.random() < 0.5:
        slots = [
            (fields[2], "ORG"),
            (fields[3], None),
            (fields[4], "EMAIL"),
            (fields[5], "ADDRESS"),
            (fields[6], "DATE"),
            (fields[7], None),
            (fields[9], "NAME"),
            (fields[11], "NAME"),
        ]
        for hint, typ in g.r.sample(slots, g.r.randint(2, 5)):
            value: Text | str = ""
            if filled and g.r.random() < 0.6:
                if typ:
                    gen = {"ORG": p.org, "EMAIL": g.email, "ADDRESS": g.address, "DATE": g.date, "NAME": p.name}[typ]
                    value = text((typ, gen()))
                else:
                    value = word(g, JOBS) if hint == fields[3] else g.message()
            s.add("TextInput", value, sheet, flags=["clickable", "editable"], hint=hint, h=96)
        if g.r.random() < 0.4:
            label_row(g, s, sheet, fixed(g, DETAIL_ROWS)[0], p.harmless(RINGTONES), h=96)
    else:
        more = s.add("Button", "", sheet, flags=["clickable"], x=300, w=120, h=48, advance=False)
        s.add("Text", fixed(g, DETAIL_ROWS)[-1], more, x=302, w=66, h=32, advance=False)
        s.add("SymbolGlyph", "", more, x=372, w=48, h=48)
    if g.r.random() < 0.55 and s.y <= 940:
        keyboard(g, s)
    return s


@template("ohc_dialer")
def dialer(g: Gen) -> Screen:
    """The keypad, with nothing, a service code, a short fragment or a whole number typed, and matches above."""
    s = Screen("train.dialer")
    p = People(g)
    status_bar(g, s)
    k = g.r.random()
    if k < 0.1:
        title_bar(g, s, fixed(g, TABS)[0])
    s.y = 330
    if k >= 0.2:
        lst = s.add("List", "", flags=["scrollable"], x=0, w=720, h=0, advance=False)
        for _ in range(g.r.randint(0, 2)):
            two_lines(s, lst, text(("NAME", p.name())), text(("PHONE", number(g))))
    s.y = 620
    typed: Text | str = ""
    if k >= 0.55:
        typed = text(("PHONE", number(g)))
    elif k >= 0.4:
        typed = g.r.choice(["*#06#", "*100#", "112", "*101#", "#31#", "11", "0", "+4"])
    s.add(
        "TextInput" if g.r.random() < 0.5 else "Text",
        typed,
        flags=["editable"] if g.r.random() < 0.5 else [],
        x=60,
        w=600,
        h=88,
    )
    if typed and g.r.random() < 0.6:
        for x, label in zip((56, 384), some(g, KEYPAD_ACTIONS, 2, 2)):
            s.add("Button", label, flags=["clickable"], x=x, w=280, h=56, advance=False)
        s.y += 68
    s.y = max(s.y, 780)
    grid = s.add("Grid", "", x=0, w=720, h=400, advance=False)
    letters = g.r.random() < 0.8
    for i, digit in enumerate("123456789*0#"):
        x = 60 + (i % 3) * 220
        cell = s.add("GridItem", "", grid, flags=["clickable"], x=x, w=160, h=96, advance=False)
        s.add("Text", digit, cell, x=x + 62, w=36, h=52, advance=False)
        sub = KEY_LETTERS[i] if i < 9 else ("+" if digit == "0" else "")
        if letters and sub:
            s.y += 54
            s.add("Text", sub, cell, x=x + 40, w=80, h=26, advance=False)
            s.y -= 54
        if i % 3 == 2:
            s.y += 100
    s.add("Button", word(g, KEYPAD_ACTIONS) if g.r.random() < 0.4 else "", flags=["clickable"], x=270, w=180, h=80)
    bottom_tabs(g, s, 0)
    return s


def duration(g: Gen) -> str:
    a, b = g.r.randint(1, 59), g.r.randint(0, 59)
    return g.r.choice([f"{a} min {b} s", f"{b} s", f"{a} min", f"00:{b:02d}", f"{a:02d}:{b:02d}"])


def stamp(g: Gen) -> Text | str:
    """A call's time column: a clock time or date (labelled, as in gen.py) or a day word."""
    k = g.r.random()
    if k < 0.45:
        return text(("DATE", g.time()))
    if k < 0.65:
        return text(("DATE", g.date()))
    return word(g, DAYS)


@template("ohc_call_log")
def call_log(g: Gen) -> Screen:
    s = Screen("train.dialer")
    p = People(g)
    status_bar(g, s)
    title_bar(g, s, word(g, CALL_TITLES))
    tabs = fixed(g, CALL_TABS)[:2] if g.r.random() < 0.7 else some(g, CALL_TABS, 2, 3)
    bar = s.row(0, flags=(), h=64, role="Tabs")
    for i, label in enumerate(tabs):
        s.add(
            "Text",
            label,
            bar,
            flags=["clickable", "selected"] if i == 0 else ["clickable"],
            x=40 + i * 220,
            w=180,
            h=48,
            advance=False,
        )
    s.end_row(64)
    lst = s.add("List", "", flags=["scrollable"], x=0, w=720, h=0, advance=False)
    for i in range(g.r.randint(3, 7)):
        if s.y > 1150:
            break
        if i == 0 and g.r.random() < 0.4:
            s.add("Text", word(g, DAYS), lst, x=48, h=36)
        k = g.r.random()
        if k < 0.45:
            who = text(("NAME", p.name()))
        elif k < 0.72:
            who = text(("PHONE", number(g)))
        elif k < 0.82:
            who = text(g.rel())
        elif k < 0.9:
            who = text(("ORG", p.org()))
        else:
            who = text(word(g, UNKNOWN_CALLERS))
        if who.s and g.r.random() < 0.2:
            who.add(f" ({g.r.randint(2, 7)})")
        m = g.r.random()
        if m < 0.35:
            second = f"{word(g, STATES)} {duration(g)}"
        elif m < 0.65:
            second = word(g, STATES)
        elif m < 0.85:
            second = f"{word(g, PHONE_LABELS)} - {word(g, PLACES) if g.r.random() < 0.6 else g.r.choice(L.CITIES)}"
        else:
            second = duration(g)
        row = two_lines(s, lst, who, second, stamp(g))
        if g.r.random() < 0.3:
            s.y -= 132
            icon_button(s, 640, row)
            s.y += 132
    bottom_tabs(g, s, 0)
    return s


@template("ohc_call_detail")
def call_detail(g: Gen) -> Screen:
    s = Screen("train.dialer")
    p = People(g)
    status_bar(g, s)
    back_bar(g, s, word(g, (["Call details", ""], ["Anrufdetails", ""], ["Szczegóły", ""])))
    known = g.r.random() < 0.65
    num = number(g)
    if known:
        nm = p.name()
        s.add("Text", nm[0].upper(), x=318, w=86, h=112)
        s.add("Text", text(("NAME", nm)), x=100, w=520, h=80)
    else:
        s.add("Text", text(("PHONE", num)) if g.r.random() < 0.7 else word(g, UNKNOWN_CALLERS), x=100, w=520, h=80)
    grid = s.add("GridRow", "", h=112, advance=False)
    for x in (200, 408):
        icon_button(s, x, grid)
    s.y += 124
    kind = word(g, PHONE_LABELS)
    two_lines(s, 0, text(("PHONE", num)), f"{kind} - {word(g, PLACES)}" if g.r.random() < 0.5 else kind)
    s.add("Text", word(g, (["Call history", "Recents"], ["Anrufverlauf"], ["Historia połączeń"])), x=48, h=36)
    for _ in range(g.r.randint(1, 4)):
        two_lines(s, 0, word(g, STATES), duration(g) if g.r.random() < 0.75 else "", stamp(g))
    for label in some(g, DETAIL_ACTIONS, 1, 4):
        if s.y > 1300:
            break
        label_row(g, s, 0, label, h=88)
    return s


@template("ohc_picker")
def picker(g: Gen) -> Screen:
    """Selecting contacts (to share, add to a group or favourites): checkbox rows and chosen-name chips."""
    s = Screen("train.contacts")
    p = People(g)
    status_bar(g, s)
    back_bar(g, s, word(g, PICKER_TITLES))
    s.add(
        "Text",
        g.r.choice(
            {"en": ["{n} selected", "Selected: {n}"], "de": ["{n} ausgewählt"], "pl": ["Wybrano: {n}"]}[g.lang]
        ).format(n=g.r.randint(0, 6)),
        x=48,
        h=36,
    )
    if g.r.random() < 0.35:
        chips = s.row(0, flags=(), h=64)
        for i in range(g.r.randint(1, 3)):
            s.add(
                "Button",
                text(("NAME", p.name())),
                chips,
                flags=["clickable"],
                x=32 + i * 224,
                w=208,
                h=56,
                advance=False,
            )
        s.end_row(64)
    search(g, s, g.given() if g.r.random() < 0.12 else None)
    lst = s.add("List", "", flags=["scrollable"], x=0, w=720, h=0, advance=False)
    if g.r.random() < 0.4:
        for _ in range(g.r.randint(1, 2)):
            label_row(g, s, lst, p.harmless(GROUPS), str(g.r.randint(1, 30)), h=96)
    contact_rows(g, s, p, lst, g.r.randint(3, 8), sub=g.r.choice([0, 0.8]), check=True, letters=g.r.random() < 0.4)
    if g.r.random() < 0.3:
        letter_index(g, s)
    s.y = max(s.y, 1320)
    for x, label in zip((48, 384), some(g, PICKER_ACTIONS, 2, 2)):
        s.add("Button", label, flags=["clickable"], x=x, w=288, h=72, advance=False)
    return s


@template("ohc_groups")
def groups(g: Gen) -> Screen:
    """The group list, or one group with its members. A group's name is the user's label, not a person."""
    s = Screen("train.contacts")
    p = People(g)
    status_bar(g, s)
    if g.r.random() < 0.5:
        back_bar(g, s, fixed(g, LIST_HEADERS)[1])
        lst = s.add("List", "", flags=["scrollable"], x=0, w=720, h=0, advance=False)
        for _ in range(g.r.randint(3, 8)):
            title = p.harmless(GROUPS)
            # the group's last added member
            below: Text | str = text(("NAME", p.name())) if g.r.random() < 0.35 else ""
            two_lines(s, lst, title, below, str(g.r.randint(0, 40)))
        s.add(
            "Button", word(g, (["New group"], ["Neue Gruppe"], ["Nowa grupa"])), flags=["clickable"], x=160, w=400, h=72
        )
    else:
        name = p.harmless(GROUPS)
        back_bar(g, s, name)
        s.add(
            "Text",
            g.r.choice(
                {"en": ["{n} members", "{n} contacts"], "de": ["{n} Mitglieder"], "pl": ["Członkowie: {n}"]}[g.lang]
            ).format(n=g.r.randint(2, 40)),
            x=48,
            h=36,
        )
        lst = s.add("List", "", flags=["scrollable"], x=0, w=720, h=0, advance=False)
        contact_rows(g, s, p, lst, g.r.randint(3, 8), sub=g.r.choice([0, 0.5]))
        for x, label in zip((48, 384), some(g, PICKER_ACTIONS, 2, 2)):
            s.add("Button", label, flags=["clickable"], x=x, w=288, h=72, advance=False)
    return s


@template("ohc_manage")
def manage(g: Gen) -> Screen:
    """Contacts settings, and the blocked-number, speed-dial and emergency lists."""
    s = Screen("train.contacts")
    p = People(g)
    status_bar(g, s)
    if g.r.random() < 0.45:
        back_bar(g, s)
        s.add("Text", word(g, (["Settings", "More"], ["Einstellungen", "Mehr"], ["Ustawienia", "Więcej"])), x=32, h=72)
        if g.r.random() < 0.3:
            two_lines(s, 0, text(("NAME", p.name())), text(("PHONE", number(g))))
        lst = s.add("List", "", flags=["scrollable"], x=0, w=720, h=0, advance=False)
        for label in some(g, SETTING_ROWS, 5, 9):
            if g.r.random() < 0.25:
                two_lines(s, lst, label, p.harmless(GROUPS))
            else:
                label_row(g, s, lst, label, str(g.r.randint(0, 12)) if g.r.random() < 0.2 else "", h=96)
            if s.y > 1280:
                break
    else:
        back_bar(g, s, word(g, BLOCK_TITLES))
        lst = s.add("List", "", flags=["scrollable"], x=0, w=720, h=0, advance=False)
        speed = g.r.random() < 0.5
        for i in range(g.r.randint(2, 7)):
            slot = str(i + 2) if speed else ""
            k = g.r.random()
            if k < 0.45:
                two_lines(s, lst, text(("NAME", p.name())), text(("PHONE", number(g))), slot)
            elif k < 0.8:
                two_lines(s, lst, text(("PHONE", number(g))), word(g, STATES), slot or stamp(g))
            else:
                two_lines(
                    s,
                    lst,
                    word(
                        g,
                        (
                            ["Not set", "Add contact", "Unknown numbers", "Private numbers"],
                            ["Nicht festgelegt", "Kontakt hinzufügen", "Unbekannte Nummern"],
                            ["Nie ustawiono", "Dodaj kontakt", "Nieznane numery"],
                        ),
                    ),
                    "",
                    slot,
                )
        s.add(
            "Button",
            word(g, (["Add", "Add number"], ["Hinzufügen", "Nummer hinzufügen"], ["Dodaj", "Dodaj numer"])),
            flags=["clickable"],
            x=160,
            w=400,
            h=72,
        )
    return s


@template("ohc_dialog")
def dialog(g: Gen) -> Screen:
    """The system permission dialog a stock app raises, or a confirm dialog naming a contact or number."""
    perm = g.r.random() < 0.6
    s = Screen("train.permission" if perm else "train.contacts")
    p = People(g)
    status_bar(g, s)
    if not perm and g.r.random() < 0.6:  # the page under the dialog
        title_bar(g, s, word(g, CONTACTS))
        lst = s.add("List", "", flags=["scrollable"], x=0, w=720, h=0, advance=False)
        contact_rows(g, s, p, lst, g.r.randint(1, 3))
    s.y = 590
    box = s.add("Dialog", "", flags=["clickable"], x=32, w=656, h=420, advance=False)
    view = s.add("Scroll", "", box, x=32, w=656, h=420, advance=False)
    s.add("Image", "", view, x=336, w=48, h=48)
    li = ("en", "de", "pl").index(g.lang)
    if perm:
        what, reason = g.r.choice(PERMISSIONS[li])
        # the app slot holds an app's name, even one that reads like a person or a firm
        app = word(g, APPS) if g.r.random() < 0.7 else g.decoy()
        q = [f"Allow {app} to {what}?", f"{app} erlauben, {what}?", f"Zezwolić aplikacji {app} na {what}?"][li]
        s.add("Text", q, view, x=118, w=486, h=108)
        s.add("Text", reason, view, x=100, w=520, h=48)
        labels = fixed(g, PERMISSION_BUTTONS)
        if g.r.random() < 0.65:
            pair = [labels[0], labels[1]] if g.r.random() < 0.7 else [labels[4], labels[1]]
            for x, label in zip((64, 378), pair):
                s.add("Button", label, view, flags=["clickable"], x=x, w=278, h=80, advance=False)
        else:
            for label in (labels[2], labels[3], labels[4]):
                s.add("Button", label, view, flags=["clickable"], x=64, w=592, h=80)
    else:
        before, after, body, confirm = g.r.choice(CONFIRMS[li])
        target = ("NAME", p.name()) if g.r.random() < 0.7 else ("PHONE", number(g))
        s.add("Text", text(before, target, after), view, x=80, w=560, h=108)
        s.add("Text", body, view, x=80, w=560, h=80)
        cancel = ["Cancel", "Abbrechen", "Anuluj"][li]
        for x, label in zip((64, 378), (cancel, confirm)):
            s.add("Button", label, view, flags=["clickable"], x=x, w=278, h=80, advance=False)
    return s
