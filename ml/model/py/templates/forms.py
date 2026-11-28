"""Family "forms": public-service, HR and school forms, settings pages, permission dialogs and file pickers.

Labels by construction (EN/DE/PL). Personal or not is decided by the slot: `person` / `firm` fill slots about the
user or people they know, `lookalike` fills slots that name a thing (a form template, an app, a theme, a course)
with the same kind of string, often the very string an earlier screen used for a person. Synthetic data only.
"""

from __future__ import annotations

from gen import Gen, Screen, Text, text
from templates import template

RECENT = 24  # how many person strings stay available to harmless slots


# ---- same-string pool ----------------------------------------------------------------------------------------
def _recent(g: Gen) -> list[str]:
    if not hasattr(g, "forms_recent"):
        g.forms_recent = []
    return g.forms_recent


def _remember(g: Gen, value: str) -> str:
    pool = _recent(g)
    pool.append(value)
    del pool[:-RECENT]
    return value


def lookalike(g: Gen) -> str:
    """A name-like string for a harmless slot: half the time one that was personal a few screens ago."""
    pool = _recent(g)
    if pool and g.r.random() < 0.5:
        return g.r.choice(pool)
    return _remember(g, g.decoy())


def person(g: Gen) -> tuple[str, str]:
    pool = _recent(g)
    if pool and g.r.random() < 0.15:
        return "NAME", g.r.choice(pool)
    return "NAME", _remember(g, g.name())


def firm(g: Gen) -> tuple[str, str]:
    return "ORG", _remember(g, g.org())


# ---- layout pieces -------------------------------------------------------------------------------------------
def tr(g: Gen, en: str, de: str, pl: str) -> str:
    return {"en": en, "de": de, "pl": pl}[g.lang]


def pick(g: Gen, en: str, de: str, pl: str) -> str:
    """One of the "|"-separated options of the screen's language."""
    return g.r.choice(tr(g, en, de, pl).split("|"))


def title_bar(g: Gen, s: Screen, title: str | Text) -> None:
    g.header(s, title, back=g.r.random() < 0.7)
    if g.r.random() < 0.25:
        s.add("Text", pick(g, "Step 1 of 3|Step 2 of 4|Draft saved|All changes saved|Required fields *",
                           "Schritt 1 von 3|Schritt 2 von 4|Entwurf gespeichert|Pflichtfelder *",
                           "Krok 1 z 3|Krok 2 z 4|Zapisano wersję roboczą|Pola wymagane *"), h=28)


def section(g: Gen, s: Screen, en: str, de: str, pl: str, parent: int = 0) -> None:
    head = pick(g, en, de, pl)
    s.add("Text", head.upper() if g.r.random() < 0.25 else head, parent, h=36)


def field(g: Gen, s: Screen, label: str, value: Text, layout: str, role: str = "TextInput", parent: int = 0) -> None:
    """One form field. layout: "above" label over the input, "left" label beside it, "hint" no label node,
    "read" a label over a read-only value, "read-left" a read-only value beside its label."""
    read = layout.startswith("read")
    editable = [] if read else ["clickable", "editable"]
    if read:
        role = "Text"
    elif role == "Select":
        editable = ["clickable"]
    filled = read or g.r.random() < 0.82
    shown = value if filled else text("")
    hint = "" if filled else label
    if layout in ("left", "read-left"):
        s.add("Text", label, parent, h=56, w=220, advance=False)
        s.add(role, shown, parent, flags=editable, hint=hint, x=268, w=420)
    elif layout == "hint":
        s.add(role, shown, parent, flags=editable, hint=label, h=64)
    else:
        s.add("Text", label, parent, h=28)
        s.add(role, shown, parent, flags=editable, hint=hint, h=56)


def choices(g: Gen, s: Screen, role: str, options: list[str], k: int) -> None:
    """A radio group or checkbox list: harmless option labels."""
    chosen = g.r.randrange(k)
    for i, opt in enumerate(g.r.sample(options, k)):
        flags = ["clickable", "checkable"] + (["checked"] if i == chosen else [])
        s.add(role, "", flags=flags, x=32, w=48, h=48, advance=False)
        s.add("Text", opt, x=96, h=48)


def footer(g: Gen, s: Screen) -> None:
    s.add("Button", pick(g, "Save draft|Back|Cancel|Previous|Discard", "Entwurf speichern|Zurück|Abbrechen|Verwerfen",
                         "Zapisz szkic|Wstecz|Anuluj|Odrzuć"), flags=["clickable"], w=300, advance=False)
    s.add("Button", pick(g, "Submit|Continue|Next|Apply|Send request|Sign and send",
                         "Absenden|Weiter|Beantragen|Antrag senden|Unterschreiben",
                         "Wyślij|Dalej|Złóż wniosek|Podpisz"), flags=["clickable"], x=380, w=300)


def status(g: Gen) -> str:
    return pick(g, "Pending|Approved|Rejected|In review|Draft|Submitted|Completed|Overdue|Withdrawn|Open|Closed",
                "Ausstehend|Genehmigt|Abgelehnt|In Prüfung|Entwurf|Eingereicht|Erledigt|Überfällig|Offen",
                "Oczekuje|Zatwierdzony|Odrzucony|W trakcie|Szkic|Złożony|Zakończony|Zaległy|Otwarty")


def department(g: Gen) -> str:
    return pick(g, "Finance|Marketing|Human Resources|Engineering|Sales|Legal|Operations|Support|Design|Facilities",
                "Finanzen|Vertrieb|Personalwesen|Entwicklung|Rechtsabteilung|Betrieb|Einkauf|Kundendienst",
                "Finanse|Marketing|Kadry|Sprzedaż|Dział Prawny|Logistyka|Obsługa Klienta|Produkcja")


def service(g: Gen) -> str:
    return pick(g, "Residence Registration|Parking Permit|Passport Renewal|Waste Collection|Dog Licence|"
                   "Marriage Certificate|Building Permit|Tax Return|Library Card|Driving Licence|Housing Benefit",
                "Wohnsitzanmeldung|Parkausweis|Reisepass|Müllabfuhr|Hundesteuer|Eheurkunde|Baugenehmigung|"
                "Steuererklärung|Bibliotheksausweis|Führerschein|Wohngeld",
                "Meldunek|Karta Parkingowa|Paszport|Wywóz Śmieci|Akt Małżeństwa|Pozwolenie na Budowę|"
                "Zeznanie Podatkowe|Karta Biblioteczna|Prawo Jazdy|Dodatek Mieszkaniowy")


def subject(g: Gen) -> str:
    return pick(g, "Mathematics|English|Art|History|Biology|Physical Education|Music|Chemistry|Geography|Drama",
                "Mathematik|Deutsch|Kunst|Geschichte|Biologie|Sport|Musik|Chemie|Erdkunde|Religion",
                "Matematyka|Język Polski|Plastyka|Historia|Biologia|Wychowanie Fizyczne|Muzyka|Chemia|Przyroda")


# ---- templates -----------------------------------------------------------------------------------------------
@template("civic_application")
def civic_application(g: Gen) -> Screen:
    s = Screen("train.civic")
    title_bar(g, s, service(g))
    section(g, s, "Applicant|Personal details|Your details|Contact information",
            "Antragsteller|Persönliche Angaben|Kontaktdaten", "Wnioskodawca|Dane osobowe|Dane kontaktowe")
    layout = g.r.choice(["above", "left", "hint"])
    fields = [
        (pick(g, "Full name|Applicant name|Surname and first name", "Vor- und Nachname|Name",
              "Imię i nazwisko|Wnioskodawca"), lambda: text(person(g))),
        (pick(g, "Date of birth|Born on", "Geburtsdatum", "Data urodzenia"), lambda: text(("DATE", g.date()))),
        (pick(g, "National ID number|Passport number|Tax number", "Ausweisnummer|Steuernummer",
              "Numer dowodu|Numer paszportu"), lambda: text(("ID", g.code()))),
        (pick(g, "Home address|Street and number", "Anschrift|Straße und Hausnummer",
              "Adres zamieszkania|Ulica i numer"), lambda: text(("ADDRESS", g.address()))),
        (pick(g, "Phone|Telephone", "Telefon|Rufnummer", "Telefon|Numer telefonu"), lambda: text(("PHONE", g.phone()))),
        (pick(g, "Email|Email address", "E-Mail|E-Mail-Adresse", "E-mail|Adres e-mail"),
         lambda: text(("EMAIL", g.email()))),
        (pick(g, "Spouse or partner|Emergency contact|Landlord's name",
              "Ehepartner|Notfallkontakt|Name des Vermieters",
              "Małżonek|Kontakt w nagłych wypadkach|Wynajmujący"), lambda: text(person(g))),
    ]
    start = g.r.randrange(3)
    for label, value in fields[start:start + g.r.randint(3, 5)]:
        field(g, s, label, value(), layout)
    if g.r.random() < 0.5:
        field(g, s, pick(g, "Office|District|Country", "Amt|Bezirk|Land", "Urząd|Dzielnica|Kraj"),
              text(pick(g, "Central Office|North District|Germany|Citizen Centre",
                        "Bürgeramt Mitte|Bezirk Nord|Österreich|Rathaus",
                        "Urząd Miasta|Dzielnica Północ|Polska|Biuro Obsługi")), "above", role="Select")
    if g.r.random() < 0.5:
        section(g, s, "Marital status|Delivery method", "Familienstand|Zustellung", "Stan cywilny|Sposób odbioru")
        choices(g, s, "Radio", tr(g, "Single|Married|Widowed|By post|Pick up in person|Online only",
                                  "Ledig|Verheiratet|Verwitwet|Per Post|Persönliche Abholung|Nur online",
                                  "Wolny|Zamężna|Wdowiec|Pocztą|Odbiór osobisty|Tylko online").split("|"), 3)
    if g.r.random() < 0.6:
        s.add("Checkbox", "", flags=["clickable", "checkable"], w=48, h=48, advance=False)
        s.add("Text", pick(g, "I confirm the information is correct|I accept the Privacy Notice",
                           "Ich bestätige die Richtigkeit|Datenschutzerklärung akzeptieren",
                           "Potwierdzam prawdziwość danych|Akceptuję Politykę Prywatności"), x=96, h=48)
    footer(g, s)
    return s


@template("service_portal")
def service_portal(g: Gen) -> Screen:
    s = Screen("train.civic")
    title_bar(g, s, pick(g, "Citizen Services|City Portal|My Applications", "Bürgerservice|Stadtportal|Meine Anträge",
                         "Usługi dla Mieszkańców|Portal Miejski|Moje Wnioski"))
    if g.r.random() < 0.6:
        hello = pick(g, "Welcome, |Signed in as |Hello ", "Willkommen, |Angemeldet als |Hallo ",
                     "Witaj, |Zalogowano jako |Dzień dobry, ")
        s.add("Text", text(hello, person(g)), h=40)
    s.add("Search", "", flags=["clickable", "editable"],
          hint=pick(g, "Search services|Find a form", "Dienste suchen|Formular finden", "Szukaj usług|Znajdź formularz"))
    for i, tab in enumerate(g.r.sample(tr(g, "Popular|Family|Mobility|Housing|Business|Health",
                                          "Beliebt|Familie|Mobilität|Wohnen|Gewerbe|Gesundheit",
                                          "Popularne|Rodzina|Transport|Mieszkanie|Firma|Zdrowie").split("|"), 3)):
        s.add("Button", tab, flags=["clickable"], x=32 + i * 220, w=200, h=48, advance=i == 2)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(3, 6)):
        row = s.row(lst, h=110)
        mine = g.r.random() < 0.3
        # a saved template's title is a thing's name; an application "for X" names a person
        head = (text(pick(g, "Application for |Request for |Permit: ", "Antrag für |Ausweis für |Bescheid für ",
                          "Wniosek dla |Sprawa: |Zezwolenie dla "), person(g)) if mine
                else text(lookalike(g)) if g.r.random() < 0.2 else text(service(g)))
        s.add("Text", head, row, h=40, w=480, advance=False)
        s.add("Text", status(g), row, x=540, w=150, h=32, advance=False)
        s.y += 44
        if mine:
            sub = text(pick(g, "Ref. |Case ", "Az. |Vorgang ", "Nr sprawy |Sygn. "), ("ID", g.code()))
        else:
            sub = text(pick(g, "Online form|Appointment required|Fee applies|Free of charge|PDF, 2 pages",
                            "Online-Formular|Termin erforderlich|Gebührenpflichtig|Kostenlos|PDF, 2 Seiten",
                            "Formularz online|Wymagana wizyta|Opłata|Bezpłatnie|PDF, 2 strony"))
        s.add("Text", sub, row, h=32, advance=False)
        s.y -= 44
        s.end_row(110)
    s.add("Button", pick(g, "Book appointment|Show all|Help Centre", "Termin buchen|Alle anzeigen|Hilfe",
                         "Umów wizytę|Pokaż wszystkie|Pomoc"), flags=["clickable"])
    return s


@template("case_status")
def case_status(g: Gen) -> Screen:
    s = Screen("train.civic")
    title_bar(g, s, text(pick(g, "Case |Application ", "Vorgang |Antrag ", "Sprawa |Wniosek "), ("ID", g.code())))
    s.add("Text", service(g), h=48)
    s.add("Text", status(g), h=32, w=200)
    rows = [(pick(g, "Applicant|Submitted by", "Antragsteller|Eingereicht von", "Wnioskodawca|Złożył"),
             text(person(g))),
            (pick(g, "Case officer|Your contact", "Sachbearbeitung|Ansprechperson", "Urzędnik|Opiekun sprawy"),
             text(person(g))),
            (pick(g, "Submitted|Decision due", "Eingereicht am|Frist", "Data złożenia|Termin"),
             text(("DATE", g.date()))),
            (pick(g, "Fee|Amount due", "Gebühr|Offener Betrag", "Opłata|Do zapłaty"), text(("AMOUNT", g.amount()))),
            (pick(g, "Send to|Mailing address", "Zustelladresse|Anschrift", "Adres do doręczeń|Adres"),
             text(("ADDRESS", g.address()))),
            (pick(g, "Category|Department|Channel", "Kategorie|Abteilung|Eingang", "Kategoria|Wydział|Kanał"),
             text(department(g) if g.r.random() < 0.6 else service(g)))]
    for label, value in g.r.sample(rows, g.r.randint(3, 6)):
        field(g, s, label, value, "read-left" if g.r.random() < 0.4 else "read")
    section(g, s, "History|Timeline|Documents", "Verlauf|Chronik|Unterlagen", "Historia|Przebieg|Dokumenty")
    for _ in range(g.r.randint(2, 4)):
        s.add("Text", text(("DATE", g.date())), w=180, h=32, advance=False)
        event = (text(pick(g, "Reviewed by |Note from |Assigned to ", "Geprüft von |Notiz von |Zugewiesen an ",
                           "Sprawdzone przez |Notatka od |Przydzielono: "), person(g)) if g.r.random() < 0.3
                 else text(pick(g, "Received|Documents requested|Payment confirmed|Under review|Decision sent",
                                "Eingegangen|Unterlagen angefordert|Zahlung bestätigt|In Bearbeitung|Bescheid versandt",
                                "Przyjęto|Prośba o dokumenty|Płatność potwierdzona|W weryfikacji|Wysłano decyzję")))
        s.add("Text", event, x=232, h=32)
    s.add("Button", pick(g, "Upload document|Contact office|Withdraw", "Dokument hochladen|Amt kontaktieren|Zurückziehen",
                         "Dodaj dokument|Kontakt z urzędem|Wycofaj"), flags=["clickable"])
    return s


@template("leave_request")
def leave_request(g: Gen) -> Screen:
    s = Screen("train.hr")
    title_bar(g, s, pick(g, "Leave request|Time off|Expense claim|Onboarding", "Urlaubsantrag|Abwesenheit|Spesen",
                         "Wniosek urlopowy|Nieobecność|Delegacja"))
    layout = g.r.choice(["above", "left", "read"])
    field(g, s, pick(g, "Employee|Requested by", "Mitarbeiter|Antrag von", "Pracownik|Wnioskuje"), text(person(g)), layout)
    field(g, s, pick(g, "Leave type|Category|Project", "Art|Kategorie|Projekt", "Rodzaj|Kategoria|Projekt"),
          text(lookalike(g)) if g.r.random() < 0.15 else
          text(pick(g, "Annual leave|Sick leave|Parental leave|Unpaid leave|Training|Remote work",
                    "Erholungsurlaub|Krankheit|Elternzeit|Sonderurlaub|Weiterbildung|Homeoffice",
                    "Urlop wypoczynkowy|Zwolnienie|Urlop rodzicielski|Urlop bezpłatny|Szkolenie|Praca zdalna")),
          layout, role="Select")
    field(g, s, pick(g, "From|Start date|First day", "Von|Beginn", "Od|Początek"), text(("DATE", g.date())), layout)
    field(g, s, pick(g, "Until|End date|Last day", "Bis|Ende", "Do|Koniec"), text(("DATE", g.date())), layout)
    field(g, s, pick(g, "Approver|Manager|Cover person", "Genehmiger|Vorgesetzte Person|Vertretung",
                     "Akceptujący|Przełożony|Zastępstwo"), text(person(g)), layout)
    if g.r.random() < 0.6:
        k = g.r.random()
        note = (text(("NAME", g.given()), pick(g, " will take over my tasks.", " übernimmt meine Aufgaben.",
                                                " przejmie moje zadania.")) if k < 0.35
                else text(pick(g, "Reason: |Note: ", "Grund: |Notiz: ", "Powód: |Uwaga: "),
                          ("SENSITIVE", g.sensitive())) if k < 0.65
                else text(pick(g, "Family trip, back on Monday.|Handover is done.|Lunch break moved.",
                               "Familienreise, ab Montag zurück.|Übergabe ist erledigt.",
                               "Wyjazd rodzinny, wracam w poniedziałek.|Przekazanie zakończone.")))
        field(g, s, pick(g, "Comment|Notes|Reason", "Kommentar|Bemerkung|Begründung", "Komentarz|Uwagi|Uzasadnienie"),
              note, "above", role="TextArea")
    s.add("Text", text(pick(g, "Remaining days: |Balance: ", "Resturlaub: |Saldo: ", "Pozostałe dni: |Saldo: "),
                       str(g.r.randint(0, 30))), h=32)
    footer(g, s)
    return s


@template("hr_requests")
def hr_requests(g: Gen) -> Screen:
    s = Screen("train.hr")
    title_bar(g, s, pick(g, "Approvals|Team|Staff Directory|Requests", "Genehmigungen|Team|Mitarbeiterverzeichnis",
                         "Akceptacje|Zespół|Książka Adresowa|Wnioski"))
    for i, tab in enumerate(tr(g, "All|Pending|Approved", "Alle|Offen|Genehmigt", "Wszystkie|Oczekujące|Gotowe").split("|")):
        s.add("Button", tab, flags=["clickable"], x=32 + i * 220, w=200, h=48, advance=i == 2)
    kind = g.r.choice(["requests", "directory", "templates"])
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(3, 7)):
        row = s.row(lst, h=110)
        if kind == "templates":  # document templates and policies: name-like titles that name no person
            head = text(lookalike(g))
            sub = text(pick(g, "Policy|Template|Checklist|Handbook|docx|pdf", "Richtlinie|Vorlage|Checkliste|Handbuch|pdf",
                            "Regulamin|Szablon|Lista kontrolna|Poradnik|pdf"))
            tag = pick(g, "View|Copy|New|Updated", "Ansehen|Kopieren|Neu|Aktualisiert", "Podgląd|Kopiuj|Nowy")
        else:
            who = person(g)
            if g.r.random() < 0.5:
                s.add("Text", g.initials(who[1]), row, h=72, w=72, advance=False)
            head = text(who)
            if kind == "directory":
                sub = (text(department(g)) if g.r.random() < 0.5 else text(("EMAIL", g.email()))
                       if g.r.random() < 0.5 else text(("PHONE", g.phone())))
                tag = pick(g, "Online|Away|On leave|Remote|In office", "Online|Abwesend|Im Urlaub|Homeoffice|Im Büro",
                           "Dostępny|Nieobecny|Na urlopie|Zdalnie|W biurze")
            else:
                sub = text(pick(g, "Leave|Expenses|Overtime|Equipment|Travel|Lunch allowance",
                                "Urlaub|Spesen|Überstunden|Ausstattung|Dienstreise|Essenszuschuss",
                                "Urlop|Wydatki|Nadgodziny|Sprzęt|Delegacja|Dofinansowanie"), " · ",
                           ("DATE", g.date()))
                tag = status(g)
        s.add("Text", head, row, x=128, h=40, w=380, advance=False)
        s.add("Text", tag, row, x=540, w=150, h=32, advance=False)
        s.y += 44
        s.add("Text", sub, row, x=128, h=32, advance=False)
        s.y -= 44
        s.end_row(110)
    s.add("Button", pick(g, "New request|Export|Invite", "Neuer Antrag|Exportieren|Einladen",
                         "Nowy wniosek|Eksportuj|Zaproś"), flags=["clickable"])
    return s


@template("school_form")
def school_form(g: Gen) -> Screen:
    s = Screen("train.school")
    title_bar(g, s, pick(g, "Absence note|Enrolment|Trip consent|Parent portal",
                         "Entschuldigung|Anmeldung|Einverständnis|Elternportal",
                         "Usprawiedliwienie|Zapisy|Zgoda na wycieczkę|Dziennik"))
    layout = g.r.choice(["above", "left", "hint"])
    field(g, s, pick(g, "Student|Child's name|Pupil", "Schüler|Name des Kindes", "Uczeń|Imię dziecka"),
          text(person(g)), layout)
    field(g, s, pick(g, "Class|Year group", "Klasse|Jahrgang", "Klasa|Rocznik"),
          text(tr(g, "Grade ", "Klasse ", "Klasa "), f"{g.r.randint(1, 12)}{g.r.choice('ABC')}"), layout, role="Select")
    if g.r.random() < 0.7:
        field(g, s, pick(g, "School|Previous school", "Schule|Bisherige Schule", "Szkoła|Poprzednia szkoła"),
              text(firm(g)), layout)
    field(g, s, pick(g, "Parent or guardian|Signed by", "Erziehungsberechtigte|Unterschrift",
                     "Rodzic lub opiekun|Podpis"), text(person(g)), layout)
    if g.r.random() < 0.5:
        field(g, s, pick(g, "Contact phone", "Telefon für Rückfragen", "Telefon kontaktowy"),
              text(("PHONE", g.phone())), layout)
    if g.r.random() < 0.6:
        reason = (text(("SENSITIVE", g.sensitive())) if g.r.random() < 0.4 else
                  text(pick(g, "Fever|Family event|Sports day|Bus delay|Lunch only",
                            "Fieber|Familienfeier|Sporttag|Busverspätung|Nur Mittagessen",
                            "Gorączka|Uroczystość rodzinna|Zawody|Spóźniony autobus|Tylko obiad")))
        field(g, s, pick(g, "Reason|Remarks", "Grund|Anmerkungen", "Powód|Uwagi"), reason, "above", role="TextArea")
    section(g, s, "Subjects|Electives|Clubs", "Fächer|Wahlfächer|Arbeitsgemeinschaften", "Przedmioty|Zajęcia|Koła")
    names = [lookalike(g) if g.r.random() < 0.2 else subject(g) for _ in range(g.r.randint(2, 4))]
    for name in dict.fromkeys(names):
        s.add("Checkbox", "", flags=["clickable", "checkable"], w=48, h=48, advance=False)
        s.add("Text", name, x=96, h=48, w=400, advance=False)
        s.add("Text", pick(g, "Mon|Tue|Thu|Full|Waiting list", "Mo|Di|Do|Belegt|Warteliste",
                           "Pon|Wt|Czw|Brak miejsc|Lista rezerwowa"), x=540, w=150, h=48)
    footer(g, s)
    return s


@template("account_settings")
def account_settings(g: Gen) -> Screen:
    s = Screen("train.settings")
    kind = g.r.choice(["main", "network", "devices", "look"])
    title = {"main": pick(g, "Settings|Account", "Einstellungen|Konto", "Ustawienia|Konto"),
             "network": pick(g, "WLAN|Network & internet", "WLAN|Netzwerk", "Wi-Fi|Sieć i internet"),
             "devices": pick(g, "Bluetooth|Connected devices", "Bluetooth|Verbundene Geräte",
                             "Bluetooth|Połączone urządzenia"),
             "look": pick(g, "Themes|Sounds|Keyboard", "Designs|Töne|Tastatur", "Motywy|Dźwięki|Klawiatura")}[kind]
    title_bar(g, s, title)
    if kind == "main" and g.r.random() < 0.8:
        who = person(g)
        row = s.row(0, h=120)
        s.add("Text", g.initials(who[1]), row, h=88, w=88, advance=False)
        s.add("Text", text(who), row, x=144, h=40, advance=False)
        s.y += 44
        s.add("Text", text(("EMAIL", g.email())) if g.r.random() < 0.7 else
              text(pick(g, "Account, backup, payments", "Konto, Backup, Zahlungen", "Konto, kopia, płatności")),
              row, x=144, h=32, advance=False)
        s.y -= 44
        s.end_row(120)
    section(g, s, "General|Preferences|Available|Saved|Other options",
            "Allgemein|Einstellungen|Verfügbar|Gespeichert|Weitere Optionen",
            "Ogólne|Preferencje|Dostępne|Zapisane|Inne opcje")
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(4, 8)):
        row = s.row(lst, h=100)
        k = g.r.random()
        if kind in ("network", "devices"):
            if k < 0.3:  # a network or device named after its owner
                name = g.given()
                head = (text(pick(g, "Phone of |Watch of ", "Handy von |Uhr von ", "Telefon: |Zegarek: "), ("NAME", name))
                        if g.lang == "pl" or g.r.random() < 0.4
                        else text(("NAME", name), pick(g, "'s Phone|'s iPad|'s Headphones", "", "")) if g.lang == "en"
                        else text(("NAME", name + "s"), pick(g, "", " Handy| Tablet| Kopfhörer", "")))
            elif k < 0.45:
                head = text(lookalike(g))
            else:
                head = text(g.r.choice(["HomeNet-5G", "Guest WiFi", "FreeAirport", "Galaxy Buds", "Car Audio",
                                        "SmartTV Living Room", "Printer-3F", "eduroam", "Soundbar", "Fitness Band"]))
            value = pick(g, "Connected|Saved|Secured|Not connected|Pair|Weak signal",
                         "Verbunden|Gespeichert|Gesichert|Nicht verbunden|Koppeln|Schwaches Signal",
                         "Połączono|Zapisana|Zabezpieczona|Brak połączenia|Sparuj|Słaby sygnał")
        elif kind == "look":
            head = text(lookalike(g)) if k < 0.5 else text(g.chrome())
            value = pick(g, "Applied|Default|Free|Download|Installed", "Aktiv|Standard|Kostenlos|Laden|Installiert",
                         "Aktywny|Domyślny|Darmowy|Pobierz|Zainstalowany")
        else:
            head = text(g.chrome())
            value = pick(g, "On|Off|Automatic|Daily|Never|Only on Wi-Fi|Standard",
                         "Ein|Aus|Automatisch|Täglich|Nie|Nur über WLAN|Standard",
                         "Włączone|Wyłączone|Automatycznie|Codziennie|Nigdy|Tylko przez Wi-Fi")
        s.add("Text", head, row, h=40, w=480, advance=False)
        if g.r.random() < 0.25:
            s.add("Toggle", "", row, flags=["clickable", "checkable"] + (["checked"] if g.r.random() < 0.5 else []),
                  x=600, w=80, h=40, advance=False)
        else:
            s.y += 44
            s.add("Text", value, row, h=28, advance=False)
            s.y -= 44
        s.end_row(100)
    return s


@template("permission_dialog")
def permission_dialog(g: Gen) -> Screen:
    s = Screen("train.systemui")
    s.y = g.r.randint(360, 760)
    app = lookalike(g) if g.r.random() < 0.5 else pick(g, "Camera|Maps|Mail|Weather|Scanner|Notes",
                                                       "Kamera|Karten|Mail|Wetter|Scanner|Notizen",
                                                       "Aparat|Mapy|Poczta|Pogoda|Skaner|Notatki")
    what = pick(g, "your contacts|your location|photos and videos|the microphone|your calendar|nearby devices",
                "deine Kontakte|deinen Standort|Fotos und Videos|das Mikrofon|deinen Kalender|Geräte in der Nähe",
                "kontaktów|lokalizacji|zdjęć i filmów|mikrofonu|kalendarza|urządzeń w pobliżu")
    question = {"en": ("Allow ", f" to access {what}?"), "de": ("Darf ", f" auf {what} zugreifen?"),
                "pl": ("Czy zezwolić aplikacji ", f" na dostęp do {what}?")}[g.lang]
    s.add("Text", text(question[0], app, question[1]), h=96)
    k = g.r.random()
    if k < 0.2:
        s.add("Text", text(pick(g, "Signed in as |Account: ", "Angemeldet als |Konto: ", "Zalogowano jako |Konto: "),
                           ("EMAIL", g.email())), h=40)
    elif k < 0.35:
        s.add("Text", text(pick(g, "Requested by |Managed by ", "Angefragt von |Verwaltet von ",
                                "Prosi: |Zarządza: "), firm(g)), h=40)
    elif k < 0.7:
        s.add("Text", pick(g, "You can change this later in Settings.|Used only while the app is open.",
                           "Du kannst das später in den Einstellungen ändern.|Nur während der Nutzung.",
                           "Możesz to zmienić później w Ustawieniach.|Tylko podczas używania aplikacji."), h=64)
    options = tr(g, "While using the app|Only this time|Don't allow|Always allow|Select photos|Ask every time",
                 "Bei Nutzung der App|Nur dieses Mal|Nicht zulassen|Immer erlauben|Fotos auswählen|Jedes Mal fragen",
                 "Podczas używania aplikacji|Tylko tym razem|Nie zezwalaj|Zawsze zezwalaj|Wybierz zdjęcia|Zawsze pytaj"
                 ).split("|")
    for opt in g.r.sample(options, g.r.randint(2, 3)):
        s.add("Button", opt, flags=["clickable"], h=64)
    return s


@template("app_permissions")
def app_permissions(g: Gen) -> Screen:
    s = Screen("train.settings")
    title_bar(g, s, pick(g, "App permissions|Notifications|Installed apps", "App-Berechtigungen|Mitteilungen|Apps",
                         "Uprawnienia aplikacji|Powiadomienia|Aplikacje"))
    section(g, s, "Allowed|Not allowed|Recently used|System apps", "Erlaubt|Nicht erlaubt|Zuletzt verwendet|System",
            "Dozwolone|Niedozwolone|Ostatnio używane|Systemowe")
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(4, 8)):
        row = s.row(lst, h=100)
        name = lookalike(g) if g.r.random() < 0.4 else pick(
            g, "Camera|Clock|Gallery|Health|Wallet|Music|Browser|Recorder|Compass",
            "Kamera|Uhr|Galerie|Gesundheit|Brieftasche|Musik|Browser|Rekorder|Kompass",
            "Aparat|Zegar|Galeria|Zdrowie|Portfel|Muzyka|Przeglądarka|Dyktafon|Kompas")
        s.add("Text", name, row, h=40, w=480, advance=False)
        s.add("Toggle", "", row, flags=["clickable", "checkable"] + (["checked"] if g.r.random() < 0.5 else []),
              x=600, w=80, h=40, advance=False)
        s.y += 44
        s.add("Text", pick(g, "Allowed all the time|Used today|No permissions|3 permissions|Denied",
                           "Immer erlaubt|Heute verwendet|Keine Berechtigungen|3 Berechtigungen|Abgelehnt",
                           "Zawsze dozwolone|Użyto dzisiaj|Brak uprawnień|3 uprawnienia|Odmówiono"),
              row, h=28, advance=False)
        s.y -= 44
        s.end_row(100)
    return s


@template("file_picker")
def file_picker(g: Gen) -> Screen:
    s = Screen("train.files")
    title_bar(g, s, pick(g, "Select a file|Attach document|Choose file|Save to",
                         "Datei auswählen|Dokument anhängen|Speichern unter",
                         "Wybierz plik|Dołącz dokument|Zapisz w"))
    for i, tab in enumerate(g.r.sample(tr(g, "Recent|Images|Documents|Audio|Downloads|pdf",
                                          "Zuletzt|Bilder|Dokumente|Audio|Downloads|pdf",
                                          "Ostatnie|Obrazy|Dokumenty|Audio|Pobrane|pdf").split("|"), 3)):
        s.add("Button", tab, flags=["clickable"], x=32 + i * 220, w=200, h=48, advance=i == 2)
    s.add("Text", pick(g, "Internal storage > Documents|This device > Downloads|SD card",
                       "Interner Speicher > Dokumente|Dieses Gerät > Downloads|SD-Karte",
                       "Pamięć wewnętrzna > Dokumenty|To urządzenie > Pobrane|Karta SD"), h=32)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(4, 8)):
        row = s.row(lst, h=96)
        k = g.r.random()
        ext = g.r.choice([".pdf", ".docx", ".jpg", ".xlsx", ".zip"])
        doc = pick(g, "Contract |Payslip |Report card |CV |Medical note ", "Vertrag |Gehaltsabrechnung |Zeugnis |Lebenslauf ",
                   "Umowa |Pasek płacowy |Świadectwo |CV ")
        folder = False
        if k < 0.2:
            name = text(doc, person(g), ext)
        elif k < 0.28:
            name = text(("NAME", g.surname()), "_", g.r.choice(["CV", "scan", "form", "ID"]), ext)
        elif k < 0.4:  # a template or course folder whose title reads like a person or firm
            name, folder = text(lookalike(g)), True
        elif k < 0.5:
            name, folder = text(department(g)), True
        elif k < 0.7:
            name = text(doc, str(g.r.randint(2019, 2026)), ext)
        else:
            name = text(g.r.choice(["IMG_", "Scan_", "Form_", "export-", "Screenshot_"]), str(g.r.randint(100, 99999)), ext)
        s.add("Image" if g.r.random() < 0.5 else "Text", "" if folder else ext[1:].upper() if g.r.random() < 0.5 else ext[1:],
              row, w=80, h=64, advance=False)
        s.add("Text", name, row, x=128, h=36, w=480, advance=False)
        s.y += 40
        if folder:
            s.add("Text", str(g.r.randint(1, 40)) + tr(g, " items", " Elemente", " elementów"), row, x=128, h=28, w=200,
                  advance=False)
        else:
            s.add("Text", text(("DATE", g.date())), row, x=128, h=28, w=200, advance=False)
            s.add("Text", f"{g.r.randint(1, 900)} {g.r.choice(['KB', 'MB'])}", row, x=360, h=28, w=160, advance=False)
        s.y -= 40
        s.end_row(96)
    footer_buttons = tr(g, "Cancel|Open", "Abbrechen|Öffnen", "Anuluj|Otwórz").split("|")
    s.add("Button", footer_buttons[0], flags=["clickable"], w=300, advance=False)
    s.add("Button", footer_buttons[1], flags=["clickable"], x=380, w=300)
    return s

