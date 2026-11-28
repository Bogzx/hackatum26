"""Media and productivity screens: calendar and tasks, music and video streaming, podcasts, cloud files and
sharing dialogs, news readers.

The user's own people are labelled: guests, assignees, collaborators, people a file is shared with, profile names,
the account's email, and what a friend sent or recommended. Artists, shows, hosts, authors, publications, folders,
projects, genres and menu words are not, although many are built like names: the same string is a labelled NAME as
a collaborator or sharer and unlabelled as an artist, show or headline subject.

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


def work(g: Gen) -> str:
    """The title of a song, show, playlist or episode: public, and often built like a person or a firm."""
    k = g.r.random()
    if k < 0.45:
        return g.decoy()
    if k < 0.6:
        return g.r.choice(["The ", "My ", "Little ", "Dear "]) + g.surname()
    return pick(g, ["Morning Coffee", "Night Drive", "Golden Hour", "Deep Focus", "Summer Rain", "Open Road",
                    "Chill Mix", "True Crime Weekly", "The Daily Brief", "Silver Lining"],
                ["Guten Morgen", "Nachtfahrt", "Sommerregen", "Fokus Zeit", "Der Tagesbericht", "Offene Straße",
                 "Entspannt", "Kopfkino"],
                ["Poranna Kawa", "Nocna Jazda", "Letni Deszcz", "Skupienie", "Raport Dnia", "Otwarta Droga",
                 "Na Spokojnie", "Złota Godzina"])


def project(g: Gen) -> str:
    return pick(g, ["Inbox", "Work", "Personal", "Marketing", "Garden", "Renovation", "Study", "Release Plan"],
                ["Eingang", "Arbeit", "Privat", "Garten", "Umbau", "Studium", "Planung"],
                ["Skrzynka", "Praca", "Prywatne", "Ogród", "Remont", "Nauka", "Plan wydania"])


def tabs(s: Screen, labels: list[str], h: int = 48) -> None:
    bar = s.add("Row", "", h=0, advance=False)
    w = 656 // len(labels)
    for i, lab in enumerate(labels):
        s.add("Button", lab, bar, flags=CLICK, x=32 + i * w, w=w - 8, h=h, advance=(i == len(labels) - 1))


def two_lines(s: Screen, title: str | Text, sub: str | Text, side: str | Text = "", parent: int = 0,
              avatar: str = "") -> None:
    """A list row: title and subtitle, an optional avatar or cover on the left and a value or action on the right."""
    row = s.row(parent, h=100)
    x = 32
    if avatar:
        cover = avatar == "-"  # a cover image; any other string is initials
        s.add("Image" if cover else "Text", "" if cover else avatar, row, w=72, h=72, advance=False)
        x = 128
    s.add("Text", title, row, x=x, w=520 - x, h=36, advance=False)
    if side:
        s.add("Text", side, row, x=540, w=140, h=32, advance=False)
    s.y += 40
    s.add("Text", sub, row, x=x, w=640 - x, h=28, advance=False)
    s.y -= 40
    s.end_row(100)


@template("agenda_week")
def agenda_week(g: Gen) -> Screen:
    s = Screen("train.planner")
    g.header(s, pick(g, ["Calendar", "Schedule", "This week"], ["Kalender", "Termine", "Diese Woche"],
                     ["Kalendarz", "Terminy", "Ten tydzień"]), back=False)
    tabs(s, pick(g, ["Day|Week|Month"], ["Tag|Woche|Monat"], ["Dzień|Tydzień|Miesiąc"]).split("|"))
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(2, 3)):
        s.add("Text", text(pick(g, ["Monday", "Wednesday", "Friday", "Tomorrow"],
                                ["Montag", "Mittwoch", "Freitag", "Morgen"],
                                ["Poniedziałek", "Środa", "Piątek", "Jutro"]), ", ", ("DATE", g.date())), lst, h=36)
        for _ in range(g.r.randint(1, 3)):
            k = g.r.random()
            if k < 0.2:
                title = text(("NAME", g.given()), pick(g, ["'s birthday", " – 1:1"], [" Geburtstag", " – Gespräch"],
                                                       [" – urodziny", " – rozmowa"]))
            elif k < 0.3:
                title = text(pick(g, ["Call ", "Coffee with "], ["Anruf ", "Kaffee mit "], ["Telefon: ", "Kawa: "]),
                             ("NAME", g.name()))
            else:
                title = text(pick(g, ["Sprint Review", "Public Holiday", "Focus Time", "All Hands", "Piano Lesson",
                                      "Bin Collection", "Lunch Break", "Design Sync"],
                                  ["Teamrunde", "Feiertag", "Fokuszeit", "Betriebsversammlung", "Klavierstunde",
                                   "Müllabfuhr", "Mittagspause"],
                                  ["Przegląd Sprintu", "Święto", "Czas Skupienia", "Zebranie", "Lekcja Pianina",
                                   "Wywóz Śmieci", "Przerwa"]))
            j = g.r.random()
            sub = (text(("ADDRESS", g.address())) if j < 0.2
                   else text(pick(g, ["with ", "Organiser: "], ["mit ", "Organisation: "], ["z: ", "Organizator: "]),
                             ("NAME", g.name())) if j < 0.4
                   else text(pick(g, ["Room Aurora", "Online", "All day", "Meeting Room 2", "No location"],
                                  ["Raum Aurora", "Online", "Ganztägig", "Besprechungsraum 2", "Ohne Ort"],
                                  ["Sala Aurora", "Online", "Cały dzień", "Sala 2", "Bez miejsca"])))
            two_lines(s, title, sub, text(("DATE", g.time())), lst)
    for cal in some(g, ["Holidays", "Birthdays", "Family", "Work"], ["Feiertage", "Geburtstage", "Familie", "Arbeit"],
                    ["Święta", "Urodziny", "Rodzina", "Praca"], 1, 3):
        s.add("Checkbox", "", flags=["clickable", "checkable", "checked"], w=64, h=40, advance=False)
        s.add("Text", cal, x=112, h=40)
    s.add("Button", pick(g, ["New event", "+"], ["Neuer Termin", "+"], ["Nowe wydarzenie", "+"]), flags=CLICK)
    return s


@template("event_detail")
def event_detail(g: Gen) -> Screen:
    s = Screen("train.planner")
    g.header(s, pick(g, ["Event", "Details", "Invitation"], ["Termin", "Details", "Einladung"],
                     ["Wydarzenie", "Szczegóły", "Zaproszenie"]))
    s.add("Text", pick(g, ["Quarterly Planning", "Parents Evening", "Book Club", "House Viewing", "Board Games"],
                       ["Quartalsplanung", "Elternabend", "Buchclub", "Besichtigung", "Spieleabend"],
                       ["Plan Kwartalny", "Zebranie Rodziców", "Klub Książki", "Oglądanie", "Wieczór Gier"]), h=56)
    s.add("Text", text(("DATE", g.date()), " · ", ("DATE", g.time()), " – ", ("DATE", g.time())), h=36)
    if g.r.random() < 0.7:
        s.add("Text", pick(g, ["Location"], ["Ort"], ["Miejsce"]), h=28)
        s.add("Text", text(("ADDRESS", g.address())), flags=CLICK, h=40)
    s.add("Text", pick(g, ["Guests", "Attendees"], ["Gäste", "Teilnehmende"], ["Goście", "Uczestnicy"]), h=40)
    for i in range(g.r.randint(2, 5)):
        nm = g.name()
        state = pick(g, ["Accepted", "Declined", "Maybe", "No reply"], ["Zugesagt", "Abgesagt", "Vielleicht", "Offen"],
                     ["Przyjęte", "Odrzucone", "Może", "Brak odpowiedzi"])
        if i == 0:
            state = pick(g, ["Organiser"], ["Organisator"], ["Organizator"])
        two_lines(s, text(("EMAIL", g.email())) if g.r.random() < 0.2 else text(("NAME", nm)), state,
                  avatar=g.initials(nm))
    if g.r.random() < 0.5:
        s.add("Text", text(pick(g, ["Dial-in: "], ["Einwahl: "], ["Numer: "]), ("PHONE", g.phone())), h=32)
        s.add("Text", text(pick(g, ["Passcode: "], ["Kenncode: "], ["Kod: "]), ("SECRET", str(g.r.randint(10000, 999999)))), h=32)
    if g.r.random() < 0.4:
        s.add("Text", g.message(), h=96)
    labels = pick(g, ["Yes|No|Maybe"], ["Ja|Nein|Vielleicht"], ["Tak|Nie|Może"]).split("|")
    tabs(s, labels, h=56)
    return s


@template("task_board")
def task_board(g: Gen) -> Screen:
    s = Screen("train.tasks")
    g.header(s, project(g), back=g.r.random() < 0.5)
    tabs(s, pick(g, ["Today|Upcoming|Done"], ["Heute|Demnächst|Erledigt"], ["Dziś|Nadchodzące|Zrobione"]).split("|"))
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(3, 7)):
        row = s.row(lst, h=100)
        s.add("Checkbox", "", row, flags=["clickable", "checkable"] + (["checked"] if g.r.random() < 0.3 else []),
              w=64, h=48, advance=False)
        k = g.r.random()
        if k < 0.3:
            title = text(pick(g, ["Email ", "Send draft to ", "Ask "], ["Mail an ", "Entwurf an ", "Frag "],
                              ["Napisz: ", "Wyślij do: ", "Zapytaj: "]), ("NAME", g.given()))
        else:
            title = text(pick(g, ["Water the plants", "Review Budget", "Book Venue", "Fix Printer", "Plan Sprint",
                                  "Buy Paint", "Update Roadmap", "Renew Licence"],
                              ["Blumen gießen", "Budget prüfen", "Raum buchen", "Drucker reparieren", "Farbe kaufen",
                               "Fahrplan ändern"],
                              ["Podlać kwiaty", "Sprawdzić budżet", "Zarezerwować salę", "Naprawić drukarkę",
                               "Kupić farbę", "Plan sprintu"]))
        s.add("Text", title, row, x=112, w=420, h=36, advance=False)
        s.add("Text", pick(g, ["High", "Low", "Blocked", "Due soon", "Overdue", "Review"],
                           ["Hoch", "Niedrig", "Blockiert", "Bald fällig", "Überfällig", "Prüfen"],
                           ["Wysoki", "Niski", "Zablokowane", "Wkrótce", "Po terminie", "Przegląd"]),
              row, x=548, w=132, h=32, advance=False)
        s.y += 40
        if g.r.random() < 0.5:
            s.add("Text", text(("NAME", g.name())), row, x=112, w=300, h=28, advance=False)
        else:
            s.add("Text", project(g), row, x=112, w=300, h=28, advance=False)
        s.add("Text", text(("DATE", g.date())), row, x=440, w=220, h=28, advance=False)
        s.y -= 40
        s.end_row(100)
    s.add("TextInput", "", flags=FIELD, hint=pick(g, ["Add a task"], ["Aufgabe hinzufügen"], ["Dodaj zadanie"]))
    return s


@template("music_library")
def music_library(g: Gen) -> Screen:
    s = Screen("train.music")
    g.header(s, pick(g, ["Library", "Listen Now", "Your Mix"], ["Mediathek", "Jetzt hören", "Dein Mix"],
                     ["Biblioteka", "Słuchaj teraz", "Twój Miks"]), back=False)
    if g.r.random() < 0.4:
        s.add("Text", text(pick(g, ["Made for ", "Good evening, "], ["Für ", "Guten Abend, "],
                                ["Dla: ", "Dobry wieczór, "]), ("NAME", g.given())), h=48)
    tabs(s, some(g, ["Playlists", "Artists", "Albums", "Songs", "Downloaded"],
                 ["Playlists", "Interpreten", "Alben", "Titel", "Geladen"],
                 ["Playlisty", "Wykonawcy", "Albumy", "Utwory", "Pobrane"], 3, 4))
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    friend = g.name()
    shared_at = g.r.randrange(3)
    for i in range(g.r.randint(3, 6)):
        if i == shared_at:  # a playlist a friend shared
            two_lines(s, work(g), text(pick(g, ["Shared by ", "Collaborative · "], ["Geteilt von ", "Gemeinsam mit "],
                                            ["Od: ", "Wspólna z: "]), ("NAME", friend)), parent=lst, avatar="-")
            continue
        artist = friend if g.r.random() < 0.15 else g.decoy()  # a band can carry the very name a friend has
        kind = pick(g, ["Artist", "Album", "Single", "Playlist"], ["Interpret", "Album", "Single", "Playlist"],
                    ["Wykonawca", "Album", "Singiel", "Playlista"])
        if g.r.random() < 0.4:
            two_lines(s, artist, kind, parent=lst, avatar="-")
        else:
            two_lines(s, work(g), f"{kind} · {artist}", f"{g.r.randint(2, 5)}:{g.r.randint(0, 59):02d}", lst, "-")
    s.add("Text", pick(g, ["Recommended Stations", "New Releases", "Top Charts"],
                       ["Empfohlene Sender", "Neuerscheinungen", "Charts"],
                       ["Polecane Stacje", "Nowości", "Listy Przebojów"]), h=40)
    for _ in range(g.r.randint(1, 2)):
        s.add("Button", work(g), flags=CLICK, w=320)
    return s


@template("now_playing")
def now_playing(g: Gen) -> Screen:
    s = Screen("train.music")
    g.header(s, pick(g, ["Now Playing", "Queue", "Playing from Playlist"],
                     ["Aktuelle Wiedergabe", "Warteschlange", "Aus Playlist"],
                     ["Teraz odtwarzane", "Kolejka", "Z playlisty"]))
    s.add("Image", "", h=360)
    s.add("Text", work(g), h=56)
    s.add("Text", g.decoy(), h=36)
    s.add("Slider", "", flags=CLICK, h=40)
    tabs(s, pick(g, ["Shuffle|Previous|Pause|Next|Repeat"], ["Zufall|Zurück|Pause|Weiter|Wiederholen"],
                 ["Losowo|Wstecz|Pauza|Dalej|Powtórz"]).split("|"), h=64)
    if g.r.random() < 0.5:
        lead = pick(g, ["Listening on ", "Connected to "], ["Wiedergabe auf ", "Verbunden mit "],
                    ["Odtwarzanie: ", "Połączono: "])
        owner, device = possessive(
            g, g.given(), pick(g, ["'s speaker", "'s car"], ["s Lautsprecher", "s Auto"], [" – głośnik", " – auto"]))
        s.add("Text", text(lead, ("NAME", owner), device), h=32)
    else:
        s.add("Text", pick(g, ["Kitchen Speaker", "Living Room", "This Phone"], ["Küche", "Wohnzimmer", "Dieses Handy"],
                           ["Kuchnia", "Salon", "Ten telefon"]), h=32)
    s.add("Text", pick(g, ["Up Next", "Lyrics"], ["Als Nächstes", "Songtext"], ["Następne", "Tekst"]), h=40)
    for _ in range(g.r.randint(1, 3)):
        sub = (text(g.decoy()) if g.r.random() < 0.7
               else text(pick(g, ["Added by "], ["Hinzugefügt von "], ["Dodane przez: "]), ("NAME", g.given())))
        two_lines(s, work(g), sub, avatar="-")
    return s


@template("video_home")
def video_home(g: Gen) -> Screen:
    s = Screen("train.video")
    if g.r.random() < 0.35:
        s.add("Text", pick(g, ["Who's watching?", "Choose a profile"], ["Wer schaut gerade?", "Profil wählen"],
                           ["Kto ogląda?", "Wybierz profil"]), h=64)
        grid = s.add("Grid", "", h=0, advance=False)
        n = g.r.randint(2, 4)
        for i in range(n):
            kids = pick(g, ["Kids", "Guest"], ["Kinder", "Gast"], ["Dzieci", "Gość"])
            lab = text(kids) if i == n - 1 and g.r.random() < 0.6 else text(("NAME", g.given()))
            s.add("Button", lab, grid, flags=CLICK, x=32 + (i % 2) * 340, w=320, h=240, advance=(i % 2 == 1 or i == n - 1))
        s.add("Button", pick(g, ["Manage Profiles", "Add Profile"], ["Profile verwalten", "Neues Profil"],
                             ["Zarządzaj profilami", "Dodaj profil"]), flags=CLICK)
        return s
    g.header(s, pick(g, ["Home", "Movies", "Series"], ["Start", "Filme", "Serien"], ["Główna", "Filmy", "Seriale"]),
             back=False)
    tabs(s, some(g, ["Drama", "Comedy", "Documentary", "Thriller", "Family", "Live"],
                 ["Drama", "Komödie", "Doku", "Krimi", "Familie", "Live"],
                 ["Dramat", "Komedia", "Dokument", "Kryminał", "Rodzinne", "Na żywo"], 3, 4))
    if g.r.random() < 0.5:
        s.add("Text", text(pick(g, ["Continue watching for "], ["Weiterschauen für "], ["Kontynuuj: "]),
                           ("NAME", g.given())), h=40)
    else:
        s.add("Text", pick(g, ["Trending Now", "New This Week"], ["Gerade beliebt", "Neu diese Woche"],
                           ["Na topie", "Nowe w tym tygodniu"]), h=40)
    for _ in range(g.r.randint(2, 4)):
        two_lines(s, work(g), pick(g, ["Season 2", "Episode 5", "Documentary", "12+", "Leaving Soon"],
                                   ["Staffel 2", "Folge 5", "Doku", "ab 12", "Nur noch kurz"],
                                   ["Sezon 2", "Odcinek 5", "Dokument", "od 12 lat", "Wkrótce znika"]),
                  f"{g.r.randint(20, 150)} min", avatar="-")
    s.add("Text", pick(g, ["Cast & Crew", "Directed by"], ["Besetzung", "Regie"], ["Obsada", "Reżyseria"]), h=40)
    s.add("Text", ", ".join(g.decoy() for _ in range(g.r.randint(1, 3))), h=36)
    return s


@template("podcast_show")
def podcast_show(g: Gen) -> Screen:
    s = Screen("train.podcasts")
    g.header(s, work(g))
    s.add("Image", "", h=160, w=160)
    host = g.decoy()
    s.add("Text", pick(g, ["Hosted by ", "By "], ["Mit ", "Von "], ["Prowadzi: ", "Autor: "]) + host, h=36)
    s.add("Button", pick(g, ["Follow", "Following", "Subscribe"], ["Folgen", "Gefolgt", "Abonnieren"],
                         ["Obserwuj", "Obserwujesz", "Subskrybuj"]), flags=CLICK, w=240)
    tabs(s, pick(g, ["Episodes|About|Reviews"], ["Folgen|Info|Bewertungen"], ["Odcinki|Opis|Opinie"]).split("|"))
    for _ in range(g.r.randint(2, 4)):
        title = (pick(g, ["Interview: ", "A talk with "], ["Interview: ", "Zu Gast: "], ["Wywiad: ", "Gość: "])
                 + g.decoy() if g.r.random() < 0.5 else work(g))
        two_lines(s, title, text(("DATE", g.date()), f" · {g.r.randint(12, 90)} min"),
                  pick(g, ["Play", "Saved", "New"], ["Abspielen", "Gemerkt", "Neu"], ["Odtwórz", "Zapisane", "Nowy"]))
    if g.r.random() < 0.5:
        s.add("Text", text(pick(g, ["Signed in as "], ["Angemeldet als "], ["Zalogowano: "]), ("EMAIL", g.email())), h=32)
    if g.r.random() < 0.4:
        s.add("Text", text(("NAME", g.name()), pick(g, [" sent you this show"], [" hat dir das geschickt"],
                                                   [" poleca ci ten program"])), h=32)
    return s


@template("cloud_files")
def cloud_files(g: Gen) -> Screen:
    s = Screen("train.cloud")
    g.header(s, pick(g, ["My Drive", "Shared with me", "Recent"], ["Meine Ablage", "Für mich freigegeben", "Zuletzt"],
                     ["Mój dysk", "Udostępnione mi", "Ostatnie"]), back=g.r.random() < 0.4)
    s.add("Search", "", flags=FIELD, hint=pick(g, ["Search in files"], ["In Dateien suchen"], ["Szukaj w plikach"]))
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(3, 7)):
        k = g.r.random()
        ext = g.r.choice([".pdf", ".docx", ".xlsx", ".pptx", ".jpg", ".zip"])
        if k < 0.2:
            name = text(pick(g, ["Contract ", "CV "], ["Vertrag ", "Lebenslauf "], ["Umowa ", "CV "]),
                        ("NAME", g.name()), ext)
        elif k < 0.5:
            name = text(g.decoy())  # a folder or project, built like a person or a firm
        else:
            name = text(pick(g, ["Meeting Notes", "Budget Draft", "Holiday Photos", "Team Handbook", "Scans",
                                 "Final Report"],
                             ["Protokoll", "Budget Entwurf", "Urlaubsfotos", "Handbuch", "Scans", "Abschlussbericht"],
                             ["Notatki", "Szkic Budżetu", "Zdjęcia", "Podręcznik", "Skany", "Raport"]),
                        ext if g.r.random() < 0.7 else "")
        j = g.r.random()
        if j < 0.35:
            sub = text(pick(g, ["Shared by ", "Edited by ", "Owner: "], ["Geteilt von ", "Bearbeitet von ", "Besitzer: "],
                            ["Udostępnia: ", "Edycja: ", "Właściciel: "]), ("NAME", g.name()))
        elif j < 0.6:
            sub = text(pick(g, ["Modified ", "Opened "], ["Geändert ", "Geöffnet "], ["Zmieniono ", "Otwarto "]),
                       ("DATE", g.date()))
        else:
            sub = text(pick(g, ["Owned by me", "Folder", "Available offline", "Synced"],
                            ["Gehört mir", "Ordner", "Offline verfügbar", "Synchronisiert"],
                            ["Moje", "Folder", "Dostępne offline", "Zsynchronizowano"]))
        two_lines(s, name, sub, f"{g.r.randint(1, 900)} {g.r.choice(['KB', 'MB'])}" if g.r.random() < 0.6 else "",
                  lst, "-")
    s.add("Text", text(("EMAIL", g.email())) if g.r.random() < 0.4 else
          pick(g, ["Storage almost full", "Upgrade Plan"], ["Speicher fast voll", "Tarif ändern"],
               ["Mało miejsca", "Zmień plan"]), h=32)
    s.add("Button", pick(g, ["Upload", "New Folder"], ["Hochladen", "Neuer Ordner"], ["Prześlij", "Nowy folder"]),
          flags=CLICK)
    return s


@template("share_dialog")
def share_dialog(g: Gen) -> Screen:
    s = Screen("train.cloud")
    s.y = 240
    item = g.decoy() if g.r.random() < 0.5 else pick(g, ["Budget Draft", "Holiday Photos", "Team Handbook"],
                                                     ["Budget Entwurf", "Urlaubsfotos", "Handbuch"],
                                                     ["Szkic Budżetu", "Zdjęcia", "Podręcznik"])
    s.add("Text", pick(g, ["Share ", "Manage access: "], ["Teilen: ", "Zugriff: "], ["Udostępnij: ", "Dostęp: "]) + item, h=56)
    s.add("TextInput", text(("EMAIL", g.email())) if g.r.random() < 0.3 else "", flags=FIELD,
          hint=pick(g, ["Add people or groups"], ["Personen oder Gruppen"], ["Dodaj osoby lub grupy"]), h=64)
    s.add("Text", pick(g, ["People with access", "Suggested"], ["Personen mit Zugriff", "Vorschläge"],
                       ["Osoby z dostępem", "Sugerowane"]), h=40)
    for _ in range(g.r.randint(2, 4)):
        nm = g.name()
        role = pick(g, ["Owner", "Editor", "Viewer", "Can comment"], ["Inhaber", "Bearbeiter", "Betrachter", "Kommentieren"],
                    ["Właściciel", "Edytor", "Przeglądający", "Komentowanie"])
        two_lines(s, text(("NAME", nm)), text(("EMAIL", g.email())), role, avatar=g.initials(nm))
    s.add("Text", pick(g, ["General access", "Link settings"], ["Allgemeiner Zugriff", "Linkeinstellungen"],
                       ["Dostęp ogólny", "Ustawienia linku"]), h=40)
    two_lines(s, pick(g, ["Restricted", "Anyone with the link"], ["Eingeschränkt", "Jeder mit dem Link"],
                      ["Ograniczony", "Każdy z linkiem"]),
              pick(g, ["Only added people can open", "No sign-in needed"], ["Nur Eingeladene", "Ohne Anmeldung"],
                   ["Tylko dodane osoby", "Bez logowania"]), avatar="-")
    s.add("Button", pick(g, ["Copy Link"], ["Link kopieren"], ["Kopiuj link"]), flags=CLICK, w=300, advance=False)
    s.add("Button", pick(g, ["Done", "Send"], ["Fertig", "Senden"], ["Gotowe", "Wyślij"]), flags=CLICK, x=380, w=300)
    return s


@template("news_reader")
def news_reader(g: Gen) -> Screen:
    s = Screen("train.news")
    g.header(s, g.decoy() if g.r.random() < 0.3 else
             pick(g, ["Top Stories", "For You", "Headlines"], ["Schlagzeilen", "Für dich", "Nachrichten"],
                  ["Najważniejsze", "Dla ciebie", "Nagłówki"]), back=False)
    tabs(s, some(g, ["World", "Business", "Sport", "Culture", "Science", "Local"],
                 ["Welt", "Wirtschaft", "Sport", "Kultur", "Wissen", "Lokales"],
                 ["Świat", "Biznes", "Sport", "Kultura", "Nauka", "Lokalne"], 3, 5))
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(2, 5)):
        row = s.row(lst, h=170)
        s.add("Text", g.decoy(), row, h=28, w=360, advance=False)
        s.y += 32
        subject = g.decoy() if g.r.random() < 0.65 else g.r.choice(L.CITIES)
        s.add("Text", subject + pick(g, [" opens new library", " wins the final", ": what changes now", " raises prices"],
                                     [" eröffnet Bibliothek", " gewinnt das Finale", ": Was sich ändert", " erhöht Preise"],
                                     [" otwiera bibliotekę", " wygrywa finał", ": co się zmienia", " podnosi ceny"]),
              row, h=64, advance=False)
        s.y += 68
        s.add("Text", pick(g, ["By ", "Analysis by "], ["Von ", "Analyse von "], ["Autor: ", "Analiza: "]) + g.decoy(),
              row, h=28, w=420, advance=False)
        s.add("Text", f"{g.r.randint(2, 15)} min", row, x=520, w=160, h=28, advance=False)
        s.y -= 100
        s.end_row(170)
    if g.r.random() < 0.5:
        s.add("Text", text(("NAME", g.name()), pick(g, [" shared an article with you"], [" hat einen Artikel geteilt"],
                                                   [" udostępnia ci artykuł"])), h=40)
    if g.r.random() < 0.3:
        s.add("Text", text(pick(g, ["Subscriber: "], ["Abo für "], ["Subskrybent: "]), ("NAME", g.name())), h=32)
    s.add("Button", pick(g, ["Subscribe", "Save for Later"], ["Abonnieren", "Später lesen"],
                         ["Subskrybuj", "Na później"]), flags=CLICK)
    return s
