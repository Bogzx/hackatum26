"""Stock OpenHarmony Settings family: main list with the account card, WLAN, network detail, Bluetooth, about
device, mobile network and hotspot, language and region, sounds, notifications, apps, users and accounts, storage.
EN/DE/PL, in the layout of the stock app (status bar clock, title bar, rows with title, value, switch or chevron).

The slot's meaning decides the label. The owner's own data is labelled: the account's name, email and phone, the
person in a device, hotspot or network name, passwords, serial number, IMEI, MAC and the own phone number. The
interface is not: row titles, summaries, generic network and device names, languages, ringtones, app names (some
named like a person or a firm), sizes, versions and IP addresses. The same name generators fill both kinds of slot.

Synthetic data only.
"""

from __future__ import annotations

import lexicon as L
from gen import Gen, Screen, Text, text
from templates import chrome as C
from templates import template

# ---- words --------------------------------------------------------------------------------------------------------
# One entry per key and language: "|" separates the languages as en|de|pl.
_T = """
settings=Settings|Einstellungen|Ustawienia
search=Search|Suchen|Szukaj
signin=Sign in|Anmelden|Zaloguj się
signin_sum=Sync your data across devices|Daten auf allen Geräten synchronisieren|Synchronizuj dane między urządzeniami
account_sum=Account, cloud, payments|Konto, Cloud, Zahlungen|Konto, chmura, płatności
wlan=WLAN|WLAN|WLAN
bluetooth=Bluetooth|Bluetooth|Bluetooth
mobile=Mobile network|Mobiles Netzwerk|Sieć komórkowa
more=More connectivity options|Weitere Verbindungsoptionen|Więcej opcji łączności
home_style=Home screen & style|Startbildschirm & Stil|Ekran główny i styl
display=Display & brightness|Anzeige & Helligkeit|Wyświetlacz i jasność
sounds=Sounds & vibration|Töne & Vibration|Dźwięki i wibracje
notifications=Notifications|Benachrichtigungen|Powiadomienia
biometrics=Biometrics & password|Biometrie & Passwort|Biometria i hasło
apps=Apps|Apps|Aplikacje
battery=Battery|Akku|Bateria
storage=Storage|Speicher|Pamięć
security=Security|Sicherheit|Bezpieczeństwo
privacy=Privacy|Datenschutz|Prywatność
users=Users & accounts|Nutzer & Konten|Użytkownicy i konta
system=System|System|System
about=About device|Über das Gerät|Informacje o urządzeniu
language=Language & region|Sprache & Region|Język i region
advanced=Advanced|Erweitert|Zaawansowane
on=On|Ein|Wł.
off=Off|Aus|Wył.
connected=Connected|Verbunden|Połączono
disconnected=Not connected|Nicht verbunden|Nie połączono
saved=Saved|Gespeichert|Zapisana
secured=Secured|Gesichert|Zabezpieczona
open=Open|Offen|Otwarta
available=Available networks|Verfügbare Netzwerke|Dostępne sieci
add_net=Add other network|Anderes Netzwerk hinzufügen|Dodaj inną sieć
wlan_hint=To improve positioning accuracy, apps and services can scan for WLAN networks even when WLAN is disabled. You can change this in Advanced settings.|Zur genaueren Ortung dürfen Apps auch bei deaktiviertem WLAN nach Netzwerken suchen. Du kannst das unter Erweitert ändern.|Aby poprawić lokalizację, aplikacje mogą skanować sieci nawet przy wyłączonym WLAN. Zmienisz to w ustawieniach zaawansowanych.
password=Password|Passwort|Hasło
connect=Connect|Verbinden|Połącz
cancel=Cancel|Abbrechen|Anuluj
forget=Forget|Entfernen|Zapomnij
disconnect=Disconnect|Trennen|Rozłącz
signal=Signal strength|Signalstärke|Siła sygnału
strong=Strong|Stark|Silny
weak=Weak|Schwach|Słaby
speed=Link speed|Verbindungsgeschwindigkeit|Szybkość łącza
frequency=Frequency|Frequenz|Częstotliwość
sectype=Security type|Sicherheitstyp|Typ zabezpieczeń
ip=IP address|IP-Adresse|Adres IP
router=Router|Router|Router
mac=MAC address|MAC-Adresse|Adres MAC
proxy=Proxy|Proxy|Proxy
none=None|Keiner|Brak
net_details=Network details|Netzwerkdetails|Szczegóły sieci
device_name=Device name|Gerätename|Nazwa urządzenia
paired=Paired devices|Gekoppelte Geräte|Sparowane urządzenia
avail_dev=Available devices|Verfügbare Geräte|Dostępne urządzenia
visible=Your device is visible to nearby devices|Dein Gerät ist für Geräte in der Nähe sichtbar|Urządzenie jest widoczne dla innych
pair=Pair|Koppeln|Sparuj
pair_q=Pair with this device?|Mit diesem Gerät koppeln?|Sparować z tym urządzeniem?
pair_req=Bluetooth pairing request|Bluetooth-Kopplungsanfrage|Prośba o sparowanie
model=Model|Modell|Model
version=Software version|Softwareversion|Wersja oprogramowania
api=API version|API-Version|Wersja API
build=Build number|Build-Nummer|Numer kompilacji
serial=Serial number|Seriennummer|Numer seryjny
imei=IMEI|IMEI|IMEI
my_number=My number|Meine Nummer|Mój numer
cpu=Processor|Prozessor|Procesor
memory=RAM|Arbeitsspeicher|Pamięć RAM
resolution=Screen resolution|Bildschirmauflösung|Rozdzielczość ekranu
legal=Legal information|Rechtliche Hinweise|Informacje prawne
status=Status|Status|Stan
update=Software update|Softwareaktualisierung|Aktualizacja oprogramowania
reset=Reset|Zurücksetzen|Resetowanie
rename=Rename device|Gerät umbenennen|Zmień nazwę urządzenia
ok=OK|OK|OK
airplane=Airplane mode|Flugmodus|Tryb samolotowy
data=Mobile data|Mobile Daten|Dane komórkowe
sim=SIM management|SIM-Verwaltung|Zarządzanie SIM
hotspot=Personal hotspot|Persönlicher Hotspot|Hotspot osobisty
usage=Manage data usage|Datenverbrauch verwalten|Zarządzaj transmisją danych
vpn=VPN|VPN|VPN
cast=ScreenCast|Bildschirmübertragung|Przesyłanie ekranu
devices=Connected devices|Verbundene Geräte|Połączone urządzenia
add_lang=Add language|Sprache hinzufügen|Dodaj język
added=Added|Hinzugefügt|Dodane
all_lang=All languages|Alle Sprachen|Wszystkie języki
region=Region|Region|Region
temp=Temperature unit|Temperatureinheit|Jednostka temperatury
first_day=First day of week|Erster Wochentag|Pierwszy dzień tygodnia
input=Input method|Eingabemethode|Metoda wprowadzania
ringtone=Phone ringtone|Klingelton|Dzwonek telefonu
msg_tone=Message tone|Nachrichtenton|Dźwięk wiadomości
notif_tone=Notification tone|Benachrichtigungston|Dźwięk powiadomień
sound_mode=Sound mode|Tonmodus|Tryb dźwięku
sound=Sound|Ton|Dźwięk
vibrate=Vibrate|Vibration|Wibracje
silent=Silent|Lautlos|Cichy
volume=Volume|Lautstärke|Głośność
vol_ring=Ringtones (Ringer, Messages, Notifications)|Klingeltöne (Anrufe, Nachrichten, Benachrichtigungen)|Dzwonki (połączenia, wiadomości, powiadomienia)
alarms=Alarms|Wecker|Alarmy
media=Media (Music, Videos, Games)|Medien (Musik, Videos, Spiele)|Multimedia (muzyka, filmy, gry)
ringer=Ringer|Klingelton|Dzwonek
dnd=Do not disturb|Nicht stören|Nie przeszkadzać
allow_notif=Allow notifications|Benachrichtigungen zulassen|Zezwalaj na powiadomienia
allowed=Allowed|Zugelassen|Dozwolone
blocked=Blocked|Blockiert|Zablokowane
banners=Banners, Lock screen|Banner, Sperrbildschirm|Banery, ekran blokady
sort_name=By name|Nach Name|Według nazwy
sort_size=By size|Nach Größe|Według rozmiaru
all_apps=All apps|Alle Apps|Wszystkie aplikacje
default_apps=Default apps|Standard-Apps|Aplikacje domyślne
app_info=App info|App-Info|Informacje o aplikacji
force=Force stop|Beenden erzwingen|Wymuś zatrzymanie
uninstall=Uninstall|Deinstallieren|Odinstaluj
permissions=Permissions|Berechtigungen|Uprawnienia
clear=Clear data|Daten löschen|Wyczyść dane
cache=Clear cache|Cache leeren|Wyczyść pamięć podręczną
owner=Owner|Eigentümer|Właściciel
guest=Guest|Gast|Gość
user=User|Nutzer|Użytkownik
add_user=Add user|Nutzer hinzufügen|Dodaj użytkownika
accounts=Accounts|Konten|Konta
add_account=Add account|Konto hinzufügen|Dodaj konto
auto_sync=Auto-sync data|Daten automatisch synchronisieren|Automatyczna synchronizacja
synced=Synced|Synchronisiert|Zsynchronizowano
personal=Personal|Privat|Prywatne
work=Work|Arbeit|Praca
default=Default|Standard|Domyślne
used=used|belegt|zajęte
free=Available|Verfügbar|Dostępne
total=Total|Gesamt|Razem
photos=Pictures and videos|Bilder und Videos|Zdjęcia i filmy
audio=Audio|Audio|Dźwięk
documents=Documents|Dokumente|Dokumenty
other=Other|Sonstiges|Inne
sys_files=System files|Systemdateien|Pliki systemowe
cleanup=Free up space|Speicher freigeben|Zwolnij miejsce
favorites=Favorites|Favoriten|Ulubione
contacts=Contacts|Kontakte|Kontakty
"""
T: dict[str, dict[str, str]] = {
    k: dict(zip(("en", "de", "pl"), v.split("|")))
    for k, v in (line.split("=", 1) for line in _T.strip().splitlines())
}

STOCK_APPS = ["Camera", "Gallery", "Contacts", "Phone", "Messaging", "Files", "Notepad", "Clock", "Calendar",
              "Calculator", "Settings", "Music", "Browser", "App Store", "Email", "Weather", "Recorder",
              "Screen Recorder", "Photos", "Videos", "Compass", "Notes", "Sounds", "Ringer", "Permission manager",
              "Input Method", "Demo Chat", "Demo Shop", "Oniro HW Tester", "Tester", "CI", "CI Runner",
              "Oniro Browser", "Terminal", "Print Service", "Launcher", "SystemUI", "Favorites", "Personal Space",
              "Default Launcher", "KB Reader", "MB Meter"]
LANGUAGES = [("English", "English"), ("Simplified Chinese", "简体中文"), ("Traditional Chinese", "繁體中文"),
             ("Tibetan", "བོད་སྐད།"), ("Uyghur", "ئۇيغۇرچە"), ("German", "Deutsch"), ("Polish", "Polski"),
             ("French", "Français"), ("Spanish", "Español"), ("Italian", "Italiano"), ("Chinese", "中文")]
REGIONS = ["United States", "United Kingdom", "Germany", "Poland", "China", "Austria", "France", "Spain",
           "Switzerland", "Italy", "Hong Kong", "Taiwan"]
TONES = ["Tune Harmony", "Leap", "Rise", "Default", "None", "Dawn", "Chime", "Breeze", "Echo", "Ripple", "Melody",
         "Aurora", "Crystal", "Bloom", "Harmony", "Pulse"]
PUBLIC_SSIDS = ["eduroam", "Free WiFi", "Guest", "Airport_Free", "Hotel Guest", "CoffeeHouse", "Public Library",
                "TP-Link_{h}", "NETGEAR{n}", "FRITZ!Box 7590 {h}", "Vodafone-{h}", "HUAWEI-{h}", "DIRECT-{h}-Printer",
                "AndroidAP_{n}", "xfinitywifi", "Telekom_FON", "UPC{n}", "Orange_Swiatlowod_{h}", "iot-lab",
                "Office-5G", "Home_2.4G", "WLAN-{n}", "OniroNet", "Linksys{n}"]
PERSON_SSIDS = {
    "en": ["{g}'s WiFi", "{g}’s iPhone", "{g}'s hotspot", "{s} Home", "{s} Family", "{g} 5G", "{s}-Net",
           "{g} {s}", "{g}'s Network"],
    "de": ["WLAN {s}", "Familie {s}", "{s} Zuhause", "Hotspot von {g}", "{g} 5G", "{s}-Netz", "FritzBox {s}",
           "{g} {s}"],
    "pl": ["WiFi {s}", "Rodzina {s}", "Dom {s}", "Hotspot {g}", "{g} 5G", "{s}-Net", "Sieć {s}", "{g} {s}"],
}
GENERIC_DEVICES = ["FreeBuds 5", "Mi Speaker", "JBL Flip 6", "Car Audio", "Smart TV", "LE-Keyboard", "MX Master 3",
                   "Galaxy Watch", "Band 8", "Echo Buds", "BT Speaker {n}", "OHOS-{h}", "Printer {n}", "Car Kit",
                   "Soundbar {n}", "WH-1000XM5", "Oniro device", "HiLink-{h}", "Headset", "Tile {h}"]
PERSON_DEVICES = {
    "en": ["{g}'s phone", "{g}’s Phone", "{g}'s AirPods", "{g}'s FreeBuds", "{g} {s}'s Watch", "{s}'s Car",
           "{g}'s Laptop", "{g}'s Tablet", "{g} Pixel", "Galaxy of {g}", "{g}’s MacBook", "{g} {s}"],
    "de": ["Handy von {g}", "Kopfhörer von {g}", "Auto Familie {s}", "{g} Handy", "Uhr von {g} {s}",
           "Laptop von {g}", "{g}", "{g} {s}"],
    "pl": ["Telefon {g}", "Słuchawki {g}", "Auto {s}", "{g} zegarek", "Laptop {g} {s}", "Tablet {g}", "{g} {s}"],
}


# ---- helpers ------------------------------------------------------------------------------------------------------
def t(g: Gen, key: str) -> str:
    return T[key][g.lang]


def choose(g: Gen, options: list[str]) -> str:
    """One harmless string; never a blocked value or (training files) a held-out word. "{h}"/"{n}" get codes."""
    for _ in range(50):
        s = g.r.choice(options)
        s = s.replace("{h}", f"{g.r.randrange(16 ** 4):04X}").replace("{n}", str(g.r.randint(10, 9999)))
        if C.usable(g, s):
            return s
    raise RuntimeError("no usable string in 50 tries")


def personal(g: Gen, patterns: list[str]) -> Text:
    """A pattern with the person's given name and surname labelled; "{g} {s}" is one NAME."""
    pat = g.r.choice(patterns)
    first, last = g.given(), g.surname()
    out = Text()
    rest = pat.replace("{g} {s}", "{f}")
    while "{" in rest:
        head, _, tail = rest.partition("{")
        key, _, rest = tail.partition("}")
        out.add(head)
        out.add({"g": first, "s": last, "f": f"{first} {last}"}[key], "NAME")
    out.add(rest)
    return out


def ssid(g: Gen, rate: float = 0.35) -> Text:
    if g.r.random() < rate:
        return personal(g, PERSON_SSIDS[g.lang])
    return text(choose(g, PUBLIC_SSIDS))


def device(g: Gen, rate: float = 0.5) -> Text:
    if g.r.random() < rate:
        return personal(g, PERSON_DEVICES[g.lang])
    return text(choose(g, GENERIC_DEVICES))


def app_name(g: Gen) -> str:
    """An installed app; a few are named like a person or a firm, and are still only app names."""
    k = g.r.random()
    if k < 0.84:
        return choose(g, STOCK_APPS)
    if k < 0.92:
        return g.given()
    return g.decoy()


def size(g: Gen) -> str:
    unit = g.r.choice(["KB", "MB", "MB", "GB"])
    if unit == "GB":
        return f"{g.r.randint(1, 12)}.{g.r.randint(0, 99):02d} GB"
    return g.r.choice([f"{g.r.randint(1, 999)} {unit}", f"{g.r.randint(1, 99)}.{g.r.randint(0, 9)} {unit}"])


def mac(g: Gen) -> str:
    return ":".join(f"{g.r.randrange(256):02X}" for _ in range(6))


def lan_ip(g: Gen) -> str:
    return g.r.choice(["192.168.", "10.0.", "172.16."]) + f"{g.r.randint(0, 5)}.{g.r.randint(1, 254)}"


def status_bar(g: Gen, s: Screen) -> None:
    hh, mm = f"{g.r.randint(0, 23):02d}", f"{g.r.randint(0, 59):02d}"
    y = s.y
    s.y = 16
    clock = s.add("Flex", f"{hh}, :, {mm}", x=32, w=84, h=48, advance=False)
    for i, piece in enumerate((hh, ":", mm)):
        s.add("Text", piece, clock, x=34 + i * 28, w=26, h=36, advance=False)
    s.add("Text", str(g.r.choice([100, g.r.randint(7, 99)])), x=612, w=58, h=36, advance=False)
    s.y = y


def page(g: Gen, title: Text | str, back: bool = True) -> Screen:
    s = Screen("com.ohos.settings")
    if g.r.random() < 0.7:
        status_bar(g, s)
    title = text(title) if isinstance(title, str) else title
    bar = s.add("TitleBar", title, h=112, x=0, w=720, advance=False)
    if back:
        s.add("BackButton", "", bar, flags=["clickable"], x=32, w=80, h=80, advance=False)
    s.add("Text", title, bar, x=128 if back else 48, w=460, h=48)
    s.y += 64
    return s


def listing(s: Screen) -> int:
    return s.add("List", "", flags=["scrollable"], h=0, advance=False)


def row(g: Gen, s: Screen, parent: int, title: Text | str, summary: Text | str = "", value: Text | str = "",
        switch: bool | None = None, chevron: bool = False, icon: bool = False, merged: bool = False) -> None:
    """A stock row: title (and summary below), then a value, a switch or a chevron on the right. `merged` adds the
    stock Column that repeats title and summary as one text."""
    title = text(title) if isinstance(title, str) else title
    summary = text(summary) if isinstance(summary, str) else summary
    h = 128 if summary.s else 96
    r = s.row(parent, h=h)
    x = 56
    if icon:
        s.add("Image", "", r, x=56, w=48, h=48, advance=False)
        x = 128
    y = s.y
    s.y += 16
    box = r
    if merged and summary.s:
        both = Text().add(title.s + ", " + summary.s)
        off = len(title.s) + 2
        both.spans = title.spans + [(a + off, b + off, ty) for a, b, ty in summary.spans]
        box = s.add("Column", both, r, x=x - 16, w=480, h=96, advance=False)
    s.add("Text", title, box, x=x, w=420, h=44, advance=False)
    if summary.s:
        s.y += 52
        s.add("Text", summary, box, x=x, w=460, h=36, advance=False)
        s.y -= 52
    right = value if isinstance(value, Text) else text(value)
    if right.s:
        s.add("Text", right, r, x=452, w=200, h=40, advance=False)
    if switch is not None:
        s.add("Toggle", "", r, flags=["clickable", "checkable"] + (["checked"] if switch else []), x=592, w=72,
              h=40, advance=False)
    elif chevron or g.r.random() < 0.3:
        s.add("SymbolGlyph", "", r, x=648, w=32, h=40, advance=False)
    s.y = y
    s.end_row(h)


def section(s: Screen, parent: int, label: str) -> None:
    s.y += 16
    s.add("Text", label, parent, x=56, w=600, h=32)


def button(s: Screen, label: str, parent: int = 0, **kw) -> int:
    return s.add("Button", label, parent, flags=["clickable"], **kw)


def on_off(g: Gen) -> str:
    return t(g, g.r.choice(["on", "off"]))


# ---- templates ----------------------------------------------------------------------------------------------------
@template("ohset_main")
def ohset_main(g: Gen) -> Screen:
    s = page(g, t(g, "settings"), back=False)
    s.add("Search", "", flags=["clickable", "editable"], hint=t(g, "search"), h=72)
    lst = listing(s)
    if g.r.random() < 0.8:  # signed in: the account card holds the owner
        who = g.name()
        sub = g.r.choice([lambda: text(("EMAIL", g.email())), lambda: text(("PHONE", g.phone())),
                          lambda: text(t(g, "account_sum"))])()
        card = s.row(lst, h=144)
        if g.r.random() < 0.5:
            s.add("Text", g.initials(who), card, x=56, w=80, h=80, advance=False)
        else:
            s.add("Image", "", card, x=56, w=80, h=80, advance=False)
        s.add("Text", text(("NAME", who)), card, x=160, w=420, h=48, advance=False)
        s.y += 56
        s.add("Text", sub, card, x=160, w=460, h=36, advance=False)
        s.y -= 56
        s.end_row(144)
    else:
        row(g, s, lst, t(g, "signin"), t(g, "signin_sum"), icon=True)
    keys = ["wlan", "bluetooth", "mobile", "more", "home_style", "display", "sounds", "notifications", "biometrics",
            "apps", "battery", "storage", "security", "privacy", "users", "system", "about"]
    start = g.r.randint(0, 9)
    for key in keys[start:start + g.r.randint(6, 9)]:
        value: Text | str = ""
        if key == "wlan":
            value = ssid(g, 0.5) if g.r.random() < 0.7 else on_off(g)
        elif key == "bluetooth":
            value = on_off(g)
        elif key == "about" and g.r.random() < 0.5:
            value = device(g)
        row(g, s, lst, t(g, key), value=value, icon=True, chevron=True)
    return s


@template("ohset_wlan")
def ohset_wlan(g: Gen) -> Screen:
    s = page(g, t(g, "wlan"))
    if g.r.random() < 0.5:
        button(s, "", x=608, w=80, h=64)
    lst = listing(s)
    enabled = g.r.random() < 0.9
    row(g, s, lst, t(g, "wlan"), switch=enabled)
    if g.r.random() < 0.3 or not enabled:
        s.add("Text", t(g, "wlan_hint"), lst, flags=["clickable"], x=56, w=608, h=88)
    if not enabled:
        return s
    if g.r.random() < 0.8:
        row(g, s, lst, ssid(g, 0.45), t(g, "connected"), icon=True, chevron=True, merged=g.r.random() < 0.3)
    section(s, lst, t(g, "available"))
    for _ in range(g.r.randint(3, 7)):
        row(g, s, lst, ssid(g), t(g, g.r.choice(["secured", "secured", "open", "saved"])), icon=True,
            merged=g.r.random() < 0.2)
    if g.r.random() < 0.6:
        row(g, s, lst, t(g, g.r.choice(["add_net", "advanced"])), chevron=True)
    return s


@template("ohset_wlan_detail")
def ohset_wlan_detail(g: Gen) -> Screen:
    net = ssid(g, 0.5)
    if g.r.random() < 0.35:  # the password dialog
        s = Screen("com.ohos.settings")
        s.y = 360
        box = s.add("Dialog", "", h=0, advance=False)
        s.add("Text", net, box, h=56)
        pw = g.r.choice([text(""), text(("SECRET", g.f().password(length=g.r.randint(8, 14))))])
        s.add("TextInput", pw, box, flags=["clickable", "editable"] + (["password"] if g.r.random() < 0.5 else []),
              hint=t(g, "password"), h=72)
        row(g, s, box, t(g, "advanced"), switch=False)
        button(s, t(g, "cancel"), box, w=300, advance=False)
        button(s, t(g, "connect"), box, x=380, w=300)
        return s
    s = page(g, net if g.r.random() < 0.4 else t(g, "net_details"))
    lst = listing(s)
    row(g, s, lst, net, t(g, "connected"))
    facts = [(t(g, "signal"), text(t(g, g.r.choice(["strong", "weak"])))),
             (t(g, "speed"), text(f"{g.r.choice([72, 144, 433, 866, 1200])} Mbps")),
             (t(g, "frequency"), text(g.r.choice(["2.4 GHz", "5 GHz"]))),
             (t(g, "sectype"), text(g.r.choice(["WPA2-PSK", "WPA3-SAE", t(g, "none")]))),
             (t(g, "ip"), text(lan_ip(g))), (t(g, "router"), text(lan_ip(g))),
             (t(g, "mac"), text(("ID", mac(g)))), (t(g, "proxy"), text(t(g, "none")))]
    for lab, val in g.r.sample(facts, g.r.randint(4, 7)):
        row(g, s, lst, lab, value=val)
    button(s, t(g, "forget"), w=300, advance=False)
    button(s, t(g, "disconnect"), x=380, w=300)
    return s


@template("ohset_bluetooth")
def ohset_bluetooth(g: Gen) -> Screen:
    s = page(g, t(g, "bluetooth"))
    lst = listing(s)
    row(g, s, lst, t(g, "bluetooth"), switch=g.r.random() < 0.9)
    row(g, s, lst, t(g, "device_name"), value=device(g, 0.75), chevron=True)
    if g.r.random() < 0.5:
        s.add("Text", t(g, "visible"), lst, x=56, w=608, h=36)
    section(s, lst, t(g, "paired"))
    for _ in range(g.r.randint(1, 4)):
        row(g, s, lst, device(g), t(g, g.r.choice(["connected", "disconnected", "saved"])), icon=True,
            merged=g.r.random() < 0.2)
    section(s, lst, t(g, "avail_dev"))
    for _ in range(g.r.randint(0, 4)):
        row(g, s, lst, device(g, 0.4), icon=True)
    if g.r.random() < 0.2:
        box = s.add("Dialog", "", h=0, advance=False)
        s.add("Text", t(g, g.r.choice(["pair_q", "pair_req"])), box, h=56)
        s.add("Text", device(g, 0.6), box, h=44)
        s.add("Text", str(g.r.randint(100000, 999999)), box, h=44)
        button(s, t(g, "cancel"), box, w=300, advance=False)
        button(s, t(g, "pair"), box, x=380, w=300)
    return s


@template("ohset_about")
def ohset_about(g: Gen) -> Screen:
    if g.r.random() < 0.15:  # rename dialog
        s = Screen("com.ohos.settings")
        s.y = 400
        box = s.add("Dialog", "", h=0, advance=False)
        s.add("Text", t(g, g.r.choice(["rename", "device_name"])), box, h=56)
        s.add("TextInput", device(g, 0.75), box, flags=["clickable", "editable"], hint=t(g, "device_name"), h=72)
        button(s, t(g, "cancel"), box, w=300, advance=False)
        button(s, t(g, "ok"), box, x=380, w=300)
        return s
    s = page(g, t(g, "about"))
    lst = listing(s)
    row(g, s, lst, t(g, "device_name"), value=device(g, 0.75), chevron=True)
    facts = [
        ("model", text(g.r.choice(["Emulator x86", "rk3568", "DAYU200", "ALN-AL00", "Oniro Board", "HH-SCDAYU800"]))),
        ("version", text(g.r.choice(["OpenHarmony 5.0.0", "OpenHarmony 4.1.7.5", "Oniro 1.0", "5.0.1.107"]))),
        ("api", text(str(g.r.randint(9, 18)))),
        ("build", text(f"OpenHarmony {g.r.randint(4, 5)}.{g.r.randint(0, 1)}.{g.r.randint(0, 9)}."
                       f"{g.r.randint(10, 99)}")),
        ("serial", text(("ID", "".join(g.r.choice("0123456789ABCDEFGHJKLMNPQRSTUVWXYZ")
                                       for _ in range(g.r.randint(10, 16)))))),
        ("imei", text(("ID", "".join(str(g.r.randint(0, 9)) for _ in range(15))))),
        ("mac", text(("ID", mac(g)))),
        ("my_number", text(("PHONE", g.phone()))),
        ("cpu", text(g.r.choice(["Rockchip RK3568", "Kirin 9000", "x86_64", "ARM Cortex-A55"]))),
        ("memory", text(f"{g.r.choice([2, 4, 8, 12])} GB")),
        ("storage", text(f"{g.r.randint(2, 60)} GB / {g.r.choice([64, 128, 256])} GB")),
        ("resolution", text(g.r.choice(["720 x 1280", "1260 x 2720", "1080 x 2340"]))),
        ("ip", text(lan_ip(g))),
    ]
    for key, val in g.r.sample(facts, g.r.randint(5, 8)):
        row(g, s, lst, t(g, key), value=val)
    for key in g.r.sample(["legal", "status", "update", "reset"], g.r.randint(1, 3)):
        row(g, s, lst, t(g, key), chevron=True)
    return s


@template("ohset_mobile")
def ohset_mobile(g: Gen) -> Screen:
    kind = g.r.choice(["mobile", "hotspot", "hotspot", "more"])
    s = page(g, t(g, kind))
    lst = listing(s)
    if kind == "mobile":
        row(g, s, lst, t(g, "airplane"), switch=g.r.random() < 0.2)
        row(g, s, lst, t(g, "data"), switch=g.r.random() < 0.8)
        row(g, s, lst, t(g, "sim"), value=text(("PHONE", g.phone())) if g.r.random() < 0.3 else "", chevron=True)
        row(g, s, lst, t(g, "hotspot"), value=on_off(g), chevron=True)
        row(g, s, lst, t(g, "usage"), value=size(g) if g.r.random() < 0.5 else "", chevron=True)
    elif kind == "hotspot":
        row(g, s, lst, t(g, "hotspot"), switch=g.r.random() < 0.7)
        row(g, s, lst, t(g, "device_name"), value=device(g, 0.75), chevron=True)
        secret = g.r.choice([text(("SECRET", g.f().password(length=g.r.randint(8, 12), special_chars=False))),
                             text("••••••••")])
        row(g, s, lst, t(g, "password"), value=secret, chevron=True)
        row(g, s, lst, t(g, "sectype"), value=g.r.choice(["WPA2", "WPA3"]))
        section(s, lst, t(g, "devices"))
        for _ in range(g.r.randint(0, 3)):
            address = text(("ID", mac(g))) if g.r.random() < 0.2 else ""
            row(g, s, lst, device(g, 0.6), value=address, icon=True)
    else:
        row(g, s, lst, t(g, "vpn"), chevron=True)
        row(g, s, lst, t(g, "cast"), value=on_off(g))
        row(g, s, lst, "NFC", switch=g.r.random() < 0.5)
        row(g, s, lst, t(g, "devices"), value=device(g, 0.4) if g.r.random() < 0.6 else "", chevron=True)
        row(g, s, lst, t(g, "advanced"), chevron=True)
    return s


@template("ohset_language")
def ohset_language(g: Gen) -> Screen:
    adding = g.r.random() < 0.55
    s = page(g, t(g, "add_lang" if adding else "language"))
    if adding and g.r.random() < 0.3:
        s.add("Search", "", flags=["clickable", "editable"], hint=t(g, "search"), h=72)
    lst = listing(s)
    if adding:
        section(s, lst, t(g, "added"))
        first = g.r.choice(LANGUAGES[:1] * 6 + LANGUAGES)
        row(g, s, lst, first[0], first[1], merged=True)
        section(s, lst, t(g, "all_lang"))
        for en, native in g.r.sample(LANGUAGES, g.r.randint(3, 7)):
            row(g, s, lst, en, native, merged=True)
    else:
        en, native = g.r.choice(LANGUAGES)
        row(g, s, lst, native, en if g.r.random() < 0.5 else "", value=t(g, "default") if g.r.random() < 0.3 else "")
        row(g, s, lst, t(g, "add_lang"), chevron=True)
        row(g, s, lst, t(g, "region"), value=choose(g, REGIONS + L.CITIES[-6:]), chevron=True)
        row(g, s, lst, t(g, "temp"), value=g.r.choice(["°C", "°F"]), chevron=True)
        row(g, s, lst, t(g, "first_day"), value=choose(g, C.TIME_WORDS[g.lang][7:14]),
            chevron=True)
        row(g, s, lst, t(g, "input"), value=choose(g, ["Default", "Celia Keyboard", "Pinyin", "English"]),
            chevron=True)
    return s


@template("ohset_sounds")
def ohset_sounds(g: Gen) -> Screen:
    s = page(g, t(g, "sounds"))
    lst = listing(s)
    for key in ("ringtone", "msg_tone", "notif_tone"):
        row(g, s, lst, t(g, key), value=choose(g, TONES + C.NAMEISH["ringtone"]))
    section(s, lst, t(g, "sound_mode"))
    picked = g.r.randrange(3)
    top = s.y
    for i, key in enumerate(("sound", "vibrate", "silent")):
        s.y = top
        cell = s.add("Flex", "", lst, flags=["clickable"] + (["selected"] if i == picked else []), x=32 + i * 220,
                     w=216, h=180, advance=False)
        s.y += 120
        s.add("Text", t(g, key), cell, x=64 + i * 220, w=150, h=36, advance=False)
    s.y = top + 200
    section(s, lst, t(g, "volume"))
    for key in g.r.sample(["vol_ring", "alarms", "media", "ringer", "notifications"], g.r.randint(2, 4)):
        s.add("Text", t(g, key), lst, x=104, w=500, h=40)
        s.add("Slider", f"{g.r.randint(0, 15)}.000000", lst, flags=["clickable", "scrollable"], h=80)
    if g.r.random() < 0.4:
        row(g, s, lst, t(g, "dnd"), switch=g.r.random() < 0.3)
    return s


@template("ohset_notifications")
def ohset_notifications(g: Gen) -> Screen:
    one = g.r.random() < 0.25
    app = app_name(g)
    s = page(g, app if one else t(g, "notifications"))
    lst = listing(s)
    if one:
        row(g, s, lst, t(g, "allow_notif"), switch=g.r.random() < 0.8)
        for key in g.r.sample(["banners", "sounds", "vibrate", "silent", "advanced", "ringer"], g.r.randint(2, 4)):
            row(g, s, lst, t(g, key), switch=g.r.random() < 0.5)
        return s
    if g.r.random() < 0.5:
        row(g, s, lst, t(g, "dnd"), value=on_off(g), chevron=True)
    section(s, lst, t(g, g.r.choice(["all_apps", "apps", "allow_notif"])))
    for _ in range(g.r.randint(5, 9)):
        state = t(g, g.r.choice(["allowed", "blocked", "banners"])) if g.r.random() < 0.4 else ""
        switch = g.r.random() < 0.7 if g.r.random() < 0.7 else None
        row(g, s, lst, app_name(g), state, icon=True, switch=switch, chevron=switch is None)
    return s


@template("ohset_apps")
def ohset_apps(g: Gen) -> Screen:
    if g.r.random() < 0.25:  # one app's info page
        app = app_name(g)
        s = page(g, t(g, "app_info"))
        s.add("Image", "", x=312, w=96, h=96)
        s.add("Text", app, x=160, w=400, h=44)
        s.add("Text", f"{g.r.randint(0, 5)}.{g.r.randint(0, 9)}.{g.r.randint(0, 20)}", x=160, w=400, h=36)
        lst = listing(s)
        for key in ("storage", "notifications", "permissions", "default_apps", "battery"):
            row(g, s, lst, t(g, key), value=size(g) if key == "storage" else "", chevron=True)
        for i, key in enumerate(g.r.sample(["force", "uninstall", "clear", "cache"], 2)):
            button(s, t(g, key), x=32 + i * 340, w=316, advance=False)
        return s
    s = page(g, t(g, "apps"))
    if g.r.random() < 0.5:
        s.add("Search", "", flags=["clickable", "editable"], hint=t(g, "search"), h=72)
    if g.r.random() < 0.5:
        for i, key in enumerate(("sort_name", "sort_size")):
            button(s, t(g, key), x=32 + i * 340, w=316, h=56, advance=False)
        s.y += 64
    lst = listing(s)
    if g.r.random() < 0.3:
        row(g, s, lst, t(g, "default_apps"), chevron=True)
    for _ in range(g.r.randint(5, 9)):
        if g.r.random() < 0.7:
            row(g, s, lst, app_name(g), size(g), icon=True, merged=g.r.random() < 0.3)
        else:
            row(g, s, lst, app_name(g), value=size(g), icon=True)
    return s


@template("ohset_accounts")
def ohset_accounts(g: Gen) -> Screen:
    s = page(g, t(g, "users"))
    lst = listing(s)
    section(s, lst, t(g, g.r.choice(["user", "users"])))
    row(g, s, lst, text(("NAME", g.name())), t(g, "owner"), icon=True, merged=g.r.random() < 0.3)
    for _ in range(g.r.randint(0, 2)):
        who = text(("NAME", g.name())) if g.r.random() < 0.7 else text(t(g, g.r.choice(["guest", "work", "personal"])))
        row(g, s, lst, who, t(g, "user") if g.r.random() < 0.4 else "", icon=True)
    row(g, s, lst, t(g, g.r.choice(["add_user", "guest"])), chevron=True)
    section(s, lst, t(g, "accounts"))
    for _ in range(g.r.randint(1, 4)):
        label = g.r.choice(["Mail", "Cloud", "Exchange", "IMAP", "CalDAV", "Oniro ID", t(g, "personal"), t(g, "work"),
                            t(g, "contacts")])
        ident = text(("EMAIL", g.email())) if g.r.random() < 0.85 else text(("PHONE", g.phone()))
        if g.r.random() < 0.5:
            row(g, s, lst, ident, label, icon=True, merged=g.r.random() < 0.3)
        else:
            row(g, s, lst, label, ident, icon=True, merged=g.r.random() < 0.3)
    row(g, s, lst, t(g, "add_account"), chevron=True)
    if g.r.random() < 0.6:
        row(g, s, lst, t(g, "auto_sync"), switch=g.r.random() < 0.7)
    return s


@template("ohset_storage")
def ohset_storage(g: Gen) -> Screen:
    s = page(g, t(g, "storage"))
    total = g.r.choice([32, 64, 128, 256])
    used = g.r.randint(3, total - 2)
    s.add("Text", f"{used}.{g.r.randint(0, 9)} GB", h=72)
    s.add("Text", f"{t(g, 'used')} / {total} GB", h=36)
    s.add("Progress", "", h=24)
    lst = listing(s)
    keys = ["apps", "photos", "audio", "documents", "system", "sys_files", "other", "free", "total", "favorites",
            "contacts"]
    for key in g.r.sample(keys, g.r.randint(5, 8)):
        row(g, s, lst, t(g, key), value=size(g), icon=g.r.random() < 0.5)
    if g.r.random() < 0.4:  # largest apps under the categories
        section(s, lst, t(g, "apps"))
        for _ in range(g.r.randint(1, 3)):
            row(g, s, lst, app_name(g), size(g))
    button(s, t(g, "cleanup"))
    return s
