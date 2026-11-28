"""Jobs and education screens (job listings and applications, recruiter messages, course pages, grades, timetables,
expenses, timesheets), EN/DE/PL.

Labels come from the slot's meaning. Job titles, subjects, grades, statuses, rooms, cost categories and section
headers stay unlabelled, and name-like strings fill course, project and team slots while the same string can be a
person or firm in a lecturer, employer or approver slot. A city on its own is not private.

Synthetic data only. Never reads the frozen test set.
"""

from __future__ import annotations

from collections.abc import Callable

import lexicon as L
from gen import Gen, Screen, Text, text
from templates import template
from templates.health import field_, pair_row, tabs

# Words per language. Each list is chrome: never personal wherever a template puts it.
W = {
    "en": {
        "jobs": ["Jobs", "Open roles", "Saved jobs", "For you", "Careers"],
        "jobtabs": ["Recommended", "Saved", "Applied", "Archived", "Remote", "Nearby"],
        "role": ["Product Manager", "Software Engineer", "Sales Assistant", "Data Analyst", "Nurse", "Barista",
                 "Warehouse Associate", "UX Designer", "Account Executive", "Office Clerk", "Teaching Assistant",
                 "Marketing Intern", "Electrician", "Project Lead"],
        "terms": ["Full-time", "Part-time", "Contract", "Internship", "Hybrid", "Remote", "On-site", "Temporary"],
        "badge": ["New", "Featured", "Urgently hiring", "Easy apply", "Closing soon", "Promoted", "Viewed"],
        "section": ["About the role", "Requirements", "Benefits", "Responsibilities", "How to apply",
                    "About us", "Similar jobs"],
        "bullet": ["Flexible working hours", "Training budget", "Team player", "Good written English",
                   "Two years of experience", "Free coffee", "Paid leave", "Driving licence"],
        "jobbtn": ["Apply", "Save", "Share", "Follow", "Report", "View", "Withdraw"],
        "apply": ["Apply", "Your application", "Job application"],
        "name": ["Full name", "Name", "Applicant"],
        "email": ["Email", "Contact email"],
        "phone": ["Phone", "Mobile"],
        "address": ["Address", "Home address"],
        "dob": ["Date of birth"],
        "employer": ["Current employer", "Last company", "School"],
        "salary": ["Salary expectation", "Desired pay"],
        "start": ["Available from", "Start date"],
        "ref": ["Reference", "Referee"],
        "upload": ["Upload CV", "Add cover letter", "Attach file", "Add portfolio"],
        "receipt": ["Add receipt", "Scan receipt", "Attach invoice"],
        "formbtn": ["Submit", "Save draft", "Cancel", "Continue", "Back"],
        "stage": ["Applied", "In review", "Interview", "Offer", "Rejected", "Submitted", "Approved", "Declined",
                  "Draft", "Pending", "Reimbursed", "Overdue", "Graded", "Missing"],
        "inbox": ["Messages", "InMail", "Inbox", "Recruiters"],
        "filters": ["All", "Unread", "Jobs", "Archived", "Starred"],
        "recruit": ["Talent Acquisition", "Recruiter", "HR Partner", "Hiring Manager", "Careers Team"],
        "reply": ["Interested", "No thanks", "Reply", "Schedule a call", "Maybe later"],
        "courses": ["My courses", "Dashboard", "Learning", "Catalogue"],
        "subject": ["Mathematics", "Physics", "History", "Biology", "Chemistry", "English", "Economics",
                    "Computer Science", "Art", "Sports", "Statistics", "Law"],
        "unit": ["Introduction", "Week 1", "Lecture slides", "Reading list", "Quiz", "Assignment", "Forum",
                 "Announcements", "Resources", "Final exam", "Lab report", "Homework"],
        "lecturer": ["Lecturer", "Instructor", "Tutor", "Teacher"],
        "student": ["Student", "Learner"],
        "sid": ["Student ID", "Matriculation no."],
        "grades": ["Grades", "Results", "Transcript", "Report card"],
        "grade": ["A", "B+", "B", "C", "Pass", "Fail", "Excellent", "Good", "1.3", "2.0", "Incomplete"],
        "gradehead": ["Average", "Credits", "Semester", "Course", "Grade", "Total"],
        "table": ["Timetable", "Schedule", "This week"],
        "days": ["Mon", "Tue", "Wed", "Thu", "Fri"],
        "room": ["Room 101", "Lab 2", "Lecture Hall B", "Online", "Library", "Gym Hall", "Break", "Free period"],
        "expenses": ["Expenses", "My claims", "Reports"],
        "cost": ["Travel", "Meals", "Hotel", "Taxi", "Office supplies", "Parking", "Software", "Training",
                 "Mileage", "Client dinner"],
        "merchant": ["Merchant", "Vendor", "Paid to"],
        "amount": ["Amount", "Total"],
        "date": ["Date", "Purchase date"],
        "project": ["Project", "Cost centre", "Client code"],
        "approver": ["Approver", "Manager", "Approved by"],
        "iban": ["Reimbursement account", "IBAN"],
        "note": ["Note", "Comment", "Description"],
        "empid": ["Employee ID", "Staff number"],
        "sheet": ["Timesheet", "Hours", "Time tracking"],
        "task": ["Development", "Meetings", "Support", "Planning", "Review", "Documentation", "Break", "Overtime",
                 "Sick leave", "Holiday"],
        "employee": ["Employee", "Worker"],
        "suffix": ["Project", "Course", "Team", "Programme", "Module", "Seminar"],
    },
    "de": {
        "jobs": ["Stellen", "Offene Stellen", "Gemerkte Jobs", "Für dich", "Karriere"],
        "jobtabs": ["Empfohlen", "Gemerkt", "Beworben", "Archiviert", "Remote", "In der Nähe"],
        "role": ["Produktmanager", "Softwareentwickler", "Verkäufer", "Datenanalyst", "Pflegekraft", "Barista",
                 "Lagerhelfer", "Designer", "Kundenberater", "Sachbearbeiter", "Werkstudent", "Elektriker",
                 "Projektleitung"],
        "terms": ["Vollzeit", "Teilzeit", "Befristet", "Praktikum", "Hybrid", "Remote", "Vor Ort", "Minijob"],
        "badge": ["Neu", "Anzeige", "Dringend gesucht", "Schnellbewerbung", "Endet bald", "Gesehen"],
        "section": ["Aufgaben", "Anforderungen", "Vorteile", "Dein Profil", "So bewirbst du dich", "Über uns",
                    "Ähnliche Jobs"],
        "bullet": ["Flexible Arbeitszeiten", "Weiterbildung", "Teamgeist", "Gutes Englisch",
                   "Zwei Jahre Erfahrung", "Kaffee gratis", "Bezahlter Urlaub", "Führerschein"],
        "jobbtn": ["Bewerben", "Merken", "Teilen", "Folgen", "Melden", "Ansehen", "Zurückziehen"],
        "apply": ["Bewerben", "Deine Bewerbung", "Bewerbung"],
        "name": ["Vor- und Nachname", "Name", "Bewerber"],
        "email": ["E-Mail", "Kontakt-E-Mail"],
        "phone": ["Telefon", "Handy"],
        "address": ["Anschrift", "Wohnadresse"],
        "dob": ["Geburtsdatum"],
        "employer": ["Aktueller Arbeitgeber", "Letzte Firma", "Schule"],
        "salary": ["Gehaltsvorstellung", "Wunschgehalt"],
        "start": ["Verfügbar ab", "Eintrittsdatum"],
        "ref": ["Referenz", "Ansprechperson"],
        "upload": ["Lebenslauf hochladen", "Anschreiben", "Datei anhängen", "Arbeitsproben"],
        "receipt": ["Beleg hinzufügen", "Beleg scannen", "Rechnung anhängen"],
        "formbtn": ["Absenden", "Entwurf speichern", "Abbrechen", "Weiter", "Zurück"],
        "stage": ["Beworben", "In Prüfung", "Gespräch", "Angebot", "Abgelehnt", "Eingereicht", "Genehmigt",
                  "Entwurf", "Ausstehend", "Erstattet", "Überfällig", "Bewertet", "Fehlt"],
        "inbox": ["Nachrichten", "Posteingang", "Personaler"],
        "filters": ["Alle", "Ungelesen", "Jobs", "Archiv", "Markiert"],
        "recruit": ["Recruiting", "Personalabteilung", "Fachbereichsleitung", "Karriereteam"],
        "reply": ["Interessiert", "Nein danke", "Antworten", "Termin finden", "Später"],
        "courses": ["Meine Kurse", "Übersicht", "Lernen", "Katalog"],
        "subject": ["Mathematik", "Physik", "Geschichte", "Biologie", "Chemie", "Englisch", "Volkswirtschaft",
                    "Informatik", "Kunst", "Sport", "Statistik", "Recht"],
        "unit": ["Einführung", "Woche 1", "Vorlesungsfolien", "Literatur", "Quiz", "Abgabe", "Forum",
                 "Ankündigungen", "Materialien", "Klausur", "Protokoll", "Hausaufgabe"],
        "lecturer": ["Dozent", "Lehrkraft", "Tutor", "Lehrer"],
        "student": ["Studierende", "Schüler"],
        "sid": ["Matrikelnummer", "Schülernummer"],
        "grades": ["Noten", "Ergebnisse", "Leistungsübersicht", "Zeugnis"],
        "grade": ["1,0", "1,7", "2,3", "3,0", "Bestanden", "Nicht bestanden", "Sehr gut", "Gut", "Offen"],
        "gradehead": ["Durchschnitt", "Leistungspunkte", "Semester", "Kurs", "Note", "Gesamt"],
        "table": ["Stundenplan", "Termine", "Diese Woche"],
        "days": ["Mo", "Di", "Mi", "Do", "Fr"],
        "room": ["Raum 101", "Labor 2", "Hörsaal B", "Online", "Bibliothek", "Turnhalle", "Pause", "Freistunde"],
        "expenses": ["Spesen", "Meine Abrechnungen", "Berichte"],
        "cost": ["Reise", "Verpflegung", "Hotel", "Taxi", "Büromaterial", "Parken", "Software", "Fortbildung",
                 "Kilometergeld", "Bewirtung"],
        "merchant": ["Händler", "Lieferant", "Bezahlt an"],
        "amount": ["Betrag", "Summe"],
        "date": ["Datum", "Belegdatum"],
        "project": ["Projekt", "Kostenstelle", "Kundenkürzel"],
        "approver": ["Genehmiger", "Vorgesetzte", "Genehmigt von"],
        "iban": ["Erstattungskonto", "IBAN"],
        "note": ["Notiz", "Kommentar", "Beschreibung"],
        "empid": ["Personalnummer", "Mitarbeiternummer"],
        "sheet": ["Stundenzettel", "Stunden", "Zeiterfassung"],
        "task": ["Entwicklung", "Besprechungen", "Support", "Planung", "Prüfung", "Dokumentation", "Pause",
                 "Überstunden", "Krank", "Urlaub"],
        "employee": ["Mitarbeiter", "Beschäftigte"],
        "suffix": ["Projekt", "Kurs", "Team", "Programm", "Modul", "Seminar"],
    },
    "pl": {
        "jobs": ["Praca", "Oferty pracy", "Zapisane oferty", "Dla ciebie", "Kariera"],
        "jobtabs": ["Polecane", "Zapisane", "Wysłane", "Archiwum", "Zdalnie", "W pobliżu"],
        "role": ["Kierownik produktu", "Programista", "Sprzedawca", "Analityk danych", "Pielęgniarka", "Barista",
                 "Magazynier", "Projektant", "Doradca klienta", "Referent", "Stażysta", "Elektryk"],
        "terms": ["Pełny etat", "Pół etatu", "Zlecenie", "Staż", "Hybrydowo", "Zdalnie", "Stacjonarnie"],
        "badge": ["Nowe", "Promowane", "Pilne", "Szybka aplikacja", "Kończy się", "Wyświetlone"],
        "section": ["O stanowisku", "Wymagania", "Benefity", "Obowiązki", "Jak aplikować", "O nas",
                    "Podobne oferty"],
        "bullet": ["Elastyczne godziny", "Budżet szkoleniowy", "Praca w zespole", "Dobry angielski",
                   "Dwa lata doświadczenia", "Darmowa kawa", "Płatny urlop", "Prawo jazdy"],
        "jobbtn": ["Aplikuj", "Zapisz", "Udostępnij", "Obserwuj", "Zgłoś", "Zobacz", "Wycofaj"],
        "apply": ["Aplikuj", "Twoja aplikacja", "Zgłoszenie"],
        "name": ["Imię i nazwisko", "Kandydat"],
        "email": ["E-mail", "Adres e-mail"],
        "phone": ["Telefon", "Komórka"],
        "address": ["Adres", "Adres zamieszkania"],
        "dob": ["Data urodzenia"],
        "employer": ["Obecny pracodawca", "Ostatnia firma", "Szkoła"],
        "salary": ["Oczekiwania płacowe", "Wynagrodzenie"],
        "start": ["Dostępny od", "Data rozpoczęcia"],
        "ref": ["Referencje", "Osoba polecająca"],
        "upload": ["Dodaj CV", "List motywacyjny", "Załącz plik", "Portfolio"],
        "receipt": ["Dodaj paragon", "Zeskanuj rachunek", "Załącz fakturę"],
        "formbtn": ["Wyślij", "Zapisz szkic", "Anuluj", "Dalej", "Wstecz"],
        "stage": ["Wysłane", "W trakcie", "Rozmowa", "Oferta", "Odrzucone", "Złożone", "Zatwierdzone", "Szkic",
                  "Oczekuje", "Zwrócone", "Po terminie", "Ocenione", "Brak"],
        "inbox": ["Wiadomości", "Skrzynka", "Rekruterzy"],
        "filters": ["Wszystkie", "Nieprzeczytane", "Oferty", "Archiwum", "Oznaczone"],
        "recruit": ["Rekrutacja", "Dział kadr", "Kierownik działu", "Zespół HR"],
        "reply": ["Jestem zainteresowany", "Nie, dziękuję", "Odpowiedz", "Umów rozmowę", "Później"],
        "courses": ["Moje kursy", "Pulpit", "Nauka", "Katalog"],
        "subject": ["Matematyka", "Fizyka", "Historia", "Biologia", "Chemia", "Angielski", "Ekonomia",
                    "Informatyka", "Plastyka", "Wychowanie fizyczne", "Statystyka", "Prawo"],
        "unit": ["Wprowadzenie", "Tydzień 1", "Slajdy", "Lektury", "Quiz", "Zadanie", "Forum", "Ogłoszenia",
                 "Materiały", "Egzamin", "Sprawozdanie", "Praca domowa"],
        "lecturer": ["Prowadzący", "Wykładowca", "Nauczyciel"],
        "student": ["Student", "Uczeń"],
        "sid": ["Numer albumu", "Numer ucznia"],
        "grades": ["Oceny", "Wyniki", "Indeks", "Świadectwo"],
        "grade": ["5,0", "4,5", "4,0", "3,0", "Zaliczone", "Niezaliczone", "Bardzo dobry", "Dobry", "Brak"],
        "gradehead": ["Średnia", "Punkty", "Semestr", "Przedmiot", "Ocena", "Razem"],
        "table": ["Plan zajęć", "Grafik", "Ten tydzień"],
        "days": ["Pon", "Wt", "Śr", "Czw", "Pt"],
        "room": ["Sala 101", "Pracownia 2", "Aula B", "Online", "Biblioteka", "Hala", "Przerwa", "Okienko"],
        "expenses": ["Wydatki", "Moje rozliczenia", "Raporty"],
        "cost": ["Podróż", "Posiłki", "Hotel", "Taksówka", "Artykuły biurowe", "Parking", "Oprogramowanie",
                 "Szkolenie", "Kilometrówka"],
        "merchant": ["Sprzedawca", "Dostawca", "Zapłacono"],
        "amount": ["Kwota", "Razem"],
        "date": ["Data", "Data zakupu"],
        "project": ["Projekt", "Centrum kosztów", "Kod klienta"],
        "approver": ["Zatwierdzający", "Przełożony", "Zatwierdził"],
        "iban": ["Konto do zwrotu", "IBAN"],
        "note": ["Notatka", "Komentarz", "Opis"],
        "empid": ["Numer pracownika", "Numer kadrowy"],
        "sheet": ["Karta czasu pracy", "Godziny", "Ewidencja czasu"],
        "task": ["Programowanie", "Spotkania", "Wsparcie", "Planowanie", "Przegląd", "Dokumentacja", "Przerwa",
                 "Nadgodziny", "Zwolnienie", "Urlop"],
        "employee": ["Pracownik", "Zatrudniony"],
        "suffix": ["Projekt", "Kurs", "Zespół", "Program", "Moduł", "Seminarium"],
    },
}

HONORIFIC = {"en": ["Prof. ", "Dr ", "Ms ", "Mr "], "de": ["Prof. ", "Frau ", "Herr ", "Dr. "],
             "pl": ["prof. ", "dr ", "mgr ", "pani "]}


def w(g: Gen, key: str) -> str:
    return g.pick(W[g.lang][key])


def some(g: Gen, key: str, lo: int, hi: int) -> list[str]:
    pool = W[g.lang][key]
    return g.r.sample(pool, min(len(pool), g.r.randint(lo, hi)))


def shared(g: Gen) -> tuple[str, str]:
    """A (type, string) from a small pool kept on the generator, so the same name-like text lands in personal
    slots (lecturer, employer, approver) and in course, project and team slots, on one screen and across screens."""
    pool: list[tuple[str, str]] = g.__dict__.setdefault("_work_shared", [])
    if len(pool) < 12 or g.r.random() < 0.25:
        pool.append(("ORG", g.org()) if g.r.random() < 0.4 else ("NAME", g.name()))
        del pool[:-24]
    return g.r.choice(pool)


def title_of(g: Gen, item: tuple[str, str], plain: str = "subject") -> Text:
    """A course, project or team title: harmless whatever it looks like."""
    c = g.r.random()
    if c < 0.5:
        return text(item[1])
    if c < 0.75:
        return text(f"{item[1]} {g.r.choice(W[g.lang]['suffix'])}")
    return text(w(g, plain))


def lecturer(g: Gen) -> Text:
    """A person with the honorific outside the labelled span."""
    c = g.r.random()
    if c < 0.35:
        return text(g.r.choice(HONORIFIC[g.lang]), ("NAME", g.surname()))
    if c < 0.5:
        return text(g.r.choice(HONORIFIC[g.lang]), ("NAME", g.name()))
    return text(("NAME", g.name()))


def employer(g: Gen) -> Text:
    return text(("ORG", g.org()))


def number(g: Gen) -> str:
    c = g.r.random()
    if c < 0.4:
        return str(g.r.randint(100000, 99999999))
    if c < 0.7:
        return f"{g.r.choice('SPMEKT')}{g.r.randint(10000, 999999)}"
    return g.code()


def salary(g: Gen) -> Text:
    low = g.r.randint(24, 90) * 1000
    cur = g.r.choice(["EUR", "PLN", "GBP", "USD"])
    if g.r.random() < 0.5:
        return text(("AMOUNT", f"{low:,} {cur}"))
    return text(("AMOUNT", f"{low:,}"), " - ", ("AMOUNT", f"{low + g.r.randint(2, 20) * 1000:,} {cur}"))


def hours(g: Gen) -> str:
    return f"{g.r.randint(0, 11)}:{g.r.choice(['00', '15', '30', '45'])} h"


def buttons(g: Gen, s: Screen, key: str, lo: int = 1, hi: int = 3) -> None:
    labels = some(g, key, lo, hi)
    width = (720 - 64) // len(labels) - 8
    for i, b in enumerate(labels):
        s.add("Button", b, flags=["clickable"], x=32 + i * (width + 8), w=width, h=56, advance=i == len(labels) - 1)


# ---- templates ------------------------------------------------------------------------------------------------
@template("work_job_list")
def work_job_list(g: Gen) -> Screen:
    s = Screen("train.jobs")
    g.header(s, w(g, "jobs"), back=g.r.random() < 0.3)
    if g.r.random() < 0.5:
        s.add("Search", "", flags=["clickable", "editable"], hint=w(g, "role"))
    tabs(g, s, some(g, "jobtabs", 2, 4))
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(2, 5)):
        row = s.row(lst, h=170)
        s.add("Text", w(g, "role"), row, h=36, w=460, advance=False)
        if g.r.random() < 0.6:
            s.add("Text", w(g, "badge"), row, x=520, w=168, h=28, advance=False)
        s.y += 42
        s.add("Text", employer(g), row, h=32, w=420, advance=False)
        s.add("Text", g.r.choice(L.CITIES), row, x=470, w=218, h=28, advance=False)
        s.y += 38
        s.add("Text", w(g, "terms"), row, h=28, w=200, advance=False)
        if g.r.random() < 0.6:
            s.add("Text", salary(g).s, row, x=260, w=428, h=28, advance=False)  # a job ad's public pay
        s.y += 36
        s.add("Text", text(("DATE", g.date())), row, h=28, w=200, advance=False)
        s.add("Button", w(g, "jobbtn"), row, flags=["clickable"], x=520, w=168, h=40, advance=False)
        s.y -= 116
        s.end_row(170)
    return s


@template("work_job_detail")
def work_job_detail(g: Gen) -> Screen:
    s = Screen("train.jobs")
    g.header(s, w(g, "role"))
    s.add("Text", employer(g), h=36)
    s.add("Text", f"{g.r.choice(L.CITIES)} · {w(g, 'terms')}", h=28)
    if g.r.random() < 0.6:
        s.add("Text", salary(g).s, h=32)  # a job ad's public pay
    for head in some(g, "section", 2, 3):
        s.add("Text", head, h=40)
        for b in some(g, "bullet", 1, 3):
            s.add("Text", f"• {b}" if g.r.random() < 0.5 else b, h=32, x=48, w=620)
    if g.r.random() < 0.7:
        row = s.row(0, h=100)
        if g.r.random() < 0.5:
            s.add("Text", w(g, "recruit"), row, h=28, advance=False)
        s.y += 32
        s.add("Text", lecturer(g), row, h=36, w=380, advance=False)
        s.add("Text", text(("EMAIL", g.email())) if g.r.random() < 0.6 else text(("PHONE", g.phone())), row, x=420,
              w=268, h=28, advance=False)
        s.y -= 32
        s.end_row(100)
    buttons(g, s, "jobbtn", 2, 3)
    return s


@template("work_application")
def work_application(g: Gen) -> Screen:
    s = Screen("train.jobs")
    g.header(s, w(g, "apply"))
    s.add("Text", w(g, "role"), h=40)
    if g.r.random() < 0.6:
        s.add("Text", employer(g), h=28)
    left = g.r.random() < 0.25
    fields: list[tuple[str, Callable[[], Text]]] = [
        ("name", lambda: text(("NAME", g.name()))),
        ("email", lambda: text(("EMAIL", g.email()))),
        ("phone", lambda: text(("PHONE", g.phone()))),
        ("address", lambda: text(("ADDRESS", g.address()))),
        ("dob", lambda: text(("DATE", g.date()))),
        ("employer", lambda: employer(g)),
        ("salary", lambda: salary(g)),
        ("start", lambda: text(("DATE", g.date()))),
        ("ref", lambda: lecturer(g)),
    ]
    for key, make in g.r.sample(fields, g.r.randint(3, 6)):
        field_(g, s, w(g, key), make() if g.r.random() < 0.75 else None, label_left=left)
    for b in some(g, "upload", 1, 2):
        s.add("Button", b, flags=["clickable"], h=56)
    if g.r.random() < 0.4:
        s.add("Text", text(("NAME", g.given()), "_CV.pdf"), h=32)
    buttons(g, s, "formbtn", 1, 2)
    return s


@template("work_recruiter_messages")
def work_recruiter_messages(g: Gen) -> Screen:
    s = Screen("train.jobs")
    if g.r.random() < 0.5:
        g.header(s, w(g, "inbox"), back=g.r.random() < 0.3)
        tabs(g, s, some(g, "filters", 2, 4))
        lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
        for _ in range(g.r.randint(3, 6)):
            row = s.row(lst, h=140)
            who = text(("NAME", g.name())) if g.r.random() < 0.75 else employer(g)
            s.add("Text", who, row, h=36, w=460, advance=False)
            s.add("Text", text(("DATE", g.time())), row, x=540, w=148, h=28, advance=False)
            s.y += 42
            s.add("Text", text(w(g, "recruit"), " · ", ("ORG", g.org())) if g.r.random() < 0.6 else text(w(g, "role")),
                  row, h=28, advance=False)
            s.y += 36
            s.add("Text", g.preview(), row, h=32, advance=False)
            s.y -= 78
            s.end_row(140)
        return s
    name = g.name()
    g.header(s, text(("NAME", name)))
    s.add("Text", text(w(g, "recruit"), " · ", ("ORG", g.org())), h=28)
    first = name.split()[0]
    role = w(g, "role")
    greet = {
        "en": ("Hi ", ", we are hiring a " + role + " at ", ". Are you free on "),
        "de": ("Hallo ", ", wir suchen " + role + " bei ", ". Hast du Zeit am "),
        "pl": ("Cześć ", ", szukamy: " + role + " w ", ". Czy pasuje ci "),
    }[g.lang]
    s.add("Text", text(greet[0], ("NAME", g.given()), greet[1], ("ORG", g.org()), greet[2], ("DATE", g.date()), "?"),
          w=560, h=160)
    if g.r.random() < 0.6:
        s.add("Text", g.message(), x=200, w=480, h=96)
    if g.r.random() < 0.5:
        s.add("Text", text(("NAME", first), " · ", ("PHONE", g.phone())), w=480, h=40)
    buttons(g, s, "reply", 2, 3)
    s.add("TextInput", "", flags=["clickable", "editable"], hint=W[g.lang]["reply"][2], w=656)
    return s


@template("work_course")
def work_course(g: Gen) -> Screen:
    s = Screen("train.school")
    pick = shared(g)
    if g.r.random() < 0.5:
        g.header(s, w(g, "courses"), back=g.r.random() < 0.3)
        grid = s.add("Grid", "", flags=["scrollable"], h=0, advance=False)
        for i in range(g.r.randint(2, 5)):
            row = s.row(grid, h=140)
            s.add("Text", title_of(g, pick if i == 0 else shared(g)), row, h=36, w=520, advance=False)
            s.y += 42
            who = text(pick) if i == 0 and g.r.random() < 0.4 and pick[0] == "NAME" else lecturer(g)
            s.add("Text", who, row, h=28, w=360, advance=False)
            s.add("Progress", "", row, x=420, w=200, h=16, advance=False)
            s.add("Text", f"{g.r.randint(0, 100)}%", row, x=630, w=58, h=28, advance=False)
            s.y += 36
            s.add("Text", w(g, "unit"), row, h=28, advance=False)
            s.y -= 78
            s.end_row(140)
        return s
    g.header(s, title_of(g, pick))
    pair_row(s, w(g, "lecturer"), text(pick) if pick[0] == "NAME" and g.r.random() < 0.5 else lecturer(g),
             g.r.random() < 0.5)
    tabs(g, s, some(g, "unit", 2, 3))
    for _ in range(g.r.randint(3, 6)):
        row = s.row(0, h=100)
        s.add("Text", w(g, "unit"), row, h=36, w=460, advance=False)
        s.add("Text", w(g, "stage"), row, x=520, w=168, h=28, advance=False)
        s.y += 42
        s.add("Text", text(("DATE", g.date())) if g.r.random() < 0.7 else text(w(g, "subject")), row, h=28,
              advance=False)
        s.y -= 42
        s.end_row(100)
    if g.r.random() < 0.4:
        s.add("Text", g.message(), h=96)
    return s


@template("work_grades")
def work_grades(g: Gen) -> Screen:
    s = Screen("train.school")
    g.header(s, w(g, "grades"), back=g.r.random() < 0.5)
    if g.r.random() < 0.8:
        pair_row(s, w(g, "student"), text(("NAME", g.name())), g.r.random() < 0.5)
        pair_row(s, w(g, "sid"), text(("ID", number(g))), g.r.random() < 0.5)
    if g.r.random() < 0.5:  # a teacher's view: one course, a row per student
        s.add("Text", title_of(g, shared(g)), h=40)
        s.add("Text", w(g, "gradehead"), h=28, w=300, advance=False)
        s.add("Text", w(g, "gradehead"), x=520, w=168, h=28)
        for _ in range(g.r.randint(3, 7)):
            row = s.row(0, h=72)
            s.add("Text", text(("NAME", g.name())), row, h=40, w=420, advance=False)
            s.add("Text", w(g, "grade"), row, x=520, w=168, h=40, advance=False)
            s.end_row(72)
    else:
        for _ in range(g.r.randint(3, 7)):
            row = s.row(0, h=100)
            s.add("Text", title_of(g, shared(g)) if g.r.random() < 0.4 else text(w(g, "subject")), row, h=36, w=420,
                  advance=False)
            s.add("Text", w(g, "grade"), row, x=520, w=168, h=36, advance=False)
            s.y += 42
            s.add("Text", lecturer(g), row, h=28, w=420, advance=False)
            s.y -= 42
            s.end_row(100)
    s.add("Text", f"{w(g, 'gradehead')}: {g.r.randint(1, 5)},{g.r.randint(0, 9)}", h=32)
    return s


@template("work_timetable")
def work_timetable(g: Gen) -> Screen:
    s = Screen("train.school")
    g.header(s, w(g, "table"), back=g.r.random() < 0.4)
    tabs(g, s, W[g.lang]["days"])
    if g.r.random() < 0.4:
        s.add("Text", text(("NAME", g.name()), " · ", w(g, "student")), h=32)
    for _ in range(g.r.randint(3, 7)):
        row = s.row(0, h=110)
        s.add("Text", text(("DATE", g.time())), row, h=28, w=100, advance=False)
        free = g.r.random() < 0.2
        title = text(w(g, "room")) if free else title_of(g, shared(g)) if g.r.random() < 0.3 else text(w(g, "subject"))
        s.add("Text", title, row, x=150, w=380, h=36, advance=False)
        s.add("Text", w(g, "room"), row, x=540, w=148, h=28, advance=False)
        s.y += 40
        s.add("Text", text(("DATE", g.time())), row, h=28, w=100, advance=False)
        if not free:
            s.add("Text", lecturer(g), row, x=150, w=380, h=28, advance=False)
        s.y -= 40
        s.end_row(110)
    return s


@template("work_expense_list")
def work_expense_list(g: Gen) -> Screen:
    s = Screen("train.expense")
    g.header(s, w(g, "expenses"), back=g.r.random() < 0.3)
    s.add("Text", text(("AMOUNT", g.amount())), h=56)
    tabs(g, s, some(g, "stage", 2, 4))
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(3, 6)):
        row = s.row(lst, h=130)
        k = g.r.random()
        title = employer(g) if k < 0.45 else title_of(g, shared(g), "cost") if k < 0.65 else text(w(g, "cost"))
        s.add("Text", title, row, h=36, w=440, advance=False)
        s.add("Text", text(("AMOUNT", g.amount())), row, x=480, w=208, h=36, advance=False)
        s.y += 42
        s.add("Text", w(g, "cost"), row, h=28, w=240, advance=False)
        s.add("Text", text(("DATE", g.date())), row, x=300, w=200, h=28, advance=False)
        s.add("Text", w(g, "stage"), row, x=520, w=168, h=28, advance=False)
        s.y += 36
        if g.r.random() < 0.4:
            s.add("Text", text(w(g, "approver"), ": ", ("NAME", g.name())), row, h=28, advance=False)
        s.y -= 78
        s.end_row(130)
    s.add("Button", "+", flags=["clickable"], w=96)
    return s


@template("work_expense_form")
def work_expense_form(g: Gen) -> Screen:
    s = Screen("train.expense")
    g.header(s, w(g, "expenses"))
    for i, c in enumerate(some(g, "cost", 3, 4)):
        s.add("Button", c, flags=["clickable"], x=32 + i * 164, w=156, h=48, advance=False)
    s.y += 60
    left = g.r.random() < 0.3
    pick = shared(g)
    fields: list[tuple[str, Callable[[], Text]]] = [
        ("merchant", lambda: employer(g)),
        ("amount", lambda: text(("AMOUNT", g.amount()))),
        ("date", lambda: text(("DATE", g.date()))),
        ("project", lambda: title_of(g, pick, "cost")),
        ("approver", lambda: text(pick) if pick[0] == "NAME" else text(("NAME", g.name()))),
        ("iban", lambda: text(("IBAN", g.iban()))),
        ("empid", lambda: text(("ID", number(g)))),
        ("note", lambda: g.message() if g.r.random() < 0.5 else text(w(g, "cost"))),
    ]
    for key, make in g.r.sample(fields, g.r.randint(4, 6)):
        field_(g, s, w(g, key), make() if g.r.random() < 0.8 else None, label_left=left)
    s.add("Button", w(g, "receipt"), flags=["clickable"])
    buttons(g, s, "formbtn", 1, 2)
    return s


@template("work_timesheet")
def work_timesheet(g: Gen) -> Screen:
    s = Screen("train.expense")
    g.header(s, w(g, "sheet"), back=g.r.random() < 0.5)
    pair_row(s, w(g, "employee"), text(("NAME", g.name())), g.r.random() < 0.5)
    if g.r.random() < 0.6:
        pair_row(s, w(g, "empid"), text(("ID", number(g))), g.r.random() < 0.5)
    pick = shared(g)
    pair_row(s, w(g, "project"), title_of(g, pick, "task"), g.r.random() < 0.5)
    for day in W[g.lang]["days"][: g.r.randint(3, 5)]:
        row = s.row(0, h=100)
        s.add("Text", day, row, h=36, w=80, advance=False)
        s.add("Text", title_of(g, shared(g), "task") if g.r.random() < 0.35 else text(w(g, "task")), row, x=130, w=380, h=36,
              advance=False)
        s.add("Text", hours(g), row, x=540, w=148, h=36, advance=False)
        s.y += 42
        s.add("Text", text(("DATE", g.date())), row, x=130, w=200, h=28, advance=False)
        s.y -= 42
        s.end_row(100)
    pair_row(s, w(g, "approver"), text(pick) if pick[0] == "NAME" and g.r.random() < 0.6 else lecturer(g), True)
    s.add("Text", hours(g), h=32)
    buttons(g, s, "formbtn", 1, 2)
    return s
