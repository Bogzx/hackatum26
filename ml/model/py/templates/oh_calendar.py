"""The stock Oniro calendar and clock: month, week, day and agenda views, event detail, the new-event form,
birthdays and anniversaries, search, reminders and settings, alarms, the alarm editor and the world clock.

No stock calendar screen is at hand, so the layouts follow general OpenHarmony conventions (Navigation
containers, a title bar with symbol buttons, a bottom tab bar, picker columns, the status bar clock). The user's
own schedule is labelled: dates and times of their events, people in titles, guests and notes, private addresses,
the venue of their event and the account's email. The calendar itself is not: month titles, the day grid, the
hour ruler, public holidays, reminder and repeat options, rooms, alarm times and world clock cities. The same
word is a labelled NAME in a birthday or guest slot and unlabelled in a holiday or a city.

Synthetic data only.
"""

from __future__ import annotations

from gen import MONTHS, Gen, Screen, Text, text
from templates import chrome, template
from templates.german import possessive

CALENDAR = "train.calendar"
CLOCK = "train.clock"
CLICK = ["clickable"]
FIELD = ["clickable", "editable"]
SCROLL = ["scrollable"]


def L(g: Gen, en: str, de: str, pl: str) -> str:
    return {"en": en, "de": de, "pl": pl}[g.lang]


def words(g: Gen, en: str, de: str, pl: str) -> list[str]:
    """The `|`-separated options of the screen's language."""
    return L(g, en, de, pl).split("|")


def one(g: Gen, en: str, de: str, pl: str) -> str:
    return g.r.choice(words(g, en, de, pl))


def some(g: Gen, opts: list[str], lo: int, hi: int) -> list[str]:
    """A few of the options that are usable as harmless text (no listed or held-out value)."""
    ok = [o for o in opts if chrome.usable(g, o)]
    return g.r.sample(ok, min(len(ok), g.r.randint(lo, hi)))


def weekdays(g: Gen) -> list[str]:
    return words(g, "Mon|Tue|Wed|Thu|Fri|Sat|Sun", "Mo|Di|Mi|Do|Fr|Sa|So", "pon.|wt.|śr.|czw.|pt.|sob.|niedz.")


def day(g: Gen) -> tuple:
    """The pieces of a date as the stock calendar writes it; a weekday in front is public and stays unlabelled."""
    d, m = g.r.randint(1, 28), g.r.randrange(12)
    mo, wd = MONTHS[g.lang][m], g.r.choice(weekdays(g))
    dot = "." if g.lang == "de" else ""
    before, date = g.r.choice([("", f"{d}{dot} {mo}"), (f"{wd}, ", f"{d}{dot} {mo}"), ("", f"{d}{dot} {mo} 2026"),
                               (f"{wd}, ", f"{d}{dot} {mo[:3]}"), ("", f"{d:02d}.{m + 1:02d}.2026"),
                               ("", f"2026-{m + 1:02d}-{d:02d}")])
    return (before, ("DATE", date)) if before else (("DATE", date),)


def clock(g: Gen) -> str:
    return f"{g.r.randint(6, 22):02d}:{g.r.choice(['00', '00', '15', '30', '30', '45'])}"


def between(g: Gen) -> tuple:
    """The pieces of a start and a later end time."""
    a, b = clock(g), clock(g)
    while a == b:
        b = clock(g)
    a, b = sorted((a, b))
    return ("DATE", a), " – ", ("DATE", b)


def slot(g: Gen) -> Text:
    """The time of one of the user's events."""
    if g.r.random() < 0.15:
        return text(L(g, "All day", "Ganztägig", "Cały dzień"))
    if g.r.random() < 0.4:
        return text(("DATE", clock(g)))
    return text(*between(g))


def plain_title(g: Gen) -> str:
    """An event title with nobody in it."""
    if g.r.random() < 0.25:
        return chrome.pick(g, "activity")
    return one(g, "Birthday dinner|Team meeting|Sprint review|Parents' evening|Book club|Dentist|Yoga class|"
                  "Project deadline|Bin collection|Car service|House viewing|Board games night|Focus time|"
                  "Lunch break|All hands|Piano lesson|Football training|Tax return|Flight to the coast",
               "Geburtstagsessen|Teambesprechung|Elternabend|Buchclub|Zahnarzt|Yogakurs|Abgabetermin|"
               "Müllabfuhr|Werkstatt|Besichtigung|Spieleabend|Fokuszeit|Mittagspause|Klavierstunde|"
               "Steuererklärung",
               "Kolacja urodzinowa|Spotkanie zespołu|Zebranie rodziców|Klub książki|Dentysta|Zajęcia jogi|"
               "Termin oddania|Wywóz śmieci|Przegląd auta|Oglądanie mieszkania|Wieczór gier|Czas skupienia|"
               "Przerwa obiadowa|Lekcja pianina|Rozliczenie podatku")


def person_title(g: Gen, who: str = "") -> Text:
    """An event title that names someone; only the name (or the condition) is private."""
    n = ("NAME", who or g.given())
    if g.r.random() < 0.1:
        return text(L(g, "Appointment: ", "Termin: ", "Wizyta: "), ("SENSITIVE", g.sensitive()))
    opts = {
        "en": [("Birthday dinner for ", n), ("Dinner at ", n, "'s"), (n, "'s birthday"), ("Lunch with ", n),
               ("Call ", n), (n, " – 1:1"), ("Pick up ", n, " from school"), ("Coffee with ", n),
               (n, "'s housewarming"), ("Meeting with ", n)],
        "de": [("Geburtstagsessen für ", n), ("Abendessen bei ", n), (n, " hat Geburtstag"), ("Mittagessen mit ", n),
               (n, " anrufen"), ("Gespräch mit ", n), (n, " von der Schule abholen"), ("Kaffee mit ", n)],
        "pl": [("Kolacja urodzinowa: ", n), ("Kolacja u: ", n), ("Urodziny: ", n), ("Obiad z: ", n),
               ("Zadzwonić: ", n), ("Spotkanie z: ", n), ("Odebrać ze szkoły: ", n), ("Kawa z: ", n)],
    }
    return text(*g.r.choice(opts[g.lang]))


def title(g: Gen, named: float = 0.45) -> Text:
    return person_title(g) if g.r.random() < named else text(plain_title(g))


def room(g: Gen) -> str:
    n = g.r.randint(1, 9)
    return one(g, f"Online|Meeting Room {n}|Room {n}.0{n}|Video call|Main hall|Cafeteria|Gym|Library",
               f"Online|Besprechungsraum {n}|Raum {n}.0{n}|Videoanruf|Aula|Kantine|Turnhalle|Bibliothek",
               f"Online|Sala {n}|Pokój {n}.0{n}|Rozmowa wideo|Aula|Stołówka|Siłownia|Biblioteka")


def owned(g: Gen, who: str, rest: str) -> Text:
    """A labelled name and what follows it."""
    who, rest = possessive(g, who, rest)
    return text(("NAME", who), rest)


def place(g: Gen) -> Text:
    """Where one of the user's events is: a private address, the venue's name, or a room anyone could book."""
    k = g.r.random()
    if k < 0.45:
        return text(("ADDRESS", g.address()))
    if k < 0.6:
        return text(("ORG", g.org()), ", ", ("ADDRESS", g.address()))
    if k < 0.7:
        return text(("ORG", g.org()))
    if k < 0.77:
        return owned(g, g.given(), L(g, "'s flat", "s Wohnung", " – mieszkanie"))
    return text(room(g))


def holidays(g: Gen) -> list[str]:
    return words(
        g,
        "New Year's Day|Epiphany|Good Friday|Easter Sunday|Easter Monday|Labour Day|Mother's Day|Father's Day|"
        "Whit Monday|Halloween|All Saints' Day|Christmas Eve|Christmas Day|Boxing Day|New Year's Eve|"
        "Valentine's Day|Spring Festival|Lantern Festival|Dragon Boat Festival|Mid-Autumn Festival|National Day|"
        "Earth Day|Children's Day|Summer time begins",
        "Neujahr|Heilige Drei Könige|Karfreitag|Ostersonntag|Ostermontag|Tag der Arbeit|Muttertag|Vatertag|"
        "Pfingstmontag|Halloween|Allerheiligen|Heiligabend|1. Weihnachtstag|2. Weihnachtstag|Silvester|"
        "Valentinstag|Frühlingsfest|Laternenfest|Tag der Deutschen Einheit|Kindertag|Beginn der Sommerzeit",
        "Nowy Rok|Trzech Króli|Wielki Piątek|Wielkanoc|Poniedziałek Wielkanocny|Święto Pracy|Dzień Matki|"
        "Dzień Ojca|Boże Ciało|Halloween|Wszystkich Świętych|Wigilia|Boże Narodzenie|Sylwester|Walentynki|"
        "Święto Konstytucji|Święto Niepodległości|Dzień Dziecka|Czas letni")


def saint(g: Gen, name: str) -> str:
    """A public holiday that carries a first name: harmless, though the same name is private as a person."""
    return L(g, f"St. {name}'s Day", f"Sankt-{name}-Tag", f"Dzień św. {name}")


def reminders(g: Gen) -> list[str]:
    return words(g, "At time of event|5 minutes before|10 minutes before|30 minutes before|1 hour before|"
                    "1 day before|None",
                 "Zur Startzeit|5 Minuten vorher|10 Minuten vorher|30 Minuten vorher|1 Stunde vorher|1 Tag vorher|"
                 "Keine",
                 "W momencie rozpoczęcia|5 minut wcześniej|10 minut wcześniej|30 minut wcześniej|"
                 "1 godzinę wcześniej|1 dzień wcześniej|Brak")


def repeats(g: Gen) -> list[str]:
    return words(g, "Never|Every day|Every week|Every 2 weeks|Every month|Every year|Custom",
                 "Nie|Täglich|Wöchentlich|Alle 2 Wochen|Monatlich|Jährlich|Benutzerdefiniert",
                 "Nigdy|Codziennie|Co tydzień|Co 2 tygodnie|Co miesiąc|Co rok|Niestandardowo")


def calendars(g: Gen) -> list[str]:
    return words(g, "Personal|Work|Family|Birthdays|Holidays|Local|Default|Favorites",
                 "Privat|Arbeit|Familie|Geburtstage|Feiertage|Lokal|Standard|Favoriten",
                 "Osobisty|Praca|Rodzina|Urodziny|Święta|Lokalny|Domyślny|Ulubione")


# ---- layout -------------------------------------------------------------------------------------------------
def status_bar(g: Gen, s: Screen) -> None:
    bar = s.add("WindowScene", "", h=0, advance=False)
    h, m = f"{g.r.randint(0, 23):02d}", f"{g.r.randint(0, 59):02d}"
    flex = s.add("Flex", f"{h}, :, {m}", bar, x=32, w=90, h=40, advance=False)
    for i, piece in enumerate((h, ":", m)):
        s.add("Text", piece, flex, x=32 + i * 30, w=28, h=36, advance=False)
    s.add("Text", str(g.r.randint(5, 100)), bar, x=612, w=60, h=32)


def page(g: Gen, head: str | Text = "", back: bool = True, app: str = CALENDAR, buttons: int = 0) -> tuple[Screen, int]:
    s = Screen(app)
    nav = s.add("Navigation", "", h=0, advance=False)
    body = s.add("NavDestinationContent" if back else "NavBarContent", "", nav, h=0, advance=False)
    bar = s.add("TitleBar", head if not back else "", body, h=0, advance=False)
    x = 32
    if back:
        b = s.add("BackButton", "", bar, flags=CLICK, x=24, w=80, h=80, advance=False)
        s.add("SymbolGlyph", "", b, x=40, w=48, h=48, advance=False)
        x = 120
    if head:
        s.add("Text", head, bar, x=x, w=648 - x - buttons * 96, h=64, advance=False)
    for i in range(buttons):
        b = s.add("Button", "", bar, flags=CLICK, x=600 - i * 96, w=80, h=80, advance=False)
        s.add("SymbolGlyph", "", b, x=616 - i * 96, w=48, h=48, advance=False)
    s.y += 96
    return s, body


def tab_bar(g: Gen, s: Screen, labels: list[str], selected: int, y: int | None = None) -> None:
    bar = s.add("TabBar", "", h=0, advance=False)
    w = 720 // len(labels)
    for i, lab in enumerate(labels):
        col = s.add("Column", "", bar, flags=CLICK + (["selected"] if i == selected else []), x=i * w, w=w, h=96,
                    advance=False)
        s.add("SymbolGlyph", "", col, x=i * w + w // 2 - 24, w=48, h=48, advance=False)
        s.y += 52
        s.add("Text", lab, col, x=i * w + 16, w=w - 32, h=32, advance=False)
        s.y -= 52
    s.y += 104


def view_tabs(g: Gen, s: Screen, selected: int) -> None:
    tab_bar(g, s, words(g, "Month|Week|Day|Schedule", "Monat|Woche|Tag|Termine", "Miesiąc|Tydzień|Dzień|Plan"),
            selected)


def clock_tabs(g: Gen, s: Screen, selected: int) -> None:
    tab_bar(g, s, words(g, "Alarm|World clock|Stopwatch|Timer", "Wecker|Weltuhr|Stoppuhr|Timer",
                        "Alarm|Zegar świata|Stoper|Minutnik"), selected)


def card(g: Gen, s: Screen, parent: int, head: str | Text, sub: str | Text = "", side: str | Text = "") -> None:
    row = s.row(parent, h=116)
    s.add("Divider", "", row, x=32, w=8, h=88, advance=False)
    s.add("Text", head, row, x=64, w=450, h=40, advance=False)
    if side:
        s.add("Text", side, row, x=528, w=160, h=32, advance=False)
    if sub:
        s.y += 48
        s.add("Text", sub, row, x=64, w=624, h=32, advance=False)
        s.y -= 48
    s.end_row(116)


def setting(g: Gen, s: Screen, parent: int, name: str, value: str | Text = "", toggle: bool = False) -> None:
    row = s.row(parent, h=96)
    s.add("Text", name, row, x=48, w=280, h=40, advance=False)
    if toggle:
        on = ["checked"] if g.r.random() < 0.5 else []
        s.add("Toggle", "", row, flags=["clickable", "checkable", *on], x=584, w=88, h=48, advance=False)
    else:
        if value:
            s.add("Text", value, row, x=344, w=300, h=40, advance=False)
        s.add("SymbolGlyph", "", row, x=660, w=24, h=40, advance=False)
    s.end_row(96)


def fab(g: Gen, s: Screen, parent: int) -> None:
    b = s.add("Button", g.r.choice(["", "", "+"]), parent, flags=CLICK, x=584, w=104, h=104, advance=False)
    s.add("SymbolGlyph", "", b, x=612, w=48, h=48, advance=False)
    s.y += 112


def dialog(g: Gen, s: Screen, head: str | Text, lines: list[str | Text], buttons: list[str]) -> None:
    d = s.add("Dialog", "", flags=CLICK, h=0, advance=False)
    s.add("Text", head, d, h=56)
    for line in lines:
        s.add("Text", line, d, h=40)
    w = 656 // len(buttons)
    for i, lab in enumerate(buttons):
        s.add("Button", lab, d, flags=CLICK, x=32 + i * w, w=w - 8, h=72, advance=(i == len(buttons) - 1))


def keyboard(g: Gen, s: Screen) -> None:
    board = s.add("Column", "", h=0, advance=False)
    for line in ("qwertyuiop", "asdfghjkl", "zxcvbnm"):
        row = s.add("Row", "", board, h=0, advance=False)
        for i, k in enumerate(line):
            s.add("Text", k, row, x=8 + i * (704 // len(line)), w=48, h=48, advance=False)
        s.y += 60
    row = s.add("Row", "", board, h=0, advance=False)
    for i, lab in enumerate(["?123", ",", L(g, "space", "Leerzeichen", "spacja"), ".",
                             L(g, "Done", "Fertig", "Gotowe")]):
        s.add("Text", lab, row, x=16 + i * 140, w=120, h=56, advance=False)
    s.y += 64


def month_head(g: Gen) -> str:
    mo = g.r.choice(MONTHS[g.lang])
    return g.r.choice([mo, f"{mo} 2026", f"{mo[:3]} 2026"])


def today(g: Gen) -> str:
    return L(g, "Today", "Heute", "Dzisiaj")


# ---- calendar -----------------------------------------------------------------------------------------------
@template("oh_calendar_month")
def month(g: Gen) -> Screen:
    s, body = page(g, month_head(g), back=False, buttons=g.r.randint(2, 3))
    s.add("Button", today(g), body, flags=CLICK, x=560, w=128, h=48)
    head = s.add("Row", "", body, h=0, advance=False)
    for i, wd in enumerate(weekdays(g)):
        s.add("Text", wd, head, x=16 + i * 100, w=88, h=32, advance=False)
    s.y += 40
    grid = s.add("Grid", "", body, flags=SCROLL, h=0, advance=False)
    first, selected = g.r.randrange(7), g.r.randint(1, 28)
    marks = {g.r.randint(1, 28): g.r.choice(holidays(g)) for _ in range(g.r.randint(0, 3))}
    shown = g.r.choice([14, 21, 35])
    start = 1 if shown == 35 else g.r.randint(1, 8)
    for i in range(shown):
        d = start + i - (first if shown == 35 else 0)
        d = d if 1 <= d <= 30 else (d % 30) + 1
        col, x = i % 7, 16 + (i % 7) * 100
        cell = s.add("GridItem", "", grid, flags=CLICK + (["selected"] if d == selected else []), x=x, w=96, h=84,
                     advance=False)
        s.add("Text", str(d), cell, x=x + 24, w=48, h=40, advance=False)
        if d in marks and chrome.usable(g, marks[d]):
            s.y += 44
            s.add("Text", marks[d], cell, x=x, w=96, h=28, advance=False)
            s.y -= 44
        if col == 6:
            s.y += 90
    s.y += 16
    s.add("Text", one(g, "Today|Selected day|Events", "Heute|Ausgewählter Tag|Termine",
                      "Dzisiaj|Wybrany dzień|Wydarzenia"), body, h=40)
    lst = s.add("List", "", body, flags=SCROLL, h=0, advance=False)
    if g.r.random() < 0.15:
        s.add("Text", one(g, "No events|No plans for this day", "Keine Termine|Nichts geplant",
                          "Brak wydarzeń|Brak planów na ten dzień"), lst, h=56)
    else:
        for _ in range(g.r.randint(1, 3)):
            card(g, s, lst, title(g), place(g) if g.r.random() < 0.4 else "", slot(g))
    fab(g, s, body)
    if g.r.random() < 0.7:
        view_tabs(g, s, 0)
    status_bar(g, s)
    return s


def week(g: Gen) -> Screen:
    n = g.r.randint(1, 52)
    s, body = page(g, g.r.choice([month_head(g), L(g, f"Week {n}", f"KW {n}", f"Tydzień {n}")]), back=False,
                   buttons=2)
    head = s.add("Row", "", body, h=0, advance=False)
    start = g.r.randint(1, 20)
    for i, wd in enumerate(weekdays(g)):
        col = s.add("Column", "", head, flags=CLICK, x=88 + i * 90, w=86, h=84, advance=False)
        s.add("Text", wd, col, x=96 + i * 90, w=70, h=28, advance=False)
        s.y += 32
        s.add("Text", str(start + i), col, x=104 + i * 90, w=56, h=40, advance=False)
        s.y -= 32
    s.y += 96
    grid = s.add("Scroll", "", body, flags=SCROLL, h=0, advance=False)
    hour = g.r.randint(6, 12)
    for i in range(g.r.randint(5, 8)):
        s.add("Text", f"{hour + i:02d}:00", grid, x=8, w=72, h=28, advance=False)
        for col in sorted(g.r.sample(range(7), g.r.choice([0, 1, 1, 2]))):
            block = s.add("Column", "", grid, flags=CLICK, x=88 + col * 90, w=86, h=100, advance=False)
            s.add("Text", title(g), block, x=90 + col * 90, w=82, h=64, advance=False)
            if g.r.random() < 0.2:
                s.y += 66
                s.add("Text", place(g), block, x=90 + col * 90, w=82, h=28, advance=False)
                s.y -= 66
        s.y += 112
    fab(g, s, body)
    view_tabs(g, s, 1)
    status_bar(g, s)
    return s


def day_view(g: Gen) -> Screen:
    s, body = page(g, g.r.choice([text(*day(g)), text(today(g)), text(month_head(g))]), back=False,
                   buttons=2)
    if g.r.random() < 0.5:
        row = s.row(body, h=72)
        s.add("Text", L(g, "All day", "Ganztägig", "Cały dzień"), row, x=16, w=130, h=36, advance=False)
        public = g.r.choice(holidays(g))
        s.add("Text", text(public) if g.r.random() < 0.5 and chrome.usable(g, public) else person_title(g), row,
              x=168, w=520, h=40, advance=False)
        s.end_row(72)
    grid = s.add("Scroll", "", body, flags=SCROLL, h=0, advance=False)
    hour = g.r.randint(6, 12)
    for i in range(g.r.randint(5, 8)):
        s.add("Text", f"{hour + i:02d}:00", grid, x=16, w=96, h=28, advance=False)
        s.add("Divider", "", grid, x=128, w=560, h=2, advance=False)
        if g.r.random() < 0.45:
            block = s.add("Column", "", grid, flags=CLICK, x=136, w=552, h=108, advance=False)
            s.add("Text", title(g), block, x=152, w=520, h=40, advance=False)
            s.y += 44
            s.add("Text", slot(g) if g.r.random() < 0.5 else place(g), block, x=152, w=520, h=32, advance=False)
            s.y -= 44
        s.y += 116
    fab(g, s, body)
    view_tabs(g, s, 2)
    status_bar(g, s)
    return s


@template("oh_calendar_agenda")
def agenda(g: Gen) -> Screen:
    s, body = page(g, one(g, "Schedule|Calendar|Upcoming", "Termine|Kalender|Demnächst",
                          "Plan|Kalendarz|Nadchodzące"), back=False, buttons=g.r.randint(1, 3))
    lst = s.add("List", "", body, flags=SCROLL, h=0, advance=False)
    for i in range(g.r.randint(2, 3)):
        head = text(*day(g))
        if i == 0 and g.r.random() < 0.5:
            head = text(one(g, "Today|Tomorrow", "Heute|Morgen", "Dzisiaj|Jutro"), " · ", *day(g))
        s.add("Text", head, lst, h=48)
        if g.r.random() < 0.25:
            public = g.r.choice(holidays(g))
            if chrome.usable(g, public):
                card(g, s, lst, public, one(g, "Public holiday|Holidays", "Feiertag|Feiertage",
                                            "Dzień wolny|Święta"))
        for _ in range(g.r.randint(1, 3)):
            k = g.r.random()
            sub = (place(g) if k < 0.5 else slot(g) if k < 0.75 else text(g.r.choice(calendars(g))) if k < 0.85
                   else text(L(g, "Organiser: ", "Organisation: ", "Organizator: "), ("NAME", g.name())))
            card(g, s, lst, title(g), sub, slot(g))
    fab(g, s, body)
    view_tabs(g, s, 3)
    status_bar(g, s)
    return s


@template("oh_calendar_timeline")
def timeline(g: Gen) -> Screen:
    """The two views with an hour ruler."""
    return g.r.choice([week, day_view])(g)


def notes_text(g: Gen) -> Text:
    k = g.r.random()
    if k < 0.45:
        return g.message()
    if k < 0.65:
        return text(L(g, "Bring a cake. ", "Kuchen mitbringen. ", "Zabrać tort. "), ("NAME", g.given()),
                    L(g, " books the table.", " reserviert den Tisch.", " rezerwuje stolik."))
    if k < 0.75:
        return text(L(g, "Door code ", "Türcode ", "Kod do drzwi "), ("SECRET", str(g.r.randint(1000, 9999))),
                    L(g, ", ring ", ", bitte anrufen: ", ", dzwonić: "), ("PHONE", g.phone()))
    return text(one(g, "Bring your laptop.|Agenda to follow.|Please be on time.|Dress code: casual.|"
                       "Remember the tickets.",
                    "Laptop mitbringen.|Tagesordnung folgt.|Bitte pünktlich sein.|Tickets nicht vergessen.",
                    "Weź laptopa.|Plan spotkania wkrótce.|Prosimy o punktualność.|Pamiętaj o biletach."))


@template("oh_calendar_event")
def event_detail(g: Gen) -> Screen:
    s, body = page(g, one(g, "Event details|Details|Event", "Termindetails|Details|Termin",
                          "Szczegóły wydarzenia|Szczegóły|Wydarzenie"), buttons=g.r.randint(0, 2))
    scroll = s.add("Scroll", "", body, flags=SCROLL, h=0, advance=False)
    s.add("Text", title(g, 0.55), scroll, h=64)
    s.add("Text", text(*day(g), g.r.choice([" ", " · ", ", "]), *between(g)), scroll, h=40)
    if g.r.random() < 0.3:
        s.add("Text", g.r.choice(repeats(g)[1:6]), scroll, h=32)
    if g.r.random() < 0.85:
        row = s.add("Row", "", scroll, flags=CLICK, h=0, advance=False)
        s.add("SymbolGlyph", "", row, x=32, w=40, h=40, advance=False)
        s.add("Text", place(g), row, x=96, w=592, h=48)
    setting(g, s, scroll, L(g, "Reminder", "Erinnerung", "Przypomnienie"), g.r.choice(reminders(g)))
    k = g.r.random()
    setting(g, s, scroll, L(g, "Calendar", "Kalender", "Kalendarz"),
            text(("EMAIL", g.email())) if k < 0.3 else g.r.choice(calendars(g)))
    if g.r.random() < 0.65:
        n = g.r.randint(1, 4)
        s.add("Text", one(g, f"Guests|Guests ({n})|Invitees", f"Gäste|Gäste ({n})|Eingeladene",
                          f"Goście|Goście ({n})|Zaproszeni"), scroll, h=48)
        for i in range(n):
            who = g.name()
            row = s.row(scroll, h=96)
            s.add("Text", g.initials(who) if g.r.random() < 0.5 else "", row, x=32, w=64, h=56, advance=False)
            s.add("Text", text(("EMAIL", g.email())) if g.r.random() < 0.2 else text(("NAME", who)), row, x=112,
                  w=380, h=40, advance=False)
            state = (one(g, "Organiser", "Organisator", "Organizator") if i == 0 else
                     one(g, "Accepted|Declined|Maybe|Pending", "Zugesagt|Abgesagt|Vielleicht|Offen",
                         "Przyjęte|Odrzucone|Może|Oczekuje"))
            s.add("Text", state, row, x=510, w=178, h=32, advance=False)
            s.end_row(96)
    if g.r.random() < 0.65:
        s.add("Text", L(g, "Notes", "Notizen", "Notatki"), scroll, h=40)
        s.add("Text", notes_text(g), scroll, h=96)
    bar = s.add("Row", "", body, h=0, advance=False)
    labels = words(g, "Edit|Delete|Share", "Bearbeiten|Löschen|Teilen", "Edytuj|Usuń|Udostępnij")
    for i, lab in enumerate(labels):
        s.add("Button", lab, bar, flags=CLICK, x=32 + i * 220, w=204, h=72, advance=(i == len(labels) - 1))
    status_bar(g, s)
    return s


@template("oh_calendar_event_form")
def event_form(g: Gen) -> Screen:
    s, body = page(g, one(g, "New event|Edit event", "Neuer Termin|Termin bearbeiten",
                          "Nowe wydarzenie|Edytuj wydarzenie"), buttons=1)
    scroll = s.add("List", "", body, flags=SCROLL, h=0, advance=False)
    filled = g.r.random() < 0.75

    def field(label: str, value: Text | str, hint: str, role: str = "TextInput", h: int = 80) -> None:
        if g.r.random() < 0.5:
            s.add("Text", label, scroll, h=32)
        s.add(role, value if filled and g.r.random() < 0.85 else "", scroll, flags=FIELD, h=h, hint=hint)

    head = L(g, "Title", "Titel", "Tytuł")
    field(head, title(g, 0.55), head)
    where = L(g, "Location", "Ort", "Lokalizacja")
    field(where, place(g), g.r.choice([where, L(g, "Add location", "Ort hinzufügen", "Dodaj lokalizację")]))
    setting(g, s, scroll, L(g, "All day", "Ganztägig", "Cały dzień"), toggle=True)
    on, times = day(g), between(g)
    for label, at in ((L(g, "Start", "Beginn", "Początek"), times[0]), (L(g, "End", "Ende", "Koniec"), times[2])):
        setting(g, s, scroll, label, text(*on, " ", at))
    setting(g, s, scroll, L(g, "Repeat", "Wiederholen", "Powtarzaj"), g.r.choice(repeats(g)))
    setting(g, s, scroll, L(g, "Reminder", "Erinnerung", "Przypomnienie"), g.r.choice(reminders(g)))
    if g.r.random() < 0.5:
        setting(g, s, scroll, L(g, "Calendar", "Kalender", "Kalendarz"),
                text(("EMAIL", g.email())) if g.r.random() < 0.35 else g.r.choice(calendars(g)))
    if g.r.random() < 0.5:
        guests = L(g, "Guests", "Gäste", "Goście")
        field(guests, text(("EMAIL", g.email())) if g.r.random() < 0.5 else text(("NAME", g.name())),
              L(g, "Add guests", "Gäste hinzufügen", "Dodaj gości"))
    if g.r.random() < 0.75:
        notes = L(g, "Notes", "Notizen", "Notatki")
        field(notes, notes_text(g), g.r.choice([notes, L(g, "Description", "Beschreibung", "Opis")]), "TextArea", 160)
    k = g.r.random()
    if k < 0.3:
        keyboard(g, s)
    elif k < 0.4:  # the date and time picker over the form
        d = s.add("Dialog", "", flags=CLICK, h=0, advance=False)
        s.add("Text", L(g, "Start", "Beginn", "Początek"), d, h=48)
        mo, dd = g.r.randrange(12), g.r.randint(2, 27)
        for i in (-1, 0, 1):
            s.add("Text", f"{dd + i} {MONTHS[g.lang][mo]}", d, x=32, w=300, h=48, advance=False)
            s.add("Text", f"{12 + i:02d}", d, x=392, w=80, h=48, advance=False)
            s.add("Text", f"{30 + i * 5:02d}", d, x=536, w=80, h=48)
        s.add("Button", L(g, "Cancel", "Abbrechen", "Anuluj"), d, flags=CLICK, w=320, h=72, advance=False)
        s.add("Button", "OK", d, flags=CLICK, x=368, w=320, h=72)
    else:
        s.add("Button", one(g, "Save|Done|Add event", "Speichern|Fertig|Hinzufügen", "Zapisz|Gotowe|Dodaj"), body,
              flags=CLICK, h=72)
    status_bar(g, s)
    return s


@template("oh_calendar_birthdays")
def birthdays(g: Gen) -> Screen:
    s, body = page(g, one(g, "Birthdays|Anniversaries|Important dates", "Geburtstage|Jahrestage|Wichtige Tage",
                          "Urodziny|Rocznice|Ważne daty"), buttons=1)
    lst = s.add("List", "", body, flags=SCROLL, h=0, advance=False)
    twin = g.given()
    s.add("Text", one(g, "Coming up|Upcoming|This month", "Demnächst|Anstehend|Diesen Monat",
                      "Wkrótce|Nadchodzące|W tym miesiącu"), lst, h=40)
    for i in range(g.r.randint(2, 4)):
        who = twin if i == 0 else g.given() if g.r.random() < 0.5 else g.name()
        n = g.r.randint(1, 90)
        k = g.r.random()
        if k < 0.35:
            head = owned(g, who, L(g, "'s birthday", "s Geburtstag", " – urodziny"))
        elif k < 0.55:
            head = text(("NAME", who))
        elif k < 0.75:
            head = text(L(g, "Wedding anniversary: ", "Hochzeitstag: ", "Rocznica ślubu: "), ("NAME", who),
                        " & ", ("NAME", g.given()))
        else:
            head = text(L(g, "Birthday: ", "Geburtstag: ", "Urodziny: "), ("NAME", who))
        sub = (text(*day(g)) if g.r.random() < 0.6
               else text(*day(g), L(g, f" · turns {n}", f" · wird {n}", f" · kończy {n} lat")))
        card(g, s, lst, head, sub, L(g, f"in {n} days", f"in {n} Tagen", f"za {n} dni"))
    s.add("Text", one(g, "Public holidays|Holidays", "Feiertage|Gesetzliche Feiertage", "Święta|Dni wolne"), lst, h=40)
    public = some(g, holidays(g), 2, 4)
    if g.r.random() < 0.6 and chrome.usable(g, saint(g, twin)):
        public.insert(0, saint(g, twin))
    for name in public:
        n = g.r.randint(2, 300)
        card(g, s, lst, name, f"{g.r.randint(1, 28)} {g.r.choice(MONTHS[g.lang])}",
             L(g, f"in {n} days", f"in {n} Tagen", f"za {n} dni"))
    fab(g, s, body)
    status_bar(g, s)
    return s


@template("oh_calendar_search")
def search(g: Gen) -> Screen:
    s, body = page(g, "")
    who = g.given()
    empty = g.r.random() < 0.25
    query = Text() if empty else text(("NAME", who)) if g.r.random() < 0.55 else text(plain_title(g))
    box = s.add("Search", "", body, flags=FIELD, x=120, w=568, h=80, advance=False)
    s.add("SearchField", query, box, flags=["clickable", "scrollable"], x=168, w=500, h=80,
          hint=L(g, "Search events", "Termine suchen", "Szukaj wydarzeń"))
    lst = s.add("List", "", body, flags=SCROLL, h=0, advance=False)
    if empty:
        s.add("Text", one(g, "Recent searches|Suggestions", "Letzte Suchen|Vorschläge",
                          "Ostatnie wyszukiwania|Sugestie"), lst, h=40)
        for lab in some(g, calendars(g) + holidays(g), 3, 6):
            s.add("Text", lab, lst, flags=CLICK, h=64)
    elif g.r.random() < 0.15:
        s.add("Text", one(g, "No matching events|No results", "Keine passenden Termine|Keine Ergebnisse",
                          "Brak pasujących wydarzeń|Brak wyników"), lst, h=64)
    else:
        n = g.r.randint(1, 12)
        s.add("Text", L(g, f"{n} events", f"{n} Termine", f"Wydarzenia: {n}"), lst, h=40)
        for _ in range(g.r.randint(2, 5)):
            head = person_title(g, who) if query.spans else text(query.s)
            if g.r.random() < 0.2 and chrome.usable(g, saint(g, who)):
                head = text(saint(g, who))
            card(g, s, lst, head, text(*day(g), ", ", ("DATE", clock(g))))
    if g.r.random() < 0.4:
        keyboard(g, s)
    status_bar(g, s)
    return s


@template("oh_calendar_reminder")
def reminder(g: Gen) -> Screen:
    """A due reminder or a confirmation over the calendar."""
    s, body = page(g, month_head(g), back=False, buttons=2)
    lst = s.add("List", "", body, flags=SCROLL, h=0, advance=False)
    for _ in range(g.r.randint(1, 2)):
        card(g, s, lst, title(g), place(g) if g.r.random() < 0.4 else "", slot(g))
    k = g.r.random()
    if k < 0.45:
        lines: list[str | Text] = [text(*between(g))]
        if g.r.random() < 0.7:
            lines.append(place(g))
        lines.append(one(g, "Event reminder|In 10 minutes|Starting now", "Terminerinnerung|In 10 Minuten|Beginnt jetzt",
                         "Przypomnienie|Za 10 minut|Zaczyna się teraz"))
        dialog(g, s, title(g, 0.55), lines, words(g, "Snooze|Dismiss", "Schlummern|Schließen", "Drzemka|Odrzuć"))
    elif k < 0.7:
        t = title(g, 0.55)
        head = Text().add(L(g, "Delete “", "„", "Usunąć „"))
        offset = len(head.s)
        head.s += t.s
        head.spans = [(a + offset, b + offset, typ) for a, b, typ in t.spans]
        head.add(L(g, "”?", "“ löschen?", "”?"))
        dialog(g, s, head, [one(g, "This can't be undone.|Delete all repeating events?",
                                "Dies kann nicht rückgängig gemacht werden.|Alle Wiederholungen löschen?",
                                "Tej operacji nie można cofnąć.|Usunąć wszystkie powtórzenia?")],
               words(g, "Cancel|Delete", "Abbrechen|Löschen", "Anuluj|Usuń"))
    elif k < 0.85:
        dialog(g, s, one(g, "Allow Calendar to access your calendar?|Allow Calendar to send notifications?",
                         "Kalender den Zugriff auf deinen Kalender erlauben?|Kalender Mitteilungen erlauben?",
                         "Zezwolić Kalendarzowi na dostęp do kalendarza?|Zezwolić na powiadomienia?"),
               [one(g, "Used to manage your events.|Used to remind you of events.", "Zum Verwalten deiner Termine.",
                    "Do zarządzania wydarzeniami.")],
               words(g, "Deny|Allow", "Ablehnen|Erlauben", "Odmów|Zezwól"))
    else:
        dialog(g, s, L(g, "Reminder", "Erinnerung", "Przypomnienie"), list(some(g, reminders(g), 4, 6)),
               words(g, "Cancel|OK", "Abbrechen|OK", "Anuluj|OK"))
    status_bar(g, s)
    return s


@template("oh_calendar_settings")
def settings(g: Gen) -> Screen:
    s, body = page(g, one(g, "Calendar settings|Settings|Manage calendars",
                          "Kalendereinstellungen|Einstellungen|Kalender verwalten",
                          "Ustawienia kalendarza|Ustawienia|Zarządzaj kalendarzami"))
    lst = s.add("List", "", body, flags=SCROLL, h=0, advance=False)
    s.add("Text", one(g, "Accounts|My calendars", "Konten|Meine Kalender", "Konta|Moje kalendarze"), lst, h=40)
    for _ in range(g.r.randint(1, 2)):
        card(g, s, lst, text(("NAME", g.name())) if g.r.random() < 0.4 else text(g.r.choice(calendars(g))),
             text(("EMAIL", g.email())))
    for name in some(g, calendars(g), 2, 5):
        setting(g, s, lst, name, toggle=True)
    s.add("Text", one(g, "General|Display|Reminders", "Allgemein|Anzeige|Erinnerungen",
                      "Ogólne|Wyświetlanie|Przypomnienia"), lst, h=40)
    rows = [
        (L(g, "Week starts on", "Woche beginnt am", "Początek tygodnia"),
         one(g, "Monday|Sunday|Saturday", "Montag|Sonntag|Samstag", "Poniedziałek|Niedziela|Sobota")),
        (L(g, "Default reminder", "Standarderinnerung", "Domyślne przypomnienie"), g.r.choice(reminders(g))),
        (L(g, "Time zone", "Zeitzone", "Strefa czasowa"),
         one(g, "GMT+01:00|GMT+02:00|Automatic", "GMT+01:00|Automatisch", "GMT+01:00|Automatycznie")),
        (L(g, "Show week numbers", "Wochennummern anzeigen", "Numery tygodni"), one(g, "On|Off", "Ein|Aus",
                                                                                     "Wł.|Wył.")),
        (L(g, "Holidays", "Feiertage", "Święta"), one(g, "Germany|Poland|China|United Kingdom",
                                                       "Deutschland|Österreich|Schweiz", "Polska|Niemcy")),
        (L(g, "Alert sound", "Benachrichtigungston", "Dźwięk powiadomień"),
         chrome.nameish(g, "ringtone")[1]),
        (L(g, "More", "Mehr", "Więcej"), ""),
        (L(g, "About", "Info", "Informacje"), ""),
    ]
    for name, value in g.r.sample(rows, g.r.randint(3, 6)):
        setting(g, s, lst, name, value)
    status_bar(g, s)
    return s


# ---- clock --------------------------------------------------------------------------------------------------
def alarm_label(g: Gen) -> Text:
    k = g.r.random()
    if k < 0.2:
        n = ("NAME", g.given())
        opts = {"en": [("Pick up ", n), ("Call ", n), (n, "'s medicine"), ("Wake ", n)],
                "de": [(n, " abholen"), (n, " anrufen"), (n, " wecken"), ("Medizin für ", n)],
                "pl": [("Odebrać: ", n), ("Zadzwonić: ", n), ("Obudzić: ", n), ("Leki: ", n)]}
        return text(*g.r.choice(opts[g.lang]))
    if k < 0.25:
        return text(L(g, "Pills: ", "Tabletten: ", "Tabletki: "), ("SENSITIVE", g.sensitive()))
    return text(one(g, "Alarm|Wake up|Work|Gym|School run|Take the bins out|Weekend|Meeting|Medicine|Default",
                    "Wecker|Aufstehen|Arbeit|Sport|Schule|Müll rausbringen|Wochenende|Besprechung|Medizin|Standard",
                    "Alarm|Pobudka|Praca|Siłownia|Szkoła|Wynieść śmieci|Weekend|Spotkanie|Leki|Domyślny"))


def alarm_repeat(g: Gen) -> str:
    days = weekdays(g)
    return g.r.choice([one(g, "Once|Every day|Weekdays|Weekends|Mon to Fri|Never",
                           "Einmal|Täglich|Werktags|Wochenende|Mo bis Fr|Nie",
                           "Raz|Codziennie|Dni robocze|Weekendy|Od pon. do pt.|Nigdy"),
                       ", ".join(days[i] for i in sorted(g.r.sample(range(7), g.r.randint(2, 4))))])


@template("oh_calendar_alarms")
def alarms(g: Gen) -> Screen:
    s, body = page(g, L(g, "Alarm", "Wecker", "Alarm"), back=False, app=CLOCK, buttons=g.r.randint(1, 2))
    if g.r.random() < 0.5:
        h, m = g.r.randint(1, 20), g.r.randint(1, 59)
        s.add("Text", L(g, f"Next alarm in {h} h {m} min", f"Nächster Wecker in {h} Std. {m} Min.",
                        f"Następny alarm za {h} godz. {m} min"), body, h=40)
    lst = s.add("List", "", body, flags=SCROLL, h=0, advance=False)
    for _ in range(g.r.randint(2, 6)):
        row = s.row(lst, h=128)
        s.add("Text", clock(g), row, x=32, w=220, h=64, advance=False)
        on = ["checked"] if g.r.random() < 0.6 else []
        s.add("Toggle", "", row, flags=["clickable", "checkable", *on], x=584, w=88, h=48, advance=False)
        s.y += 72
        if g.r.random() < 0.75:
            s.add("Text", alarm_label(g), row, x=32, w=300, h=32, advance=False)
            s.add("Text", alarm_repeat(g), row, x=344, w=230, h=32, advance=False)
        else:
            s.add("Text", alarm_repeat(g), row, x=32, w=400, h=32, advance=False)
        s.y -= 72
        s.end_row(128)
    fab(g, s, body)
    if g.r.random() < 0.15:
        dialog(g, s, alarm_label(g), [clock(g)],
               words(g, "Snooze|Stop", "Schlummern|Stopp", "Drzemka|Zatrzymaj"))
    clock_tabs(g, s, 0)
    status_bar(g, s)
    return s


@template("oh_calendar_alarm_edit")
def alarm_edit(g: Gen) -> Screen:
    s, body = page(g, one(g, "New alarm|Edit alarm", "Neuer Wecker|Wecker bearbeiten", "Nowy alarm|Edytuj alarm"),
                   app=CLOCK, buttons=1)
    picker = s.add("TimePicker", "", body, flags=SCROLL, h=0, advance=False)
    h, m = g.r.randint(2, 21), g.r.randint(2, 57)
    for i in (-2, -1, 0, 1, 2):
        s.add("Text", f"{h + i:02d}", picker, x=216, w=96, h=48, advance=False)
        s.add("Text", f"{m + i:02d}", picker, x=408, w=96, h=48)
    lst = s.add("List", "", body, flags=SCROLL, h=0, advance=False)
    setting(g, s, lst, L(g, "Repeat", "Wiederholen", "Powtarzaj"), alarm_repeat(g))
    name = L(g, "Name", "Name", "Nazwa")
    setting(g, s, lst, name, alarm_label(g))
    setting(g, s, lst, L(g, "Ringtone", "Klingelton", "Dzwonek"), chrome.nameish(g, "ringtone")[1])
    mins = g.r.choice([5, 10, 15])
    setting(g, s, lst, L(g, "Snooze", "Schlummern", "Drzemka"),
            L(g, f"{mins} minutes", f"{mins} Minuten", f"{mins} minut"))
    setting(g, s, lst, L(g, "Vibration", "Vibration", "Wibracje"), toggle=True)
    if g.r.random() < 0.3:
        d = len(s.nodes)  # the id the dialog gets
        dialog(g, s, name, [], words(g, "Cancel|OK", "Abbrechen|OK", "Anuluj|OK"))
        s.add("TextInput", alarm_label(g), d, flags=FIELD, h=80, hint=name)
        if g.r.random() < 0.6:
            keyboard(g, s)
    else:
        s.add("Button", one(g, "Save|Done", "Speichern|Fertig", "Zapisz|Gotowe"), body, flags=CLICK, h=72)
    status_bar(g, s)
    return s


def cities(g: Gen) -> list[str]:
    names = "Victoria|Austin|Santiago|Charlotte|Florence|Sydney|Adelaide|Jackson|Washington|Madison|Kingston|"
    return words(
        g,
        names + "Beijing|London|New York|Tokyo|Cairo|Dubai|Toronto|Lisbon",
        names + "Peking|London|New York|Tokio|Kairo|Dubai|Wien|Lissabon",
        names + "Pekin|Londyn|Nowy Jork|Tokio|Kair|Dubaj|Wiedeń|Lizbona")


@template("oh_calendar_world_clock")
def world_clock(g: Gen) -> Screen:
    stop = g.r.random() < 0.25
    head = L(g, "Stopwatch", "Stoppuhr", "Stoper") if stop else L(g, "World clock", "Weltuhr", "Zegar świata")
    s, body = page(g, head, back=False, app=CLOCK, buttons=1)
    if stop:
        s.add("Text", f"{g.r.randint(0, 59):02d}:{g.r.randint(0, 59):02d}.{g.r.randint(0, 99):02d}", body, h=120)
        lst = s.add("List", "", body, flags=SCROLL, h=0, advance=False)
        for i in range(g.r.randint(0, 5), 0, -1):
            card(g, s, lst, L(g, f"Lap {i}", f"Runde {i}", f"Okrążenie {i}"), "",
                 f"00:{g.r.randint(0, 59):02d}.{g.r.randint(0, 99):02d}")
        labels = words(g, "Reset|Start|Lap", "Zurücksetzen|Start|Runde", "Resetuj|Start|Okrążenie")
        for i, lab in enumerate(labels):
            s.add("Button", lab, body, flags=CLICK, x=32 + i * 220, w=204, h=80, advance=(i == len(labels) - 1))
        clock_tabs(g, s, 2)
    else:
        s.add("Text", clock(g), body, h=120)
        s.add("Text", f"{g.r.choice(weekdays(g))}, {g.r.randint(1, 28)} {g.r.choice(MONTHS[g.lang])}", body, h=40)
        lst = s.add("List", "", body, flags=SCROLL, h=0, advance=False)
        for city in some(g, cities(g), 2, 6):
            n = g.r.randint(1, 9)
            diff = one(g, f"Today, +{n} h|Yesterday, -{n} h|Tomorrow, +{n} h",
                       f"Heute, +{n} Std.|Gestern, -{n} Std.|Morgen, +{n} Std.",
                       f"Dzisiaj, +{n} godz.|Wczoraj, -{n} godz.|Jutro, +{n} godz.")
            card(g, s, lst, city, diff, clock(g))
        fab(g, s, body)
        clock_tabs(g, s, 1)
    status_bar(g, s)
    return s
