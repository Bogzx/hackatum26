"""Family "oh_system": the system UI of stock OpenHarmony / Oniro and its Notes app: permission and pairing dialogs,
the notification shade, quick-settings tiles, the lock screen, the launcher and its folders, recent tasks, toasts,
and the note list, editor and category picker. EN first, DE and PL.

Labels come from the slot's meaning. A sender, the person in a note title, a message or an event, and the owner part
of a device or network name are labelled. App, folder, tile and category labels, system titles and buttons are not,
even when built like a name: `lookalike` fills such slots with strings that were personal a few screens earlier.
Times and dates of the user's own items are DATE, without a relative word before them ("Today 07:08" labels the
time only). The phone's clock, today's date header and the battery are system chrome.

Synthetic data only.
"""

from __future__ import annotations

from gen import WIDTH, Gen, Screen, Text, text
from templates import template
from templates.german import possessive

RECENT = 24

W: dict[str, dict[str, list[str]]] = {
    "en": {
        "apps": ["Contacts", "Phone", "Messages", "Settings", "Camera", "Gallery", "Files", "Notes", "Clock",
                 "Calendar", "Calculator", "Browser", "App Store", "Music", "Videos", "Weather", "Email",
                 "Recorder", "Compass", "Maps", "Demo Chat", "Demo Shop"],
        "perm": ["access your contacts", "access your location", "access this device's location",
                 "take pictures and record video",
                 "record audio", "access your photos and videos", "access your calendar", "make and manage phone calls",
                 "send and view messages", "access nearby devices", "send you notifications", "access your call logs",
                 "access your fitness data"],
        "reason": ["Used to manage contacts.", "Used to show nearby places.", "Used to take photos.",
                   "Used to record voice messages.", "Used to attach pictures.", "Used to set reminders.",
                   "Used to place calls.", "Used to find devices nearby.", "You can change this later in Settings.",
                   "Used to save files."],
        "allow": ["Allow", "While using the app", "Only this time", "Allow always"],
        "deny": ["Deny", "Don't allow", "Cancel"],
        "sys_title": ["USB connected", "Charging", "Software update", "Battery low", "Screenshot saved", "Hotspot on",
                      "Download complete", "Storage almost full", "Do not disturb is on", "New version available",
                      "Missed alarm", "Backup finished", "Timer", "Silent mode"],
        "sys_body": ["Tap to select a transfer mode.", "85% charged", "Tap to install now.", "15% battery remaining.",
                     "Tap to view.", "2 devices connected.", "Tap to open the file.",
                     "Free up space to keep using apps.",
                     "Notifications are muted.", "Your files are up to date.", "00:05:00 remaining"],
        "shade": ["Notifications", "Silent notifications", "Clear all", "Manage", "No notifications", "More",
                  "Earlier", "Ongoing"],
        "ago": ["now", "just now", "Yesterday"],
        "actions": ["Reply", "Mark as read", "Dismiss", "Open", "View", "Later", "Snooze", "Call back"],
        "tiles": ["WLAN", "Bluetooth", "Flashlight", "Auto-rotate", "Mute", "Location", "Airplane mode", "Mobile data",
                  "Hotspot", "Screenshot", "Screen recording", "Do not disturb", "Dark mode", "Eco mode", "NFC", "VPN",
                  "ScreenCast", "Battery saver", "Sound", "Vibrate", "Silent", "Edit", "Settings"],
        "state": ["On", "Off", "Connected", "Not connected", "Disabled", "Available", "Sound", "Auto"],
        "sliders": ["Brightness", "Volume", "Ringer", "Media", "Alarms"],
        "networks": ["Office-5G", "Guest WLAN", "AP-2.4G", "Cafe Free WiFi", "HomeNet", "eduroam", "TP-Link_5G",
                     "Airport WiFi", "Library", "Lab-Network"],
        "devices": ["Car audio", "Soundbar", "Wireless Earbuds", "Smart Watch", "Keyboard K380", "TV", "Speaker Mini"],
        "gadgets": ["Phone", "iPhone", "Pixel", "AirPods", "Buds", "Watch", "Laptop", "Tablet", "Hotspot", "WiFi",
                    "MacBook", "Galaxy"],
        "folders": ["Tools", "Utilities", "Social", "Media", "Work", "Games", "Travel", "Finance", "Folder", "System",
                    "Productivity", "Personal", "Favorites", "More"],
        "categories": ["No category", "Work", "Personal", "Travel", "Study", "Life", "Ideas", "Favorites", "工作"],
        "note_ui": ["Notes", "All notes", "My notes", "Favorites", "Recently deleted"],
        "note_titles": ["Shopping list", "Meeting notes", "Ideas", "To do", "Recipes", "Packing list", "Books to read",
                        "Workout plan", "Untitled note", "Project plan", "Wish list", "Travel checklist", "Daily goals",
                        "Movie night", "Garden", "English homework", "Default settings"],
        "toasts": ["Copied to clipboard", "Saved", "Note deleted", "Network connected", "Permission denied",
                   "Added to Favorites", "Screenshot saved to Gallery", "No network connection", "Update complete",
                   "Press back again to exit", "Settings saved", "Download started"],
        "rows": ["Sounds & vibration", "Notifications", "Bluetooth", "WLAN", "Advanced", "More", "Default",
                 "Language & region", "Storage", "About device", "Display", "Battery", "Privacy", "Ringtone"],
        "buttons": ["Cancel", "OK", "Save", "Share", "Delete", "Edit", "More", "Select all", "Done"],
    },
    "de": {
        "apps": ["Kontakte", "Telefon", "Nachrichten", "Einstellungen", "Kamera", "Galerie", "Dateien", "Notizen",
                 "Uhr", "Kalender", "Rechner", "Browser", "App Store", "Musik", "Videos", "Wetter", "E-Mail",
                 "Rekorder", "Kompass", "Karten"],
        "perm": ["auf deine Kontakte zugreifen", "auf deinen Standort zugreifen", "Fotos und Videos aufnehmen",
                 "Audio aufnehmen", "auf Fotos und Videos zugreifen", "auf deinen Kalender zugreifen",
                 "Anrufe tätigen und verwalten", "Nachrichten senden und lesen", "Geräte in der Nähe finden",
                 "Benachrichtigungen senden"],
        "reason": ["Zum Verwalten der Kontakte.", "Zum Anzeigen von Orten in der Nähe.", "Zum Aufnehmen von Fotos.",
                   "Für Sprachnachrichten.", "Zum Anhängen von Bildern.", "Für Erinnerungen.",
                   "Du kannst das später in den Einstellungen ändern."],
        "allow": ["Erlauben", "Bei Nutzung der App", "Nur dieses Mal", "Immer erlauben"],
        "deny": ["Ablehnen", "Nicht zulassen", "Abbrechen"],
        "sys_title": ["USB verbunden", "Wird geladen", "Softwareupdate", "Akku schwach", "Screenshot gespeichert",
                      "Hotspot aktiv", "Download abgeschlossen", "Speicher fast voll", "Nicht stören ist aktiv",
                      "Neue Version verfügbar", "Wecker verpasst", "Sicherung fertig", "Timer"],
        "sys_body": ["Tippen, um den Übertragungsmodus zu wählen.", "85 % geladen", "Jetzt installieren.",
                     "Noch 15 % Akku.", "Zum Ansehen tippen.", "2 Geräte verbunden.", "Datei öffnen.",
                     "Benachrichtigungen sind stumm."],
        "shade": ["Benachrichtigungen", "Lautlose Benachrichtigungen", "Alle löschen", "Verwalten",
                  "Keine Benachrichtigungen", "Mehr", "Früher", "Laufend"],
        "ago": ["jetzt", "gerade eben", "Gestern"],
        "actions": ["Antworten", "Als gelesen markieren", "Verwerfen", "Öffnen", "Ansehen", "Später", "Zurückrufen"],
        "tiles": ["WLAN", "Bluetooth", "Taschenlampe", "Automatisch drehen", "Stumm", "Standort", "Flugmodus",
                  "Mobile Daten", "Hotspot", "Screenshot", "Bildschirmaufnahme", "Nicht stören", "Dunkler Modus",
                  "Sparmodus", "NFC", "VPN", "Ton", "Vibration", "Bearbeiten", "Einstellungen"],
        "state": ["Ein", "Aus", "Verbunden", "Nicht verbunden", "Deaktiviert", "Verfügbar", "Ton", "Auto"],
        "sliders": ["Helligkeit", "Lautstärke", "Klingelton", "Medien", "Wecker"],
        "networks": ["Büro-5G", "Gäste-WLAN", "AP-2.4G", "Cafe Free WiFi", "Heimnetz", "eduroam", "Router-4711",
                     "Flughafen WLAN", "Bibliothek"],
        "devices": ["Autoradio", "Soundbar", "Kopfhörer", "Smartwatch", "Tastatur", "Fernseher", "Lautsprecher"],
        "gadgets": ["Handy", "iPhone", "Pixel", "AirPods", "Buds", "Uhr", "Laptop", "Tablet", "Hotspot", "WLAN"],
        "folders": ["Werkzeuge", "Extras", "Soziales", "Medien", "Arbeit", "Spiele", "Reisen", "Finanzen", "Ordner",
                    "System", "Privat", "Favoriten", "Mehr"],
        "categories": ["Ohne Kategorie", "Arbeit", "Privat", "Reisen", "Studium", "Alltag", "Ideen", "Favoriten"],
        "note_ui": ["Notizen", "Alle Notizen", "Meine Notizen", "Favoriten", "Zuletzt gelöscht"],
        "note_titles": ["Einkaufsliste", "Besprechung", "Ideen", "Zu erledigen", "Rezepte", "Packliste", "Leseliste",
                        "Trainingsplan", "Ohne Titel", "Projektplan", "Wunschliste", "Reisecheckliste", "Tagesziele"],
        "toasts": ["In die Zwischenablage kopiert", "Gespeichert", "Notiz gelöscht", "Netzwerk verbunden",
                   "Berechtigung verweigert", "Zu Favoriten hinzugefügt", "Keine Netzwerkverbindung",
                   "Zum Beenden erneut zurück drücken", "Download gestartet"],
        "rows": ["Töne & Vibration", "Benachrichtigungen", "Bluetooth", "WLAN", "Erweitert", "Mehr", "Standard",
                 "Sprache & Region", "Speicher", "Über das Gerät", "Anzeige", "Akku", "Datenschutz", "Klingelton"],
        "buttons": ["Abbrechen", "OK", "Speichern", "Teilen", "Löschen", "Bearbeiten", "Mehr", "Alle auswählen",
                    "Fertig"],
    },
    "pl": {
        "apps": ["Kontakty", "Telefon", "Wiadomości", "Ustawienia", "Aparat", "Galeria", "Pliki", "Notatki", "Zegar",
                 "Kalendarz", "Kalkulator", "Przeglądarka", "App Store", "Muzyka", "Filmy", "Pogoda", "Poczta",
                 "Dyktafon", "Kompas", "Mapy"],
        "perm": ["dostęp do kontaktów", "dostęp do lokalizacji", "robienie zdjęć i nagrywanie filmów",
                 "nagrywanie dźwięku", "dostęp do zdjęć i filmów", "dostęp do kalendarza",
                 "wykonywanie połączeń", "wysyłanie i odczyt wiadomości", "wyszukiwanie urządzeń w pobliżu",
                 "wysyłanie powiadomień"],
        "reason": ["Do zarządzania kontaktami.", "Do pokazywania miejsc w pobliżu.", "Do robienia zdjęć.",
                   "Do nagrywania wiadomości głosowych.", "Do dołączania zdjęć.", "Do przypomnień.",
                   "Możesz to później zmienić w Ustawieniach."],
        "allow": ["Zezwól", "Podczas używania aplikacji", "Tylko tym razem", "Zawsze zezwalaj"],
        "deny": ["Odmów", "Nie zezwalaj", "Anuluj"],
        "sys_title": ["Połączono przez USB", "Ładowanie", "Aktualizacja systemu", "Słaba bateria",
                      "Zapisano zrzut ekranu", "Hotspot włączony", "Pobieranie zakończone", "Mało miejsca",
                      "Tryb Nie przeszkadzać", "Dostępna nowa wersja", "Pominięty alarm", "Kopia gotowa", "Minutnik"],
        "sys_body": ["Dotknij, aby wybrać tryb przesyłania.", "Naładowano 85%", "Zainstaluj teraz.",
                     "Pozostało 15% baterii.", "Dotknij, aby zobaczyć.", "Połączone urządzenia: 2.",
                     "Otwórz plik.", "Powiadomienia są wyciszone."],
        "shade": ["Powiadomienia", "Ciche powiadomienia", "Wyczyść wszystko", "Zarządzaj", "Brak powiadomień",
                  "Więcej", "Wcześniejsze", "Trwające"],
        "ago": ["teraz", "przed chwilą", "Wczoraj"],
        "actions": ["Odpowiedz", "Oznacz jako przeczytane", "Odrzuć", "Otwórz", "Zobacz", "Później", "Oddzwoń"],
        "tiles": ["WLAN", "Bluetooth", "Latarka", "Autoobracanie", "Wycisz", "Lokalizacja", "Tryb samolotowy",
                  "Dane mobilne", "Hotspot", "Zrzut ekranu", "Nagrywanie ekranu", "Nie przeszkadzać", "Tryb ciemny",
                  "Tryb eko", "NFC", "VPN", "Dźwięk", "Wibracje", "Edytuj", "Ustawienia"],
        "state": ["Włączone", "Wyłączone", "Połączono", "Brak połączenia", "Nieaktywne", "Dostępne", "Dźwięk", "Auto"],
        "sliders": ["Jasność", "Głośność", "Dzwonek", "Multimedia", "Alarmy"],
        "networks": ["Biuro-5G", "Sieć gościnna", "AP-2.4G", "Cafe Free WiFi", "Domowa", "eduroam", "Router-4711",
                     "Lotnisko WiFi", "Biblioteka"],
        "devices": ["Radio samochodowe", "Soundbar", "Słuchawki", "Zegarek", "Klawiatura", "Telewizor", "Głośnik"],
        "gadgets": ["Telefon", "iPhone", "Pixel", "AirPods", "Buds", "Zegarek", "Laptop", "Tablet", "Hotspot", "WiFi"],
        "folders": ["Narzędzia", "Dodatki", "Społeczne", "Multimedia", "Praca", "Gry", "Podróże", "Finanse",
                    "Folder", "System", "Prywatne", "Ulubione", "Więcej"],
        "categories": ["Bez kategorii", "Praca", "Osobiste", "Podróże", "Nauka", "Życie", "Pomysły", "Ulubione"],
        "note_ui": ["Notatki", "Wszystkie notatki", "Moje notatki", "Ulubione", "Ostatnio usunięte"],
        "note_titles": ["Lista zakupów", "Spotkanie", "Pomysły", "Do zrobienia", "Przepisy", "Lista rzeczy",
                        "Do przeczytania", "Plan treningów", "Bez tytułu", "Plan projektu", "Lista życzeń",
                        "Cele na dziś"],
        "toasts": ["Skopiowano do schowka", "Zapisano", "Usunięto notatkę", "Połączono z siecią",
                   "Odmowa uprawnień", "Dodano do ulubionych", "Brak połączenia z siecią",
                   "Naciśnij ponownie, aby wyjść", "Rozpoczęto pobieranie"],
        "rows": ["Dźwięki i wibracje", "Powiadomienia", "Bluetooth", "WLAN", "Zaawansowane", "Więcej", "Domyślne",
                 "Język i region", "Pamięć", "O urządzeniu", "Ekran", "Bateria", "Prywatność", "Dzwonek"],
        "buttons": ["Anuluj", "OK", "Zapisz", "Udostępnij", "Usuń", "Edytuj", "Więcej", "Zaznacz wszystko", "Gotowe"],
    },
}


# ---- helpers ----------------------------------------------------------------------------------------------------
def word(g: Gen, group: str) -> str:
    return g.r.choice(W[g.lang][group])


def some(g: Gen, group: str, lo: int, hi: int) -> list[str]:
    pool = W[g.lang][group]
    return g.r.sample(pool, min(len(pool), g.r.randint(lo, hi)))


def tr(g: Gen, en: str, de: str, pl: str) -> str:
    return {"en": en, "de": de, "pl": pl}[g.lang]


def _recent(g: Gen) -> list[str]:
    if not hasattr(g, "oh_system_recent"):
        g.oh_system_recent = []
    return g.oh_system_recent


def _remember(g: Gen, value: str) -> str:
    pool = _recent(g)
    pool.append(value)
    del pool[:-RECENT]
    return value


def person(g: Gen) -> str:
    return _remember(g, g.name())


def lookalike(g: Gen) -> str:
    """A name-like string for a harmless slot: half the time one that was personal a few screens ago."""
    pool = _recent(g)
    if pool and g.r.random() < 0.5:
        return g.r.choice(pool)
    return _remember(g, g.decoy())


def app_label(g: Gen) -> str:
    return word(g, "apps") if g.r.random() < 0.8 else lookalike(g)


def when(g: Gen) -> Text:
    if g.r.random() < 0.3:
        return text(word(g, "ago"))
    if g.r.random() < 0.15:
        return text(tr(g, f"{g.r.randint(2, 59)} min ago", f"vor {g.r.randint(2, 59)} Min.",
                       f"{g.r.randint(2, 59)} min temu"))
    return text(("DATE", g.time()))


def long_date(g: Gen) -> str:
    day = g.r.randint(1, 28)
    return tr(g, f"{g.r.choice(['Monday', 'Wednesday', 'Friday', 'Saturday', 'Sunday'])}, {day} "
                 f"{g.r.choice(['January', 'March', 'October', 'November'])}",
              f"{g.r.choice(['Montag', 'Mittwoch', 'Freitag', 'Samstag'])}, {day}. "
              f"{g.r.choice(['Januar', 'März', 'Oktober', 'November'])}",
              f"{g.r.choice(['poniedziałek', 'środa', 'piątek', 'sobota'])}, {day} "
              f"{g.r.choice(['stycznia', 'marca', 'października', 'listopada'])}")


def node(s: Screen, role: str, bounds: list[int], t: Text | str = "", parent: int = 0, flags=()) -> int:
    """A node at fixed bounds, outside the screen's running y."""
    if isinstance(t, str):
        t = text(t)
    n = s._n(role, t.s, parent, flags, "", bounds)
    s.nodes.append(n)
    s.values.extend({"node": n["id"], "start": a, "end": b, "type": typ} for a, b, typ in t.spans)
    return n["id"]


def status_bar(g: Gen, s: Screen) -> None:
    """The stock status bar, as the screen reader sees it: a split clock and the battery level."""
    if g.r.random() < 0.3:
        return
    hh, mm = g.time().split(":")
    bar = node(s, "WindowScene", [0, 0, WIDTH, 78])
    clock = node(s, "Flex", [32, 16, 116, 64], f"{hh}, :, {mm}", bar)
    for i, piece in enumerate((hh, ":", mm)):
        node(s, "Text", [34 + i * 30, 22, 62 + i * 30, 58], piece, clock)
    node(s, "Text", [612, 22, 670, 58], str(g.r.randint(5, 100)), bar)


def title_bar(g: Gen, s: Screen, title: str) -> None:
    bar = node(s, "TitleBar", [0, s.y, WIDTH, s.y + 112], title)
    back = node(s, "BackButton", [32, s.y + 16, 112, s.y + 96], "", bar, ["clickable"])
    node(s, "SymbolGlyph", [48, s.y + 32, 96, s.y + 80], "", back)
    node(s, "Text", [128, s.y + 34, 520, s.y + 80], title, bar)
    s.y += 120


def device_name(g: Gen) -> Text:
    """A network or Bluetooth device name: the owner's name is the value, the gadget word is not."""
    k = g.r.random()
    if k < 0.45:
        who, thing = _remember(g, g.given()), word(g, "gadgets")
        if g.lang == "en":
            return text(("NAME", who), g.r.choice(["'s ", "’s "]), thing)
        if g.lang == "de":
            owner, rest = possessive(g, who, "s " + thing)
            return g.r.choice([text(("NAME", owner), rest), text(thing, " von ", ("NAME", who))])
        return text(thing, " ", ("NAME", who))
    if k < 0.8:
        return text(word(g, "networks") if g.r.random() < 0.5 else word(g, "devices"))
    return text(lookalike(g) + g.r.choice(["", " 5G", " Speaker", "-Net"]))


def note_title(g: Gen) -> Text:
    k = g.r.random()
    if k < 0.4:
        return text(word(g, "note_titles")) if g.r.random() < 0.9 else text(g.phrase())
    if k < 0.5:
        return text(("SENSITIVE", g.sensitive().capitalize()))
    who = ("NAME", _remember(g, g.given()))
    full = ("NAME", person(g))
    code = ("SECRET", str(g.r.randint(1000, 999999)))
    if g.lang == "de":
        opts = [("Geschenk für ", who), (who, " anrufen"), ("Torcode ", code), ("Treffen mit ", full),
                ("Termin bei Dr. ", ("NAME", g.surname())), (full,)]
    elif g.lang == "pl":
        opts = [("Prezent dla: ", who), ("Zadzwonić: ", who), ("Kod do bramy ", code), ("Spotkanie z ", full),
                ("Wizyta u dr ", ("NAME", g.surname())), (full,)]
    else:
        opts = [("Present for ", who), ("Call ", who, " back"), ("Door code ", code), ("Lunch with ", full),
                ("Ask Dr ", ("NAME", g.surname()), " about the ", ("SENSITIVE", g.sensitive())),
                (who, "'s party"), (full,), ("Wifi password ", ("SECRET", g.code()))]
    return text(*g.r.choice(opts))


def note_date(g: Gen) -> Text:
    k = g.r.random()
    if k < 0.5:
        day = tr(g, g.r.choice(["Today", "Yesterday", "今天"]), g.r.choice(["Heute", "Gestern"]),
                 g.r.choice(["Dzisiaj", "Wczoraj"]))
        return text(day + " ", ("DATE", g.time()))
    if k < 0.75:
        year, month, day = g.r.randint(2022, 2026), g.r.randint(1, 12), g.r.randint(1, 28)
        return text(("DATE", f"{year}年{month:02d}月{day:02d}日 {g.time()}"))
    return text(("DATE", g.date() + " " + g.time()))


def toast(s: Screen, t: Text) -> None:
    """The stock toast: the node and its child hold the same text, so both carry the same labels."""
    outer = node(s, "Toast", [120, 1180, 600, 1256], t)
    node(s, "Text", [120, 1180, 600, 1256], t, outer)


def tile_grid(g: Gen, s: Screen, labels: list[str]) -> None:
    for i, label in enumerate(labels):
        x, y = 32 + (i % 4) * 168, s.y + (i // 4) * 152
        flags = ["clickable"] + (["selected"] if g.r.random() < 0.3 else [])
        tile = node(s, "Column", [x, y, x + 152, y + 140], "", 0, flags)
        node(s, "SymbolGlyph", [x + 52, y + 16, x + 100, y + 64], "", tile)
        node(s, "Text", [x, y + 88, x + 152, y + 132], label, tile)
    s.y += ((len(labels) + 3) // 4) * 152 + 8


# ---- dialogs ----------------------------------------------------------------------------------------------------
@template("oh_permission_dialog")
def permission_dialog(g: Gen) -> Screen:
    s = Screen("train.oh.permission")
    status_bar(g, s)
    behind = g.r.random()
    if behind < 0.35:  # the app that asked is still readable behind the dialog
        s.add("Text", word(g, "apps"), h=64)
        for _ in range(g.r.randint(1, 4)):
            s.add("Text", text(("NAME", person(g))), h=48)
        s.y += 16
    dialog = s.add("Dialog", "", flags=["clickable"], h=0, advance=False)
    box = s.add("Scroll", "", dialog, h=0, advance=False)
    s.add("Image", "", box, x=336, w=48, h=48)
    k = g.r.random()
    if k < 0.65:
        app, what = app_label(g), word(g, "perm")
        question = text(tr(g, f"Allow {app} to {what}?", f"Darf {app} {what}?", f"Zezwolić aplikacji {app} na {what}?"))
        reason = text(word(g, "reason"))
        yes, no = word(g, "allow"), word(g, "deny")
    else:
        who = ("NAME", _remember(g, g.given()))
        thing = word(g, "gadgets")
        if k < 0.77:
            owner, rest = possessive(g, who[1], f"s {thing} koppeln?")
            parts = {"en": ("Pair with ", who, f"'s {thing}?"), "de": ("Mit ", ("NAME", owner), rest),
                     "pl": (f"Sparować z urządzeniem {thing} ", who, "?")}[g.lang]
            reason = text(tr(g, "Pairing code ", "Kopplungscode ", "Kod parowania "),
                          ("SECRET", str(g.r.randint(100000, 999999))))
            yes = tr(g, "Pair", "Koppeln", "Sparuj")
        elif k < 0.89:
            parts = {"en": (("NAME", person(g)), " wants to send you a file"),
                     "de": (("NAME", person(g)), " möchte dir eine Datei senden"),
                     "pl": (("NAME", person(g)), " chce wysłać Ci plik")}[g.lang]
            reason = text(tr(g, "Files are saved to Downloads.", "Dateien werden in Downloads gespeichert.",
                             "Pliki trafią do Pobranych."))
            yes = tr(g, "Accept", "Annehmen", "Przyjmij")
        else:
            parts = {"en": (f"Allow {app_label(g)} to call ", ("PHONE", g.phone()), "?"),
                     "de": (f"Darf {app_label(g)} ", ("PHONE", g.phone()), " anrufen?"),
                     "pl": (f"Zezwolić aplikacji {app_label(g)} na połączenie z ", ("PHONE", g.phone()), "?")}[g.lang]
            reason = text(word(g, "reason"))
            yes = word(g, "allow")
        question = text(*parts)
        no = tr(g, "Cancel", "Abbrechen", "Anuluj") if k < 0.89 else word(g, "deny")
    s.add("Text", question, box, h=96)
    s.add("Text", reason, box, h=40)
    s.add("Button", no, box, flags=["clickable"], x=64, w=280, advance=False)
    s.add("Divider", "", box, x=358, w=4, advance=False)
    s.add("Button", yes, box, flags=["clickable"], x=376, w=280)
    return s


# ---- notification shade, quick settings, lock screen ------------------------------------------------------------
def notification(g: Gen, s: Screen, parent: int) -> None:
    card = s.add("ListItem", "", parent, flags=["clickable"], h=0, advance=False)
    personal = g.r.random() < 0.6
    s.add("Image", "", card, x=48, w=32, h=32, advance=False)
    app = app_label(g) if personal or g.r.random() < 0.5 else tr(g, "System", "System", "System")
    s.add("Text", app, card, x=96, w=360, h=32, advance=False)
    s.add("Text", when(g), card, x=520, w=168, h=32)
    if personal:
        k = g.r.random()
        if k < 0.7:
            title = text(("NAME", person(g)))
        elif k < 0.8:
            title = text(("PHONE", g.phone()))
        elif k < 0.9:
            title = text(tr(g, "Missed call from ", "Verpasster Anruf von ", "Nieodebrane od: "), ("NAME", person(g)))
        else:
            title = text(("NAME", person(g)), tr(g, " (2 messages)", " (2 Nachrichten)", " (2 wiadomości)"))
        body = g.preview()
    else:
        title = text(word(g, "sys_title") if g.r.random() < 0.85 else lookalike(g))
        body = text(word(g, "sys_body"))
    s.add("Text", title, card, x=48, w=640, h=40)
    s.add("Text", body, card, x=48, w=640, h=40)
    if g.r.random() < 0.25:
        for i, action in enumerate(some(g, "actions", 2, 2)):
            s.add("Button", action, card, flags=["clickable"], x=48 + i * 240, w=220, h=48, advance=False)
        s.y += 56
    s.y += 16


@template("oh_notification_shade")
def notification_shade(g: Gen) -> Screen:
    s = Screen("train.oh.systemui")
    status_bar(g, s)
    s.add("Text", long_date(g), h=40)
    if g.r.random() < 0.4:
        tile_grid(g, s, some(g, "tiles", 4, 4))
    head = some(g, "shade", 2, 3)
    s.add("Text", head[0], h=40, w=360, advance=False)
    s.add("Button", head[1], flags=["clickable"], x=500, w=188, h=40)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(1, 4)):
        notification(g, s, lst)
    if len(head) > 2:
        s.add("Text", head[2], h=40)
    return s


@template("oh_quick_settings")
def quick_settings(g: Gen) -> Screen:
    s = Screen("train.oh.systemui")
    status_bar(g, s)
    s.add("Text", ("" if g.r.random() < 0.5 else tr(g, "Control panel", "Kontrollzentrum", "Centrum sterowania"))
          or long_date(g), h=48)
    for label in g.r.sample(["WLAN", "Bluetooth", "Hotspot"], g.r.randint(1, 3)):
        row = s.row(0, h=112)
        s.add("SymbolGlyph", "", row, x=48, w=48, h=48, advance=False)
        s.add("Text", label, row, x=120, w=440, h=40, advance=False)
        s.y += 44
        s.add("Text", device_name(g) if g.r.random() < 0.8 else text(word(g, "state")), row, x=120, w=440, h=32,
              advance=False)
        s.y -= 44
        s.end_row(112)
    tile_grid(g, s, some(g, "tiles", 6, 12))
    for label in some(g, "sliders", 1, 3):
        s.add("Text", label, h=32)
        s.add("Slider", f"{g.r.randint(0, 100)}.000000", flags=["clickable", "scrollable"], h=56)
    if g.r.random() < 0.5:
        s.add("Text", device_name(g), h=40, w=440, advance=False)
        s.add("Text", word(g, "state"), x=500, w=188, h=40)
    return s


@template("oh_lock_screen")
def lock_screen(g: Gen) -> Screen:
    s = Screen("train.oh.systemui")
    status_bar(g, s)
    s.y = 160
    s.add("Text", g.time(), h=120)
    s.add("Text", long_date(g), h=40)
    if g.r.random() < 0.35:
        k = g.r.random()
        found = tr(g, "If found, call ", "Fundsache? Bitte anrufen: ", "Znalazco, zadzwoń: ")
        info = (text(found, ("PHONE", g.phone()))
                if k < 0.4 else text(("NAME", person(g))) if k < 0.6
                else text(tr(g, "Property of ", "Eigentum von ", "Właściciel: "), ("NAME", person(g))) if k < 0.8
                else text(("EMAIL", g.email())))
        s.add("Text", info, h=40)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(0, 3)):
        notification(g, s, lst)
    s.y = max(s.y, 1180)
    s.add("Text", tr(g, "Swipe up to unlock", "Zum Entsperren nach oben wischen",
                     "Przesuń w górę, aby odblokować"), h=40)
    s.add("Button", tr(g, "Emergency call", "Notruf", "Połączenie alarmowe"), flags=["clickable"], x=48, w=300,
          advance=False)
    s.add("Button", tr(g, "Camera", "Kamera", "Aparat"), flags=["clickable"], x=500, w=188)
    return s


# ---- launcher and recent tasks ----------------------------------------------------------------------------------
def icon_grid(g: Gen, s: Screen, parent: int, labels: list[str]) -> None:
    for i, label in enumerate(labels):
        x, y = 32 + (i % 4) * 168, s.y + (i // 4) * 168
        cell = node(s, "GridItem", [x, y, x + 152, y + 156], "", parent, ["clickable"])
        node(s, "Image", [x + 28, y + 8, x + 124, y + 104], "", cell)
        node(s, "Text", [x, y + 112, x + 152, y + 148], label, cell)
    s.y += ((len(labels) + 3) // 4) * 168 + 8


@template("oh_launcher_home")
def launcher_home(g: Gen) -> Screen:
    s = Screen("train.oh.launcher")
    status_bar(g, s)
    k = g.r.random()
    if k < 0.3:  # calendar widget
        card = s.add("Column", "", flags=["clickable"], h=0, advance=False)
        s.add("Text", long_date(g), card, h=40)
        for _ in range(g.r.randint(1, 3)):
            ev = (text(tr(g, "Lunch with ", "Mittagessen mit ", "Obiad z "), ("NAME", person(g)))
                  if g.r.random() < 0.55 else text(word(g, "note_titles")))
            s.add("Text", ev, card, h=40, w=480, advance=False)
            s.add("Text", text(("DATE", g.time())), card, x=540, w=148, h=40)
    elif k < 0.45:  # favourite contacts widget
        card = s.add("Column", "", flags=["clickable"], h=0, advance=False)
        s.add("Text", tr(g, "Favorites", "Favoriten", "Ulubione"), card, h=40)
        for i in range(g.r.randint(2, 4)):
            s.add("Text", text(("NAME", _remember(g, g.given()))), card, x=32 + i * 168, w=152, h=40, advance=False)
        s.y += 56
    elif k < 0.65:  # clock and weather widget: a city on a widget is nobody's address
        s.add("Text", g.time(), h=96)
        s.add("Text", g.r.choice(["Berlin", "Munich", "Warsaw", "London", "Helsinki"])
              + f" {g.r.randint(-5, 30)}°", h=40)
    grid = s.add("Grid", "", flags=["scrollable"], h=0, advance=False)
    labels = [app_label(g) for _ in range(g.r.randint(6, 14))]
    for i in range(g.r.randint(0, 2)):
        labels[i] = word(g, "folders") if g.r.random() < 0.75 else lookalike(g)
    g.r.shuffle(labels)
    icon_grid(g, s, grid, labels)
    if g.r.random() < 0.3:
        s.add("Text", g.r.choice(["• • ○", "1/2", "2/3"]), x=320, w=80, h=32)
    s.y = max(s.y, 1260)
    icon_grid(g, s, 0, some(g, "apps", 4, 4))
    return s


@template("oh_launcher_folder")
def launcher_folder(g: Gen) -> Screen:
    s = Screen("train.oh.launcher")
    status_bar(g, s)
    s.y = 200
    dialog = s.add("Dialog", "", flags=["clickable"], h=0, advance=False)
    title = word(g, "folders") if g.r.random() < 0.65 else lookalike(g)
    editing = g.r.random() < 0.3
    flags = ["clickable", "editable"] if editing else ["clickable"]
    s.add("TextInput" if editing else "Text", title, dialog, flags=flags, h=72)
    icon_grid(g, s, dialog, [app_label(g) for _ in range(g.r.randint(2, 9))])
    if editing:
        s.add("Button", word(g, "buttons"), dialog, flags=["clickable"], w=300, advance=False)
        s.add("Button", word(g, "buttons"), dialog, flags=["clickable"], x=380, w=300)
    return s


@template("oh_recent_tasks")
def recent_tasks(g: Gen) -> Screen:
    s = Screen("train.oh.launcher")
    status_bar(g, s)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(1, 3)):
        card = s.add("ListItem", "", lst, flags=["clickable"], h=0, advance=False)
        s.add("Image", "", card, x=48, w=48, h=48, advance=False)
        s.add("Text", app_label(g), card, x=112, w=440, h=48, advance=False)
        s.add("Button", "", card, flags=["clickable"], x=620, w=64, h=48)
        k = g.r.random()
        if k < 0.25:  # a chat or contact preview
            s.add("Text", text(("NAME", person(g))), card, h=40)
            s.add("Text", g.preview(), card, h=40)
        elif k < 0.4:  # a contact detail
            s.add("Text", text(("NAME", person(g))), card, h=48)
            s.add("Text", text(("PHONE", g.phone())), card, h=40)
            s.add("Text", tr(g, "Mobile", "Mobil", "Komórkowy"), card, h=32)
        elif k < 0.55:  # a note preview
            s.add("Text", note_title(g), card, h=40)
            s.add("Text", note_date(g), card, h=32)
        elif k < 0.85:  # a settings or system page
            for row in some(g, "rows", 2, 4):
                s.add("Text", row, card, h=40)
        else:
            s.add("Image", "", card, h=160)
        s.y += 16
    s.add("Text", tr(g, f"{g.r.randint(1, 5)}.{g.r.randint(0, 9)} GB available",
                     f"{g.r.randint(1, 5)},{g.r.randint(0, 9)} GB frei",
                     f"Dostępne {g.r.randint(1, 5)},{g.r.randint(0, 9)} GB"), h=40)
    s.add("Button", tr(g, "Clear all", "Alle schließen", "Zamknij wszystko"), flags=["clickable"], x=240, w=240)
    return s


# ---- toasts -----------------------------------------------------------------------------------------------------
@template("oh_toast")
def toast_screen(g: Gen) -> Screen:
    s = Screen("train.oh.app")
    status_bar(g, s)
    title_bar(g, s, app_label(g))
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    people = g.r.random() < 0.4
    for _ in range(g.r.randint(2, 6)):
        row = s.add("ListItem", "", lst, flags=["clickable"], h=0, advance=False)
        if people:
            s.add("Text", text(("NAME", person(g))), row, h=40)
            s.add("Text", text(("PHONE", g.phone())) if g.r.random() < 0.6 else g.preview(), row, h=32)
        else:
            s.add("Text", word(g, "rows") if g.r.random() < 0.85 else lookalike(g), row, h=48, w=420, advance=False)
            s.add("Text", word(g, "state"), row, x=520, w=168, h=48)
    k = g.r.random()
    if k < 0.35:
        t = text(word(g, "toasts"))
    elif k < 0.55:  # an app's own name in a toast is chrome
        app = app_label(g)
        t = text(tr(g, g.r.choice([f"{app} installed", f"{app} updated", f"Opening {app}…"]),
                    g.r.choice([f"{app} installiert", f"{app} aktualisiert"]),
                    g.r.choice([f"Zainstalowano: {app}", f"Zaktualizowano: {app}"])))
    else:
        who = ("NAME", person(g))
        if g.lang == "de":
            opts = [(who, " gespeichert"), ("Nachricht an ", who, " gesendet"), ("Anruf bei ", ("PHONE", g.phone()))]
        elif g.lang == "pl":
            opts = [("Zapisano: ", who), ("Wysłano do: ", who), ("Dzwonię: ", ("PHONE", g.phone()))]
        else:
            opts = [(who, " saved"), ("Message sent to ", who), ("Calling ", ("PHONE", g.phone())),
                    (who, " added to Favorites"), ("Sent to ", ("EMAIL", g.email()))]
        t = text(*g.r.choice(opts))
    toast(s, t)
    return s


# ---- notes ------------------------------------------------------------------------------------------------------
@template("oh_notes_list")
def notes_list(g: Gen) -> Screen:
    s = Screen("train.oh.note")
    status_bar(g, s)
    s.add("Text", word(g, "note_ui"), h=72, w=480, advance=False)
    s.add("Image", "", flags=["clickable"], x=632, w=56, h=56)
    n = g.r.randint(0, 6)
    count = tr(g, f"{n} notes", f"{n} Notizen", f"Notatki: {n}")
    if g.r.random() < 0.6:
        hint = tr(g, f"Search {n} notes", f"{n} Notizen durchsuchen", "Szukaj notatek")
        s.add("TextInput", "", flags=["clickable", "editable"], hint=hint, h=72)
    else:
        s.add("Text", count, h=32)
    if g.r.random() < 0.4:
        for i, c in enumerate(some(g, "categories", 3, 4)):
            s.add("Button", c, flags=["clickable"], x=32 + i * 166, w=158, h=48, advance=False)
        s.y += 56
    if n == 0:
        s.add("Text", tr(g, "No notes", "Keine Notizen", "Brak notatek"), h=64)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(n):
        row = s.add("ListItem", "", lst, flags=["clickable"], h=0, advance=False)
        s.add("Text", note_title(g), row, h=40)
        if g.r.random() < 0.35:
            s.add("Text", g.preview(), row, h=32)
        s.add("Text", note_date(g), row, h=28, w=360, advance=False)
        s.add("Text", word(g, "categories") if g.r.random() < 0.85 else lookalike(g), row, x=480, w=208, h=28)
        s.y += 16
    s.y = max(s.y, 1300)
    for i, tab in enumerate(g.r.sample(W[g.lang]["note_ui"], 3)):
        col = node(s, "Column", [i * 240, s.y, i * 240 + 240, s.y + 100], "", 0, ["clickable"])
        node(s, "SymbolGlyph", [i * 240 + 96, s.y + 8, i * 240 + 144, s.y + 56], "", col)
        node(s, "Text", [i * 240 + 20, s.y + 60, i * 240 + 220, s.y + 96], tab, col)
    return s


def editor_head(g: Gen, s: Screen) -> None:
    for x in (48, 528, 624):
        s.add("Image", "", flags=["clickable"], x=x, w=48, h=48, advance=False)
    s.y += 64
    s.add("Text", note_title(g), flags=["clickable"], x=48, w=620, h=72)
    s.add("Text", note_date(g), x=48, w=300, h=44, advance=False)
    row = node(s, "Row", [380, s.y, 600, s.y + 44], "", 0, ["clickable"])
    node(s, "Text", [396, s.y + 4, 540, s.y + 40], word(g, "categories") if g.r.random() < 0.8 else lookalike(g), row)
    node(s, "Image", [552, s.y + 8, 580, s.y + 36], "", row)
    s.y += 52


@template("oh_note_editor")
def note_editor(g: Gen) -> Screen:
    s = Screen("train.oh.note")
    status_bar(g, s)
    editor_head(g, s)
    web = s.add("Web", "resource:/RAWFILE/editor.html", flags=["clickable"], h=0, advance=False)
    area = s.add("rootWebArea", "", web, h=0, advance=False)
    body = s.add("genericContainer", "", area, flags=["clickable"], h=0, advance=False)
    for _ in range(g.r.randint(0, 4)):
        if g.r.random() < 0.7:
            line = g.message()
        else:
            k = g.r.random()
            line = (text(("NAME", person(g)), ": ", ("PHONE", g.phone())) if k < 0.35
                    else text(("ADDRESS", g.address())) if k < 0.5
                    else text("IBAN ", ("IBAN", g.iban())) if k < 0.65
                    else text("- " + word(g, "note_titles")))
        s.add("staticText", line, body, h=48)
    if g.r.random() < 0.3:
        s.y = max(s.y, 1320)
        for i, b in enumerate(some(g, "buttons", 4, 4)):
            s.add("Button", b, flags=["clickable"], x=32 + i * 168, w=152, h=56, advance=False)
    return s


@template("oh_note_category")
def note_category(g: Gen) -> Screen:
    """The note editor with the category picker open, or the delete confirmation."""
    s = Screen("train.oh.note")
    status_bar(g, s)
    editor_head(g, s)
    s.y += 40
    dialog = s.add("Dialog", "", flags=["clickable"], h=0, advance=False)
    if g.r.random() < 0.65:
        s.add("Text", tr(g, "Move to category", "In Kategorie verschieben", "Przenieś do kategorii"), dialog, h=64)
        options = some(g, "categories", 3, 6)
        if g.r.random() < 0.5:
            options.append(lookalike(g))
        for opt in options:
            row = s.row(dialog, h=80)
            s.add("Text", opt, row, x=64, w=460, h=48, advance=False)
            s.add("Radio", "", row, flags=["clickable", "checkable"], x=600, w=48, h=48, advance=False)
            s.end_row(80)
        s.add("Button", tr(g, "New category", "Neue Kategorie", "Nowa kategoria"), dialog, flags=["clickable"])
        confirm = "OK"
    else:
        t = note_title(g)
        quoted = text(tr(g, 'Delete "', '„', 'Usunąć „'))
        off = len(quoted.s)
        quoted.s += t.s
        quoted.spans += [(a + off, b + off, typ) for a, b, typ in t.spans]
        quoted.add(tr(g, '"?', "“ löschen?", "”?"))
        s.add("Text", quoted, dialog, h=64)
        s.add("Text", tr(g, "It will be moved to Recently deleted.", "Sie wird unter Zuletzt gelöscht abgelegt.",
                         "Trafi do Ostatnio usuniętych."), dialog, h=40)
        confirm = tr(g, "Delete", "Löschen", "Usuń")
    s.add("Button", tr(g, "Cancel", "Abbrechen", "Anuluj"), dialog, flags=["clickable"], x=64, w=280, advance=False)
    s.add("Button", confirm, dialog, flags=["clickable"], x=376, w=280)
    return s
