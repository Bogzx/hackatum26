"""Stock Messages family (SMS/MMS) in the Oniro and HarmonyOS styles: conversation list, notification/spam folders,
person and service threads, compose with recipient chips, search, message details, attachments, menus and dialogs,
the app's settings and the new-message banner. EN/DE/PL. Written from general knowledge of phone messaging apps.

The slot's meaning decides the label. The user's own data is labelled: sender and recipient names, phone numbers and
email addresses, firms that write to the user, names, numbers, addresses, amounts, codes, parcel numbers and passwords
in a message, and the times and dates of messages. The interface is not: tabs, folders, menu and dialog words, short
codes and generic sender IDs, day words, SIM and tone names, blocked keywords, links, sizes, counters and the status
bar. The same name generators fill both kinds of slot.

Synthetic data only.
"""

from __future__ import annotations

from gen import Gen, Screen, Text, text
from templates import chrome as C
from templates import template

# ---- words --------------------------------------------------------------------------------------------------------
# One entry per key and language: "|" separates the languages as en|de|pl.
_T = """
messages=Messages|Nachrichten|Wiadomości
messaging=Messaging|SMS/MMS|Komunikator
search=Search messages|Nachrichten durchsuchen|Szukaj wiadomości
new=New message|Neue Nachricht|Nowa wiadomość
notif=Notification messages|Benachrichtigungen|Wiadomości z powiadomieniami
spam=Spam and blocked|Spam und blockiert|Spam i zablokowane
blocked=Blocked|Blockiert|Zablokowane
favorites=Favorites|Favoriten|Ulubione
verification=Verification codes|Bestätigungscodes|Kody weryfikacyjne
all=All|Alle|Wszystkie
unread=Unread|Ungelesen|Nieprzeczytane
personal=Personal|Privat|Prywatne
service=Service|Service|Usługi
contacts=Contacts|Kontakte|Kontakty
promotions=Promotions|Werbung|Oferty
mark_read=Mark all as read|Alle als gelesen markieren|Oznacz wszystko jako przeczytane
draft=Draft|Entwurf|Szkic
you=You|Du|Ty
text_hint=Text message|SMS schreiben|Treść SMS
mms_hint=Multimedia message|MMS schreiben|Treść MMS
send=Send|Senden|Wyślij
call=Call|Anrufen|Zadzwoń
more=More|Mehr|Więcej
delete=Delete|Löschen|Usuń
cancel=Cancel|Abbrechen|Anuluj
ok=OK|OK|OK
copy=Copy|Kopieren|Kopiuj
copy_code=Copy code|Code kopieren|Kopiuj kod
forward=Forward|Weiterleiten|Przekaż
reply=Reply|Antworten|Odpowiedz
select=Select|Auswählen|Zaznacz
select_all=Select all|Alle auswählen|Zaznacz wszystko
selected=selected|ausgewählt|zaznaczono
favorite=Add to favorites|Zu Favoriten|Dodaj do ulubionych
view_details=View details|Details anzeigen|Zobacz szczegóły
block=Block|Blockieren|Zablokuj
report=Report spam|Als Spam melden|Zgłoś spam
add_contact=Add to contacts|Zu Kontakten hinzufügen|Dodaj do kontaktów
new_contact=New contact|Neuer Kontakt|Nowy kontakt
pin=Pin to top|Oben anheften|Przypnij na górze
delete_conv=Delete the conversation with|Unterhaltung löschen mit|Usunąć rozmowę z
block_q=Block messages and calls from|Nachrichten und Anrufe blockieren von|Blokować wiadomości i połączenia od
delete_q=Delete the selected messages?|Ausgewählte Nachrichten löschen?|Usunąć zaznaczone wiadomości?
recipient=Recipient|Empfänger|Odbiorca
to=To|An|Do
from=From|Von|Od
subject=Subject|Betreff|Temat
recent_contacts=Recent contacts|Zuletzt kontaktiert|Ostatnie kontakty
details=Message details|Nachrichtendetails|Szczegóły wiadomości
type=Type|Typ|Typ
sms=Text message|SMS|SMS
mms=Multimedia message|MMS|MMS
sent=Sent|Gesendet|Wysłano
received=Received|Empfangen|Odebrano
delivered=Delivered|Zugestellt|Dostarczono
failed=Not sent. Tap to retry|Nicht gesendet. Zum Wiederholen tippen|Nie wysłano. Dotknij, aby ponowić
sending=Sending|Wird gesendet|Wysyłanie
status=Status|Status|Stan
size=Size|Größe|Rozmiar
priority=Priority|Priorität|Priorytet
normal=Normal|Normal|Zwykły
sim_card=SIM card|SIM-Karte|Karta SIM
camera=Camera|Kamera|Aparat
gallery=Gallery|Galerie|Galeria
audio=Audio|Audio|Dźwięk
file=File|Datei|Plik
location=Location|Standort|Lokalizacja
contact=Contact|Kontakt|Kontakt
slideshow=Slideshow|Diashow|Pokaz slajdów
download=Download|Herunterladen|Pobierz
attachment=Attachment|Anhang|Załącznik
settings=Settings|Einstellungen|Ustawienia
reports=Delivery reports|Zustellberichte|Raporty doręczenia
auto_mms=Auto-download MMS|MMS automatisch laden|Automatycznie pobieraj MMS
my_number=My number|Meine Nummer|Mój numer
msg_tone=Message tone|Nachrichtenton|Dźwięk wiadomości
blocked_numbers=Blocked numbers|Blockierte Nummern|Zablokowane numery
keywords=Blocked keywords|Blockierte Schlüsselwörter|Zablokowane słowa
add=Add|Hinzufügen|Dodaj
smart=Smart message cards|Intelligente Nachrichtenkarten|Inteligentne karty wiadomości
signature=Signature|Signatur|Podpis
advanced=Advanced|Erweitert|Zaawansowane
default=Default|Standard|Domyślne
now=Now|Jetzt|Teraz
"""
T: dict[str, dict[str, str]] = {
    k: dict(zip(("en", "de", "pl"), v.split("|")))
    for k, v in (line.split("=", 1) for line in _T.strip().splitlines())
}

# Day words in a time slot: harmless, unlike a clock time or a date.
DAYS = {
    "en": ["Yesterday", "Mon", "Tue", "Wed", "Thu", "Fri", "Saturday", "Sunday", "Just now"],
    "de": ["Gestern", "Mo", "Di", "Mi", "Do", "Fr", "Samstag", "Sonntag", "Gerade eben"],
    "pl": ["Wczoraj", "Pon.", "Wt.", "Śr.", "Czw.", "Pt.", "Sobota", "Niedziela", "Przed chwilą"],
}
SENDER_IDS = ["INFO", "Verify", "NOTICE", "Service", "Alerts", "SMSInfo", "OTP", "AUTH", "Promo", "System",
              "Carrier", "Voicemail", "CI", "Tester", "Notifications", "Default", "Favorites", "Contacts"]
SHORT_CODES = ["10086", "10010", "10000", "95533", "22655", "80808", "32665", "7726", "4444", "1008611", "72727",
               "89203", "55115", "112233"]
QUICK = {
    "en": ["OK", "Thanks!", "On my way.", "Can't talk now.", "Call you later.", "Yes", "No", "See you soon."],
    "de": ["OK", "Danke!", "Bin unterwegs.", "Kann gerade nicht.", "Ich rufe später an.", "Ja", "Nein", "Bis gleich."],
    "pl": ["OK", "Dzięki!", "Już jadę.", "Nie mogę rozmawiać.", "Oddzwonię.", "Tak", "Nie", "Do zobaczenia."],
}
KEYWORDS = {
    "en": ["lottery", "winner", "loan", "casino", "free", "prize", "discount", "crypto", "offer", "bonus"],
    "de": ["Lotterie", "Gewinn", "Kredit", "Casino", "gratis", "Rabatt", "Krypto", "Angebot", "Bonus"],
    "pl": ["loteria", "wygrana", "pożyczka", "kasyno", "gratis", "rabat", "krypto", "oferta", "bonus"],
}
# Message texts. Each {slot} is filled by `fill`; only the slots in LABELLED get a label.
PERSON_SMS = {
    "en": ["Hi {given}, are we still on for {time}?", "{given} asked me to send you this number: {phone}",
           "I'm outside {addr}.", "Can you transfer {amount} today? Thanks", "It's {name}, this is my new number.",
           "The door code is {pin}.", "Dinner on {date} at {time}?", "Tell {name} I said hello.",
           "My new address is {addr}.", "Mail it to {email} please.", "Running late, sorry.", "See you tomorrow!",
           "Call me when you're free.", "Did you get the parcel?", "The wifi password is {password}",
           "Happy birthday, {given}!", "Ok, sounds good.", "Can't talk right now."],
    "de": ["Hallo {given}, bleibt es bei {time}?", "{given} sagt, die Nummer ist {phone}", "Ich stehe vor {addr}.",
           "Kannst du heute {amount} überweisen? Danke", "Hier ist {name}, das ist meine neue Nummer.",
           "Der Türcode ist {pin}.", "Abendessen am {date} um {time}?", "Grüß {name} von mir.",
           "Meine neue Adresse: {addr}.", "Schick es bitte an {email}.", "Bin spät dran, sorry.", "Bis morgen!",
           "Ruf an, wenn du Zeit hast.", "Ist das Paket angekommen?", "Das WLAN-Passwort ist {password}",
           "Alles Gute, {given}!", "Ok, passt.", "Kann gerade nicht reden."],
    "pl": ["Cześć {given}, widzimy się o {time}?", "{given} podaje numer: {phone}", "Stoję pod {addr}.",
           "Przelejesz dziś {amount}? Dzięki", "Tu {name}, to mój nowy numer.", "Kod do drzwi to {pin}.",
           "Kolacja {date} o {time}?", "Pozdrów ode mnie: {name}.", "Mój nowy adres: {addr}.",
           "Wyślij na {email}.", "Spóźnię się, przepraszam.", "Do jutra!", "Zadzwoń, jak będziesz wolny.",
           "Paczka dotarła?", "Hasło do WiFi to {password}", "Wszystkiego najlepszego, {given}!", "Ok, pasuje.",
           "Nie mogę teraz rozmawiać."],
}
OTP_SMS = {
    "en": ["Your {org} verification code is {code}. Do not share it.",
           ("{code} is your login code. It expires in {n} minutes."),
           "[{org}] Code: {code}. We will never ask you for it.",
           "Use {code} to confirm your payment of {amount} at {org}.", "Your one-time password is {pin}."],
    "de": ["Dein {org} Bestätigungscode lautet {code}. Gib ihn nicht weiter.",
           ("{code} ist dein Anmeldecode. Er ist {n} Minuten gültig."),
           "[{org}] Code: {code}. Wir fragen nie danach.",
           "Bestätige die Zahlung über {amount} bei {org} mit {code}.", "Dein Einmalpasswort ist {pin}."],
    "pl": ["Twój kod weryfikacyjny {org} to {code}. Nie udostępniaj go.", "{code} to kod logowania. Ważny {n} minut.",
           "[{org}] Kod: {code}. Nigdy o niego nie prosimy.", "Potwierdź płatność {amount} w {org} kodem {code}.",
           "Twoje hasło jednorazowe to {pin}."],
}
DELIVERY_SMS = {
    "en": ["{org}: parcel {code} will arrive on {date}. Track it at {url}",
           "Hello {name}, your delivery is at the locker, {addr}. Pickup code {pin}.",
           "Your driver {given} is nearby. Call {phone}.", "{org}: we missed you at {addr}.",
           "Parcel {code} was delivered. Thank you for choosing {org}."],
    "de": ["{org}: Sendung {code} kommt am {date}. Verfolgen: {url}",
           "Hallo {name}, dein Paket liegt in der Station {addr}. Abholcode {pin}.",
           "Dein Fahrer {given} ist in der Nähe. Tel. {phone}.", "{org}: Wir haben dich unter {addr} verpasst.",
           "Sendung {code} wurde zugestellt. Danke, dass du {org} nutzt."],
    "pl": ["{org}: paczka {code} dotrze {date}. Śledź: {url}",
           "Cześć {name}, paczka czeka w automacie, {addr}. Kod odbioru {pin}.",
           "Kurier {given} jest w pobliżu. Tel. {phone}.", "{org}: nie zastaliśmy Cię pod {addr}.",
           "Paczka {code} została doręczona. Dziękujemy, {org}."],
}
FIRM_SMS = {
    "en": ["{org}: your appointment is on {date} at {time}.", "Your bill of {amount} is due on {date}.",
           "Dear {name}, your contract with {org} has been renewed.", "You have used {n}% of your data plan.",
           "Weekend sale: {n}% off everything. Reply STOP to opt out.", "Your balance is {amount}.",
           "{org}: new sign-in to your account. Not you? Visit {url}", "Your voicemail has {n} new messages."],
    "de": ["{org}: Dein Termin ist am {date} um {time}.", "Deine Rechnung über {amount} ist am {date} fällig.",
           "Hallo {name}, dein Vertrag mit {org} wurde verlängert.", "Du hast {n}% deines Datenvolumens verbraucht.",
           "Wochenendaktion: {n}% auf alles. Abmelden mit STOP.", "Dein Guthaben beträgt {amount}.",
           "{org}: Neue Anmeldung in deinem Konto. Warst du das nicht? {url}", "Du hast {n} neue Sprachnachrichten."],
    "pl": ["{org}: wizyta {date} o {time}.", "Rachunek {amount} płatny do {date}.",
           "Szanowny kliencie {name}, umowa z {org} została przedłużona.", "Wykorzystano {n}% pakietu danych.",
           "Weekendowa promocja: -{n}% na wszystko. Rezygnacja: STOP.", "Stan konta: {amount}.",
           "{org}: nowe logowanie na konto. To nie Ty? {url}", "Masz {n} nowe wiadomości głosowe."],
}
URLS = ["https://track.example.com/p", "example.org/help", "https://example.net/account", "t.example.com/x7"]
FILE_NAMES = ["IMG_{n}.jpg", "VID_{n}.mp4", "recording_{n}.m4a", "Screenshot_{n}.png", "invoice.pdf", "menu.pdf",
              "ticket.pdf", "location.vcf"]


# ---- helpers ------------------------------------------------------------------------------------------------------
def t(g: Gen, key: str) -> str:
    return T[key][g.lang]


def choose(g: Gen, options: list[str]) -> str:
    """One harmless string; never a blocked value or (training files) a held-out word. "{n}" gets a number."""
    for _ in range(50):
        s = g.r.choice(options).replace("{n}", str(g.r.randint(100, 9999)))
        if C.usable(g, s):
            return s
    raise RuntimeError("no usable string in 50 tries")


class Cast:
    """The names and firms one screen has labelled, so a harmless slot can repeat one of them."""

    def __init__(self, g: Gen) -> None:
        self.g = g
        self.seen: list[str] = []

    def name(self) -> str:
        v = self.g.name() if self.g.r.random() < 0.75 else self.g.given()
        self.seen.append(v)
        return v

    def org(self) -> str:
        v = self.g.org()
        self.seen.append(v)
        return v

    def harmless(self) -> str:
        """A SIM, tone, theme or keyword slot: a string of this screen, one built like it, or an interface word."""
        k = self.g.r.random()
        if self.seen and k < 0.4:
            return self.g.r.choice(self.seen)
        if k < 0.65:
            return self.g.decoy()
        return C.nameish(self.g)[1]


def fill(g: Gen, c: Cast, pattern: str) -> Text:
    """The pattern with its slots filled; personal slots are labelled, links and plain numbers are not."""
    slots = {
        "name": lambda: ("NAME", c.name()),
        "given": lambda: ("NAME", g.given()),
        "org": lambda: ("ORG", c.org()),
        "phone": lambda: ("PHONE", g.phone()),
        "email": lambda: ("EMAIL", g.email()),
        "addr": lambda: ("ADDRESS", g.address()),
        "amount": lambda: ("AMOUNT", g.amount()),
        "date": lambda: ("DATE", g.date()),
        "time": lambda: ("DATE", g.time()),
        "code": lambda: ("ID", g.code()),
        "pin": lambda: ("SECRET", str(g.r.randint(1000, 999999))),
        "password": lambda: ("SECRET", g.f().password(length=g.r.randint(8, 12), special_chars=False)),
        "url": lambda: g.r.choice(URLS),
        "n": lambda: str(g.r.randint(2, 90)),
    }
    out = Text()
    rest = pattern
    while "{" in rest:
        head, _, tail = rest.partition("{")
        key, _, rest = tail.partition("}")
        out.add(head)
        piece = slots[key]()
        if isinstance(piece, tuple):
            out.add(piece[1], piece[0])
        else:
            out.add(piece)
    out.add(rest)
    return out


def sms(g: Gen, c: Cast, pool: dict[str, list[str]]) -> Text:
    return fill(g, c, g.r.choice(pool[g.lang]))


def person_message(g: Gen, c: Cast) -> Text:
    return sms(g, c, PERSON_SMS) if g.r.random() < 0.75 else g.message()


def service_message(g: Gen, c: Cast) -> Text:
    return sms(g, c, g.r.choice([OTP_SMS, DELIVERY_SMS, FIRM_SMS]))


def snippet(g: Gen, m: Text) -> Text:
    """A list row's preview: cut with an ellipsis, never inside a value."""
    if len(m.s) <= 38 or g.r.random() < 0.4:
        return m
    cut = 38
    for a, b, _ in m.spans:
        if a < cut < b:
            cut = a
    out = Text()
    out.s = m.s[:cut].rstrip() + "…"
    out.spans = [(a, b, ty) for a, b, ty in m.spans if b <= cut]
    return out


def prefixed(prefix: str, m: Text) -> Text:
    out = text(prefix + m.s)
    out.spans = [(a + len(prefix), b + len(prefix), ty) for a, b, ty in m.spans]
    return out


def person_sender(g: Gen, c: Cast) -> Text:
    k = g.r.random()
    if k < 0.58:
        return text(("NAME", c.name()))
    if k < 0.88:
        return text(("PHONE", g.phone()))
    return text(g.rel())


def service_sender(g: Gen, c: Cast) -> Text:
    k = g.r.random()
    if k < 0.4:
        return text(("ORG", c.org()))
    if k < 0.75:
        return text(choose(g, SHORT_CODES))
    return text(choose(g, SENDER_IDS))


def stamp(g: Gen) -> Text:
    k = g.r.random()
    if k < 0.45:
        return text(("DATE", g.time()))
    if k < 0.65:
        return text(("DATE", g.date()))
    return text(g.r.choice(DAYS[g.lang]))


def status_bar(g: Gen, s: Screen) -> None:
    if g.r.random() < 0.3:
        return
    y, s.y = s.y, 16
    hh, mm = f"{g.r.randint(0, 23):02d}", f"{g.r.randint(0, 59):02d}"
    clock = s.add("Flex", f"{hh}, :, {mm}", x=32, w=84, h=48, advance=False)
    for i, piece in enumerate((hh, ":", mm)):
        s.add("Text", piece, clock, x=34 + i * 28, w=26, h=36, advance=False)
    s.add("Text", str(g.r.randint(5, 100)), x=612, w=58, h=36, advance=False)
    s.y = y


def screen(g: Gen) -> Screen:
    s = Screen(g.r.choice(["com.ohos.mms", "com.ohos.mms", "com.huawei.hmos.messaging"]))
    status_bar(g, s)
    return s


def title_bar(g: Gen, s: Screen, title: Text | str, sub: Text | str = "", back: bool = True,
              actions: tuple[str, ...] = ()) -> None:
    """The stock title bar: back button, title (the HarmonyOS style adds a line below), icon or text actions."""
    bar = s.add("NavDestination" if g.r.random() < 0.4 else "TitleBar", "", h=112, x=0, w=720, advance=False)
    if back:
        s.add(g.r.choice(["BackButton", "Button"]), "", bar, flags=["clickable"], x=24, w=80, h=80, advance=False)
    x = 120 if back else 48
    s.add("Text", title, bar, x=x, w=360, h=48, advance=False)
    if sub:
        s.y += 52
        s.add("Text", sub, bar, x=x, w=360, h=32, advance=False)
        s.y -= 52
    for i, label in enumerate(actions):
        b = s.add("Button", "", bar, flags=["clickable"], x=600 - i * 96, w=80, h=80, advance=False)
        if g.r.random() < 0.5:
            s.add("Text", label, b, x=600 - i * 96, w=80, h=32, advance=False)
        else:
            s.add("SymbolGlyph", "", b, x=616 - i * 96, w=48, h=48, advance=False)
    s.y += 128


def listing(s: Screen) -> int:
    return s.add("List", "", flags=["scrollable"], h=0, advance=False)


def bar(g: Gen, s: Screen, labels: list[str], parent: int = 0, h: int = 72) -> None:
    """Equal-width buttons side by side (tabs, a toolbar, quick replies)."""
    w = 656 // len(labels)
    for i, label in enumerate(labels):
        s.add(g.r.choice(["Button", "Column", "Text"]), label, parent, flags=["clickable"], x=32 + i * w, w=w - 8,
              h=h, advance=False)
    s.y += h + 8


def conversation(g: Gen, s: Screen, parent: int, who: Text, preview: Text, when: Text, checkbox: bool = False) -> None:
    row = s.row(parent, h=128, role=g.r.choice(["ListItem", "Row", "Column", "Flex"]))
    if g.r.random() < 0.6:
        spans = [typ for _, _, typ in who.spans]
        if "NAME" in spans and g.r.random() < 0.5:
            s.add("Text", g.initials(who.s), row, x=32, w=80, h=80, advance=False)
        else:
            s.add("Image", "", row, x=32, w=80, h=80, advance=False)
    top = s.y
    s.add("Text", who, row, x=132, w=380, h=44, advance=False)
    s.add("Text", when, row, x=540, w=148, h=32, advance=False)
    s.y += 56
    s.add("Text", preview, row, x=132, w=470, h=36, advance=False)
    if checkbox:
        s.add("Checkbox", "", row, flags=["clickable", "checkable"], x=632, w=56, h=56, advance=False)
    elif g.r.random() < 0.2:
        s.add("Text", str(g.r.randint(1, 12)), row, x=640, w=48, h=32, advance=False)
    s.y = top
    s.end_row(128)


def bubble(g: Gen, s: Screen, parent: int, body: Text, mine: bool) -> None:
    x = 176 if mine else 32
    s.add("Text", body, parent, flags=["longClickable"] if g.r.random() < 0.5 else [], x=x, w=512,
          h=44 + 36 * (len(body.s) // 32))


def day_line(g: Gen, s: Screen, parent: int) -> None:
    k = g.r.random()
    if k < 0.35:
        line = text(g.r.choice(DAYS[g.lang]), " ", ("DATE", g.time()))
    elif k < 0.7:
        line = text(("DATE", g.date()), " ", ("DATE", g.time()))
    else:
        line = text(("DATE", g.time()))
    s.add("Text", line, parent, x=200, w=320, h=32)


def composer(g: Gen, s: Screen, typed: Text | str = "", mms: bool = False) -> None:
    s.y = max(s.y, 1280)
    s.add("Button", "", flags=["clickable"], x=16, w=64, h=64, advance=False)
    s.add(g.r.choice(["TextArea", "TextInput"]), typed, flags=["clickable", "editable"],
          hint=t(g, "mms_hint" if mms else "text_hint"), x=96, w=464, h=72, advance=False)
    if g.r.random() < 0.5:
        s.add("Button", g.r.choice(["SIM 1", "SIM 2", "1", "2"]), flags=["clickable"], x=568, w=56, h=56,
              advance=False)
    s.add("Button", t(g, "send") if g.r.random() < 0.6 else "", flags=["clickable"], x=632, w=72, h=64)


def dialog(s: Screen) -> int:
    s.y = max(s.y, 840)
    return s.add("Dialog", "", h=0, advance=False)


# ---- templates ----------------------------------------------------------------------------------------------------
@template("ohmsg_list")
def ohmsg_list(g: Gen) -> Screen:
    s = screen(g)
    c = Cast(g)
    if g.r.random() < 0.2:  # selection mode
        n = g.r.randint(1, 4)
        title_bar(g, s, f"{n} {t(g, 'selected')}", actions=(t(g, "select_all"),))
        selecting = True
    else:
        title_bar(g, s, t(g, g.r.choice(["messages", "messages", "messaging"])), back=False,
                  actions=(t(g, "more"), t(g, "settings"))[: g.r.randint(0, 2)])
        selecting = False
    if g.r.random() < 0.6:
        s.add("Search", "", flags=["clickable", "editable"], hint=t(g, "search"), h=72)
    if g.r.random() < 0.3:
        keys = g.r.sample(["all", "unread", "personal", "service", "contacts", "favorites"], g.r.randint(2, 4))
        bar(g, s, [t(g, k) for k in keys], h=56)
    lst = listing(s)
    if not selecting:
        for key in g.r.sample(["notif", "spam", "verification", "favorites"], g.r.choice([0, 0, 1, 2])):
            conversation(g, s, lst, text(t(g, key)), snippet(g, service_message(g, c)), stamp(g))
    for _ in range(g.r.randint(3, 7)):
        if g.r.random() < 0.65:
            who, body = person_sender(g, c), person_message(g, c)
            k = g.r.random()
            if k < 0.12:
                body = prefixed(f"[{t(g, 'draft')}] ", body)
            elif k < 0.3:
                body = prefixed(f"{t(g, 'you')}: ", body)
        else:
            who, body = service_sender(g, c), service_message(g, c)
        conversation(g, s, lst, who, snippet(g, body), stamp(g), checkbox=selecting)
    if selecting:
        bar(g, s, [t(g, k) for k in g.r.sample(["delete", "mark_read", "pin", "block", "select_all"], 3)])
    else:
        s.add("Button", t(g, "new") if g.r.random() < 0.5 else "", flags=["clickable"], x=520, w=168, h=96)
    return s


@template("ohmsg_folder")
def ohmsg_folder(g: Gen) -> Screen:
    s = screen(g)
    c = Cast(g)
    kind = g.r.choice(["notif", "notif", "spam", "verification", "blocked", "favorites"])
    title_bar(g, s, t(g, kind), actions=(t(g, "more"),) if g.r.random() < 0.5 else ())
    if g.r.random() < 0.4:
        keys = g.r.sample(["all", "verification", "service", "promotions", "unread"], g.r.randint(2, 4))
        bar(g, s, [t(g, k) for k in keys], h=56)
    lst = listing(s)
    for _ in range(g.r.randint(3, 7)):
        who = service_sender(g, c) if g.r.random() < 0.85 else text(("PHONE", g.phone()))
        conversation(g, s, lst, who, snippet(g, service_message(g, c)), stamp(g))
    if g.r.random() < 0.4:
        s.add("Button", t(g, g.r.choice(["mark_read", "delete", "settings"])), flags=["clickable"], x=200, w=320)
    return s


@template("ohmsg_thread")
def ohmsg_thread(g: Gen) -> Screen:
    s = screen(g)
    c = Cast(g)
    who = person_sender(g, c)
    sub: Text | str = ""
    if who.spans and who.spans[0][2] == "NAME" and g.r.random() < 0.5:
        sub = text(("PHONE", g.phone()))
    title_bar(g, s, who, sub, actions=(t(g, "call"), t(g, "more"))[: g.r.randint(1, 2)])
    lst = listing(s)
    for i in range(g.r.randint(2, 6)):
        if i == 0 or g.r.random() < 0.3:
            day_line(g, s, lst)
        mine = g.r.random() < 0.45
        bubble(g, s, lst, person_message(g, c), mine)
        if mine and g.r.random() < 0.25:
            s.add("Text", t(g, g.r.choice(["delivered", "sent", "failed", "sending"])), lst, x=420, w=268, h=28)
    if g.r.random() < 0.3:
        bar(g, s, g.r.sample(QUICK[g.lang], 3), h=56)
    composer(g, s, person_message(g, c) if g.r.random() < 0.25 else "")
    return s


@template("ohmsg_service_thread")
def ohmsg_service_thread(g: Gen) -> Screen:
    s = screen(g)
    c = Cast(g)
    who = service_sender(g, c) if g.r.random() < 0.9 else text(("PHONE", g.phone()))
    title_bar(g, s, who, actions=(t(g, "more"),) if g.r.random() < 0.6 else ())
    lst = listing(s)
    for _ in range(g.r.randint(2, 5)):
        day_line(g, s, lst)
        body = service_message(g, c)
        bubble(g, s, lst, body, False)
        if any(ty in ("ID", "SECRET") for _, _, ty in body.spans) and g.r.random() < 0.5:
            s.add("Button", t(g, "copy_code"), lst, flags=["clickable"], x=32, w=260, h=56)
        if g.r.random() < 0.2:
            s.add("Text", g.r.choice(["SIM 1", "SIM 2"]), lst, x=32, w=120, h=28)
    if g.r.random() < 0.4:
        bar(g, s, [t(g, k) for k in g.r.sample(["block", "report", "add_contact", "delete", "call"], 3)])
    else:
        composer(g, s)
    return s


@template("ohmsg_compose")
def ohmsg_compose(g: Gen) -> Screen:
    s = screen(g)
    c = Cast(g)
    title_bar(g, s, t(g, "new"))
    s.add("Text", t(g, g.r.choice(["to", "recipient"])), x=32, w=140, h=48, advance=False)
    chips = g.r.choice([0, 0, 1, 2, 3])
    for i in range(chips):
        label = text(("NAME", c.name())) if g.r.random() < 0.65 else text(("PHONE", g.phone()))
        s.add("Button", label, flags=["clickable"], x=180 + (i % 2) * 256, w=248, h=56,
              advance=(i % 2 == 1 or i == chips - 1))
    typed = g.r.random()
    entry = (text() if typed < 0.45 else text(("PHONE", g.phone())) if typed < 0.65
             else text(("NAME", g.given())) if typed < 0.9 else text(("EMAIL", g.email())))
    s.add("TextInput", entry, flags=["clickable", "editable", "focused"], hint=t(g, "recipient"), x=180, w=420, h=64,
          advance=False)
    s.add("Button", "+" if g.r.random() < 0.5 else "", flags=["clickable"], x=616, w=72, h=64)
    if g.r.random() < 0.2:
        s.add("TextInput", "", flags=["clickable", "editable"], hint=t(g, "subject"), h=64)
    if g.r.random() < 0.7:
        lst = listing(s)
        s.add("Text", t(g, g.r.choice(["recent_contacts", "contacts", "favorites"])), lst, x=48, w=500, h=32)
        for _ in range(g.r.randint(1, 5)):
            row = s.row(lst, h=112)
            name = c.name()
            if g.r.random() < 0.5:
                s.add("Text", g.initials(name), row, x=32, w=80, h=80, advance=False)
            top = s.y
            s.add("Text", text(("NAME", name)), row, x=132, w=480, h=40, advance=False)
            s.y += 48
            s.add("Text", text(("PHONE", g.phone())), row, x=132, w=480, h=32, advance=False)
            s.y = top
            s.end_row(112)
    body = person_message(g, c) if g.r.random() < 0.4 else text()
    if body.s and g.r.random() < 0.5:
        s.add("Text", f"{len(body.s)}/160", x=560, w=128, h=28)
    composer(g, s, body)
    return s


@template("ohmsg_search")
def ohmsg_search(g: Gen) -> Screen:
    s = screen(g)
    c = Cast(g)
    kind = g.r.random()
    if kind < 0.5:
        query = text(("NAME", g.given()))
    elif kind < 0.65:
        query = text(("PHONE", g.phone()))
    else:
        query = text(t(g, g.r.choice(["verification", "location", "sms", "favorites", "contacts"])))
    s.add("BackButton", "", flags=["clickable"], x=16, w=72, h=72, advance=False)
    s.add("Search", query, flags=["clickable", "editable", "focused"], hint=t(g, "search"), x=96, w=592, h=72)
    lst = listing(s)
    if g.r.random() < 0.7:
        s.add("Text", t(g, "contacts"), lst, x=48, w=500, h=32)
        for _ in range(g.r.randint(1, 3)):
            conversation(g, s, lst, text(("NAME", c.name())), text(("PHONE", g.phone())), text())
    s.add("Text", f"{t(g, 'messages')} ({g.r.randint(1, 24)})", lst, x=48, w=500, h=32)
    for _ in range(g.r.randint(1, 5)):
        if g.r.random() < 0.6:
            conversation(g, s, lst, person_sender(g, c), snippet(g, person_message(g, c)), stamp(g))
        else:
            conversation(g, s, lst, service_sender(g, c), snippet(g, service_message(g, c)), stamp(g))
    return s


@template("ohmsg_details")
def ohmsg_details(g: Gen) -> Screen:
    s = screen(g)
    c = Cast(g)
    incoming = g.r.random() < 0.6
    other = text(("PHONE", g.phone()))
    if g.r.random() < 0.4:
        other = text(("NAME", c.name()), " <", ("PHONE", g.phone()), ">")
    elif g.r.random() < 0.2:
        other = text(choose(g, SHORT_CODES))
    mms = g.r.random() < 0.3
    facts: list[tuple[str, Text]] = [
        ("type", text(t(g, "mms" if mms else "sms"))),
        ("from" if incoming else "to", other),
        ("received" if incoming else "sent", text(("DATE", g.date()), " ", ("DATE", g.time()))),
    ]
    if incoming and g.r.random() < 0.6:
        facts.append(("sent", text(("DATE", g.date()), " ", ("DATE", g.time()))))
    if not incoming:
        facts.append(("status", text(t(g, g.r.choice(["delivered", "sent", "sending"])))))
    if mms:
        facts.append(("size", text(f"{g.r.randint(3, 900)} KB")))
        facts.append(("subject", text(g.r.choice(QUICK[g.lang]))))
    if g.r.random() < 0.5:
        facts.append(("sim_card", text(g.r.choice(["SIM 1", "SIM 2", c.harmless()]))))
    if g.r.random() < 0.3:
        facts.append(("priority", text(t(g, "normal"))))
    if g.r.random() < 0.55:
        box = dialog(s)
        s.add("Text", t(g, "details"), box, h=56)
        for key, val in facts:
            if g.r.random() < 0.5:
                s.add("Text", prefixed(t(g, key) + ": ", val), box, h=44)
            else:
                s.add("Text", t(g, key), box, x=48, w=200, h=40, advance=False)
                s.add("Text", val, box, x=260, w=428, h=40)
        s.add("Button", t(g, "ok"), box, flags=["clickable"], x=200, w=320)
    else:
        title_bar(g, s, t(g, "details"))
        lst = listing(s)
        for key, val in facts:
            row = s.row(lst, flags=(), h=112)
            top = s.y
            s.add("Text", t(g, key), row, x=48, w=500, h=32, advance=False)
            s.y += 44
            s.add("Text", val, row, x=48, w=600, h=40, advance=False)
            s.y = top
            s.end_row(112)
    return s


@template("ohmsg_attachment")
def ohmsg_attachment(g: Gen) -> Screen:
    s = screen(g)
    c = Cast(g)
    title_bar(g, s, person_sender(g, c), actions=(t(g, "more"),))
    lst = listing(s)
    day_line(g, s, lst)
    for kind in g.r.sample(["file", "contact", "location", "photo", "pending"], g.r.randint(1, 3)):
        mine = g.r.random() < 0.4
        x = 176 if mine else 32
        box = s.add("Column", "", lst, flags=["clickable"], x=x, w=512, h=0, advance=False)
        if kind == "file":
            stem = g.r.random()
            if stem < 0.35:
                fname = text(("NAME", g.surname()), g.r.choice(["_CV.pdf", "_invoice.pdf", ".vcf", "_scan.jpg"]))
            else:
                fname = text(choose(g, FILE_NAMES))
            s.add("Text", fname, box, x=x + 16, w=480, h=44)
            s.add("Text", f"{g.r.randint(2, 999)} KB", box, x=x + 16, w=200, h=32)
        elif kind == "contact":
            s.add("Image", "", box, x=x + 16, w=64, h=64, advance=False)
            s.add("Text", text(("NAME", c.name())), box, x=x + 96, w=400, h=40)
            s.add("Text", text(("PHONE", g.phone())), box, x=x + 96, w=400, h=32)
        elif kind == "location":
            s.add("Image", "", box, x=x + 16, w=480, h=200)
            s.add("Text", t(g, "location"), box, x=x + 16, w=480, h=32)
            s.add("Text", text(("ADDRESS", g.address())), box, x=x + 16, w=480, h=44)
        elif kind == "photo":
            s.add("Image", "", box, x=x + 16, w=360, h=260)
            if g.r.random() < 0.6:
                s.add("Text", person_message(g, c), box, x=x + 16, w=480, h=44)
        else:
            s.add("Text", f"MMS, {g.r.randint(20, 600)} KB", box, x=x + 16, w=480, h=40)
            s.add("Button", t(g, "download"), box, flags=["clickable"], x=x + 16, w=220, h=56)
    if g.r.random() < 0.6:  # the attach panel
        composer(g, s, mms=True)
        panel = s.add("Grid", "", h=0, advance=False)
        keys = g.r.sample(["camera", "gallery", "audio", "file", "location", "contact", "slideshow", "subject"],
                          g.r.randint(4, 8))
        for i, key in enumerate(keys):
            s.add("Button", t(g, key), panel, flags=["clickable"], x=32 + (i % 4) * 166, w=158, h=96,
                  advance=(i % 4 == 3 or i == len(keys) - 1))
    else:
        s.add("Text", g.r.choice(["IMG_0042.jpg", t(g, "attachment")]), x=96, w=400, h=40)
        composer(g, s, mms=True)
    return s


@template("ohmsg_menu")
def ohmsg_menu(g: Gen) -> Screen:
    s = screen(g)
    c = Cast(g)
    who = person_sender(g, c)
    title_bar(g, s, who if g.r.random() < 0.5 else text(t(g, "messages")), back=g.r.random() < 0.5)
    lst = listing(s)
    for _ in range(g.r.randint(2, 4)):
        conversation(g, s, lst, person_sender(g, c), snippet(g, person_message(g, c)), stamp(g))
    kind = g.r.random()
    box = dialog(s)
    if kind < 0.4:  # long-press menu
        if g.r.random() < 0.4:
            s.add("Text", who, box, h=48)
        keys = ["copy", "forward", "delete", "reply", "select", "favorite", "view_details", "block", "add_contact",
                "pin", "report", "call", "new_contact"]
        for key in g.r.sample(keys, g.r.randint(3, 7)):
            s.add("MenuItem", t(g, key), box, flags=["clickable"], h=64)
        return s
    if kind < 0.6:
        s.add("Text", prefixed(t(g, "delete_conv") + " ", text(*who_parts(who), "?")), box, h=88)
        confirm = "delete"
    elif kind < 0.8:
        s.add("Text", prefixed(t(g, "block_q") + " ", text(*who_parts(who), "?")), box, h=88)
        if g.r.random() < 0.6:
            s.add("Text", t(g, "report"), box, x=48, w=520, h=48, advance=False)
            s.add("Checkbox", "", box, flags=["clickable", "checkable"], x=620, w=56, h=56)
        confirm = "block"
    else:
        s.add("Text", t(g, "delete_q"), box, h=56)
        confirm = "delete"
    s.add("Button", t(g, "cancel"), box, flags=["clickable"], w=300, advance=False)
    s.add("Button", t(g, confirm), box, flags=["clickable"], x=380, w=300)
    return s


def who_parts(who: Text) -> list[str | tuple[str, str]]:
    """A sender as `text` pieces, so it keeps its label inside a longer sentence."""
    if not who.spans:
        return [who.s]
    return [(who.spans[0][2], who.s)]


@template("ohmsg_settings")
def ohmsg_settings(g: Gen) -> Screen:
    s = screen(g)
    c = Cast(g)
    blocking = g.r.random() < 0.35
    title_bar(g, s, t(g, "spam" if blocking else "settings"))
    lst = listing(s)

    def row(title: Text | str, value: Text | str = "", switch: bool = False) -> None:
        r = s.row(lst, h=96)
        s.add("Text", title, r, x=48, w=400, h=44, advance=False)
        if value:
            s.add("Text", value, r, x=452, w=200, h=40, advance=False)
        if switch:
            s.add("Toggle", "", r, flags=["clickable", "checkable"] + (["checked"] if g.r.random() < 0.5 else []),
                  x=592, w=72, h=40, advance=False)
        elif g.r.random() < 0.4:
            s.add("SymbolGlyph", "", r, x=648, w=32, h=40, advance=False)
        s.end_row(96)

    if blocking:
        s.add("Text", t(g, "blocked_numbers"), lst, x=48, w=500, h=32)
        for _ in range(g.r.randint(1, 4)):
            k = g.r.random()
            number = text(("PHONE", g.phone()))
            row(number if k < 0.7 else text(("NAME", c.name())), number if k >= 0.7 else "")
        s.add("Text", t(g, "keywords"), lst, x=48, w=500, h=32)
        for _ in range(g.r.randint(1, 4)):
            word = choose(g, KEYWORDS[g.lang]) if g.r.random() < 0.65 else c.harmless()
            row(word, t(g, "delete") if g.r.random() < 0.4 else "")
        s.add("Button", t(g, "add"), flags=["clickable"], x=200, w=320)
        return s
    row(t(g, "reports"), switch=True)
    row(t(g, "auto_mms"), switch=True)
    if g.r.random() < 0.7:
        row(t(g, "my_number"), text(("PHONE", g.phone())))
    row(t(g, "msg_tone"), c.harmless() if g.r.random() < 0.6 else t(g, "default"))
    if g.r.random() < 0.5:
        row("SIM 1", c.harmless())
    if g.r.random() < 0.4:
        row(t(g, "signature"), text(("NAME", c.name())))
    for key in g.r.sample(["smart", "blocked_numbers", "keywords", "notif", "advanced"], g.r.randint(1, 4)):
        row(t(g, key), switch=key == "smart")
    return s


@template("ohmsg_banner")
def ohmsg_banner(g: Gen) -> Screen:
    s = Screen("com.ohos.systemui")
    status_bar(g, s)
    s.y = 80
    c = Cast(g)
    for _ in range(g.r.choice([1, 1, 2, 3])):
        box = s.add("Column", "", flags=["clickable"], h=0, advance=False)
        s.add("Text", t(g, g.r.choice(["messages", "messaging"])), box, w=360, h=32, advance=False)
        s.add("Text", text(t(g, "now")) if g.r.random() < 0.4 else text(("DATE", g.time())), box, x=540, w=148, h=32)
        service = g.r.random() < 0.55
        s.add("Text", service_sender(g, c) if service else person_sender(g, c), box, h=44)
        body = service_message(g, c) if service else person_message(g, c)
        s.add("Text", body, box, h=44 + 36 * (len(body.s) // 36))
        code = any(ty in ("ID", "SECRET") for _, _, ty in body.spans)
        keys = ["copy_code", "mark_read"] if code and service else ["reply", "mark_read", "delete", "call"]
        bar(g, s, [t(g, k) for k in g.r.sample(keys, 2)], box, h=56)
        s.y += 24
    if g.r.random() < 0.3:
        s.add("TextInput", "", flags=["clickable", "editable"], hint=t(g, "text_hint"), w=480, h=72, advance=False)
        s.add("Button", t(g, "send"), flags=["clickable"], x=560, w=128, h=72)
    return s
