"""Stock OpenHarmony file manager, gallery, camera and share sheet.

The user's own data is labelled where the stock layouts put it: a person's name or a document number inside a file,
folder or album name, people albums and face tags, share-sheet contacts, the owner in a device name, a photo's
street address, and the dates and times of files and photos. Folder, category, album, mode and toolbar words, generic
file names, sizes, counts, cities, app names and the status bar are not, and the same name-like string is labelled as
a person and unlabelled as a folder, album or app.

Synthetic data only.
"""

from __future__ import annotations

import lexicon as L
from gen import Gen, Screen, Text, text
from templates import chrome, template
from templates.german import possessive

CLICK = ["clickable"]
FIELD = ["clickable", "editable"]

FILES = "com.ohos.filemanager"
PHOTOS = "com.ohos.photos"
CAMERA = "com.ohos.camera"
SHARE = "com.ohos.sharepanel"


def w(g: Gen, en: str, de: str, pl: str) -> str:
    """One of the "|"-separated words of the screen's language."""
    return g.pick({"en": en, "de": de, "pl": pl}[g.lang].split("|"))


def words(g: Gen, en: str, de: str, pl: str) -> list[str]:
    return {"en": en, "de": de, "pl": pl}[g.lang].split("|")


def box(s: Screen, role: str, parent: int = 0, flags=()) -> int:
    return s.add(role, "", parent, flags=flags, h=0, advance=False)


def status_bar(g: Gen, s: Screen) -> None:
    """The system clock and battery, split into nodes as the device's reader returns them."""
    if g.r.random() < 0.5:
        return
    y, s.y = s.y, 8
    bar = box(s, "Row")
    clock = box(s, "Flex", bar)
    for x, piece in ((32, f"{g.r.randint(0, 23):02d}"), (70, ":"), (82, f"{g.r.randint(0, 59):02d}")):
        s.add("Text", piece, clock, x=x, w=36, h=32, advance=False)
    s.add("Text", str(g.r.randint(5, 100)), bar, x=612, w=60, h=32, advance=False)
    s.y = y


def page(g: Gen, app: str, title: str | Text = "", back: bool = False, action: str = "") -> tuple[Screen, int]:
    s = Screen(app)
    status_bar(g, s)
    nav = box(s, g.r.choice(["Navigation", "NavDestination", "Column"]))
    content = box(s, g.r.choice(["NavDestinationContent", "NavigationContent", "Column"]), nav)
    if title:
        if back:
            btn = s.add("Column", "", content, flags=CLICK, w=64, h=64, advance=False)
            s.add("SymbolGlyph", "", btn, w=48, h=48, advance=False)
        s.add("Text", title, content, x=128 if back else 32, w=360, h=64, advance=not action)
        if action:
            s.add("Text", action, content, x=500, w=188, h=64)
    return s, content


def bottom_tabs(s: Screen, labels: list[str], selected: int) -> None:
    s.y = max(s.y, 1320)
    bar = box(s, "TabBar")
    width = 720 // len(labels)
    for i, lab in enumerate(labels):
        item = s.add("Column", "", bar, flags=CLICK + (["selected"] if i == selected else []), x=i * width, w=width,
                     h=96, advance=False)
        s.add("SymbolGlyph", "", item, x=i * width + width // 2 - 24, w=48, h=48, advance=False)
        s.y += 52
        s.add("Text", lab, item, x=i * width + 16, w=width - 32, h=32, advance=False)
        s.y -= 52


def toolbar(g: Gen, s: Screen, labels: list[str]) -> None:
    bar = box(s, "Row")
    width = 656 // len(labels)
    for i, lab in enumerate(labels):
        s.add("Button", lab, bar, flags=CLICK, x=32 + i * width, w=width - 8, h=64, advance=i == len(labels) - 1)


def size(g: Gen) -> str:
    unit = g.r.choice(["B", "KB", "KB", "MB", "MB", "GB"])
    n = g.r.choice([str(g.r.randint(1, 999)), f"{g.r.randint(1, 99)}.{g.r.randint(0, 99):02d}"])
    return f"{n} {unit}"


def when(g: Gen) -> Text:
    d = g.r.choice([f"2026/{g.r.randint(1, 12)}/{g.r.randint(1, 28)}", g.date()])
    k = g.r.random()
    if k < 0.4:
        return text(("DATE", d), " ", ("DATE", g.time()))
    if k < 0.55:
        return text(w(g, "Today", "Heute", "Dzisiaj"), " ", ("DATE", g.time()))
    return text(("DATE", d))


def doc_number(g: Gen) -> str:
    r = g.r
    letters = "".join(r.choice("ABCDEFGHKLMNPRSTUVXZ") for _ in range(r.choice([2, 3])))
    return r.choice([f"{letters}{r.randint(100000, 9999999)}", f"{r.randint(10000000, 999999999)}",
                     f"{letters}-{r.randint(1000, 9999)}-{r.randint(100, 999)}"])


def generic_file(g: Gen) -> str:
    r = g.r
    k = r.random()
    if k < 0.2:
        stamp = (f"2026{r.randint(1, 12):02d}{r.randint(1, 28):02d}_"
                 f"{r.randint(0, 23):02d}{r.randint(0, 59):02d}{r.randint(0, 59):02d}")
        return r.choice([f"IMG_{stamp}.jpg", f"VID_{stamp}.mp4", f"Screenshot_{stamp}.png", f"REC_{stamp}.m4a"])
    if k < 0.28:
        return r.choice(["app-release.hap", "entry-default-signed.hap", "backup.zip", "log.txt", "README.md",
                         "download (1).pdf", "document.pdf", "untitled.txt", "wallpaper_01.png", "ringtone.mp3"])
    stem = w(g, "Meeting notes|Annual report|User manual|Packing list|Timetable|Price list|Setup guide|Recipes|"
                "Presentation|Budget draft|Release notes|Sample|Ticket|Invoice template|CV template|Floor plan",
             "Protokoll|Jahresbericht|Anleitung|Packliste|Stundenplan|Preisliste|Rezepte|Vortrag|Budget Entwurf|"
             "Muster|Rechnungsvorlage|Grundriss",
             "Notatki|Raport roczny|Instrukcja|Lista rzeczy|Plan zajęć|Cennik|Przepisy|Prezentacja|Szkic budżetu|"
             "Wzór|Szablon faktury|Rzut mieszkania")
    return stem + r.choice([".pdf", ".docx", ".xlsx", ".pptx", ".txt", ".zip", ".jpg"])


def file_name(g: Gen) -> Text:
    """A file name: now and then holding a person, a firm, a document number or a phone number."""
    r = g.r
    ext = r.choice([".pdf", ".pdf", ".docx", ".xlsx", ".jpg", ".png", ".m4a", ".vcf"])
    sep = r.choice([" ", "_", " - "])
    k = r.random()
    if k < 0.2:
        kind = w(g, "Contract|CV|Payslip|Lease|Application|Passport scan|Medical report|Reference letter|Invoice",
                 "Vertrag|Lebenslauf|Gehaltsabrechnung|Mietvertrag|Bewerbung|Passkopie|Befund|Zeugnis|Rechnung",
                 "Umowa|CV|Pasek płacowy|Najem|Podanie|Skan paszportu|Wyniki badań|Referencje|Faktura")
        nm = ("NAME", g.name())
        return text(kind, sep, nm, ext) if r.random() < 0.75 else text(nm, sep, kind, ext)
    if k < 0.25:
        return text(("NAME", g.name()), r.choice([".vcf", ".jpg", ".pdf"]))
    if k < 0.31:
        kind = w(g, "Invoice|Booking|Policy|Order|Tax return|Ticket|Claim",
                 "Rechnung|Buchung|Police|Bestellung|Steuer|Ticket|Antrag",
                 "Faktura|Rezerwacja|Polisa|Zamówienie|PIT|Bilet|Wniosek")
        return text(kind, sep, ("ID", doc_number(g)), ext)
    if k < 0.34:
        return text(w(g, "Call recording", "Anrufaufnahme", "Nagranie rozmowy"), " ", ("PHONE", g.phone()), ".m4a")
    if k < 0.37:
        return text(w(g, "Offer", "Angebot", "Oferta"), sep, ("ORG", g.org()), ext)
    return text(generic_file(g))


def folder_name(g: Gen) -> str:
    """A folder or album nobody's data is in: system words, and projects built like names."""
    if g.r.random() < 0.15:
        return g.decoy()
    return w(g, "Documents|Download|Pictures|Videos|Music|Recordings|Ringtones|Ringer|Notifications|Alarms|Default|"
                "Personal|Work|Advanced|Favorites|Contacts|Screenshots|Sounds|WLAN|Backup|Projects|More|English",
             "Dokumente|Downloads|Bilder|Videos|Musik|Aufnahmen|Klingeltöne|Benachrichtigungen|Wecker|Standard|"
             "Privat|Arbeit|Favoriten|Kontakte|Töne|Sicherung|Projekte|Mehr|Deutsch",
             "Dokumenty|Pobrane|Obrazy|Filmy|Muzyka|Nagrania|Dzwonki|Powiadomienia|Alarmy|Domyślne|Prywatne|Praca|"
             "Ulubione|Kontakty|Dźwięki|Kopia|Projekty|Więcej|Polski")


def file_row(g: Gen, s: Screen, parent: int, name: Text, sub: Text, side: str = "", checkbox: bool = False) -> None:
    row = s.row(parent, h=104, role="ListItem")
    s.add(g.r.choice(["Image", "SymbolGlyph"]), "", row, w=64, h=64, advance=False)
    s.add("Text", name, row, x=120, w=500, h=40, advance=False)
    if checkbox:
        s.add("Checkbox", "", row, flags=["clickable", "checkable"], x=640, w=48, h=48, advance=False)
    s.y += 44
    s.add("Text", sub, row, x=120, w=380, h=28, advance=False)
    if side:
        s.add("Text", side, row, x=520, w=160, h=28, advance=False)
    s.y -= 44
    s.end_row(104)


def entries(g: Gen, s: Screen, lst: int, lo: int, hi: int, folders: float = 0.0) -> None:
    checkbox = g.r.random() < 0.12
    for _ in range(g.r.randint(lo, hi)):
        if g.r.random() < folders:
            name = (text(("NAME", g.name())) if g.r.random() < 0.15 else text(folder_name(g)))
            n = g.r.randint(0, 60)
            sub = when(g)
            file_row(g, s, lst, name, sub, w(g, f"{n} items", f"{n} Elemente", f"Elementy: {n}"), checkbox)
        else:
            sub = when(g)
            if g.r.random() < 0.3:
                sub.add(" · ").add(size(g))
                file_row(g, s, lst, file_name(g), sub, "", checkbox)
            else:
                file_row(g, s, lst, file_name(g), sub, size(g), checkbox)


def files_tabs(g: Gen) -> list[str]:
    return words(g, "Recent|Browse", "Zuletzt|Durchsuchen", "Ostatnie|Przeglądaj")


def search_box(g: Gen, s: Screen, parent: int) -> None:
    s.add("Search", "", parent, flags=FIELD,
          hint=w(g, "Search|Search files", "Suchen|Dateien suchen", "Szukaj|Szukaj plików"))


@template("oh_files_recent")
def files_recent(g: Gen) -> Screen:
    s, c = page(g, FILES, w(g, "Recent|Recents|Files", "Zuletzt|Dateien", "Ostatnie|Pliki"),
                action=w(g, "Select multiple|Select|More", "Mehrfachauswahl|Auswählen|Mehr",
                         "Wybierz wiele|Wybierz|Więcej"))
    search_box(g, s, c)
    if g.r.random() < 0.6:
        toolbar(g, s, words(g, "All|Pictures|Videos|Documents", "Alle|Bilder|Videos|Dokumente",
                            "Wszystko|Obrazy|Filmy|Dokumenty"))
    lst = s.add("List", "", c, flags=["scrollable"], h=0, advance=False)
    if g.r.random() < 0.5:
        s.add("Text", w(g, "Today|Yesterday|Last 7 days|Earlier", "Heute|Gestern|Letzte 7 Tage|Früher",
                        "Dzisiaj|Wczoraj|Ostatnie 7 dni|Wcześniej"), lst, h=36)
    entries(g, s, lst, 3, 8)
    bottom_tabs(s, files_tabs(g), 0)
    return s


@template("oh_files_browse")
def files_browse(g: Gen) -> Screen:
    s, c = page(g, FILES, w(g, "Browse|Files|File Manager", "Durchsuchen|Dateien|Dateimanager",
                            "Przeglądaj|Pliki|Menedżer plików"))
    search_box(g, s, c)
    grid = s.add("Grid", "", c, h=0, advance=False)
    cats = words(g, "Pictures|Videos|Audio|Documents|Apps|Archives|Downloads|Favorites",
                 "Bilder|Videos|Audio|Dokumente|Apps|Archive|Downloads|Favoriten",
                 "Obrazy|Filmy|Audio|Dokumenty|Aplikacje|Archiwa|Pobrane|Ulubione")
    cats = cats[:g.r.choice([4, 6, 8])]
    for i, cat in enumerate(cats):
        item = s.add("GridItem", "", grid, flags=CLICK, x=32 + (i % 4) * 166, w=156, h=120, advance=False)
        s.add("SymbolGlyph", "", item, x=86 + (i % 4) * 166, w=48, h=48, advance=False)
        s.y += 68
        s.add("Text", cat, item, x=40 + (i % 4) * 166, w=140, h=32, advance=False)
        s.y -= 68
        if i % 4 == 3 or i == len(cats) - 1:
            s.y += 128
    s.add("Text", w(g, "Locations|Storage", "Speicherorte|Speicher", "Lokalizacje|Pamięć"), c, h=36)
    lst = s.add("List", "", c, h=0, advance=False)
    used = f"{g.r.randint(1, 120)}.{g.r.randint(0, 9)} GB / {g.r.choice([64, 128, 256])} GB"
    file_row(g, s, lst, text(w(g, "Internal storage|My phone|This device", "Interner Speicher|Mein Telefon",
                               "Pamięć wewnętrzna|Mój telefon")), text(used))
    if g.r.random() < 0.55:
        owner = g.given()
        en = g.r.choice(["'s USB drive", "'s Phone", "'s tablet"])
        de, de_rest = possessive(g, owner, g.r.choice(["s USB-Stick", "s Handy", "s Tablet"]))
        label = {"en": (("NAME", owner), en), "de": (("NAME", de), de_rest),
                 "pl": (g.r.choice(["Pendrive – ", "Telefon – ", "Tablet – "]), ("NAME", owner))}[g.lang]
        file_row(g, s, lst, text(*label), text(w(g, "Connected|Available", "Verbunden|Verfügbar",
                                                 "Połączono|Dostępne")))
    elif g.r.random() < 0.5:
        file_row(g, s, lst, text(w(g, "USB drive|SD card|Network drive", "USB-Stick|SD-Karte|Netzlaufwerk",
                                   "Pendrive|Karta SD|Dysk sieciowy")), text(size(g)))
    for label in g.r.sample(words(g, "Favorites|Recently deleted|Shared with me|Safe box|Cloud disk|Personal",
                                  "Favoriten|Kürzlich gelöscht|Mit mir geteilt|Tresor|Cloudspeicher|Privat",
                                  "Ulubione|Ostatnio usunięte|Udostępnione mi|Sejf|Dysk w chmurze|Prywatne"),
                            g.r.randint(1, 3)):
        row = s.row(lst, h=80, role="ListItem")
        s.add("SymbolGlyph", "", row, w=48, h=48, advance=False)
        s.add("Text", label, row, x=104, w=480, h=48, advance=False)
        s.add("Text", "›", row, x=640, w=40, h=48, advance=False)
        s.end_row(80)
    bottom_tabs(s, files_tabs(g), 1)
    return s


@template("oh_files_folder")
def files_folder(g: Gen) -> Screen:
    k = g.r.random()
    title = (text(("NAME", g.name())) if k < 0.12 else text(folder_name(g)))
    s, c = page(g, FILES, title, back=True,
                action=w(g, "Select multiple|New folder|More", "Mehrfachauswahl|Neuer Ordner|Mehr",
                         "Wybierz wiele|Nowy folder|Więcej"))
    crumbs = s.add("Row", "", c, flags=["scrollable"], h=0, advance=False)
    root = w(g, "Internal storage|My phone", "Interner Speicher|Mein Telefon", "Pamięć wewnętrzna|Mój telefon")
    s.add("Text", root, crumbs, flags=CLICK, w=260, h=36, advance=False)
    s.add("Text", "›", crumbs, x=300, w=24, h=36, advance=False)
    s.add("Text", folder_name(g), crumbs, flags=CLICK, x=332, w=300, h=36)
    s.add("Button", w(g, "Sort by time|Sort by name|Sort by size|Sort by type",
                      "Nach Zeit|Nach Name|Nach Größe|Nach Typ",
                      "Według czasu|Według nazwy|Według rozmiaru|Według typu"), c, flags=CLICK, w=260, h=48)
    lst = s.add("List", "", c, flags=["scrollable"], h=0, advance=False)
    entries(g, s, lst, 3, 8, folders=g.r.choice([0.15, 0.4, 0.8]))
    if g.r.random() < 0.3:
        toolbar(g, s, words(g, "Move|Copy|Share|Delete|More", "Verschieben|Kopieren|Teilen|Löschen|Mehr",
                            "Przenieś|Kopiuj|Udostępnij|Usuń|Więcej"))
    return s


@template("oh_files_deleted")
def files_deleted(g: Gen) -> Screen:
    s, c = page(g, FILES, w(g, "Recently deleted|Trash", "Kürzlich gelöscht|Papierkorb", "Ostatnio usunięte|Kosz"),
                back=True, action=w(g, "Select multiple|Empty", "Mehrfachauswahl|Leeren", "Wybierz wiele|Opróżnij"))
    s.add("Text", w(g, "Files will be permanently deleted after the number of days shown (up to 30 days).",
                    "Dateien werden nach der angezeigten Zahl von Tagen endgültig gelöscht (bis zu 30 Tage).",
                    "Pliki zostaną trwale usunięte po wskazanej liczbie dni (do 30 dni)."), c, h=64)
    s.add("Button", w(g, "Sort by time|Sort by name", "Nach Zeit|Nach Name", "Według czasu|Według nazwy"), c,
          flags=CLICK, w=260, h=48)
    lst = s.add("List", "", c, flags=["scrollable"], h=0, advance=False)
    if g.r.random() < 0.2:
        s.y += 300
        s.add("Image", "", lst, x=240, w=240, h=240)
        s.add("Text", w(g, "No content|Nothing here", "Kein Inhalt|Nichts vorhanden", "Brak zawartości|Pusto"), lst,
              x=240, w=240, h=40)
        return s
    for _ in range(g.r.randint(2, 6)):
        n = g.r.randint(1, 30)
        file_row(g, s, lst, file_name(g), text(size(g)), w(g, f"{n} days", f"{n} Tage", f"{n} dni"))
    toolbar(g, s, words(g, "Restore|Delete|Details", "Wiederherstellen|Löschen|Details",
                        "Przywróć|Usuń|Szczegóły"))
    return s


@template("oh_files_dialog")
def files_dialog(g: Gen) -> Screen:
    """The details, rename, delete and save-to dialogs over a file list."""
    s = Screen(FILES)
    status_bar(g, s)
    s.y = g.r.randint(280, 480)
    dlg = box(s, "Dialog", flags=CLICK)
    kind = g.r.choice(["details", "details", "rename", "delete", "save"])
    if kind == "details":
        s.add("Text", w(g, "Details|File information", "Details|Dateiinformationen",
                        "Szczegóły|Informacje o pliku"), dlg, h=56)
        name = file_name(g)
        owner = ("NAME", g.name())
        path = (text("/storage/Users/currentUser/", g.r.choice(["Documents", "Download", "Pictures"]), "/")
                if g.r.random() < 0.8 else text("Documents/", owner, "/"))
        rows = [(w(g, "Name", "Name", "Nazwa"), name),
                (w(g, "Type", "Typ", "Typ"), text(w(g, "Document|PDF file|Image|Audio",
                                                      "Dokument|PDF-Datei|Bild|Audio",
                                                      "Dokument|Plik PDF|Obraz|Dźwięk"))),
                (w(g, "Size", "Größe", "Rozmiar"), text(size(g))),
                (w(g, "Location|Path", "Speicherort|Pfad", "Lokalizacja|Ścieżka"), path),
                (w(g, "Modified", "Geändert", "Zmodyfikowano"), when(g))]
        if g.r.random() < 0.35:
            rows.append((w(g, "Author|Owner", "Autor|Besitzer", "Autor|Właściciel"), text(("NAME", g.name()))))
        for label, value in rows:
            s.add("Text", label, dlg, x=48, w=180, h=40, advance=False)
            s.add("Text", value, dlg, x=240, w=432, h=40)
        toolbar(g, s, [w(g, "Close|OK", "Schließen|OK", "Zamknij|OK")])
    elif kind == "rename":
        s.add("Text", w(g, "Rename|New folder", "Umbenennen|Neuer Ordner", "Zmień nazwę|Nowy folder"), dlg, h=56)
        value = file_name(g) if g.r.random() < 0.75 else text(folder_name(g))
        s.add("TextInput", value, dlg, flags=FIELD + ["focused"], hint=w(g, "Enter a name", "Namen eingeben",
                                                                       "Wpisz nazwę"), h=64)
        toolbar(g, s, words(g, "Cancel|OK", "Abbrechen|OK", "Anuluj|OK"))
    elif kind == "delete":
        s.add("Text", w(g, "Delete this file?|Delete 1 item?", "Datei löschen?|1 Element löschen?",
                        "Usunąć plik?|Usunąć 1 element?"), dlg, h=56)
        s.add("Text", file_name(g), dlg, h=40)
        s.add("Text", w(g, "It will be moved to Recently deleted.", "Sie wird nach Kürzlich gelöscht verschoben.",
                        "Trafi do Ostatnio usuniętych."), dlg, h=40)
        toolbar(g, s, words(g, "Cancel|Delete", "Abbrechen|Löschen", "Anuluj|Usuń"))
    else:
        s.y = 200
        s.add("Text", w(g, "Save to|Select a folder|Move to", "Speichern unter|Ordner wählen|Verschieben nach",
                        "Zapisz w|Wybierz folder|Przenieś do"), dlg, h=56)
        s.add("TextInput", file_name(g), dlg, flags=FIELD, hint=w(g, "File name", "Dateiname", "Nazwa pliku"), h=64)
        lst = s.add("List", "", dlg, flags=["scrollable"], h=0, advance=False)
        for _ in range(g.r.randint(2, 5)):
            name = text(("NAME", g.name())) if g.r.random() < 0.12 else text(folder_name(g))
            row = s.row(lst, h=80, role="ListItem")
            s.add("SymbolGlyph", "", row, w=48, h=48, advance=False)
            s.add("Text", name, row, x=104, w=500, h=48, advance=False)
            s.end_row(80)
        toolbar(g, s, words(g, "Cancel|New folder|Save", "Abbrechen|Neuer Ordner|Speichern",
                            "Anuluj|Nowy folder|Zapisz"))
    return s


def gallery_tabs(g: Gen) -> list[str]:
    return words(g, "Photos|Albums|Discover", "Fotos|Alben|Entdecken", "Zdjęcia|Albumy|Odkrywaj")


def tiles(g: Gen, s: Screen, parent: int, labels: list[tuple[Text, str]]) -> None:
    """A two-column grid of covers, each with a title and a count under it."""
    grid = s.add("Grid", "", parent, flags=["scrollable"], h=0, advance=False)
    for i, (title, sub) in enumerate(labels):
        x = 32 + (i % 2) * 336
        item = s.add("GridItem", "", grid, flags=CLICK, x=x, w=320, h=300, advance=False)
        s.add("Image", "", item, x=x, w=320, h=220, advance=False)
        s.y += 226
        s.add("Text", title, item, x=x, w=320, h=36, advance=False)
        s.y += 40
        s.add("Text", sub, item, x=x, w=320, h=28, advance=False)
        s.y -= 266
        if i % 2 == 1 or i == len(labels) - 1:
            s.y += 308


@template("oh_gallery_albums")
def gallery_albums(g: Gen) -> Screen:
    s, c = page(g, PHOTOS, w(g, "Albums|Gallery", "Alben|Galerie", "Albumy|Galeria"),
                action=w(g, "New album|More", "Neues Album|Mehr", "Nowy album|Więcej"))
    system = words(g, "All photos|Camera|Videos|Favorites|Screenshots|Screen recordings|Download|Recently deleted",
                   "Alle Fotos|Kamera|Videos|Favoriten|Screenshots|Bildschirmaufnahmen|Downloads|Kürzlich gelöscht",
                   "Wszystkie zdjęcia|Aparat|Filmy|Ulubione|Zrzuty ekranu|Nagrania ekranu|Pobrane|Ostatnio usunięte")
    labels = [(text(x), str(g.r.randint(0, 2400))) for x in system[:g.r.randint(2, 4)]]
    for _ in range(g.r.randint(0, 2)):
        k = g.r.random()
        if k < 0.35:
            owner = ("NAME", g.given())
            title = {"en": text(owner, g.r.choice(["'s birthday", "'s wedding", " & me"])),
                     "de": text(g.r.choice(["Geburtstag ", "Hochzeit ", "Ich & "]), owner),
                     "pl": text(g.r.choice(["Urodziny – ", "Ślub – ", "Ja i "]), owner)}[g.lang]
        elif k < 0.6:
            title = text(g.decoy())  # an app's own album, named like a person or a firm
        else:
            title = text(w(g, f"Trip to {g.r.choice(L.CITIES)}|Summer 2026|Garden|Recipes|Wallpapers|Receipts|Family",
                           f"Reise nach {g.r.choice(L.CITIES)}|Sommer 2026|Garten|Rezepte|Hintergründe|Belege|Familie",
                           f"Wyjazd: {g.r.choice(L.CITIES)}|Lato 2026|Ogród|Przepisy|Tapety|Paragony|Rodzina"))
        labels.append((title, str(g.r.randint(1, 600))))
    tiles(g, s, c, labels)
    bottom_tabs(s, gallery_tabs(g), 1)
    return s


@template("oh_gallery_people")
def gallery_people(g: Gen) -> Screen:
    one = g.r.random() < 0.25
    if one:
        s, c = page(g, PHOTOS, text(("NAME", g.name())), back=True,
                    action=w(g, "Edit name|More", "Name ändern|Mehr", "Zmień imię|Więcej"))
        lst = s.add("Grid", "", c, flags=["scrollable"], h=0, advance=False)
        for _ in range(g.r.randint(1, 3)):
            s.add("Text", when(g), lst, h=36)
            for i in range(4):
                s.add("Image", "", lst, flags=CLICK, x=8 + i * 178, w=170, h=170, advance=i == 3)
        toolbar(g, s, words(g, "Slideshow|Share|Remove", "Diashow|Teilen|Entfernen",
                            "Pokaz slajdów|Udostępnij|Usuń"))
        return s
    s, c = page(g, PHOTOS, w(g, "People|People & pets|Discover", "Personen|Personen & Tiere|Entdecken",
                             "Osoby|Osoby i zwierzęta|Odkrywaj"), back=g.r.random() < 0.5)
    labels = []
    for _ in range(g.r.randint(2, 6)):
        if g.r.random() < 0.75:
            title = text(("NAME", g.given() if g.r.random() < 0.5 else g.name()))
        else:
            title = text(w(g, "Add name|Unnamed|Me|Pets", "Name hinzufügen|Unbenannt|Ich|Haustiere",
                           "Dodaj imię|Bez nazwy|Ja|Zwierzęta"))
        n = g.r.randint(1, 300)
        labels.append((title, w(g, f"{n} photos", f"{n} Fotos", f"Zdjęcia: {n}")))
    tiles(g, s, c, labels)
    if g.r.random() < 0.5:
        s.add("Text", w(g, "Places|Things|Moments", "Orte|Dinge|Momente", "Miejsca|Rzeczy|Chwile"), c, h=40)
        toolbar(g, s, g.r.sample(L.CITIES, 3) if g.r.random() < 0.5 else
                words(g, "Food|Landscape|Documents", "Essen|Landschaft|Dokumente", "Jedzenie|Krajobraz|Dokumenty"))
    bottom_tabs(s, gallery_tabs(g), 2)
    return s


@template("oh_gallery_photo_info")
def gallery_photo_info(g: Gen) -> Screen:
    s, c = page(g, PHOTOS, w(g, "Details|Information|Photo info", "Details|Informationen|Fotoinfo",
                             "Szczegóły|Informacje|O zdjęciu"), back=True)
    s.add("Image", "", c, h=g.r.randint(200, 420))
    s.add("Text", when(g), c, h=40)
    name = file_name(g) if g.r.random() < 0.2 else text(generic_file(g))
    s.add("Text", name, c, h=40)
    px = g.r.choice(["4032×3024", "1920×1080", "3264×2448", "720×1280"])
    s.add("Text", f"{size(g)}  {px}", c, h=32)
    aperture, shutter = g.r.choice(["1.8", "2.2", "2.4"]), g.r.choice([30, 120, 500])
    s.add("Text", f"ISO {g.r.randint(20, 1600)}  f/{aperture}  1/{shutter} s", c, h=32)
    s.add("Text", w(g, "Location|Place taken", "Ort|Aufnahmeort", "Miejsce|Lokalizacja"), c, h=32)
    k = g.r.random()
    if k < 0.55:
        street = g.address()
        if g.r.random() < 0.5:
            street += f", {g.r.choice(L.CITIES)}"
        place = text(("ADDRESS", street))
    elif k < 0.75:
        place = text(g.r.choice(L.CITIES))
    else:
        place = text(w(g, "No location|Add location", "Kein Ort|Ort hinzufügen",
                       "Brak lokalizacji|Dodaj lokalizację"))
    s.add("Text", place, c, flags=CLICK, h=40)
    if g.r.random() < 0.5:
        s.add("Text", w(g, "People|In this photo", "Personen|Auf diesem Foto", "Osoby|Na tym zdjęciu"), c, h=32)
        row = box(s, "Row", c)
        n = g.r.randint(1, 3)
        for i in range(n):
            lab = (text(w(g, "Add name", "Name hinzufügen", "Dodaj imię")) if g.r.random() < 0.15
                   else text(("NAME", g.given())))
            s.add("Button", lab, row, flags=CLICK, x=32 + i * 220, w=208, h=56, advance=i == n - 1)
    if g.r.random() < 0.3:
        lead = w(g, "Shot on ", "Aufgenommen mit ", "Zrobione na ")
        owner, device = possessive(g, g.given(), {"en": "'s phone", "de": "s Handy", "pl": " – telefon"}[g.lang])
        s.add("Text", text(lead, ("NAME", owner), device), c, h=32)
    toolbar(g, s, words(g, "Share|Favorites|Edit|Delete|More", "Teilen|Favoriten|Bearbeiten|Löschen|Mehr",
                        "Udostępnij|Ulubione|Edytuj|Usuń|Więcej"))
    return s


@template("oh_camera")
def camera(g: Gen) -> Screen:
    """The viewfinder's chrome: resolution, lenses, zoom steps, modes and hints. Nothing personal is on it."""
    s = Screen(CAMERA)
    status_bar(g, s)
    stack = box(s, "Stack")
    s.add("XComponent", "", stack, x=0, w=720, h=900, advance=False)
    top = box(s, "Row", stack)
    chips = g.r.sample(["1080p", "720p", "4K", "HDR", "4:3", "16:9", "AI", "30 fps", "60 fps"], g.r.randint(0, 3))
    for i, chip in enumerate(chips):
        col = s.add("Column", chip, top, flags=CLICK, x=40 + i * 140, w=100, h=56, advance=False)
        s.add("Text", chip, col, x=40 + i * 140, w=100, h=36, advance=False)
    if g.r.random() < 0.5:
        s.y = 100
        s.add("Text", w(g, "For Settings and other features, tap or swipe up on the arrow at the bottom.|"
                           "Hold steady|Align the QR code within the frame|Low light. Keep still|Storage almost full",
                        "Für Einstellungen unten auf den Pfeil tippen oder nach oben wischen.|Ruhig halten|"
                        "QR-Code im Rahmen ausrichten|Wenig Licht",
                        "Aby otworzyć ustawienia, dotknij strzałki na dole.|Trzymaj nieruchomo|"
                        "Umieść kod QR w ramce|Słabe światło"), stack, h=96)
    s.y = 850
    zoom = s.add("Row", "", stack, flags=CLICK, h=0, advance=False)
    steps = g.r.choice([["W", "1x", "4x", "10x"], ["W", "1x", "3.5x", "10x"], ["0.6x", "1x", "2x"], ["1x", "2x", "5x"]])
    for i, z in enumerate(steps):
        s.add("Text", z, zoom, x=220 + i * 80, w=56, h=36, advance=False)
    s.y = 990
    modes = words(g, "Night|Portrait|Photo|Video|Pro|More", "Nacht|Porträt|Foto|Video|Pro|Mehr",
                  "Noc|Portret|Zdjęcie|Wideo|Pro|Więcej")
    lo = g.r.randint(0, 2)
    shown = modes[lo:lo + g.r.randint(2, 6 - lo)]
    on = g.r.randrange(len(shown))
    lst = s.add("List", "", stack, flags=["scrollable"], h=0, advance=False)
    width = 672 // len(shown)
    for i, mode in enumerate(shown):
        item = s.add("ListItem", "", lst, flags=CLICK + (["selected"] if i == on else []), x=24 + i * width,
                     w=width - 8, h=96, advance=False)
        s.add("Text", mode, item, x=24 + i * width, w=width - 8, h=48, advance=False)
    s.y = 1140
    s.add("Image", "", stack, flags=CLICK, x=60, w=88, h=88, advance=False)
    s.add("Stack", "", stack, flags=CLICK, x=296, w=128, h=128, advance=False)
    s.add("RelativeContainer", "", stack, flags=CLICK, x=572, w=88, h=88)
    return s


@template("oh_share_sheet")
def share_sheet(g: Gen) -> Screen:
    s = Screen(SHARE)
    status_bar(g, s)
    s.y = g.r.randint(240, 440)
    panel = box(s, g.r.choice(["Dialog", "Sheet", "Column"]))
    s.add("Text", w(g, "Share|Share to|Send", "Teilen|Teilen mit|Senden", "Udostępnij|Udostępnij w|Wyślij"), panel,
          w=400, h=48, advance=False)
    s.add("Button", w(g, "Cancel|Close", "Abbrechen|Schließen", "Anuluj|Zamknij"), panel, flags=CLICK, x=540, w=148,
          h=48)
    if g.r.random() < 0.65:
        s.add("Text", file_name(g), panel, x=140, w=540, h=36)
        s.add("Text", size(g), panel, x=140, w=300, h=28)
    else:
        n = g.r.randint(1, 20)
        s.add("Text", w(g, f"{n} photos selected", f"{n} Fotos ausgewählt", f"Wybrane zdjęcia: {n}"), panel, h=36)
    people: list[str] = []
    if g.r.random() < 0.8:
        if g.r.random() < 0.6:
            s.add("Text", w(g, "Contacts|Recent contacts|Suggested", "Kontakte|Letzte Kontakte|Vorschläge",
                            "Kontakty|Ostatnie kontakty|Sugerowane"), panel, h=32)
        row = s.add("List", "", panel, flags=["scrollable"], h=0, advance=False)
        n = g.r.randint(2, 5)
        for i in range(n):
            x = 24 + i * 136
            nm = g.given() if g.r.random() < 0.5 else g.name()
            people.append(nm)
            item = s.add("ListItem", "", row, flags=CLICK, x=x, w=128, h=150, advance=False)
            if g.r.random() < 0.4 and " " in nm:
                s.add("Text", g.initials(nm), item, x=x + 24, w=80, h=80, advance=False)
            else:
                s.add("Image", "", item, x=x + 24, w=80, h=80, advance=False)
            s.y += 88
            s.add("Text", text(("PHONE", g.phone())) if g.r.random() < 0.08 else text(("NAME", nm)), item, x=x, w=128,
                  h=28, advance=False)
            s.y += 32
            s.add("Text", w(g, "Messages|Mail|Chat|Email", "Nachrichten|Mail|Chat|E-Mail",
                            "Wiadomości|Poczta|Czat|E-mail"), item, x=x, w=128, h=24, advance=False)
            s.y -= 120
        s.y += 158
    if g.r.random() < 0.5:
        s.add("Text", w(g, "Nearby devices|Huawei Share|Send to device", "Geräte in der Nähe|An Gerät senden",
                        "Urządzenia w pobliżu|Wyślij na urządzenie"), panel, h=32)
        for _ in range(g.r.randint(1, 3)):
            if g.r.random() < 0.65:
                given = g.given()
                owner = ("NAME", given)
                en = g.r.choice(["'s Phone", "'s tablet", "'s laptop"])
                de, de_rest = possessive(g, given, g.r.choice(["s Handy", "s Tablet", "s Laptop"]))
                dev = {"en": text(owner, en),
                       "de": text(("NAME", de), de_rest),
                       "pl": text(g.r.choice(["Telefon – ", "Tablet – ", "Laptop – "]), owner)}[g.lang]
            else:
                dev = text(g.r.choice(["MatePad Pro", "Living Room TV", "OpenHarmony 3.2", "DAYU200", "MateBook 14",
                                       "Meeting Room Display", "rk3568"]))
            s.add("Button", dev, panel, flags=CLICK, h=56)
    apps = words(g, "Notepad|Messages|Email|Contacts|Bluetooth|Gallery|Files|Browser|App Store|Demo Chat",
                 "Notizen|Nachrichten|E-Mail|Kontakte|Bluetooth|Galerie|Dateien|Browser|App Store|Demo Chat",
                 "Notatnik|Wiadomości|E-mail|Kontakty|Bluetooth|Galeria|Pliki|Przeglądarka|App Store|Demo Chat")
    picked = g.r.sample(apps, g.r.randint(2, 4))
    if g.r.random() < 0.4:
        # A third-party app named like a person or a firm, now and then exactly like a contact above.
        picked[0] = g.r.choice(people) if people and g.r.random() < 0.5 else g.decoy()
    grid = s.add("Grid", "", panel, h=0, advance=False)
    for i, app in enumerate(picked):
        item = s.add("GridItem", "", grid, flags=CLICK, x=32 + i * 164, w=156, h=130, advance=False)
        s.add("Image", "", item, x=70 + i * 164, w=80, h=80, advance=False)
        s.y += 88
        s.add("Text", app, item, x=32 + i * 164, w=156, h=28, advance=False)
        s.y -= 88
    s.y += 140
    for label in g.r.sample(words(g, "Copy|Print|Save to Files|Add to Favorites|More|Create link",
                                  "Kopieren|Drucken|In Dateien speichern|Zu Favoriten|Mehr|Link erstellen",
                                  "Kopiuj|Drukuj|Zapisz w plikach|Dodaj do ulubionych|Więcej|Utwórz link"),
                            g.r.randint(1, 3)):
        s.add("Button", label, panel, flags=CLICK, h=56)
    if g.r.random() < 0.15:
        s.add("Text", chrome.pick(g, "status"), panel, h=32)
    return s
