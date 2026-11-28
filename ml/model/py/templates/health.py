"""Health, fitness and insurance screens (appointments, prescriptions, workouts, claims, policy pages), EN/DE/PL.

Labels come from the slot's meaning. Chrome that looks like a name or a row (status words, specialties, class and
plan categories, section headers) stays unlabelled, and name-like strings (`g.decoy()`) fill product slots (plan,
programme and challenge names) while the same string can be a person in a care-team or member slot.

Synthetic data only. Never reads the frozen test set.
"""

from __future__ import annotations

from collections.abc import Callable

from gen import Gen, Screen, Text, text
from templates import template

# Words per language. Each list is chrome: never personal wherever a template puts it.
W = {
    "en": {
        "appts": ["Appointments", "My visits", "Upcoming", "Bookings"],
        "tabs": ["Upcoming", "Past", "Cancelled", "All", "Requests"],
        "status": ["Confirmed", "Pending", "Cancelled", "Completed", "Missed", "Waiting list", "Rescheduled",
                   "Approved", "Rejected", "In review", "Paid", "Open", "Closed"],
        "specialty": ["General Practice", "Cardiology", "Dermatology", "Pediatrics", "Orthopedics", "Eye Care",
                      "Dental", "Physiotherapy", "Nutrition", "Allergy", "Vaccination", "Lab Tests"],
        "visit": ["Check-up", "Follow-up", "First visit", "Video visit", "Blood test", "Vaccination", "Cleaning",
                  "Annual review", "Consultation"],
        "btn": ["Book", "Reschedule", "Cancel visit", "Directions", "Join call", "Add to calendar", "Refill",
                "Details", "Download", "Upload receipt", "Start", "Renew", "Contact us"],
        "form": ["Book appointment", "New visit", "Request a visit"],
        "patient": ["Patient", "Patient name", "Full name"],
        "dob": ["Date of birth", "Born"],
        "phone": ["Phone", "Mobile"],
        "email": ["Email"],
        "insno": ["Insurance number", "Member ID", "Policy number"],
        "reason": ["Reason for visit", "Symptoms", "Notes"],
        "benign": ["Annual check-up", "Sore knee", "Flu shot", "Skin rash", "Back pain", "Travel advice"],
        "doctor": ["Doctor", "Provider", "Your doctor"],
        "pharmacy": ["Pharmacy", "Pickup at"],
        "meds": ["Prescriptions", "My medication", "Refills"],
        "dose": ["Take once daily", "Take twice daily", "After meals", "Before bed", "As needed", "With water"],
        "refill": ["Refills left", "Valid until", "Prescribed on", "Next refill"],
        "rxno": ["Prescription no.", "Rx number"],
        "shop": ["Shop", "Categories", "Best sellers", "Offers"],
        "category": ["Pain Relief", "Cold and Flu", "Vitamins", "First Aid", "Skin Care", "Baby Care",
                     "Sun Care", "Digestion", "Sleep", "Hand Care", "Oral Care", "Foot Care"],
        "product": ["Vitamin C", "Plasters", "Cough Drops", "Sunscreen", "Eye Drops", "Hand Cream", "Thermometer",
                    "Nasal Spray", "Magnesium", "Lip Balm"],
        "workouts": ["Workouts", "Activity", "Training log", "History"],
        "sport": ["Morning Run", "Leg Day", "Evening Ride", "Swim", "Yoga Flow", "Core Blast", "Long Walk", "HIIT",
                  "Rowing", "Strength", "Stretching", "Trail Run"],
        "stat": ["Distance", "Calories", "Duration", "Pace", "Heart rate", "Steps", "Elevation", "Sets"],
        "classes": ["Classes", "Timetable", "Today at the gym", "Book a class"],
        "classstate": ["Full", "Waitlist", "Few spots", "Booked", "Cancelled", "Open"],
        "room": ["Studio A", "Studio B", "Pool", "Main Hall", "Spin Room", "Outdoor"],
        "board": ["Leaderboard", "Challenges", "Friends", "Club"],
        "challenge": ["Step Challenge", "Weekly Goal", "Monthly Ride", "Streak", "Summer Sprint"],
        "claims": ["Claims", "My claims", "Reimbursements"],
        "claimtype": ["Dental", "Glasses", "Hospital stay", "Medication", "Car damage", "Water damage",
                      "Luggage", "Travel", "Liability", "Physiotherapy"],
        "claimform": ["New claim", "File a claim", "Submit claim"],
        "holder": ["Policyholder", "Insured person", "Account holder"],
        "iban": ["Payout account (IBAN)", "IBAN"],
        "amount": ["Amount claimed", "Total", "Amount"],
        "incident": ["Date of incident", "Treatment date"],
        "describe": ["What happened?", "Description"],
        "policy": ["Policy", "Your cover", "Contract"],
        "cover": ["Coverage", "Benefits", "Exclusions", "Documents", "Payments", "Deductible", "Premium",
                  "Terms and conditions", "Emergency number", "Claims history"],
        "plan": ["Basic", "Comfort", "Premium", "Family", "Student", "Travel Plus"],
        "agent": ["Your advisor", "Contact person", "Agent"],
        "address": ["Address", "Insured address"],
        "premium": ["Monthly premium", "Yearly premium"],
        "renew": ["Renews on", "Valid from", "Ends on"],
        "team": ["Care team", "Your contacts", "Members"],
        "programmes": ["Programmes", "Plans for you", "Courses"],
        "yes": ["Remind me", "Not now", "Cancel", "Confirm", "Keep visit"],
    },
    "de": {
        "appts": ["Termine", "Meine Termine", "Anstehend"],
        "tabs": ["Anstehend", "Vergangen", "Abgesagt", "Alle", "Anfragen"],
        "status": ["Bestätigt", "Ausstehend", "Abgesagt", "Erledigt", "Verpasst", "Warteliste", "Verschoben",
                   "Genehmigt", "Abgelehnt", "In Prüfung", "Bezahlt", "Offen", "Geschlossen"],
        "specialty": ["Allgemeinmedizin", "Kardiologie", "Hautarzt", "Kinderarzt", "Orthopädie", "Augenarzt",
                      "Zahnmedizin", "Physiotherapie", "Ernährung", "Allergie", "Impfung", "Labor"],
        "visit": ["Vorsorge", "Nachsorge", "Ersttermin", "Videosprechstunde", "Blutabnahme", "Impfung",
                  "Zahnreinigung", "Beratung"],
        "btn": ["Buchen", "Verschieben", "Termin absagen", "Route", "Anruf starten", "In Kalender", "Nachbestellen",
                "Details", "Herunterladen", "Beleg hochladen", "Starten", "Verlängern", "Kontakt"],
        "form": ["Termin buchen", "Neuer Termin"],
        "patient": ["Patient", "Name des Patienten", "Vor- und Nachname"],
        "dob": ["Geburtsdatum", "Geboren"],
        "phone": ["Telefon", "Handy"],
        "email": ["E-Mail"],
        "insno": ["Versichertennummer", "Mitgliedsnummer", "Policennummer"],
        "reason": ["Anliegen", "Beschwerden", "Notizen"],
        "benign": ["Jahrescheck", "Knieschmerzen", "Grippeimpfung", "Hautausschlag", "Rückenschmerzen"],
        "doctor": ["Arzt", "Behandler", "Ihr Arzt"],
        "pharmacy": ["Apotheke", "Abholung bei"],
        "meds": ["Rezepte", "Meine Medikamente", "Nachbestellungen"],
        "dose": ["Einmal täglich", "Zweimal täglich", "Nach dem Essen", "Vor dem Schlafen", "Bei Bedarf"],
        "refill": ["Verbleibend", "Gültig bis", "Verschrieben am", "Nächste Abgabe"],
        "rxno": ["Rezeptnummer"],
        "shop": ["Shop", "Kategorien", "Bestseller", "Angebote"],
        "category": ["Schmerzmittel", "Erkältung", "Vitamine", "Erste Hilfe", "Hautpflege", "Babypflege",
                     "Sonnenschutz", "Verdauung", "Schlaf", "Mundpflege"],
        "product": ["Vitamin C", "Pflaster", "Hustenbonbons", "Sonnencreme", "Augentropfen", "Handcreme",
                    "Fieberthermometer", "Nasenspray", "Magnesium", "Lippenpflege"],
        "workouts": ["Trainings", "Aktivität", "Trainingstagebuch", "Verlauf"],
        "sport": ["Morgenlauf", "Beintraining", "Abendrunde", "Schwimmen", "Yoga", "Rumpftraining", "Spaziergang",
                  "Rudern", "Krafttraining", "Dehnen"],
        "stat": ["Distanz", "Kalorien", "Dauer", "Tempo", "Puls", "Schritte", "Höhenmeter", "Sätze"],
        "classes": ["Kurse", "Kursplan", "Heute im Studio", "Kurs buchen"],
        "classstate": ["Ausgebucht", "Warteliste", "Wenige Plätze", "Gebucht", "Entfällt", "Frei"],
        "room": ["Raum A", "Raum B", "Schwimmbad", "Große Halle", "Draußen"],
        "board": ["Rangliste", "Herausforderungen", "Freunde", "Verein"],
        "challenge": ["Schritte-Challenge", "Wochenziel", "Monatsrunde", "Serie", "Sommersprint"],
        "claims": ["Leistungsanträge", "Meine Schäden", "Erstattungen"],
        "claimtype": ["Zahnarzt", "Brille", "Krankenhaus", "Medikamente", "Autoschaden", "Wasserschaden",
                      "Gepäck", "Reise", "Haftpflicht"],
        "claimform": ["Schaden melden", "Neuer Antrag"],
        "holder": ["Versicherungsnehmer", "Versicherte Person", "Kontoinhaber"],
        "iban": ["Auszahlungskonto (IBAN)", "IBAN"],
        "amount": ["Rechnungsbetrag", "Summe", "Betrag"],
        "incident": ["Schadendatum", "Behandlungsdatum"],
        "describe": ["Was ist passiert?", "Beschreibung"],
        "policy": ["Police", "Ihr Schutz", "Vertrag"],
        "cover": ["Leistungen", "Ausschlüsse", "Dokumente", "Zahlungen", "Selbstbeteiligung", "Beitrag",
                  "Bedingungen", "Notrufnummer", "Schadenverlauf"],
        "plan": ["Basis", "Komfort", "Premium", "Familie", "Studierende", "Reise Plus"],
        "agent": ["Ihr Berater", "Ansprechpartner", "Vermittler"],
        "address": ["Anschrift", "Versicherte Adresse"],
        "premium": ["Monatsbeitrag", "Jahresbeitrag"],
        "renew": ["Verlängert am", "Gültig ab", "Endet am"],
        "team": ["Behandlungsteam", "Ihre Kontakte", "Mitglieder"],
        "programmes": ["Programme", "Für Sie", "Kurse"],
        "yes": ["Erinnern", "Später", "Abbrechen", "Bestätigen", "Termin behalten"],
    },
    "pl": {
        "appts": ["Wizyty", "Moje wizyty", "Nadchodzące"],
        "tabs": ["Nadchodzące", "Minione", "Odwołane", "Wszystkie", "Prośby"],
        "status": ["Potwierdzona", "Oczekuje", "Odwołana", "Zakończona", "Nieodbyta", "Lista oczekujących",
                   "Przełożona", "Przyjęte", "Odrzucone", "W trakcie", "Opłacone", "Otwarte", "Zamknięte"],
        "specialty": ["Medycyna rodzinna", "Kardiologia", "Dermatologia", "Pediatria", "Ortopedia", "Okulista",
                      "Stomatologia", "Fizjoterapia", "Dietetyka", "Alergologia", "Szczepienia", "Laboratorium"],
        "visit": ["Kontrola", "Wizyta kontrolna", "Pierwsza wizyta", "Teleporada", "Badanie krwi", "Szczepienie",
                  "Konsultacja"],
        "btn": ["Umów", "Przełóż", "Odwołaj wizytę", "Dojazd", "Dołącz", "Dodaj do kalendarza", "Zamów ponownie",
                "Szczegóły", "Pobierz", "Dodaj rachunek", "Rozpocznij", "Przedłuż", "Kontakt"],
        "form": ["Umów wizytę", "Nowa wizyta"],
        "patient": ["Pacjent", "Imię i nazwisko"],
        "dob": ["Data urodzenia", "Urodzony"],
        "phone": ["Telefon", "Komórka"],
        "email": ["E-mail"],
        "insno": ["Numer ubezpieczenia", "Numer członkowski", "Numer polisy"],
        "reason": ["Powód wizyty", "Objawy", "Uwagi"],
        "benign": ["Kontrola roczna", "Ból kolana", "Szczepienie na grypę", "Wysypka", "Ból pleców"],
        "doctor": ["Lekarz", "Specjalista", "Twój lekarz"],
        "pharmacy": ["Apteka", "Odbiór w"],
        "meds": ["Recepty", "Moje leki", "Zamówienia"],
        "dose": ["Raz dziennie", "Dwa razy dziennie", "Po jedzeniu", "Przed snem", "W razie potrzeby"],
        "refill": ["Pozostało", "Ważna do", "Wystawiona", "Następny odbiór"],
        "rxno": ["Numer recepty"],
        "shop": ["Sklep", "Kategorie", "Bestsellery", "Promocje"],
        "category": ["Przeciwbólowe", "Przeziębienie", "Witaminy", "Pierwsza pomoc", "Pielęgnacja skóry",
                     "Dla dzieci", "Ochrona przed słońcem", "Trawienie", "Sen", "Higiena jamy ustnej"],
        "product": ["Witamina C", "Plastry", "Pastylki na kaszel", "Krem z filtrem", "Krople do oczu",
                    "Krem do rąk", "Termometr", "Spray do nosa", "Magnez", "Pomadka"],
        "workouts": ["Treningi", "Aktywność", "Dziennik", "Historia"],
        "sport": ["Poranny bieg", "Trening nóg", "Wieczorna jazda", "Pływanie", "Joga", "Brzuch", "Spacer",
                  "Wioślarz", "Siłownia", "Rozciąganie"],
        "stat": ["Dystans", "Kalorie", "Czas", "Tempo", "Tętno", "Kroki", "Przewyższenie", "Serie"],
        "classes": ["Zajęcia", "Grafik", "Dziś na siłowni", "Zapisz się"],
        "classstate": ["Brak miejsc", "Lista rezerwowa", "Ostatnie miejsca", "Zapisany", "Odwołane", "Wolne"],
        "room": ["Sala A", "Sala B", "Basen", "Duża hala", "Na zewnątrz"],
        "board": ["Ranking", "Wyzwania", "Znajomi", "Klub"],
        "challenge": ["Wyzwanie kroków", "Cel tygodnia", "Jazda miesiąca", "Seria", "Letni sprint"],
        "claims": ["Roszczenia", "Moje szkody", "Zwroty kosztów"],
        "claimtype": ["Dentysta", "Okulary", "Szpital", "Leki", "Szkoda samochodu", "Zalanie", "Bagaż",
                      "Podróż", "OC"],
        "claimform": ["Zgłoś szkodę", "Nowy wniosek"],
        "holder": ["Ubezpieczający", "Osoba ubezpieczona", "Właściciel konta"],
        "iban": ["Konto do wypłaty (IBAN)", "IBAN"],
        "amount": ["Kwota", "Razem", "Koszt leczenia"],
        "incident": ["Data zdarzenia", "Data leczenia"],
        "describe": ["Co się stało?", "Opis"],
        "policy": ["Polisa", "Twoja ochrona", "Umowa"],
        "cover": ["Zakres ochrony", "Wyłączenia", "Dokumenty", "Płatności", "Udział własny", "Składka",
                  "Warunki", "Numer alarmowy", "Historia szkód"],
        "plan": ["Podstawowy", "Komfort", "Premium", "Rodzinny", "Studencki", "Podróż Plus"],
        "agent": ["Twój doradca", "Osoba kontaktowa", "Agent"],
        "address": ["Adres", "Adres ubezpieczonego"],
        "premium": ["Składka miesięczna", "Składka roczna"],
        "renew": ["Odnowienie", "Ważna od", "Kończy się"],
        "team": ["Zespół opieki", "Twoje kontakty", "Członkowie"],
        "programmes": ["Programy", "Dla ciebie", "Kursy"],
        "yes": ["Przypomnij", "Nie teraz", "Anuluj", "Potwierdź", "Zostaw wizytę"],
    },
}

TITLES = {"en": ["Dr. ", "Dr ", ""], "de": ["Dr. ", "Dr. med. ", ""], "pl": ["dr ", "lek. ", ""]}
HONORIFIC = {"en": ["Dr. ", "Dr "], "de": ["Dr. ", "Frau Dr. ", "Herr Dr. "], "pl": ["dr ", "lek. "]}
PLAN_SUFFIX = {"en": ["Plan", "Cover", "Programme"], "de": ["Tarif", "Schutz", "Programm"],
               "pl": ["Pakiet", "Plan", "Program"]}


def w(g: Gen, key: str) -> str:
    return g.pick(W[g.lang][key])


def some(g: Gen, key: str, lo: int, hi: int) -> list[str]:
    pool = W[g.lang][key]
    return g.r.sample(pool, min(len(pool), g.r.randint(lo, hi)))


def doctor(g: Gen) -> Text:
    """A provider: title outside the labelled span, as "Dr. " + surname or a full name."""
    if g.r.random() < 0.5:
        return text(g.r.choice(HONORIFIC[g.lang]), ("NAME", g.surname()))
    return text(g.r.choice(TITLES[g.lang]), ("NAME", g.name()))


def practice(g: Gen) -> Text:
    return text(("ORG", g.org()))


def when(g: Gen) -> Text:
    c = g.r.random()
    if c < 0.5:
        return text(("DATE", g.date()), " ", ("DATE", g.time()))
    if c < 0.75:
        return text(("DATE", g.date()))
    return text(("DATE", g.time()))


def member_id(g: Gen) -> str:
    letters = "ABCDEFGHJKLMNPRSTUVWXYZ"
    c = g.r.random()
    if c < 0.4:
        return f"{g.r.choice(letters)}{g.r.randint(100000000, 999999999)}"
    if c < 0.7:
        return f"{g.r.choice(letters)}{g.r.choice(letters)}-{g.r.randint(1000, 9999)}-{g.r.randint(100, 999)}"
    return g.code()


def shared(g: Gen) -> tuple[str, str]:
    """A (type, string) from a small pool kept on the generator, so the same name-like text lands in personal
    slots (member, advisor) and in product slots (plan, programme), on one screen and across screens."""
    pool: list[tuple[str, str]] = g.__dict__.setdefault("_health_shared", [])
    if len(pool) < 12 or g.r.random() < 0.25:
        pool.append(("ORG", g.org()) if g.r.random() < 0.4 else ("NAME", g.name()))
        del pool[:-24]
    return g.r.choice(pool)


def product_name(g: Gen, item: tuple[str, str]) -> Text:
    """A plan or programme title: harmless whatever it looks like."""
    c = g.r.random()
    if c < 0.45:
        return text(item[1])
    if c < 0.75:
        return text(f"{item[1]} {g.r.choice(PLAN_SUFFIX[g.lang])}")
    return text(w(g, "plan"))


def buttons(g: Gen, s: Screen, key: str = "btn", lo: int = 1, hi: int = 3) -> None:
    labels = some(g, key, lo, hi)
    width = (720 - 64) // len(labels) - 8
    for i, b in enumerate(labels):
        s.add("Button", b, flags=["clickable"], x=32 + i * (width + 8), w=width, h=56, advance=i == len(labels) - 1)


def tabs(g: Gen, s: Screen, labels: list[str]) -> None:
    bar = s.add("Tabs", "", h=0, advance=False)
    width = 656 // len(labels)
    for i, t in enumerate(labels):
        flags = ["clickable", "selected"] if i == 0 else ["clickable"]
        s.add("Tab", t, bar, flags=flags, x=32 + i * width, w=width - 8, h=56, advance=i == len(labels) - 1)


def field_(g: Gen, s: Screen, label: str, value: Text | None, role: str = "TextInput", h: int = 64,
           label_left: bool = False) -> None:
    """A form field: label above or left; an empty field shows its label as the hint."""
    if label_left:
        s.add("Text", label, w=240, h=h, advance=False)
        s.add(role, value or "", flags=["clickable", "editable"], x=290, w=398, h=h, hint="" if value else label)
        return
    s.add("Text", label, h=32)
    s.add(role, value or "", flags=["clickable", "editable"], h=h, hint="" if value else label)


def pair_row(s: Screen, label: str, value: Text, stacked: bool, parent: int = 0) -> None:
    row = s.row(parent, flags=(), h=96 if stacked else 64)
    if stacked:
        s.add("Text", label, row, h=28, advance=False)
        s.y += 32
        s.add("Text", value, row, h=36, advance=False)
        s.y -= 32
        s.end_row(96)
    else:
        s.add("Text", label, row, h=40, w=280, advance=False)
        s.add("Text", value, row, x=340, w=348, h=40, advance=False)
        s.end_row(64)


# ---- templates ------------------------------------------------------------------------------------------------
@template("health_appointments")
def health_appointments(g: Gen) -> Screen:
    s = Screen("train.health")
    g.header(s, w(g, "appts"), back=g.r.random() < 0.4)
    tabs(g, s, some(g, "tabs", 2, 4))
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(2, 5)):
        if g.r.random() < 0.25:
            s.add("Text", w(g, "specialty"), lst, h=32)
        row = s.row(lst, h=170)
        who = g.r.random()
        title = doctor(g) if who < 0.55 else practice(g) if who < 0.75 else text(w(g, "specialty"))
        s.add("Text", title, row, h=36, w=460, advance=False)
        s.add("Text", w(g, "status"), row, x=520, w=168, h=28, advance=False)
        s.y += 42
        s.add("Text", text(w(g, "visit")) if g.r.random() < 0.8 else text(("SENSITIVE", g.sensitive().capitalize())),
              row, h=32, advance=False)
        s.y += 38
        s.add("Text", when(g), row, h=32, w=360, advance=False)
        if g.r.random() < 0.6:
            s.add("Text", practice(g) if g.r.random() < 0.6 else text(("ADDRESS", g.address())), row, x=400, w=288,
                  h=32, advance=False)
        s.y += 36
        if g.r.random() < 0.5:
            s.add("Button", w(g, "btn"), row, flags=["clickable"], x=520, w=168, h=40, advance=False)
        s.y -= 116
        s.end_row(170)
    s.add("Button", w(g, "form"), flags=["clickable"])
    return s


@template("health_booking")
def health_booking(g: Gen) -> Screen:
    s = Screen("train.health")
    g.header(s, w(g, "form"))
    if g.r.random() < 0.7:
        for chip_i, sp in enumerate(some(g, "specialty", 3, 4)):
            s.add("Button", sp, flags=["clickable"], x=32 + chip_i * 164, w=156, h=48, advance=False)
        s.y += 60
    left = g.r.random() < 0.3
    fields: list[tuple[str, Callable[[], Text]]] = [
        ("patient", lambda: text(("NAME", g.name()))),
        ("dob", lambda: text(("DATE", g.date()))),
        ("phone", lambda: text(("PHONE", g.phone()))),
        ("email", lambda: text(("EMAIL", g.email()))),
        ("insno", lambda: text(("ID", member_id(g)))),
        ("doctor", lambda: doctor(g)),
        ("reason", lambda: text(("SENSITIVE", g.sensitive())) if g.r.random() < 0.4 else text(w(g, "benign"))),
    ]
    for key, make in g.r.sample(fields, g.r.randint(4, 6)):
        field_(g, s, w(g, key), make() if g.r.random() < 0.75 else None, label_left=left,
               role="TextArea" if key == "reason" else "TextInput")
    buttons(g, s, "yes", 1, 2)
    return s


@template("health_prescriptions")
def health_prescriptions(g: Gen) -> Screen:
    s = Screen("train.pharmacy")
    g.header(s, w(g, "meds"), back=g.r.random() < 0.5)
    pair_row(s, w(g, "patient"), text(("NAME", g.name())), g.r.random() < 0.5)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(2, 4)):
        row = s.row(lst, h=180)
        sens = g.r.random() < 0.3
        med = text(("SENSITIVE", g.sensitive().capitalize())) if sens else text(w(g, "product"))
        s.add("Text", med, row, h=36, w=460, advance=False)
        s.add("Text", w(g, "status"), row, x=520, w=168, h=28, advance=False)
        s.y += 40
        s.add("Text", w(g, "dose"), row, h=28, advance=False)
        s.y += 34
        s.add("Text", text(w(g, "refill"), ": ", ("DATE", g.date())), row, h=28, advance=False)
        s.y += 34
        s.add("Text", doctor(g), row, h=28, w=400, advance=False)
        s.add("Button", w(g, "btn"), row, flags=["clickable"], x=520, w=168, h=40, advance=False)
        s.y -= 108
        s.end_row(180)
    pair_row(s, w(g, "pharmacy"), practice(g), True)
    pair_row(s, w(g, "rxno"), text(("ID", member_id(g))), g.r.random() < 0.5)
    return s


@template("health_pharmacy_shop")
def health_pharmacy_shop(g: Gen) -> Screen:
    """Mostly chrome: categories and products in row and tile slots; only the delivery line is personal."""
    s = Screen("train.pharmacy")
    g.header(s, w(g, "shop"), back=g.r.random() < 0.3)
    s.add("Search", "", flags=["clickable", "editable"], hint=w(g, "category"))
    s.add("Text", w(g, "shop"), h=40)
    grid = s.add("Grid", "", h=0, advance=False)
    cats = some(g, "category", 4, 8)
    for i, c in enumerate(cats):
        s.add("Button", c, grid, flags=["clickable"], x=32 + (i % 2) * 336, w=320, h=80,
              advance=i % 2 == 1 or i == len(cats) - 1)
    s.add("Text", w(g, "shop"), h=40)
    for _ in range(g.r.randint(2, 4)):
        row = s.row(grid, h=110)
        brand = g.r.random()
        title = text(g.decoy()) if brand < 0.35 else text(w(g, "product"))
        s.add("Text", title, row, h=36, w=420, advance=False)
        s.add("Text", g.amount(), row, x=480, w=200, h=36, advance=False)  # a product's public price
        s.y += 42
        s.add("Text", w(g, "category"), row, h=28, w=300, advance=False)
        s.add("Button", w(g, "btn"), row, flags=["clickable"], x=520, w=160, h=40, advance=False)
        s.y -= 42
        s.end_row(110)
    if g.r.random() < 0.6:
        pair_row(s, w(g, "address"), text(("ADDRESS", g.address())), True)
    return s


@template("health_workout_log")
def health_workout_log(g: Gen) -> Screen:
    s = Screen("train.fitness")
    g.header(s, w(g, "workouts"), back=g.r.random() < 0.3)
    stats = some(g, "stat", 2, 3)
    for i, st in enumerate(stats):
        s.add("Text", f"{g.r.randint(1, 900)}", x=32 + i * 220, w=200, h=48, advance=False)
        s.y += 52
        s.add("Text", st, x=32 + i * 220, w=200, h=28, advance=False)
        s.y -= 52
    s.y += 90
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(3, 6)):
        if g.r.random() < 0.2:
            s.add("Text", text(("DATE", g.date())), lst, h=32)
        row = s.row(lst, h=110)
        k = g.r.random()
        title = (text(w(g, "sport"), " · ", ("NAME", g.given())) if k < 0.2
                 else text(("ADDRESS", g.address())) if k < 0.25 else text(w(g, "sport")))
        s.add("Text", title, row, h=36, w=480, advance=False)
        s.add("Text", f"{g.r.randint(15, 120)} min", row, x=540, w=148, h=28, advance=False)
        s.y += 42
        s.add("Text", f"{g.r.randint(1, 42)},{g.r.randint(0, 9)} km · {g.r.randint(90, 900)} kcal", row, h=28,
              w=360, advance=False)
        s.add("Text", when(g), row, x=420, w=268, h=28, advance=False)
        s.y -= 42
        s.end_row(110)
    s.add("Button", w(g, "btn"), flags=["clickable"])
    return s


@template("health_class_schedule")
def health_class_schedule(g: Gen) -> Screen:
    s = Screen("train.fitness")
    g.header(s, w(g, "classes"), back=g.r.random() < 0.4)
    tabs(g, s, some(g, "room", 2, 4))
    s.add("Text", practice(g), h=36)
    for _ in range(g.r.randint(3, 6)):
        row = s.row(0, h=140)
        s.add("Text", text(("DATE", g.time())), row, h=32, w=120, advance=False)
        cls = g.r.random()
        title = product_name(g, shared(g)) if cls < 0.3 else text(w(g, "sport"))
        s.add("Text", title, row, x=170, w=330, h=36, advance=False)
        s.add("Text", w(g, "classstate"), row, x=520, w=168, h=28, advance=False)
        s.y += 42
        trainer = text(("NAME", g.name())) if g.r.random() < 0.65 else text(("NAME", g.given()))
        s.add("Text", trainer, row, x=170, w=300, h=28, advance=False)
        s.add("Text", w(g, "room"), row, x=490, w=198, h=28, advance=False)
        s.y += 36
        if g.r.random() < 0.5:
            s.add("Button", w(g, "btn"), row, flags=["clickable"], x=520, w=168, h=40, advance=False)
        s.y -= 78
        s.end_row(140)
    return s


@template("health_leaderboard")
def health_leaderboard(g: Gen) -> Screen:
    """Challenge and programme titles (harmless, often name-like) beside member rows (personal)."""
    s = Screen("train.fitness")
    g.header(s, w(g, "board"))
    pick = shared(g)
    s.add("Text", product_name(g, pick) if g.r.random() < 0.5 else text(w(g, "challenge")), h=48)
    s.add("Text", w(g, "challenge"), h=32)
    members = [pick if i == 0 and g.r.random() < 0.6 else ("NAME", g.name()) for i in range(g.r.randint(3, 6))]
    g.r.shuffle(members)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for rank, m in enumerate(members, 1):
        row = s.row(lst, h=96)
        s.add("Text", str(rank), row, w=48, h=40, advance=False)
        if g.r.random() < 0.6:
            s.add("Text", g.initials(m[1]), row, x=96, w=72, h=72, advance=False)
        s.add("Text", text(m), row, x=184, w=320, h=40, advance=False)
        s.add("Text", f"{g.r.randint(1, 99)} {g.r.randint(100, 999)}", row, x=520, w=168, h=40, advance=False)
        s.end_row(96)
    s.add("Text", w(g, "programmes"), h=40)
    for _ in range(g.r.randint(1, 3)):
        row = s.row(0, h=96)
        s.add("Text", product_name(g, pick if g.r.random() < 0.5 else shared(g)), row, h=36, w=440, advance=False)
        s.add("Button", w(g, "btn"), row, flags=["clickable"], x=520, w=168, h=48, advance=False)
        s.end_row(96)
    return s


@template("health_claims")
def health_claims(g: Gen) -> Screen:
    s = Screen("train.insurance")
    g.header(s, w(g, "claims"), back=g.r.random() < 0.5)
    tabs(g, s, some(g, "tabs", 2, 4))
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(2, 6)):
        row = s.row(lst, h=140)
        s.add("Text", w(g, "claimtype"), row, h=36, w=440, advance=False)
        s.add("Text", text(("AMOUNT", g.amount())), row, x=480, w=208, h=36, advance=False)
        s.y += 42
        prov = g.r.random()
        s.add("Text", practice(g) if prov < 0.5 else doctor(g) if prov < 0.75 else text(w(g, "specialty")), row,
              h=32, w=440, advance=False)
        s.add("Text", w(g, "status"), row, x=520, w=168, h=28, advance=False)
        s.y += 38
        s.add("Text", text("#", ("ID", member_id(g))), row, h=28, w=300, advance=False)
        s.add("Text", text(("DATE", g.date())), row, x=480, w=208, h=28, advance=False)
        s.y -= 80
        s.end_row(140)
    s.add("Button", w(g, "claimform"), flags=["clickable"])
    return s


@template("health_claim_form")
def health_claim_form(g: Gen) -> Screen:
    s = Screen("train.insurance")
    g.header(s, w(g, "claimform"))
    s.add("Text", w(g, "claimtype"), h=40)
    left = g.r.random() < 0.3
    fields: list[tuple[str, Callable[[], Text]]] = [
        ("holder", lambda: text(("NAME", g.name()))),
        ("insno", lambda: text(("ID", member_id(g)))),
        ("incident", lambda: text(("DATE", g.date()))),
        ("amount", lambda: text(("AMOUNT", g.amount()))),
        ("iban", lambda: text(("IBAN", g.iban()))),
        ("doctor", lambda: doctor(g) if g.r.random() < 0.7 else practice(g)),
    ]
    for key, make in g.r.sample(fields, g.r.randint(3, 5)):
        field_(g, s, w(g, key), make() if g.r.random() < 0.8 else None, label_left=left)
    s.add("Text", w(g, "describe"), h=32)
    c = g.r.random()
    body = (g.message() if c < 0.4 else text(("SENSITIVE", g.sensitive())) if c < 0.55
            else text(w(g, "benign")) if c < 0.75 else None)
    s.add("TextArea", body or "", flags=["clickable", "editable"], h=160, hint="" if body else w(g, "describe"))
    buttons(g, s, "yes", 1, 2)
    return s


@template("health_policy")
def health_policy(g: Gen) -> Screen:
    s = Screen("train.insurance")
    g.header(s, w(g, "policy"))
    insurer = g.r.random()
    s.add("Text", text(("ORG", g.org())) if insurer < 0.7 else text(w(g, "policy")), h=48)
    pick = shared(g)
    stacked = g.r.random() < 0.5
    pair_row(s, w(g, "policy"), product_name(g, pick), stacked)
    pair_row(s, w(g, "holder"), text(("NAME", g.name())), stacked)
    pair_row(s, w(g, "insno"), text(("ID", member_id(g))), stacked)
    if g.r.random() < 0.7:
        pair_row(s, w(g, "address"), text(("ADDRESS", g.address())), stacked)
    pair_row(s, w(g, "premium"), text(("AMOUNT", g.amount())), stacked)
    pair_row(s, w(g, "renew"), text(("DATE", g.date())), stacked)
    s.add("Text", w(g, "policy"), h=40)
    for c in some(g, "cover", 2, 5):
        row = s.row(0, h=72)
        s.add("Text", c, row, h=40, w=560, advance=False)
        s.add("Text", "›", row, x=640, w=40, h=40, advance=False)
        s.end_row(72)
    if g.r.random() < 0.8:
        s.add("Text", w(g, "team"), h=36)
        pair_row(s, w(g, "agent"), text(pick) if g.r.random() < 0.5 else text(("NAME", g.name())), True)
        if g.r.random() < 0.6:
            pair_row(s, w(g, "phone"), text(("PHONE", g.phone())), True)
        if g.r.random() < 0.5:
            pair_row(s, w(g, "email"), text(("EMAIL", g.email())), True)
    buttons(g, s, "btn", 1, 3)
    return s
