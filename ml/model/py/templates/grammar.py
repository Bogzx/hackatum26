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

from templates import chrome as C
from templates import template

FAMILY = "grammar"
HEIGHT = 1440
APP = "train.grammar"

# ---- word pools (harmless unless a slot says otherwise) -----------------------------------------------------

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
    "shop": [("nameish", 2), ("product", 4), ("decoy", 3), ("prose", 1), ("given", 1), ("amount", 2), ("status", 2), ("category", 2), ("homograph", 2),
             ("number", 2), ("org", 1), ("idcode", 1), ("address", 1), ("name", 1)],
    "media": [("nameish", 3), ("decoy", 4), ("homograph", 4), ("prose", 1), ("given", 1), ("number", 2), ("category", 2), ("app", 1), ("chrome", 1),
              ("with_name", 1), ("weekday", 1), ("name", 1)],
    "event": [("nameish", 1), ("activity", 4), ("with_name", 2), ("given", 2), ("time", 2), ("date", 2), ("address", 1), ("city", 1),
              ("place", 2), ("sensitive", 1), ("status", 1), ("name", 1), ("weekday", 1), ("homograph", 1)],
    "setting": [("nameish", 2), ("chrome", 4), ("status", 3), ("prose", 1), ("given", 1), ("number", 2), ("homograph", 2), ("city", 1), ("app", 2),
                ("weekday", 1), ("with_name", 1), ("name", 1), ("decoy", 1)],
    "file": [("nameish", 1), ("file", 4), ("with_name", 1), ("given", 1), ("date", 2), ("number", 2), ("decoy", 2), ("category", 1),
             ("homograph", 1), ("name", 1), ("app", 1)],
    "place": [("nameish", 1), ("place", 3), ("org", 2), ("given", 1), ("prose", 1), ("address", 2), ("city", 2), ("status", 2), ("number", 1),
              ("homograph", 2), ("category", 1), ("decoy", 1)],
    "account": [("nameish", 1), ("name", 2), ("given", 2), ("email", 2), ("prose", 1), ("phone", 1), ("idcode", 1), ("status", 2), ("homograph", 2),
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
        self.nameish_label = ""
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

    def menu(self) -> str:
        return self.g.chrome() if self.r.random() < 0.5 else C.pick(self.g, "menu")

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
            return text(r.choice(["", "-", "+"]), ("AMOUNT", g.amount()))
        if m == "message":
            return g.preview()
        if m == "prose":
            return text(self.L(LINES))
        if m == "chrome":
            return text(self.menu())
        if m == "status":
            return text(C.pick(g, "status"))
        if m == "category":
            return text(C.pick(g, "category"))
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
            return text(C.pick(g, "product" if r.random() < 0.7 else "product_category"))
        if m == "place":
            return text(C.pick(g, "place_category"))
        if m == "activity":
            return text(C.pick(g, "activity"))
        if m == "weekday":
            return text(C.pick(g, "time"))
        if m == "nameish":  # "Gold" plan, "Rose" colour, "Leo" star sign: its own label, kept for field()
            self.nameish_label, w = C.nameish(g)
            return text(w)
        if m == "file":
            k = r.random()
            if k < 0.4:
                return text(r.choice(["IMG_", "Scan_", "VID_", "Screenshot_", "Doc_"]) + str(r.randint(100, 99999))
                            + r.choice(FILE_EXT))
            if k < 0.7:
                return text(self.r.choice(C.CATEGORY["en"] + C.PRODUCT["en"]).replace(" ", "_") + r.choice(FILE_EXT))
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
            # Keep a short given name (Jo) distinct from unlabelled avatar initials (JO).
            if len(t.s) <= 2 and t.spans == [(0, len(t.s), "NAME")]:
                return t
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
        lab = self.nameish_label if m == "nameish" else self.label(m)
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
            return text(C.pick(self.g, "header") if self.r.random() < 0.5 else self.menu())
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
                kids.append(leaf("Button", self.menu(), ["clickable"], h=48, w=120))
        return box(r.choice(["Row", "Navigation", "Flex"]), kids, "row", pad=16, gap=12)

    def bottom_bar(self) -> N:
        r = self.r
        items = [leaf(r.choice(["Button", "TabItem"]), self.menu(), ["clickable"], h=72)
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
        kids.append(box("Row", [leaf("Button", self.menu(), ["clickable"], h=56) for _ in range(2)], "row"))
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


# ---- v2: stock OpenHarmony layouts ----------------------------------------------------------------------------
# Screens shaped like the stock apps' dumps: Navigation > NavDestination > TitleBar (its text is the title) and a
# content List of ListItemGroups of clickable Rows, the status bar (WindowScene, clock "14, :, 00", battery) after
# the app, tab bars of Columns that carry their label, and the soft keyboard. Rows come in the stock kinds: title +
# summary, switch, chevron with a value on the right, labelled value, and records (a contact, a paired device, a
# saved network). The chrome is the stock apps' own (`chrome.STOCK`, with the real strings in `chrome.REAL`); the
# personal values sit where the stock apps put them (an account card, a device name, a contact row, a contact's
# page title), and the same name word shows up harmless in a ringtone, theme or plan slot on the same screen.

DEVICE_FRAMES = {"en": ["{}'s phone", "{}'s Oniro", "{}'s tablet", "{}'s headphones", "{}'s watch", "{}'s laptop",
                        "{}'s car", "{}'s speaker"],
                 "de": ["Handy von {}", "Tablet von {}", "Kopfhörer von {}", "Laptop von {}", "Auto von {}"],
                 "pl": ["Telefon – {}", "Tablet – {}", "Słuchawki – {}", "Laptop – {}", "Samochód – {}"]}
NETWORK_FRAMES = {"en": ["{} Home", "{}-WLAN", "{}'s Hotspot", "{}_5G", "{} Family"],
                  "de": ["{} Zuhause", "WLAN-{}", "Hotspot von {}", "{}_5G", "Familie {}"],
                  "pl": ["Dom {}", "WLAN-{}", "Hotspot – {}", "{}_5G", "Rodzina {}"]}
GENERIC_NETWORKS = ["Home-5G", "Office", "Guest", "Cafe Free WiFi", "Oniro-Test", "Library WLAN", "Train WiFi",
                    "Hotel Guest", "Lab Network", "Airport Free WiFi", "Meeting Room", "Printer-Direct", "IoT",
                    "Garden", "Kitchen AP", "Upstairs", "Gast", "Büro", "Biuro", "Dom-5G"]
GENERIC_DEVICES = {"en": ["Headphones", "Car kit", "Speaker", "Smart watch", "Keyboard", "Mouse", "Fitness band",
                          "Earbuds", "TV", "Laptop", "Tablet", "Soundbar", "Game controller"],
                   "de": ["Kopfhörer", "Freisprecheinrichtung", "Lautsprecher", "Smartwatch", "Tastatur", "Maus",
                          "Fernseher", "Laptop", "Tablet"],
                   "pl": ["Słuchawki", "Zestaw samochodowy", "Głośnik", "Zegarek", "Klawiatura", "Mysz",
                          "Telewizor", "Laptop", "Tablet"]}
PERSONAL_LABELS = {  # stock row titles whose value is the owner's or a contact's data
    "name": {"en": ["Name", "Owner", "Emergency contact", "Account", "Signed in as", "Nickname", "My card"],
             "de": ["Name", "Inhaber", "Notfallkontakt", "Konto", "Angemeldet als", "Meine Karte"],
             "pl": ["Imię i nazwisko", "Właściciel", "Kontakt alarmowy", "Konto", "Zalogowano jako", "Moja wizytówka"]},
    "phone": {"en": ["Phone number", "Mobile", "My number", "SIM 1", "Work"], "de": ["Telefonnummer", "Mobil",
                                                                                 "Meine Nummer", "SIM 1"],
              "pl": ["Numer telefonu", "Komórka", "Mój numer", "SIM 1"]},
    "email": {"en": ["Email", "Account email", "Work email"], "de": ["E-Mail", "Konto-E-Mail"],
              "pl": ["E-mail", "E-mail konta"]},
    "address": {"en": ["Address", "Home", "Home address"], "de": ["Adresse", "Privatadresse"],
                "pl": ["Adres", "Adres domowy"]},
    "org": {"en": ["Company", "Work"], "de": ["Firma", "Arbeit"], "pl": ["Firma", "Praca"]},
    "date": {"en": ["Birthday", "Anniversary"], "de": ["Geburtstag", "Jahrestag"], "pl": ["Urodziny", "Rocznica"]},
    "device": {"en": ["Device name", "Bluetooth name", "Hotspot name"], "de": ["Gerätename", "Bluetooth-Name"],
               "pl": ["Nazwa urządzenia", "Nazwa Bluetooth"]},
}
ACCOUNT_SUB = {"en": ["Account, cloud & more", "Account & security", "Sign-in, payments & more"],
               "de": ["Konto, Cloud & mehr", "Konto & Sicherheit"],
               "pl": ["Konto, chmura i więcej", "Konto i bezpieczeństwo"]}
PHONE_KIND = {"en": ["Mobile", "Work", "Home", "Other"], "de": ["Mobil", "Arbeit", "Privat", "Andere"],
              "pl": ["Komórka", "Praca", "Dom", "Inne"]}
PHONE_WHERE = {"en": ["Unknown", "Germany", "Poland", "United Kingdom", "Netherlands"],
               "de": ["Unbekannt", "Deutschland", "Polen", "Österreich"], "pl": ["Nieznany", "Polska", "Niemcy"]}
CALL_KIND = {"en": ["Outgoing", "Incoming", "Missed"], "de": ["Ausgehend", "Eingehend", "Verpasst"],
             "pl": ["Wychodzące", "Przychodzące", "Nieodebrane"]}
DIALOG_PERSONAL = {  # a confirm dialog about one contact: the frame is chrome, the name is the value
    "en": ["Delete {}?", "Call {}?", "Block {}?", "Share {}'s contact?", "Remove {} from favorites?", "Send to {}?"],
    "de": ["{} löschen?", "{} anrufen?", "{} blockieren?", "{} aus Favoriten entfernen?", "An {} senden?"],
    "pl": ["Usunąć {}?", "Zadzwonić: {}?", "Zablokować {}?", "Usunąć {} z ulubionych?", "Wysłać do: {}?"]}
PERMISSION = {"en": ("Allow {} to access your {}?", ["contacts", "photos and videos", "location", "camera",
                                                     "microphone", "files", "calendar", "call logs"]),
              "de": ("{} Zugriff auf {} erlauben?", ["deine Kontakte", "Fotos und Videos", "deinen Standort",
                                                     "die Kamera", "das Mikrofon", "deine Dateien"]),
              "pl": ("Zezwolić aplikacji {} na dostęp do: {}?", ["kontakty", "zdjęcia i filmy", "lokalizacja",
                                                                 "aparat", "mikrofon", "pliki"])}
SIZE_UNITS = ["KB", "MB"]
STORE_BUTTONS = {"en": ["Get", "Update", "Open", "Installed"],
                 "de": ["Laden", "Aktualisieren", "Öffnen", "Installiert"],
                 "pl": ["Pobierz", "Aktualizuj", "Otwórz", "Zainstalowano"]}
PEOPLE_TITLES = {"en": ["Contacts", "Phone", "Favorites", "Call log", "Groups", "Recent"],
                 "de": ["Kontakte", "Telefon", "Favoriten", "Anrufliste", "Gruppen"],
                 "pl": ["Kontakty", "Telefon", "Ulubione", "Rejestr połączeń", "Grupy"]}
KEY_ROWS = {"en": ["qwertyuiop", "asdfghjkl", "zxcvbnm"], "de": ["qwertzuiopü", "asdfghjklöä", "yxcvbnm"],
            "pl": ["qwertyuiop", "asdfghjkl", "zxcvbnm"]}
KEY_ALTS = ["1234567890", "~!@#%'&*?", "(-_/;:)"]


def titled(role: str, t: Text, kids: list[N], lay: str = "col", flags=(), pad: int = 0, gap: int = 8) -> N:
    """A container that carries its label as text (TitleBar, a tab's Column), as the stock dumps show."""
    n = box(role, kids, lay, flags=flags, pad=pad, gap=gap)
    n.t = t
    return n


class Stock(Grammar):
    """Stock-style rows and pages on top of the grammar's meanings (labels by slot meaning, as everywhere)."""

    def st(self, kind: str) -> str:
        return C.stock(self.g, kind)

    # ---- rows -------------------------------------------------------------------------------------------------
    def row(self, title: Text, summary: Text | None = None, value: Text | None = None, trail: str = "",
            icon: bool | None = None) -> N:
        r = self.r
        kids: list[N] = []
        if icon if icon is not None else r.random() < 0.3:
            kids.append(leaf("Image", "", h=48, w=48))
        t = leaf("Text", title, h=32)
        if summary is not None and summary.s:
            kids.append(box(r.choice(["Column", "Column", "Flex"]), [t, leaf("Text", summary, h=text_h(summary, 30))],
                            gap=2))
        else:
            kids.append(t)
        if value is not None and value.s:
            kids.append(leaf("Text", value, h=24, w=r.choice([160, 200, 240])))
        if trail == "toggle":
            kids.append(leaf("Toggle", "", ["clickable", "checkable"] + (["checked"] if r.random() < 0.5 else []),
                             h=40, w=72))
        elif trail == "radio":
            kids.append(leaf("Radio", "", ["clickable", "checkable"] + (["checked"] if r.random() < 0.3 else []),
                             h=40, w=40))
        elif trail == "chevron" or (trail == "" and r.random() < 0.5):
            kids.append(leaf(r.choice(["Image", "SymbolGlyph"]), "", h=24, w=24))
        elif trail == "button":
            kids.append(leaf("Button", self.st("button"), ["clickable"], h=40, w=140))
        elif trail == "store":
            kids.append(leaf("Button", self.r.choice(STORE_BUTTONS[self.lang]), ["clickable"], h=40, w=120))
        elif trail == "icon":  # call or message: an icon button with no text
            kids.append(leaf("Button", "", ["clickable"], h=40, w=40))
        return box("Row", kids, "row", flags=["clickable"], pad=r.choice([8, 12]), gap=12)

    def setting_row(self) -> N:
        """A harmless settings row: switch, chevron with its value, title + summary, or a name-like value."""
        r = self.r
        k = r.random()
        if k < 0.3:
            s = text(self.st("line")) if r.random() < 0.3 else None
            return self.row(text(self.st("row")), s, trail="toggle")
        if k < 0.6:
            return self.row(text(self.st("row")), value=text(self.st("value")), trail="chevron")
        if k < 0.75:  # "Ringtone" / "Chime", "Plan" / "Gold": a name-like word in a harmless slot
            if r.random() < 0.5:
                lab, w = C.nameish(self.g)
                v = text(w)
            else:
                lab, v = self.label("homograph"), text(self.homograph())
            return self.row(text(lab), *((None, v) if r.random() < 0.6 else (v, None)))
        if k < 0.9:
            return self.row(text(self.st("row")), text(self.st("value") if r.random() < 0.8 else self.st("line")))
        return self.row(text(self.st("row")), trail=r.choice(["chevron", "radio", ""]))

    def personal_row(self) -> N:
        """A labelled value of the owner or a contact: label as title and the value right or below, or the value
        as title and its label below ("+49 …" / "Mobile - Unknown"), as a contact's page shows it."""
        r = self.r
        m = r.choice(["name", "name", "phone", "phone", "email", "address", "org", "date", "device"])
        lab = text(self.L(PERSONAL_LABELS[m]))
        if m == "device":
            v = self.device(personal=True)
        else:
            v = self.framed_value(r.choice(["name", "given"]) if m == "name" else m)
        k = r.random()
        if m == "phone" and k < 0.5:
            sub = f"{self.L(PHONE_KIND)} - {self.L(PHONE_WHERE)}"
            return self.row(v, text(sub), trail=r.choice(["", "icon"]))
        if k < 0.45:
            return self.row(lab, value=v, trail="chevron")
        if k < 0.85:
            return self.row(lab, v)
        return self.row(v, lab)

    def person_row(self) -> N:
        """A contact or call-log row: the name (or an unknown number) as title, chrome or a value below."""
        r = self.r
        nm = self.value("name" if r.random() < 0.6 else "given")
        k = r.random()
        if k < 0.25:
            sub = text(("PHONE", self.g.phone()))
        elif k < 0.45:
            sub = text(f"{self.L(CALL_KIND)} · {r.randint(1, 59)} min")
        elif k < 0.6:
            sub = text(self.g.rel())
        elif k < 0.7:
            sub = text(("ORG", self.g.org()))
        elif k < 0.8:
            sub = text(self.L(PHONE_KIND))
        else:
            sub = None
        if r.random() < 0.15:  # an unsaved caller: the number is the title
            nm, sub = text(("PHONE", self.g.phone())), text(self.L(CALL_KIND))
        right = self.value("time") if r.random() < 0.25 else text(C.pick(self.g, "time")) if r.random() < 0.2 else None
        kids_icon = r.random() < 0.4
        row = self.row(nm, sub, right, trail=r.choice(["", "", "icon"]), icon=kids_icon)
        if not kids_icon and r.random() < 0.4:  # the avatar's initials
            ini = "".join(w[0] for w in nm.s.split()[:2] if w[:1].isalpha()).upper()
            if ini:
                row.kids.insert(0, leaf("Text", ini, h=48, w=48))
        return row

    def device(self, personal: bool) -> Text:
        if not personal:
            if self.r.random() < 0.4:
                return text(f"{self.r.choice(C.NAMEISH['model'])} {self.r.randint(2, 14)}")
            return text(self.L(GENERIC_DEVICES))
        self.framed = True
        nm = self.given()
        self.framed = False
        a, b = self.L(DEVICE_FRAMES).split("{}")
        return text(a, ("NAME", nm), b)

    def device_row(self) -> N:
        personal = self.r.random() < 0.45
        st = self.st("value") if self.r.random() < 0.3 else C.pick(self.g, "status")
        return self.row(self.device(personal), text(st) if self.r.random() < 0.7 else None, icon=True,
                        trail=self.r.choice(["", "chevron"]))

    def network_row(self) -> N:
        r = self.r
        if r.random() < 0.45:
            self.framed = True
            nm = self.given() if r.random() < 0.5 else self.g.surname()
            self.framed = False
            a, b = self.L(NETWORK_FRAMES).split("{}")
            ssid = text(a, ("NAME", nm), b)
        else:
            w = r.choice(GENERIC_NETWORKS)
            ssid = text(w if self.g.clean(w) else "Guest")
        sub = text(self.st("value")) if r.random() < 0.7 else None
        return self.row(ssid, sub, icon=True, trail=r.choice(["", "chevron"]))

    def app_row(self) -> N:
        r = self.r
        size = f"{r.randint(1, 999)}{'' if r.random() < 0.6 else '.' + str(r.randint(1, 9))} {r.choice(SIZE_UNITS)}"
        sub = text(f"{self.st('category')}  ·  {size}" if r.random() < 0.7 else size)
        row = self.row(text(self.st("app")), sub, icon=True, trail="store")
        if r.random() < 0.4:
            row.kids[1].kids.append(leaf("Text", self.st("app") if r.random() < 0.5 else self.st("category"), h=24))
        return row

    def group(self, maker, n: tuple[int, int] = (2, 5), header: bool | None = None) -> list[N]:
        rows = [maker() for _ in range(self.r.randint(*n))]
        out = [leaf("Text", text(self.st("section")), h=28)] if (header if header is not None
                                                               else self.r.random() < 0.5) else []
        return out + [box("ListItemGroup", rows, gap=2)]

    # ---- page parts --------------------------------------------------------------------------------------------
    def title_bar(self, title: Text, back: bool = True, actions: int | None = None) -> N:
        r = self.r
        kids = [leaf("BackButton", "", ["clickable"], h=40, w=40)] if back else []
        kids.append(leaf("Text", title, h=28))
        for _ in range(actions if actions is not None else r.choice([0, 0, 1, 2])):
            kids.append(leaf("Button", "", ["clickable"], h=40, w=40, hint=r.choice(["", self.st("button")])))
        return titled("TitleBar", title, kids, "row", pad=8, gap=8)

    def search(self, n_items: int | None = None) -> N:
        hint = self.st("hint")
        if n_items is not None and self.lang == "en" and self.r.random() < 0.5:
            hint = f"Search {n_items} contacts"
        return box("Search", [leaf("SearchField", "", ["clickable", "scrollable"], hint=hint, h=40)],
                   flags=["clickable", "editable"])

    def tab_bar(self, labels: list[str] | None = None) -> N:
        r = self.r
        labels = labels or list(dict.fromkeys(self.st("tab") for _ in range(r.randint(3, 4))))
        tabs = []
        for i, lab in enumerate(labels):
            kids = [leaf("Image", "", h=24, w=24), leaf("Text", lab, h=20)]
            if r.random() < 0.15:
                kids.append(leaf("Badge", str(r.randint(0, 9)), h=16, w=16))
            tabs.append(titled("Column", text(lab), kids, flags=["clickable"] + (["selected"] if i == 0 else [])))
        return box(r.choice(["Tabs", "TabBar", "Row"]), tabs, "row", gap=0)

    def keyboard(self) -> N:
        rows = []
        for keys, alts in zip(KEY_ROWS[self.lang], KEY_ALTS):
            ks = [box("Stack", [leaf("Text", a, h=16, w=16), leaf("Text", k, h=28)], flags=["clickable"])
                  for k, a in zip(keys, alts + " " * len(keys))]
            for st in ks:
                if st.kids[0].t.s == " ":
                    st.kids.pop(0)
            rows.append(box("Row", ks, "row", gap=4))
        rows.append(box("Row", [leaf("Text", s, ["clickable"], h=40) for s in ("?123", ",", "space", ".")], "row"))
        return box("Column", rows, gap=6, pad=8)

    def status_bar(self) -> N:
        r = self.r
        hh, mm = f"{r.randint(0, 23):02d}", f"{r.randint(0, 59):02d}"
        clock = titled("Flex", text(f"{hh}, :, {mm}"), [box("TextClock", [leaf("Text", hh, h=18)], w=36),
                                                          leaf("Text", ":", h=16, w=8),
                                                          box("TextClock", [leaf("Text", mm, h=18)], w=36)], "row",
                       gap=0)
        clock.w = 80
        battery = box("Row", [leaf("Text", str(r.randint(5, 100)), h=16)], "row", w=56)
        return box("WindowScene", [box("Stack", [clock, box("RelativeContainer", []), battery], "row", gap=8)],
                   "row", pad=16)

    def page(self, title: Text, content: list[N], back: bool = True, search: N | None = None,
             tabs: N | None = None, overlay: N | None = None, keyboard: bool = False) -> Screen:
        inner: list[N] = ([search] if search else []) + [box("List", content, flags=["scrollable"], gap=8, pad=16)]
        dest = box("NavDestination", [self.title_bar(title, back), box("NavDestinationContent", inner, gap=8)])
        root = box("Navigation", [box("NavigationContent", [dest])])
        layout(root, 0, 80, WIDTH)
        bottom: list[N] = []
        clip = HEIGHT
        if keyboard:
            kb = self.keyboard()
            layout(kb, 0, HEIGHT - 420, WIDTH)
            bottom.append(kb)
            clip = HEIGHT - 420
        elif tabs is not None:
            layout(tabs, 0, HEIGHT - 112, WIDTH)
            bottom.append(tabs)
            clip = HEIGHT - 112
        if overlay is not None:
            layout(overlay, 48, self.r.randint(420, 760), WIDTH - 96)
            bottom.append(overlay)
        sb = self.status_bar()
        layout(sb, 0, 0, WIDTH)
        nodes, values = flatten([root], clip, bottom + [sb])
        s = Screen(APP)
        s.nodes, s.values = nodes, values
        return s

    def dialog_box(self) -> N:
        r = self.r
        k = r.random()
        if k < 0.45:  # a permission dialog: app and resource are chrome
            frame, what = PERMISSION[self.lang]
            app = self.st("app")
            kids = [leaf("Text", frame.format(app, r.choice(what)), h=56),
                    leaf("Text", self.st("line"), h=40)]
        elif k < 0.8:  # a confirm dialog about a contact
            self.framed = True
            nm = self.given() if r.random() < 0.4 else self.full_name()
            self.framed = False
            a, b = self.L(DIALOG_PERSONAL).split("{}")
            kids = [leaf("Text", text(a, ("NAME", nm), b), h=56)]
            if r.random() < 0.5:
                kids.append(leaf("Text", self.st("line"), h=40))
        else:
            kids = [leaf("Text", self.st("line"), h=56)]
        kids.append(box("Row", [leaf("Button", self.st("button"), ["clickable"], h=48) for _ in range(2)], "row"))
        return box(r.choice(["Dialog", "Column"]), kids, pad=24, gap=12)

    def title_text(self, personal: float = 0.0) -> Text:
        if self.r.random() < personal:
            return self.value("name" if self.r.random() < 0.6 else "given")
        return text(self.st("title"))


def _mix(st: Stock, makers: list, weights: list[float]) -> N:
    return st.r.choices(makers, weights)[0]()


@template("grammar_stock_settings")
def grammar_stock_settings(g: Gen) -> Screen:
    st, r = Stock(g), g.r
    content: list[N] = []
    if r.random() < 0.4:  # the account card at the top of Settings: the owner's name
        content.append(box("ListItemGroup", [st.row(st.value("name" if r.random() < 0.7 else "given"),
                                                    text(st.L(ACCOUNT_SUB)), icon=True, trail="chevron")]))
    for _ in range(r.randint(1, 3)):
        content += st.group(lambda: _mix(st, [st.setting_row, st.personal_row, st.device_row],
                                         [0.65, 0.25, 0.1]))
    if r.random() < 0.3:  # a segmented mode picker ("Sound / Vibrate / Silent") and a slider
        content.append(leaf("Text", st.st("section"), h=28))
        content.append(box("Row", [box("Flex", [leaf("Text", st.st("value"), h=24)],
                                       flags=["clickable"] + (["selected"] if i == 0 else [])) for i in range(3)],
                           "row"))
        content.append(leaf("Slider", f"{r.randint(0, 15)}.000000", ["clickable", "scrollable"], h=40))
    return st.page(st.title_text(), content, back=r.random() < 0.8,
                   search=st.search() if r.random() < 0.2 else None)


@template("grammar_stock_devices")
def grammar_stock_devices(g: Gen) -> Screen:
    st, r = Stock(g), g.r
    maker = st.network_row if r.random() < 0.5 else st.device_row
    content: list[N] = [box("ListItemGroup", [st.row(text(st.st("title")), trail="toggle")])]
    if r.random() < 0.4:
        content.append(box("ListItemGroup", [st.personal_row()]))
    for _ in range(r.randint(1, 2)):
        content += st.group(maker, (1, 5), header=True)
    if r.random() < 0.5:
        content.append(leaf("Text", st.st("line"), h=72))
    return st.page(st.title_text(), content)


@template("grammar_stock_people")
def grammar_stock_people(g: Gen) -> Screen:
    st, r = Stock(g), g.r
    content: list[N] = []
    n = 0
    if r.random() < 0.12:  # empty state
        content.append(leaf("Image", "", h=120, w=120))
        content.append(leaf("Text", st.st("line"), h=32))
    else:
        if r.random() < 0.3:
            content.append(box("ListItemGroup", [st.setting_row() for _ in range(r.randint(1, 2))]))
        letters = sorted(r.sample("ABCDEFGHIJKLMNOPRSTW", r.randint(1, 3)))
        for ch in letters:
            rows = [st.person_row() for _ in range(r.randint(1, 4))]
            n += len(rows)
            content += [leaf("Text", ch, h=28), box("ListItemGroup", rows, gap=2)]
    title = text(st.L(PEOPLE_TITLES))
    tabs = st.tab_bar() if r.random() < 0.7 else None
    s = st.page(title, content, back=False, search=st.search(n) if r.random() < 0.7 else None, tabs=tabs)
    return s


@template("grammar_stock_detail")
def grammar_stock_detail(g: Gen) -> Screen:
    st, r = Stock(g), g.r
    personal = r.random() < 0.65
    title = st.title_text(1.0 if personal else 0.0)
    content: list[N] = []
    if personal and r.random() < 0.5:
        ini = "".join(w[0] for w in title.s.split()[:2] if w[:1].isalpha()).upper()
        content.append(leaf("Text", ini or "#", h=96, w=96))
        content.append(leaf("Text", title, h=36))
    content.append(box("ListItemGroup", [st.personal_row() if personal else st.setting_row()
                                         for _ in range(r.randint(1, 3))]))
    content.append(box("ListItemGroup", [st.setting_row() for _ in range(r.randint(1, 3))]))
    if r.random() < 0.5:
        buttons = [leaf("Button", st.st("button"), ["clickable"], h=48) for _ in range(r.randint(2, 3))]
        content.append(box("Row", buttons, "row"))
    return st.page(title, content)


@template("grammar_stock_form")
def grammar_stock_form(g: Gen) -> Screen:
    st, r = Stock(g), g.r
    fields: list[N] = []
    ms = r.sample(["name", "given", "phone", "email", "address", "org", "date"], r.randint(2, 4))
    if "name" in ms and "given" in ms:
        ms.remove("given")
    for i, m in enumerate(ms):
        lab = st.L(PERSONAL_LABELS["name" if m == "given" else m])
        filled = r.random() < 0.5
        v = st.framed_value(m) if filled else Text()
        flags = ["clickable", "editable"] + (["focused"] if i == 0 else [])
        fields.append(box("ListItemGroup", [leaf("TextInput", v, flags, hint=lab, h=48),
                                            leaf("Button", "", ["clickable"], h=48, w=24)], "row"))
    if r.random() < 0.6:
        fields.insert(0, leaf("Text", st.st("row"), h=24))
    fields.append(box("Button", [leaf("Text", st.st("button"), h=24)], flags=["clickable"]))
    title = text(st.st("title"))
    return st.page(title, fields, back=True, keyboard=r.random() < 0.5)


@template("grammar_stock_dialog")
def grammar_stock_dialog(g: Gen) -> Screen:
    st, r = Stock(g), g.r
    maker = r.choice([st.setting_row, st.person_row, st.device_row])
    content = st.group(maker, (2, 5))
    return st.page(st.title_text(), content, overlay=st.dialog_box())


@template("grammar_stock_store")
def grammar_stock_store(g: Gen) -> Screen:
    st, r = Stock(g), g.r
    content: list[N] = []
    if r.random() < 0.5:
        content.append(leaf("Text", st.st("line"), h=28))
    if r.random() < 0.6:  # the app detail block: size, version, API level, downloads
        kv = []
        for lab in r.sample(["Size", "Version", "API level", "Downloads"], r.randint(2, 4)):
            val = {"Size": f"{r.randint(1, 999)} {r.choice(SIZE_UNITS)}",
                   "Version": f"{r.randint(1, 4)}.{r.randint(0, 9)}.{r.randint(0, 9)}",
                   "API level": f"{r.randint(9, 23)}+", "Downloads": str(r.randint(1, 999))}[lab]
            kv.append(box("Column", [leaf("Text", val, h=24), leaf("Text", lab if g.lang == "en" else st.st("row"),
                                                                    h=20)]))
        content.append(box("Row", kv, "row"))
        if r.random() < 0.5:
            content.append(leaf("Text", f"Built by CI from commit {r.getrandbits(28):07x}.", h=24))
    content += [leaf("Text", st.st("section"), h=28), box("ListItemGroup", [st.app_row()
                                                                            for _ in range(r.randint(2, 5))])]
    if r.random() < 0.25:  # the Library tab's account row: the owner's name
        content.insert(0, box("ListItemGroup", [st.personal_row()]))
    tabs = st.tab_bar() if r.random() < 0.6 else None
    return st.page(text(st.st("app") if r.random() < 0.5 else st.st("title")), content, back=r.random() < 0.4,
                   search=st.search() if r.random() < 0.5 else None, tabs=tabs)
