"""Communication screens: mail (list, message, compose), social feed and profile, call log and call detail,
chat list, recipient picker and the notification shade, in EN, DE and PL.

Synthetic data only, labelled by construction. A person, firm or handle is labelled where the slot holds one;
status words, tabs, buttons, folder, tile, theme and product names are not, even when they look like a name.
Most templates also put one of the screen's personal strings into such a harmless slot (`Cast.harmless`), so the
same text is labelled in one place and not in another.
"""

from __future__ import annotations

import lexicon as L
from gen import Gen, Screen, Text, text

from templates import template

# Every UI string is (en, de, pl); `pick` takes the screen's language.
Words = tuple[list[str], list[str], list[str]]

BACK_TITLES: Words = (["Mail", "Inbox"], ["E-Mail", "Posteingang"], ["Poczta", "Odebrane"])
MAIL_TITLES: Words = (
    ["Inbox", "Sent", "All mail", "Drafts", "Archive", "Starred", "Spam"],
    ["Posteingang", "Gesendet", "Alle E-Mails", "Entwürfe", "Archiv", "Markiert", "Spam"],
    ["Odebrane", "Wysłane", "Wszystkie", "Szkice", "Archiwum", "Oznaczone", "Spam"],
)
MAIL_TABS: Words = (
    ["Primary", "Social", "Promotions", "Updates", "Forums", "Focused", "Other", "Unread"],
    ["Allgemein", "Soziales", "Werbung", "Neuigkeiten", "Foren", "Relevant", "Sonstige", "Ungelesen"],
    ["Główne", "Społeczności", "Oferty", "Powiadomienia", "Fora", "Ważne", "Inne", "Nieprzeczytane"],
)
LABELS: Words = (
    [
        "Work",
        "Travel",
        "Receipts",
        "Family",
        "Projects",
        "Important",
        "Follow up",
        "Newsletters",
        "Personal",
        "School",
        "Bills",
        "Later",
    ],
    [
        "Arbeit",
        "Reisen",
        "Belege",
        "Familie",
        "Projekte",
        "Wichtig",
        "Nachverfolgen",
        "Newsletter",
        "Privat",
        "Schule",
        "Rechnungen",
        "Später",
    ],
    [
        "Praca",
        "Podróże",
        "Paragony",
        "Rodzina",
        "Projekty",
        "Ważne",
        "Do zrobienia",
        "Biuletyny",
        "Prywatne",
        "Szkoła",
        "Rachunki",
        "Później",
    ],
)
SUBJECTS: Words = (
    [
        "Lunch on Friday?",
        "Weekly report",
        "Your receipt",
        "Meeting notes",
        "Password reset",
        "Newsletter",
        "Your order has shipped",
        "Team update",
        "Reminder: payment due",
        "Welcome aboard",
        "Security alert",
        "Photos from the weekend",
        "Quick question",
        "Agenda for Monday",
    ],
    [
        "Mittagessen am Freitag?",
        "Wochenbericht",
        "Ihre Quittung",
        "Protokoll",
        "Passwort zurücksetzen",
        "Ihre Bestellung wurde versendet",
        "Neues aus dem Team",
        "Zahlungserinnerung",
        "Willkommen",
        "Sicherheitswarnung",
        "Fotos vom Wochenende",
        "Kurze Frage",
        "Tagesordnung für Montag",
    ],
    [
        "Obiad w piątek?",
        "Raport tygodniowy",
        "Twój paragon",
        "Notatki ze spotkania",
        "Reset hasła",
        "Zamówienie zostało wysłane",
        "Nowości z zespołu",
        "Przypomnienie o płatności",
        "Witamy",
        "Alert bezpieczeństwa",
        "Zdjęcia z weekendu",
        "Krótkie pytanie",
        "Plan na poniedziałek",
    ],
)
FILES = [
    "invoice.pdf",
    "report.pdf",
    "agenda.docx",
    "photo.jpg",
    "scan.pdf",
    "budget.xlsx",
    "ticket.pdf",
    "slides.pptx",
    "notes.txt",
    "archive.zip",
    "menu.pdf",
    "map.png",
]
MAIL_ACTIONS: Words = (
    [
        "Reply",
        "Reply all",
        "Forward",
        "Archive",
        "Delete",
        "Mark unread",
        "Move to",
        "Snooze",
        "Print",
        "Report spam",
        "Add label",
        "Download all",
    ],
    [
        "Antworten",
        "Allen antworten",
        "Weiterleiten",
        "Archivieren",
        "Löschen",
        "Als ungelesen",
        "Verschieben",
        "Zurückstellen",
        "Drucken",
        "Spam melden",
        "Label hinzufügen",
        "Alle laden",
    ],
    [
        "Odpowiedz",
        "Odpowiedz wszystkim",
        "Przekaż",
        "Archiwizuj",
        "Usuń",
        "Oznacz",
        "Przenieś",
        "Odłóż",
        "Drukuj",
        "Zgłoś spam",
        "Dodaj etykietę",
        "Pobierz wszystko",
    ],
)
GREETINGS: Words = (
    ["Dear ", "Hi ", "Hello "],
    ["Liebe Grüße an ", "Hallo ", "Guten Tag "],
    ["Cześć ", "Dzień dobry ", "Witaj "],
)
SIGNOFFS: Words = (
    ["Best regards", "Kind regards", "Cheers", "Thanks", "All the best", "Sent from my phone"],
    ["Viele Grüße", "Mit freundlichen Grüßen", "Bis dann", "Danke", "Von meinem Handy gesendet"],
    ["Pozdrawiam", "Z poważaniem", "Do usłyszenia", "Dziękuję", "Wysłane z telefonu"],
)

SOCIAL_TABS: Words = (
    ["For you", "Following", "Trending", "Latest", "Explore", "Reels", "Groups", "Events", "Marketplace"],
    ["Für dich", "Folge ich", "Im Trend", "Neueste", "Entdecken", "Gruppen", "Veranstaltungen", "Marktplatz"],
    ["Dla ciebie", "Obserwowane", "Popularne", "Najnowsze", "Odkrywaj", "Grupy", "Wydarzenia", "Targ"],
)
REACTIONS: Words = (
    ["Like", "Comment", "Share", "Repost", "Save", "Follow", "Send"],
    ["Gefällt mir", "Kommentieren", "Teilen", "Reposten", "Merken", "Folgen", "Senden"],
    ["Lubię to", "Komentuj", "Udostępnij", "Podaj dalej", "Zapisz", "Obserwuj", "Wyślij"],
)
AD_SECTIONS: Words = (
    ["Sponsored", "Shop the look", "Deals for you", "Promoted", "From the market"],
    ["Gesponsert", "Passend dazu", "Angebote für dich", "Anzeige", "Vom Marktplatz"],
    ["Sponsorowane", "Dopasowane", "Oferty dla ciebie", "Reklama", "Z targu"],
)
TOPIC_SECTIONS: Words = (
    ["Trending now", "Popular this week", "Topics to follow", "New in your area"],
    ["Gerade im Trend", "Diese Woche beliebt", "Themen für dich", "Neu in deiner Nähe"],
    ["Na czasie", "Popularne w tym tygodniu", "Tematy dla ciebie", "Nowe w okolicy"],
)
PRODUCTS: Words = (
    [
        "Summer Sale",
        "Garden Chair",
        "Coffee Blend",
        "Trail Shoes",
        "Winter Collection",
        "Smart Lamp",
        "Street Food Festival",
        "Morning Yoga",
        "Book Club",
        "City Bike",
    ],
    [
        "Sommerschlussverkauf",
        "Gartenstuhl",
        "Kaffeemischung",
        "Wanderschuhe",
        "Winterkollektion",
        "Kluge Lampe",
        "Straßenfest",
        "Frühsport",
        "Lesekreis",
        "Stadtrad",
    ],
    [
        "Letnia wyprzedaż",
        "Krzesło ogrodowe",
        "Mieszanka kawy",
        "Buty trekkingowe",
        "Kolekcja zimowa",
        "Lampka biurkowa",
        "Festyn uliczny",
        "Poranna joga",
        "Klub książki",
        "Rower miejski",
    ],
)
HASHTAGS = [
    "#weekend",
    "#travel",
    "#food",
    "#fitness",
    "#photography",
    "#music",
    "#nature",
    "#wochenende",
    "#urlaub",
    "#kuchnia",
    "#podróże",
    "#design",
]
PROFILE_TABS: Words = (
    ["Posts", "Replies", "Media", "Likes", "About", "Highlights"],
    ["Beiträge", "Antworten", "Medien", "Gefällt", "Info", "Highlights"],
    ["Posty", "Odpowiedzi", "Multimedia", "Polubienia", "Informacje", "Wyróżnione"],
)
BIOS: Words = (
    [
        "Coffee, books and long walks.",
        "Opinions are my own.",
        "Photographer. Dreamer.",
        "Learning every day.",
        "Plant person.",
        "Runner and baker.",
    ],
    [
        "Kaffee, Bücher und Spaziergänge.",
        "Meinung ist meine eigene.",
        "Fotografie. Reisen.",
        "Jeden Tag lernen.",
        "Pflanzenfreund.",
    ],
    [
        "Kawa, książki i spacery.",
        "Poglądy są moje.",
        "Fotografia i podróże.",
        "Uczę się codziennie.",
        "Miłośnik roślin.",
    ],
)

CALL_TITLES: Words = (
    ["Calls", "Recents", "Phone", "Call history"],
    ["Anrufe", "Anrufliste", "Telefon", "Letzte Anrufe"],
    ["Połączenia", "Ostatnie", "Telefon", "Historia połączeń"],
)
CALL_FILTERS: Words = (
    ["All", "Missed", "Outgoing", "Incoming", "Rejected", "Blocked", "Voicemail"],
    ["Alle", "Verpasst", "Ausgehend", "Eingehend", "Abgelehnt", "Blockiert", "Mailbox"],
    ["Wszystkie", "Nieodebrane", "Wychodzące", "Przychodzące", "Odrzucone", "Zablokowane", "Poczta głosowa"],
)
CALL_STATES: Words = (
    [
        "Outgoing",
        "Incoming",
        "Missed",
        "Missed call",
        "Outgoing call",
        "Incoming call",
        "Declined",
        "Cancelled",
        "Voicemail",
        "Video call",
        "Blocked call",
        "No answer",
    ],
    [
        "Ausgehend",
        "Eingehend",
        "Verpasst",
        "Verpasster Anruf",
        "Ausgehender Anruf",
        "Eingehender Anruf",
        "Abgelehnt",
        "Abgebrochen",
        "Mailbox",
        "Videoanruf",
        "Blockierter Anruf",
        "Keine Antwort",
    ],
    [
        "Wychodzące",
        "Przychodzące",
        "Nieodebrane",
        "Połączenie nieodebrane",
        "Połączenie wychodzące",
        "Połączenie przychodzące",
        "Odrzucone",
        "Anulowane",
        "Poczta głosowa",
        "Rozmowa wideo",
        "Zablokowane połączenie",
        "Brak odpowiedzi",
    ],
)
PHONE_KINDS: Words = (
    ["Mobile", "Home", "Work", "Main", "Other"],
    ["Mobil", "Privat", "Arbeit", "Zentrale", "Sonstige"],
    ["Komórka", "Domowy", "Służbowy", "Główny", "Inny"],
)
DAYS: Words = (
    [
        "Today",
        "Yesterday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Last week",
        "Earlier",
        "Older",
    ],
    [
        "Heute",
        "Gestern",
        "Montag",
        "Dienstag",
        "Mittwoch",
        "Donnerstag",
        "Freitag",
        "Letzte Woche",
        "Früher",
        "Älter",
    ],
    [
        "Dzisiaj",
        "Wczoraj",
        "Poniedziałek",
        "Wtorek",
        "Środa",
        "Czwartek",
        "Piątek",
        "Zeszły tydzień",
        "Wcześniej",
        "Starsze",
    ],
)
CALL_ACTIONS: Words = (
    [
        "Call back",
        "Message",
        "Video call",
        "Add to contacts",
        "Block number",
        "Delete from history",
        "Copy number",
        "Report spam",
        "Keypad",
        "Speed dial",
    ],
    [
        "Zurückrufen",
        "Nachricht",
        "Videoanruf",
        "Zu Kontakten",
        "Nummer sperren",
        "Aus Liste löschen",
        "Nummer kopieren",
        "Spam melden",
        "Tastenfeld",
        "Kurzwahl",
    ],
    [
        "Oddzwoń",
        "Wiadomość",
        "Rozmowa wideo",
        "Dodaj kontakt",
        "Zablokuj numer",
        "Usuń z historii",
        "Kopiuj numer",
        "Zgłoś spam",
        "Klawiatura",
        "Szybkie wybieranie",
    ],
)

CHAT_TABS: Words = (
    ["Chats", "Groups", "Channels", "Status", "Unread", "Archived", "Requests"],
    ["Chats", "Gruppen", "Kanäle", "Status", "Ungelesen", "Archiviert", "Anfragen"],
    ["Czaty", "Grupy", "Kanały", "Status", "Nieprzeczytane", "Archiwum", "Prośby"],
)
CHAT_STATES: Words = (
    [
        "Photo",
        "Video",
        "Voice message",
        "Sticker",
        "Typing…",
        "Missed voice call",
        "Location",
        "Document",
        "This message was deleted",
        "Draft",
        "Seen",
        "Delivered",
    ],
    [
        "Foto",
        "Video",
        "Sprachnachricht",
        "Sticker",
        "Schreibt…",
        "Verpasster Anruf",
        "Standort",
        "Dokument",
        "Nachricht gelöscht",
        "Entwurf",
        "Gelesen",
        "Zugestellt",
    ],
    [
        "Zdjęcie",
        "Film",
        "Wiadomość głosowa",
        "Naklejka",
        "Pisze…",
        "Nieodebrane połączenie",
        "Lokalizacja",
        "Dokument",
        "Wiadomość usunięta",
        "Szkic",
        "Wyświetlono",
        "Dostarczono",
    ],
)
GROUPS: Words = (
    [
        "Family",
        "Book Club",
        "Football Friday",
        "Project Team",
        "Neighbours",
        "Lunch Crew",
        "Weekend Plans",
        "Parents Evening",
        "Hiking",
    ],
    [
        "Familie",
        "Lesekreis",
        "Fußball Freitag",
        "Projektteam",
        "Nachbarn",
        "Mittagsrunde",
        "Wochenende",
        "Elternabend",
        "Wandern",
    ],
    [
        "Rodzina",
        "Klub książki",
        "Piłka w piątek",
        "Zespół projektu",
        "Sąsiedzi",
        "Obiadowa ekipa",
        "Plany na weekend",
        "Wywiadówka",
        "Wycieczki",
    ],
)
SHARE_TITLES: Words = (
    ["New message", "Send to", "Share with", "New chat", "Forward to"],
    ["Neue Nachricht", "Senden an", "Teilen mit", "Neuer Chat", "Weiterleiten an"],
    ["Nowa wiadomość", "Wyślij do", "Udostępnij", "Nowy czat", "Przekaż do"],
)
SHARE_SECTIONS: Words = (
    ["Frequently contacted", "Recent chats", "All contacts", "Suggested", "On this app", "Invite friends"],
    [
        "Häufig kontaktiert",
        "Letzte Chats",
        "Alle Kontakte",
        "Vorschläge",
        "In dieser App",
        "Freunde einladen",
    ],
    [
        "Częste kontakty",
        "Ostatnie czaty",
        "Wszystkie kontakty",
        "Sugerowane",
        "W aplikacji",
        "Zaproś znajomych",
    ],
)
SHARE_ACTIONS: Words = (
    [
        "New group",
        "New contact",
        "New channel",
        "Nearby devices",
        "Copy link",
        "Bluetooth",
        "Print",
        "Save to Files",
        "QR code",
    ],
    [
        "Neue Gruppe",
        "Neuer Kontakt",
        "Neuer Kanal",
        "Geräte in der Nähe",
        "Link kopieren",
        "Bluetooth",
        "Drucken",
        "In Dateien sichern",
        "QR-Code",
    ],
    [
        "Nowa grupa",
        "Nowy kontakt",
        "Nowy kanał",
        "Urządzenia w pobliżu",
        "Kopiuj link",
        "Bluetooth",
        "Drukuj",
        "Zapisz w plikach",
        "Kod QR",
    ],
)

TILES: Words = (
    [
        "Wi-Fi",
        "Bluetooth",
        "Flashlight",
        "Do not disturb",
        "Airplane mode",
        "Rotation",
        "Battery saver",
        "Hotspot",
        "Location",
        "Dark mode",
        "Screen record",
        "Silent",
    ],
    [
        "WLAN",
        "Bluetooth",
        "Taschenlampe",
        "Nicht stören",
        "Flugmodus",
        "Drehen",
        "Energiesparen",
        "Hotspot",
        "Standort",
        "Dunkelmodus",
        "Aufnahme",
        "Lautlos",
    ],
    [
        "Wi-Fi",
        "Bluetooth",
        "Latarka",
        "Nie przeszkadzać",
        "Tryb samolotowy",
        "Obracanie",
        "Oszczędzanie baterii",
        "Hotspot",
        "Lokalizacja",
        "Tryb ciemny",
        "Nagrywanie",
        "Cichy",
    ],
)
SYSTEM_NOTES: list[list[tuple[str, str, str]]] = [  # (app, title, body), all harmless
    [
        ("System", "Download complete", "report.pdf"),
        ("System", "USB connected", "Tap for more options"),
        ("Calendar", "Lunch", "In 10 minutes"),
        ("Clock", "Upcoming alarm", "Dismiss"),
        ("Updates", "Update available", "Restart to install"),
        ("Battery", "Battery low", "15% remaining"),
        ("Music", "Now playing", "Morning Mix"),
        ("Weather", "Rain expected", "Take an umbrella"),
    ],
    [
        ("System", "Download abgeschlossen", "report.pdf"),
        ("System", "USB verbunden", "Für Optionen tippen"),
        ("Kalender", "Mittagessen", "In 10 Minuten"),
        ("Uhr", "Nächster Wecker", "Verwerfen"),
        ("Updates", "Update verfügbar", "Neustart zum Installieren"),
        ("Akku", "Akku schwach", "Noch 15%"),
        ("Musik", "Aktueller Titel", "Morgenmix"),
        ("Wetter", "Regen erwartet", "Schirm einpacken"),
    ],
    [
        ("System", "Pobrano plik", "report.pdf"),
        ("System", "Połączono USB", "Dotknij, aby zobaczyć opcje"),
        ("Kalendarz", "Obiad", "Za 10 minut"),
        ("Zegar", "Nadchodzący alarm", "Odrzuć"),
        ("Aktualizacje", "Dostępna aktualizacja", "Uruchom ponownie"),
        ("Bateria", "Słaba bateria", "Pozostało 15%"),
        ("Muzyka", "Teraz odtwarzane", "Poranny miks"),
        ("Pogoda", "Możliwy deszcz", "Weź parasol"),
    ],
]
NOTE_ACTIONS: Words = (
    ["Reply", "Mark as read", "Dismiss", "Snooze", "Open", "Archive", "Call back"],
    ["Antworten", "Als gelesen", "Verwerfen", "Später", "Öffnen", "Archivieren", "Zurückrufen"],
    ["Odpowiedz", "Przeczytane", "Odrzuć", "Odłóż", "Otwórz", "Archiwizuj", "Oddzwoń"],
)

ROW_ROLES = ["Row", "Row", "ListItem", "Column", "Flex"]
LANGS = {"en": 0, "de": 1, "pl": 2}


def pick(g: Gen, words: Words) -> str:
    return g.r.choice(words[LANGS[g.lang]])


def some(g: Gen, words: Words, lo: int, hi: int) -> list[str]:
    pool = words[LANGS[g.lang]]
    return g.r.sample(pool, g.r.randint(lo, min(hi, len(pool))))


class Cast:
    """The personal strings one screen has shown, so a harmless slot can repeat one of them."""

    def __init__(self, g: Gen) -> None:
        self.g = g
        self.seen: list[str] = []

    def _keep(self, typ: str, value: str) -> tuple[str, str]:
        if typ in ("NAME", "ORG"):
            self.seen.append(value)
        return typ, value

    def name(self) -> tuple[str, str]:
        return self._keep("NAME", self.g.name())

    def given(self) -> tuple[str, str]:
        return self._keep("NAME", self.g.given())

    def org(self) -> tuple[str, str]:
        return self._keep("ORG", self.g.org())

    def sender(self, person: float = 0.7) -> tuple[str, str]:
        return self.name() if self.g.r.random() < person else self.org()

    def harmless(self, otherwise: Words | None = None) -> str:
        """Text for a folder, theme, tile or product slot: a personal string of this screen, a string built like
        one, or (when given) an ordinary label."""
        k = self.g.r.random()
        if self.seen and k < 0.35:
            return self.g.r.choice(self.seen)
        if otherwise is None or k < 0.55:
            return self.g.decoy()
        return pick(self.g, otherwise)


def handle(g: Gen) -> str:
    """A social handle made of a person's name."""
    first, last = g.given(), g.surname()
    sep = g.r.choice([".", "_", "", "-"])
    tail = str(g.r.randint(1, 99)) if g.r.random() < 0.3 else ""
    return g._pick(lambda: "@" + (first + sep + last).lower().replace(" ", "") + tail)


def buttons(g: Gen, s: Screen, labels: list[str], parent: int = 0, h: int = 56) -> None:
    """A bar of equal-width buttons."""
    if not labels:
        return
    w = 656 // len(labels)
    for i, label in enumerate(labels):
        s.add(
            g.r.choice(["Button", "Button", "Text"]),
            label,
            parent,
            flags=["clickable"],
            x=32 + i * w,
            w=w - 8,
            h=h,
            advance=False,
        )
    s.y += h + 8


def item(
    g: Gen,
    s: Screen,
    parent: int,
    title: Text | str,
    lines: list[Text | str],
    trailing: Text | str = "",
    avatar: str = "",
    role: str = "",
) -> int:
    """A list row: optional avatar, title, an optional top-right text, further lines below."""
    h = 56 + 40 * len(lines)
    row = s.row(parent, h=h, role=role or g.r.choice(ROW_ROLES))
    top = s.y
    x = 32
    if avatar:
        s.add("Text", avatar, row, x=24, w=80, h=80, advance=False)
        x = 128
    s.add("Text", title, row, x=x, w=540 - x, h=40, advance=False)
    if trailing:
        s.add("Text", trailing, row, x=548, w=148, h=28, advance=False)
    for line in lines:
        s.y += 40
        s.add("Text", line, row, x=x, w=688 - x, h=32, advance=False)
    s.y = top
    s.end_row(h)
    return row


def stamp(g: Gen) -> Text:
    """A row's time column: a clock time or date (labelled, as in gen.py) or a day word (harmless)."""
    k = g.r.random()
    if k < 0.45:
        return text(("DATE", g.time()))
    if k < 0.65:
        return text(("DATE", g.date()))
    return text(pick(g, DAYS))


def join(*lines: Text) -> Text:
    out = Text()
    for i, line in enumerate(lines):
        off = len(out.s) + (1 if i else 0)
        out.s += ("\n" if i else "") + line.s
        out.spans += [(a + off, b + off, t) for a, b, t in line.spans]
    return out


def prefixed(prefix: str, t: Text) -> Text:
    out = text(prefix + t.s)
    out.spans = [(a + len(prefix), b + len(prefix), typ) for a, b, typ in t.spans]
    return out


@template("mail_list")
def mail_list(g: Gen) -> Screen:
    s = Screen("train.mail")
    c = Cast(g)
    g.header(s, pick(g, MAIL_TITLES), back=g.r.random() < 0.3)
    s.add(
        "Search",
        "",
        flags=["clickable", "editable"],
        hint=pick(g, (["Search mail"], ["E-Mails suchen"], ["Szukaj w poczcie"])),
    )
    if g.r.random() < 0.7:
        buttons(g, s, some(g, MAIL_TABS, 2, 4), s.row(0, flags=(), h=56), 48)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(3, 7)):
        sender = c.sender(0.6)
        k = g.r.random()
        subject = (
            text(pick(g, SUBJECTS))
            if k < 0.65
            else text(pick(g, (["Re: Lunch with "], ["AW: Treffen mit "], ["Odp: Spotkanie z "])), c.given())
            if k < 0.85
            else text(pick(g, (["Invoice "], ["Rechnung "], ["Faktura "])), ("ID", g.code()))
        )
        lines: list[Text | str] = [subject]
        if g.r.random() < 0.7:
            lines.append(g.preview())
        if g.r.random() < 0.3:
            lines.append(g.r.choice(FILES) if g.r.random() < 0.6 else pick(g, LABELS))
        item(
            g,
            s,
            lst,
            text(sender),
            lines,
            stamp(g),
            avatar=g.initials(sender[1]) if g.r.random() < 0.5 else "",
        )
    folders = g.r.randint(0, 3)  # folders under the list, as a drawer shows them
    if folders:
        s.add("Text", pick(g, (["Folders", "Labels"], ["Ordner", "Labels"], ["Foldery", "Etykiety"])), h=32)
    for _ in range(folders):
        row = s.row(0, h=72)
        s.add("Text", c.harmless(LABELS), row, x=96, w=460, h=40, advance=False)
        s.add("Text", str(g.r.randint(1, 240)), row, x=580, w=100, h=32, advance=False)
        s.end_row(72)
    s.add(
        "Button",
        pick(
            g,
            (
                ["Compose", "New mail", "Write"],
                ["Verfassen", "Neue E-Mail", "Schreiben"],
                ["Utwórz", "Nowa wiadomość", "Napisz"],
            ),
        ),
        flags=["clickable"],
        x=480,
        w=208,
    )
    return s


@template("mail_message")
def mail_message(g: Gen) -> Screen:
    s = Screen("train.mail")
    c = Cast(g)
    g.header(s, pick(g, BACK_TITLES))
    s.add("Text", pick(g, SUBJECTS), h=56)
    sender = c.sender(0.75)  # drawn before the label chips, so a chip can repeat it
    if g.r.random() < 0.6:
        buttons(g, s, [c.harmless(LABELS) for _ in range(g.r.randint(1, 3))], h=40)
    head = s.row(0, h=140, role=g.r.choice(ROW_ROLES))
    s.add("Text", g.initials(sender[1]), head, x=32, w=80, h=80, advance=False)
    s.add("Text", text(sender), head, x=128, w=400, h=40, advance=False)
    s.add("Text", stamp(g), head, x=548, w=140, h=28, advance=False)
    s.y += 44
    if g.r.random() < 0.8:
        s.add("Text", text("<", ("EMAIL", g.email()), ">"), head, x=128, h=32)
    to = pick(g, (["to me", "To: ", "Cc: "], ["an mich", "An: ", "Kopie: "], ["do mnie", "Do: ", "DW: "]))
    if to.endswith(" "):
        rec = text(to, c.name()) if g.r.random() < 0.7 else text(to, ("EMAIL", g.email()))
        if g.r.random() < 0.3:
            rec.add(", ").add(c.given()[1], "NAME")
        s.add("Text", rec, head, x=128, h=32)
    else:
        s.add("Text", to, head, x=128, h=32)
    s.y += 24
    body = [text(pick(g, GREETINGS), c.given(), ",")]
    body += [g.message() for _ in range(g.r.randint(1, 3))]
    close = [text(pick(g, SIGNOFFS)), text(c.name())]
    if g.r.random() < 0.3:
        close.append(text(("PHONE", g.phone())))
    if g.r.random() < 0.25:
        close.append(text(c.org()))
    if g.r.random() < 0.5:
        s.add("Text", join(*body, *close), h=360)
    else:
        for line in body + close:
            s.add("Text", line, h=48)
    for _ in range(g.r.randint(0, 2)):
        item(
            g,
            s,
            0,
            g.r.choice(FILES),
            [f"{g.r.randint(12, 980)} KB"],
            pick(g, (["Open", "Save"], ["Öffnen", "Sichern"], ["Otwórz", "Zapisz"])),
        )
    buttons(g, s, some(g, MAIL_ACTIONS, 2, 3))
    return s


@template("mail_compose")
def mail_compose(g: Gen) -> Screen:
    s = Screen("train.mail")
    c = Cast(g)
    g.header(
        s,
        pick(
            g,
            (
                ["Compose", "New message", "Draft"],
                ["Neue E-Mail", "Verfassen", "Entwurf"],
                ["Nowa wiadomość", "Utwórz", "Szkic"],
            ),
        ),
    )
    to_lab = pick(g, (["To", "Recipients"], ["An", "Empfänger"], ["Do", "Adresaci"]))
    cc_lab = pick(g, (["Cc", "Bcc"], ["Kopie", "Blindkopie"], ["DW", "UDW"]))
    from_lab = pick(g, (["From"], ["Von"], ["Od"]))
    subject_lab = pick(g, (["Subject"], ["Betreff"], ["Temat"]))
    body_lab = pick(
        g,
        (
            ["Write your message", "Compose email"],
            ["Nachricht schreiben", "E-Mail verfassen"],
            ["Napisz wiadomość", "Treść"],
        ),
    )
    style = g.r.choice(["left", "above", "hint"])

    def fld(label: str, value: Text | str, role: str = "TextInput", h: int = 64) -> None:
        flags = ["clickable", "editable"]
        if style == "left":
            s.add("Text", label, w=160, h=32, advance=False)
            s.add(role, value, flags=flags, x=208, h=h)
            return
        if style == "above":
            s.add("Text", label, h=32)
        s.add(role, value, flags=flags, hint=label if style == "hint" else "", h=h)

    if g.r.random() < 0.4:
        fld(from_lab, text(("EMAIL", g.email())))
    typing = g.r.random() < 0.35
    if typing:  # a partly typed recipient with suggestions below
        first = c.given()
        fld(to_lab, text((first[0], first[1][: g.r.randint(2, max(2, len(first[1])))])))
        for _ in range(g.r.randint(2, 4)):
            who = c.name()
            item(g, s, 0, text(who), [text(("EMAIL", g.email()))], avatar=g.initials(who[1]))
    else:
        to = text(c.name()) if g.r.random() < 0.6 else text(("EMAIL", g.email()))
        if g.r.random() < 0.3:
            to.add(", ").add(c.name()[1], "NAME")
        fld(to_lab, to if g.r.random() < 0.85 else "")
        if g.r.random() < 0.35:
            fld(cc_lab, text(c.name()) if g.r.random() < 0.7 else "")
    subject = text(pick(g, SUBJECTS) if g.r.random() < 0.7 else pick(g, LABELS))
    fld(subject_lab, subject if g.r.random() < 0.8 else "")
    body: Text | str = ""
    if g.r.random() < 0.75:
        body = join(
            text(pick(g, GREETINGS), c.given(), ","), g.message(), text(pick(g, SIGNOFFS)), text(c.given())
        )
    fld(body_lab, body, "TextArea", 320)
    if g.r.random() < 0.4:
        item(
            g,
            s,
            0,
            g.r.choice(FILES),
            [f"{g.r.randint(12, 980)} KB"],
            pick(g, (["Remove"], ["Entfernen"], ["Usuń"])),
        )
    buttons(
        g,
        s,
        some(
            g,
            (
                [
                    "Attach file",
                    "Insert link",
                    "Formatting",
                    "Discard",
                    "Save draft",
                    "Schedule send",
                    "Signature",
                    "Priority",
                ],
                [
                    "Datei anhängen",
                    "Link einfügen",
                    "Format",
                    "Verwerfen",
                    "Entwurf speichern",
                    "Später senden",
                    "Signatur",
                    "Priorität",
                ],
                [
                    "Załącz plik",
                    "Wstaw link",
                    "Formatowanie",
                    "Odrzuć",
                    "Zapisz szkic",
                    "Wyślij później",
                    "Podpis",
                    "Priorytet",
                ],
            ),
            2,
            4,
        ),
    )
    s.add("Button", pick(g, (["Send"], ["Senden"], ["Wyślij"])), flags=["clickable"], x=520, w=168)
    return s


@template("social_feed")
def social_feed(g: Gen) -> Screen:
    s = Screen("train.social")
    c = Cast(g)
    g.header(
        s,
        pick(
            g,
            (
                ["Home", "Feed", "Timeline"],
                ["Startseite", "Neuigkeiten", "Feed"],
                ["Główna", "Aktualności", "Tablica"],
            ),
        ),
        back=False,
    )
    buttons(g, s, some(g, SOCIAL_TABS, 2, 4), s.row(0, flags=(), h=56), 48)
    if g.r.random() < 0.5:
        s.add(
            "TextInput",
            "",
            flags=["clickable", "editable"],
            hint=pick(
                g,
                (
                    ["What's on your mind?", "Share an update"],
                    ["Was gibt's Neues?", "Beitrag teilen"],
                    ["Co słychać?", "Napisz post"],
                ),
            ),
            h=64,
        )
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(2, 4)):
        if g.r.random() < 0.3:  # a promoted card
            s.add("Text", pick(g, AD_SECTIONS), lst, h=32)
            card = s.add("Column", "", lst, flags=["clickable"], h=0, advance=False)
            s.add("Image", "", card, h=160)
            s.add("Text", c.harmless(PRODUCTS), card, h=40)
            s.add(
                "Text",
                pick(
                    g,
                    (
                        ["Shop now", "Learn more", "Join group"],
                        ["Jetzt kaufen", "Mehr erfahren", "Gruppe beitreten"],
                        ["Kup teraz", "Dowiedz się więcej", "Dołącz"],
                    ),
                ),
                card,
                h=32,
            )
            continue
        post = s.add("Column", "", lst, flags=["clickable"], h=0, advance=False)
        author = c.sender(0.85)
        s.add("Text", g.initials(author[1]), post, w=72, h=72, advance=False)
        s.add("Text", text(author), post, x=120, w=420, h=36, advance=False)
        s.add(
            "Text",
            f"{g.r.randint(1, 23)}{g.r.choice(['h', 'm', 'd'])}",
            post,
            x=560,
            w=120,
            h=28,
            advance=False,
        )
        s.y += 40
        if g.r.random() < 0.5:
            s.add("Text", text(("NAME", handle(g))), post, x=120, h=28)
        else:
            s.add(
                "Text",
                pick(
                    g,
                    (
                        ["Public", "Friends", "Edited", "Promoted"],
                        ["Öffentlich", "Freunde", "Bearbeitet", "Anzeige"],
                        ["Publiczne", "Znajomi", "Edytowano", "Promowane"],
                    ),
                ),
                post,
                x=120,
                h=28,
            )
        s.y += 12
        body = g.message()
        if g.r.random() < 0.35:
            body.add(" " + g.r.choice(HASHTAGS))
        s.add("Text", body, post, h=96)
        if g.r.random() < 0.3:
            s.add(
                "Text",
                text(
                    pick(g, (["Liked by "], ["Gefällt "], ["Lubi to "])),
                    c.given(),
                    pick(g, ([" and others"], [" und weiteren"], [" i inni"])),
                ),
                post,
                h=28,
            )
        buttons(g, s, some(g, REACTIONS, 2, 4), post, 44)
    if g.r.random() < 0.4:
        s.add("Text", pick(g, TOPIC_SECTIONS), h=32)
        for _ in range(g.r.randint(2, 4)):
            item(
                g,
                s,
                0,
                g.r.choice(HASHTAGS) if g.r.random() < 0.4 else c.harmless(PRODUCTS),
                [
                    pick(
                        g,
                        (
                            ["Trending", "Popular", "Topic"],
                            ["Im Trend", "Beliebt", "Thema"],
                            ["Na czasie", "Popularne", "Temat"],
                        ),
                    )
                ],
            )
    buttons(
        g,
        s,
        some(
            g,
            (
                ["Home", "Search", "Create", "Inbox", "Profile"],
                ["Start", "Suche", "Erstellen", "Postfach", "Profil"],
                ["Start", "Szukaj", "Utwórz", "Skrzynka", "Profil"],
            ),
            3,
            5,
        ),
        h=72,
    )
    return s


@template("social_profile")
def social_profile(g: Gen) -> Screen:
    s = Screen("train.social")
    c = Cast(g)
    who = c.name()
    g.header(s, text(who) if g.r.random() < 0.6 else text(pick(g, (["Profile"], ["Profil"], ["Profil"]))))
    s.add("Image", "", h=160)
    s.add("Text", g.initials(who[1]), w=120, h=120)
    s.add("Text", text(who), h=48)
    if g.r.random() < 0.8:
        s.add("Text", text(("NAME", handle(g))), h=32)
    if g.r.random() < 0.6:
        s.add("Text", pick(g, BIOS) if g.r.random() < 0.7 else g.message(), h=64)
    if g.r.random() < 0.4:
        s.add("Text", text(pick(g, (["Works at "], ["Arbeitet bei "], ["Pracuje w "])), c.org()), h=32)
    if g.r.random() < 0.4:
        s.add(
            "Text", text(pick(g, (["Lives in "], ["Wohnt in "], ["Mieszka w "])), g.r.choice(L.CITIES)), h=32
        )
    if g.r.random() < 0.3:
        s.add("Text", text(pick(g, (["Joined "], ["Dabei seit "], ["Dołączono "])), ("DATE", g.date())), h=32)
    if g.r.random() < 0.3:
        s.add("Text", text(("EMAIL", g.email())), h=32)
    stats = pick(
        g,
        (
            ["followers", "following", "posts"],
            ["Follower", "Folge ich", "Beiträge"],
            ["obserwujących", "obserwowanych", "postów"],
        ),
    )
    s.add("Text", f"{g.r.randint(2, 9000):,} {stats}", h=32)
    if g.r.random() < 0.5:
        s.add(
            "Text",
            text(
                pick(g, (["Followed by "], ["Gefolgt von "], ["Obserwowany przez "])),
                c.given(),
                ", ",
                c.given(),
            ),
            h=32,
        )
    buttons(
        g,
        s,
        some(
            g,
            (
                ["Follow", "Message", "Add friend", "Edit profile", "Share profile", "Block"],
                ["Folgen", "Nachricht", "Anfragen", "Profil bearbeiten", "Profil teilen", "Blockieren"],
                ["Obserwuj", "Wiadomość", "Zaproś", "Edytuj profil", "Udostępnij", "Zablokuj"],
            ),
            2,
            3,
        ),
    )
    buttons(g, s, some(g, PROFILE_TABS, 3, 4), s.row(0, flags=(), h=56), 48)
    if g.r.random() < 0.5:  # collections the person made: their names are not private
        s.add(
            "Text",
            pick(
                g,
                (
                    ["Collections", "Playlists", "Albums"],
                    ["Sammlungen", "Playlists", "Alben"],
                    ["Kolekcje", "Playlisty", "Albumy"],
                ),
            ),
            h=32,
        )
        for _ in range(g.r.randint(2, 4)):
            item(
                g,
                s,
                0,
                c.harmless(LABELS),
                [f"{g.r.randint(2, 90)} " + pick(g, (["items"], ["Elemente"], ["elementów"]))],
            )
    else:
        for _ in range(g.r.randint(1, 3)):
            s.add("Text", g.message(), flags=["clickable"], h=96)
    return s


@template("call_history")
def call_history(g: Gen) -> Screen:
    s = Screen("train.dialer")
    c = Cast(g)
    g.header(s, pick(g, CALL_TITLES), back=g.r.random() < 0.2)
    if g.r.random() < 0.7:
        buttons(g, s, some(g, CALL_FILTERS, 2, 5), s.row(0, flags=(), h=56), 48)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    layout = g.r.choice(["stacked", "stacked", "inline", "state_first"])
    for i in range(g.r.randint(3, 8)):
        if i == 0 or g.r.random() < 0.2:
            s.add("Text", pick(g, DAYS), lst, h=32)
        k = g.r.random()
        who = (
            text(c.name())
            if k < 0.5
            else text(("PHONE", g.phone()))
            if k < 0.75
            else text(g.rel())
            if k < 0.85
            else text(c.org())
            if k < 0.93
            else text(
                pick(
                    g,
                    (
                        ["Unknown", "Private number", "Voicemail"],
                        ["Unbekannt", "Unterdrückte Nummer", "Mailbox"],
                        ["Nieznany", "Numer prywatny", "Poczta głosowa"],
                    ),
                )
            )
        )
        state = pick(g, CALL_STATES)
        if g.r.random() < 0.3:
            state += f", {g.r.randint(1, 59)} " + g.r.choice(["min", "s"])
        elif g.r.random() < 0.2:
            state += f" ({g.r.randint(2, 6)})"
        if layout == "inline":
            row = s.row(lst, h=88)
            s.add("Text", who, row, x=32, w=300, h=40, advance=False)
            s.add("Text", state, row, x=340, w=200, h=32, advance=False)
            s.add("Text", stamp(g), row, x=548, w=140, h=32, advance=False)
            s.end_row(88)
        elif layout == "state_first":
            item(g, s, lst, state, [who], stamp(g))
        else:
            lines: list[Text | str] = [state]
            if g.r.random() < 0.4:
                lines.append(pick(g, PHONE_KINDS))
            item(g, s, lst, who, lines, stamp(g))
    buttons(
        g,
        s,
        some(
            g,
            (
                ["Keypad", "Recents", "Contacts", "Favourites", "Voicemail"],
                ["Tastenfeld", "Anrufliste", "Kontakte", "Favoriten", "Mailbox"],
                ["Klawiatura", "Ostatnie", "Kontakty", "Ulubione", "Poczta głosowa"],
            ),
            3,
            4,
        ),
        h=72,
    )
    return s


@template("call_detail")
def call_detail(g: Gen) -> Screen:
    s = Screen("train.dialer")
    c = Cast(g)
    g.header(
        s,
        pick(
            g,
            (["Call details", "Details"], ["Anrufdetails", "Details"], ["Szczegóły połączenia", "Szczegóły"]),
        ),
    )
    known = g.r.random() < 0.75
    if known:
        who = c.name()
        s.add("Text", g.initials(who[1]), w=120, h=120)
        s.add("Text", text(who), h=48)
    num = ("PHONE", g.phone())
    row = s.row(0, h=96)
    s.add("Text", text(num), row, w=440, h=40, advance=False)
    s.add("Text", pick(g, PHONE_KINDS), row, x=500, w=180, h=32, advance=False)
    s.end_row(96)
    if not known and g.r.random() < 0.6:
        s.add(
            "Text",
            pick(
                g,
                (
                    ["Not in your contacts", "Possible spam", "Unknown caller"],
                    ["Nicht in Kontakten", "Spamverdacht", "Unbekannter Anrufer"],
                    ["Spoza kontaktów", "Możliwy spam", "Nieznany dzwoniący"],
                ),
            ),
            h=32,
        )
    buttons(g, s, some(g, CALL_ACTIONS, 2, 3))
    s.add(
        "Text",
        pick(
            g,
            (
                ["History", "Recent activity"],
                ["Verlauf", "Letzte Aktivität"],
                ["Historia", "Ostatnia aktywność"],
            ),
        ),
        h=32,
    )
    for _ in range(g.r.randint(2, 6)):
        dur = g.r.choice(
            [f"{g.r.randint(1, 59)} min", f"{g.r.randint(1, 59)} s", "0:" + str(g.r.randint(10, 59))]
        )
        item(g, s, 0, pick(g, CALL_STATES), [dur] if g.r.random() < 0.7 else [], stamp(g))
    if g.r.random() < 0.5:
        s.add("Text", pick(g, (["Ringtone"], ["Klingelton"], ["Dzwonek"])), h=32)
        s.add(
            "Text",
            c.harmless(
                (
                    ["Morning Breeze", "Classic Bell"],
                    ["Morgenwind", "Klassische Glocke"],
                    ["Poranna bryza", "Klasyczny dzwonek"],
                )
            ),
            flags=["clickable"],
            h=40,
        )
    for b in some(g, CALL_ACTIONS, 1, 3):
        s.add("Button", b, flags=["clickable"])
    return s


@template("chat_overview")
def chat_overview(g: Gen) -> Screen:
    s = Screen("train.messaging")
    c = Cast(g)
    g.header(
        s,
        pick(
            g,
            (
                ["Messages", "Chats", "Direct messages"],
                ["Nachrichten", "Chats", "Direktnachrichten"],
                ["Wiadomości", "Czaty", "Prywatne"],
            ),
        ),
        back=False,
    )
    s.add("Search", "", flags=["clickable", "editable"], hint=pick(g, (["Search"], ["Suchen"], ["Szukaj"])))
    buttons(g, s, some(g, CHAT_TABS, 2, 4), s.row(0, flags=(), h=56), 48)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(3, 8)):
        k = g.r.random()
        group = False
        if k < 0.5:
            who = text(c.name())
        elif k < 0.62:
            who = text(("PHONE", g.phone()))
        elif k < 0.7:
            who = text(g.rel())
        elif k < 0.78:
            who = text(c.org())
        else:
            group = True
            who = text(pick(g, GROUPS))
        m = g.r.random()
        you = pick(g, (["You: "], ["Du: "], ["Ty: "]))
        if m < 0.4:
            preview = g.preview()
        elif m < 0.65:
            preview = text(pick(g, CHAT_STATES))
        elif m < 0.75:
            preview = text(you, pick(g, CHAT_STATES))
        elif group:
            preview = text(c.given(), ": ", pick(g, CHAT_STATES))
        else:
            preview = prefixed(you, g.message())
        row = item(
            g, s, lst, who, [preview], stamp(g), avatar=g.initials(who.s) if g.r.random() < 0.5 else ""
        )
        if g.r.random() < 0.3:
            s.add(
                "Text",
                g.r.choice([str(g.r.randint(1, 99)), "99+", "✓✓", "•"]),
                row,
                x=640,
                w=48,
                h=28,
                advance=False,
            )
    s.add(
        "Button",
        pick(
            g, (["Start chat", "New chat"], ["Chat starten", "Neuer Chat"], ["Rozpocznij czat", "Nowy czat"])
        ),
        flags=["clickable"],
        x=460,
        w=228,
    )
    return s


@template("recipient_picker")
def recipient_picker(g: Gen) -> Screen:
    s = Screen("train.messaging")
    c = Cast(g)
    g.header(s, pick(g, SHARE_TITLES))
    typed = g.r.random() < 0.3
    s.add(
        "TextInput",
        text(c.given()) if typed else "",
        flags=["clickable", "editable", "focused"],
        hint=pick(
            g,
            (
                ["Name or number", "Search people"],
                ["Name oder Nummer", "Personen suchen"],
                ["Nazwa lub numer", "Szukaj osób"],
            ),
        ),
        h=64,
    )
    if g.r.random() < 0.35:
        row = s.row(0, flags=(), h=48)
        for i in range(g.r.randint(1, 3)):  # chips of the people already chosen
            s.add(
                "Button",
                text(c.given()),
                row,
                flags=["clickable"],
                x=32 + i * 220,
                w=200,
                h=48,
                advance=False,
            )
        s.y += 56
    for b in some(g, SHARE_ACTIONS, 1, 3):
        s.add(g.r.choice(["Button", "Text"]), b, flags=["clickable"], h=64)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for sec in some(g, SHARE_SECTIONS, 1, 3):
        s.add("Text", sec, lst, h=32)
        for _ in range(g.r.randint(1, 4)):
            who = c.name() if g.r.random() < 0.8 else c.given()
            k = g.r.random()
            sub = (
                text(("PHONE", g.phone()))
                if k < 0.3
                else text(("EMAIL", g.email()))
                if k < 0.45
                else text(("NAME", handle(g)))
                if k < 0.55
                else text(
                    pick(
                        g,
                        (
                            ["Available", "Busy", "At work", "Online", "Last seen recently", "Invite"],
                            [
                                "Verfügbar",
                                "Beschäftigt",
                                "Bei der Arbeit",
                                "Online",
                                "Zuletzt kürzlich online",
                                "Einladen",
                            ],
                            ["Dostępny", "Zajęty", "W pracy", "Online", "Ostatnio niedawno", "Zaproś"],
                        ),
                    )
                )
            )
            row = item(g, s, lst, text(who), [sub], avatar=g.initials(who[1]) if g.r.random() < 0.6 else "")
            if g.r.random() < 0.3:
                s.add("Checkbox", "", row, flags=["clickable", "checkable"], x=620, w=56, h=56, advance=False)
    if g.r.random() < 0.5:  # sticker packs or themes offered under the list
        s.add(
            "Text",
            pick(
                g,
                (
                    ["Sticker packs", "Chat themes"],
                    ["Sticker-Pakete", "Chat-Designs"],
                    ["Pakiety naklejek", "Motywy czatu"],
                ),
            ),
            h=32,
        )
        for _ in range(g.r.randint(1, 3)):
            item(
                g,
                s,
                0,
                c.harmless(PRODUCTS),
                [
                    pick(
                        g,
                        (
                            ["Free", "New", "Animated"],
                            ["Kostenlos", "Neu", "Animiert"],
                            ["Darmowe", "Nowe", "Animowane"],
                        ),
                    )
                ],
                pick(g, (["Get", "Apply"], ["Laden", "Anwenden"], ["Pobierz", "Użyj"])),
            )
    s.add(
        "Button",
        pick(g, (["Next", "Send", "Done"], ["Weiter", "Senden", "Fertig"], ["Dalej", "Wyślij", "Gotowe"])),
        flags=["clickable"],
        x=520,
        w=168,
    )
    return s


@template("notification_shade")
def notification_shade(g: Gen) -> Screen:
    s = Screen("train.systemui")
    c = Cast(g)
    s.add("Text", g.time(), w=200, h=48, advance=False)  # the phone's clock and today's date
    s.add("Text", g.date(), x=480, w=208, h=48)
    if g.r.random() < 0.65:
        tiles = some(g, TILES, 4, 8)
        grid = s.add("Grid", "", h=0, advance=False)
        for i, tile in enumerate(tiles):
            s.add(
                "Button",
                tile,
                grid,
                flags=["clickable"],
                x=32 + (i % 4) * 166,
                w=158,
                h=96,
                advance=(i % 4 == 3 or i == len(tiles) - 1),
            )
    s.add(
        "Text",
        pick(
            g,
            (
                ["Notifications", "New", "Silent", "Conversations"],
                ["Benachrichtigungen", "Neu", "Lautlos", "Unterhaltungen"],
                ["Powiadomienia", "Nowe", "Wyciszone", "Rozmowy"],
            ),
        ),
        h=32,
    )
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    system = SYSTEM_NOTES[LANGS[g.lang]]
    personal_apps = (
        ["Messages", "Mail", "Phone", "Social", "Bank"],
        ["Nachrichten", "E-Mail", "Telefon", "Social", "Bank"],
        ["Wiadomości", "Poczta", "Telefon", "Społeczność", "Bank"],
    )
    for _ in range(g.r.randint(3, 6)):
        k = g.r.random()
        if k < 0.45:
            app, title, body = g.r.choice(system)
            if app == system[6][0] and g.r.random() < 0.6:
                body = c.harmless()  # a track name
        else:
            app = pick(g, personal_apps)
            m = g.r.random()
            if m < 0.4:
                title, body = text(c.sender(0.8)), g.preview()
            elif m < 0.6:
                title, body = (
                    text(pick(g, CALL_STATES)),
                    text(c.name()) if g.r.random() < 0.7 else text(("PHONE", g.phone())),
                )
            elif m < 0.75:
                title = text(
                    c.name(),
                    pick(
                        g,
                        (
                            [" started following you", " liked your photo"],
                            [" folgt dir jetzt", " gefällt dein Foto"],
                            [" obserwuje cię", " lubi twoje zdjęcie"],
                        ),
                    ),
                )
                body = text(pick(g, DAYS))
            elif m < 0.88:
                title = text(pick(g, (["Payment received"], ["Zahlung erhalten"], ["Otrzymano płatność"])))
                body = text(("AMOUNT", g.amount()), pick(g, ([" from "], [" von "], [" od "])), c.name())
            else:
                title = text(pick(g, (["New email"], ["Neue E-Mail"], ["Nowy e-mail"])))
                body = text(c.name(), ": ", pick(g, SUBJECTS))
        row = s.add("Column", "", lst, flags=["clickable"], h=0, advance=False)
        s.add("Text", app, row, w=300, h=28, advance=False)
        s.add("Text", f"{g.r.randint(1, 59)} min", row, x=560, w=128, h=28)
        s.add("Text", title, row, h=36)
        s.add("Text", body, row, h=36)
        if g.r.random() < 0.35:
            buttons(g, s, some(g, NOTE_ACTIONS, 1, 3), row, 40)
    s.add(
        "Button",
        pick(g, (["Clear all", "Manage"], ["Alle löschen", "Verwalten"], ["Wyczyść", "Zarządzaj"])),
        flags=["clickable"],
    )
    return s
