"""Shop family: shopping, grocery and food-delivery screens (browse, catalogue, product, cart, checkout, orders,
tracking, receipt, addresses, dialogs), EN/DE/PL.

The slot's meaning decides the label. The user's own data is labelled: recipient, address, contact, order and card
numbers, courier, cashier, reviewer, and the merchants of the user's own orders and receipts. The public catalogue is
not: shops, restaurants, brands and products on offer, categories, status words and buttons, even when they are built
like a name or a firm. The same generators fill both kinds of slot, so one string occurs on either side.

Synthetic data only.
"""

from __future__ import annotations

import lexicon as L
from gen import Gen, Screen, Text, text
from templates import template

WORDS: dict[str, dict[str, list[str]]] = {
    "en": {
        "categories": ["Groceries", "Pizza", "Sushi", "Burgers", "Bakery", "Drinks", "Pharmacy", "Electronics",
                       "Fashion", "Home & Garden", "Toys", "Beauty", "Pet supplies", "Frozen", "Dairy", "Fruit",
                       "Vegetables", "Snacks", "Breakfast", "Vegan", "Deals", "Books", "Sports", "Flowers"],
        "sections": ["Popular near you", "Order again", "New on the app", "Top rated", "Today's offers", "For you",
                     "Recently viewed", "Bestsellers", "Fresh picks", "Free delivery"],
        "badges": ["Popular", "New", "Sale", "Bestseller", "Free delivery", "Closed", "Opens soon", "Limited",
                   "Organic", "In stock", "Low stock", "Sold out", "Sponsored", "Top pick"],
        "buttons": ["Add", "Add to cart", "Buy now", "Reorder", "View", "Filter", "Sort", "Apply", "See all",
                    "Remove", "Save for later", "Details", "Help", "Share"],
        "nav": ["Home", "Search", "Browse", "Cart", "Orders", "Offers", "Account", "Favourites"],
        "status": ["Order placed", "Preparing", "Packed", "Shipped", "Out for delivery", "On the way", "Delivered",
                   "Cancelled", "Refunded", "Returned", "Picked up", "Delayed", "Processing"],
        "products": ["Whole milk", "Sourdough loaf", "Bananas", "Free range eggs", "Olive oil", "Coffee beans",
                     "Wireless mouse", "Running shoes", "Desk lamp", "Phone case", "Margherita", "Caesar salad",
                     "Green tea", "Dog food", "Notebook", "Water bottle", "Rain jacket", "Tomato soup"],
        "kinds": ["boots", "lamp", "blend", "chair", "bread", "candle", "backpack", "chocolate", "jacket", "mug"],
        "reviews": ["Great quality, would buy again.", "Arrived late but fine.", "Smaller than expected.",
                    "Fresh and tasty.", "Does what it says.", "Packaging was damaged."],
        "notes": ["Leave at the door.", "Please ring twice.", "Second floor, left side.", "No substitutions."],
        "payments": ["Credit card", "Cash on delivery", "PayPal", "Bank transfer", "Gift card", "Pay later"],
        "places": ["Home", "Work", "Office", "Parents", "Gym", "Other"],
    },
    "de": {
        "categories": ["Lebensmittel", "Pizza", "Sushi", "Bäckerei", "Getränke", "Apotheke", "Elektronik", "Mode",
                       "Haus & Garten", "Spielzeug", "Drogerie", "Tierbedarf", "Tiefkühl", "Obst", "Gemüse",
                       "Frühstück", "Vegan", "Angebote", "Bücher", "Blumen"],
        "sections": ["Beliebt in der Nähe", "Erneut bestellen", "Neu dabei", "Am besten bewertet",
                     "Angebote des Tages", "Für dich", "Zuletzt angesehen", "Bestseller", "Gratis Lieferung"],
        "badges": ["Beliebt", "Neu", "Aktion", "Gratis Lieferung", "Geschlossen", "Bald geöffnet", "Bio",
                   "Auf Lager", "Ausverkauft", "Anzeige"],
        "buttons": ["Hinzufügen", "In den Warenkorb", "Jetzt kaufen", "Nochmal bestellen", "Ansehen", "Filtern",
                    "Sortieren", "Anwenden", "Alle anzeigen", "Entfernen", "Merken", "Hilfe", "Teilen"],
        "nav": ["Start", "Suche", "Stöbern", "Warenkorb", "Bestellungen", "Angebote", "Konto", "Favoriten"],
        "status": ["Bestellt", "In Zubereitung", "Verpackt", "Versendet", "In Zustellung", "Unterwegs",
                   "Zugestellt", "Storniert", "Erstattet", "Retourniert", "Abgeholt", "Verspätet"],
        "products": ["Vollmilch", "Sauerteigbrot", "Bananen", "Freilandeier", "Olivenöl", "Kaffeebohnen",
                     "Funkmaus", "Laufschuhe", "Schreibtischlampe", "Handyhülle", "Grüner Tee", "Hundefutter",
                     "Notizbuch", "Trinkflasche", "Regenjacke", "Tomatensuppe"],
        "kinds": ["Stiefel", "Lampe", "Röstung", "Stuhl", "Brot", "Kerze", "Rucksack", "Schokolade", "Jacke"],
        "reviews": ["Tolle Qualität, gerne wieder.", "Kam spät, aber alles gut.", "Kleiner als erwartet.",
                    "Frisch und lecker.", "Verpackung war beschädigt."],
        "notes": ["Bitte vor die Tür stellen.", "Zweimal klingeln.", "Zweiter Stock links.", "Kein Ersatz."],
        "payments": ["Kreditkarte", "Barzahlung", "PayPal", "Überweisung", "Gutschein", "Auf Rechnung"],
        "places": ["Zuhause", "Arbeit", "Büro", "Eltern", "Andere"],
    },
    "pl": {
        "categories": ["Spożywcze", "Pizza", "Sushi", "Piekarnia", "Napoje", "Apteka", "Elektronika", "Moda",
                       "Dom i ogród", "Zabawki", "Uroda", "Dla zwierząt", "Mrożonki", "Owoce", "Warzywa",
                       "Śniadanie", "Wegańskie", "Promocje", "Książki", "Kwiaty"],
        "sections": ["Popularne w pobliżu", "Zamów ponownie", "Nowości", "Najlepiej oceniane", "Oferty dnia",
                     "Dla ciebie", "Ostatnio oglądane", "Bestsellery", "Darmowa dostawa"],
        "badges": ["Popularne", "Nowość", "Promocja", "Darmowa dostawa", "Zamknięte", "Wkrótce otwarte", "Eko",
                   "Dostępne", "Wyprzedane", "Reklama"],
        "buttons": ["Dodaj", "Do koszyka", "Kup teraz", "Zamów ponownie", "Zobacz", "Filtruj", "Sortuj",
                    "Zastosuj", "Zobacz wszystko", "Usuń", "Na później", "Pomoc", "Udostępnij"],
        "nav": ["Start", "Szukaj", "Przeglądaj", "Koszyk", "Zamówienia", "Oferty", "Konto", "Ulubione"],
        "status": ["Złożone", "W przygotowaniu", "Spakowane", "Wysłane", "W doręczeniu", "W drodze",
                   "Dostarczone", "Anulowane", "Zwrócone", "Odebrane", "Opóźnione"],
        "products": ["Mleko pełne", "Chleb na zakwasie", "Banany", "Jajka", "Oliwa", "Kawa ziarnista",
                     "Mysz bezprzewodowa", "Buty do biegania", "Lampka biurkowa", "Etui", "Zielona herbata",
                     "Karma dla psa", "Zeszyt", "Bidon", "Zupa pomidorowa"],
        "kinds": ["buty", "lampa", "kawa", "krzesło", "chleb", "świeca", "plecak", "czekolada", "kurtka"],
        "reviews": ["Świetna jakość, polecam.", "Dostawa spóźniona, ale w porządku.", "Mniejsze niż myślałem.",
                    "Świeże i smaczne.", "Uszkodzone opakowanie."],
        "notes": ["Zostawić pod drzwiami.", "Proszę dzwonić dwa razy.", "Drugie piętro po lewej.",
                  "Bez zamienników."],
        "payments": ["Karta płatnicza", "Gotówka przy odbiorze", "PayPal", "Przelew", "Karta podarunkowa", "BLIK"],
        "places": ["Dom", "Praca", "Biuro", "Rodzice", "Inne"],
    },
}

UI: dict[str, dict[str, str]] = {
    "en": {
        "deliver_to": "Deliver to ", "search": "Search shops and products", "cart": "Your cart",
        "subtotal": "Subtotal", "fee": "Delivery fee", "total": "Total", "checkout": "Go to checkout",
        "promo": "Promo code", "checkout_title": "Checkout", "full_name": "Full name", "street": "Street and number",
        "city": "City", "phone": "Phone", "email": "Email", "note": "Delivery note", "payment": "Payment method",
        "place": "Place order", "orders": "Your orders", "order": "Order ", "address": "Delivery address",
        "courier": "Your courier", "arrives": "Arrives by ", "call": "Call courier", "chat": "Message",
        "receipt": "Receipt", "cashier": "Served by ", "tax": "VAT", "card": "Card", "no": "Receipt no.",
        "thanks": "Thank you for your purchase", "addresses": "Saved addresses", "default": "Default",
        "add_address": "Add new address", "edit": "Edit", "reviews": "Reviews", "sold_by": "Sold by ",
        "verified": "Verified purchase", "for": "For ", "ready": "Ready for pickup at ", "gift": "Gift for ",
        "cancel_q": "Cancel order?", "cancel_body": ("Order ", " will be cancelled and refunded."),
        "keep": "Keep order", "cancel": "Cancel order", "sub_q": "Item unavailable",
        "picker": " is picking your order and suggests a replacement.", "accept": "Accept", "decline": "Decline",
        "updates": "Updates", "left": " left it at the door.", "from": "Your order from ", "min": "min", "items": "items",
    },
    "de": {
        "deliver_to": "Liefern an ", "search": "Läden und Produkte suchen", "cart": "Warenkorb",
        "subtotal": "Zwischensumme", "fee": "Liefergebühr", "total": "Gesamt", "checkout": "Zur Kasse",
        "promo": "Gutscheincode", "checkout_title": "Kasse", "full_name": "Vor- und Nachname",
        "street": "Straße und Hausnummer", "city": "Ort", "phone": "Telefon", "email": "E-Mail",
        "note": "Lieferhinweis", "payment": "Zahlungsart", "place": "Zahlungspflichtig bestellen",
        "orders": "Deine Bestellungen", "order": "Bestellung ", "address": "Lieferadresse",
        "courier": "Dein Fahrer", "arrives": "Ankunft bis ", "call": "Fahrer anrufen", "chat": "Nachricht",
        "receipt": "Beleg", "cashier": "Es bediente Sie ", "tax": "MwSt.", "card": "Karte", "no": "Beleg-Nr.",
        "thanks": "Vielen Dank für Ihren Einkauf", "addresses": "Gespeicherte Adressen", "default": "Standard",
        "add_address": "Neue Adresse", "edit": "Bearbeiten", "reviews": "Bewertungen", "sold_by": "Verkauf durch ",
        "verified": "Verifizierter Kauf", "for": "Für ", "ready": "Abholbereit bei ", "gift": "Geschenk für ",
        "cancel_q": "Bestellung stornieren?", "cancel_body": ("Bestellung ", " wird storniert und erstattet."),
        "keep": "Behalten", "cancel": "Stornieren", "sub_q": "Artikel nicht verfügbar",
        "picker": " packt deine Bestellung und schlägt Ersatz vor.", "accept": "Annehmen", "decline": "Ablehnen",
        "updates": "Neuigkeiten", "left": " hat es vor die Tür gestellt.", "from": "Deine Bestellung von ", "min": "Min.", "items": "Artikel",
    },
    "pl": {
        "deliver_to": "Dostawa: ", "search": "Szukaj sklepów i produktów", "cart": "Twój koszyk",
        "subtotal": "Suma częściowa", "fee": "Opłata za dostawę", "total": "Razem", "checkout": "Do kasy",
        "promo": "Kod rabatowy", "checkout_title": "Zamówienie", "full_name": "Imię i nazwisko",
        "street": "Ulica i numer", "city": "Miasto", "phone": "Telefon", "email": "E-mail",
        "note": "Uwagi dla kuriera", "payment": "Sposób płatności", "place": "Zamawiam i płacę",
        "orders": "Twoje zamówienia", "order": "Zamówienie ", "address": "Adres dostawy", "courier": "Twój kurier",
        "arrives": "Dostawa do ", "call": "Zadzwoń do kuriera", "chat": "Napisz", "receipt": "Paragon",
        "cashier": "Obsługiwał(a): ", "tax": "VAT", "card": "Karta", "no": "Nr paragonu",
        "thanks": "Dziękujemy za zakupy", "addresses": "Zapisane adresy", "default": "Domyślny",
        "add_address": "Dodaj adres", "edit": "Edytuj", "reviews": "Opinie", "sold_by": "Sprzedawca: ",
        "verified": "Potwierdzony zakup", "for": "Dla: ", "ready": "Do odbioru w ", "gift": "Prezent dla: ",
        "cancel_q": "Anulować zamówienie?",
        "cancel_body": ("Zamówienie ", " zostanie anulowane, a pieniądze zwrócone."),
        "keep": "Zostaw", "cancel": "Anuluj zamówienie", "sub_q": "Produkt niedostępny",
        "picker": " kompletuje zamówienie i proponuje zamiennik.", "accept": "Akceptuj", "decline": "Odrzuć",
        "updates": "Powiadomienia", "left": " zostawił(a) paczkę pod drzwiami.", "from": "Twoje zamówienie z ", "min": "min", "items": "szt.",
    },
}


# ---- helpers ----------------------------------------------------------------------------------------------------
def word(g: Gen, group: str) -> str:
    return g.r.choice(WORDS[g.lang][group])


def some(g: Gen, group: str, lo: int, hi: int) -> list[str]:
    pool = WORDS[g.lang][group]
    return g.r.sample(pool, min(len(pool), g.r.randint(lo, hi)))


def merchant(g: Gen) -> str:
    """A shop or restaurant name, personal or not by the slot it goes into."""
    return g.org() if g.r.random() < 0.85 else g.surname()


def product(g: Gen) -> str:
    """A product name, never labelled; some are named like a person or a firm."""
    k = g.r.random()
    if k < 0.6:
        return word(g, "products")
    if k < 0.8:
        return f"{g.residue_word()} {word(g, 'kinds')}"
    if k < 0.9:
        return g.given()
    return g.decoy()


def house(g: Gen) -> Text:
    """Street, sometimes with the city in the same node (a city on its own is not private)."""
    street = g.address()
    if g.r.random() < 0.7:
        return text(("ADDRESS", street))
    return text(("ADDRESS", street), ", ", g.r.choice(L.CITIES))


def card(g: Gen) -> Text:
    brand = g.r.choice(["Visa", "Mastercard", "Maestro", "Amex"])
    return text(brand, g.r.choice([" •••• ", " **** ", " ····"]), ("ID", str(g.r.randint(1000, 9999))))


def order_no(g: Gen) -> str:
    return g.r.choice([g.code(), f"{g.r.randint(100, 999)}-{g.r.randint(1000000, 9999999)}",
                       f"#{g.r.randint(10000, 99999)}"])


def rating(g: Gen) -> str:
    return g.r.choice([f"★ {g.r.randint(30, 50) / 10}", f"{g.r.randint(30, 50) / 10} ({g.r.randint(5, 900)}+)",
                       f"{g.r.randint(10, 25)}–{g.r.randint(30, 55)} {UI[g.lang]['min']}"])


def money(g: Gen) -> Text:
    """The user's money: a total, an order's amount."""
    return text(("AMOUNT", g.amount()))


def title(g: Gen, s: Screen, t: str | Text, back: bool = True) -> None:
    g.header(s, t, back=back)


def button(s: Screen, label: str, parent: int = 0, **kw) -> int:
    return s.add("Button", label, parent, flags=["clickable"], **kw)


def field(s: Screen, label: str, value: Text | str, inline: bool) -> None:
    """A form field: the label above it, or only as the empty field's hint."""
    if not inline:
        s.add("Text", label, h=32)
    s.add("TextInput", value, flags=["clickable", "editable"], hint=label if inline or not value else "", h=64)


def pair_line(s: Screen, left: str | Text, right: str | Text, parent: int = 0) -> None:
    s.add("Text", left, parent, h=32, w=420, advance=False)
    s.add("Text", right, parent, x=480, w=208, h=32)


def nav_bar(g: Gen, s: Screen) -> None:
    items = some(g, "nav", 3, 5)
    step = 656 // len(items)
    for i, item in enumerate(items):
        button(s, item, x=32 + i * step, w=step - 8, advance=False)
    s.y += 64


# ---- templates --------------------------------------------------------------------------------------------------
@template("shop_browse")
def shop_browse(g: Gen) -> Screen:
    s, ui = Screen("train.food"), UI[g.lang]
    where = house(g) if g.r.random() < 0.8 else text(word(g, "places"))
    bar = Text().add(ui["deliver_to"])
    bar.spans = [(a + len(bar.s), b + len(bar.s), t) for a, b, t in where.spans]
    bar.s += where.s
    button(s, bar)
    s.add("Search", "", flags=["clickable", "editable"], hint=ui["search"])
    for i, cat in enumerate(some(g, "categories", 3, 4)):
        button(s, cat, x=32 + i * 168, w=160, h=48, advance=False)
    s.y += 56
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    s.add("Text", word(g, "sections"), lst, h=40)
    for _ in range(g.r.randint(3, 6)):
        row = s.row(lst, h=130)
        s.add("Image", "", row, h=100, w=120, advance=False)
        s.add("Text", merchant(g), row, x=168, h=36, w=380, advance=False)
        s.add("Text", word(g, "badges"), row, x=560, w=128, h=28, advance=False)
        s.y += 40
        s.add("Text", word(g, "categories") + " · " + rating(g), row, x=168, h=28, advance=False)
        s.y -= 40
        s.end_row(130)
    nav_bar(g, s)
    return s


@template("shop_catalogue")
def shop_catalogue(g: Gen) -> Screen:
    s, ui = Screen("train.shop"), UI[g.lang]
    title(g, s, merchant(g) if g.r.random() < 0.5 else word(g, "categories"))
    s.add("Search", "", flags=["clickable", "editable"], hint=ui["search"])
    for i, b in enumerate(some(g, "buttons", 3, 3)):
        button(s, b, x=32 + i * 220, w=200, h=48, advance=False)
    s.y += 56
    grid = s.add("Grid", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(1, 3)):
        s.add("Text", word(g, "categories"), grid, h=36)
        for col in range(2):
            x = 32 + col * 340
            top = s.y
            card_id = s.add("Column", "", grid, flags=["clickable"], x=x, w=316, h=200, advance=False)
            s.add("Text", product(g), card_id, x=x, w=316, h=36)
            s.add("Text", word(g, "badges") if g.r.random() < 0.6 else merchant(g), card_id, x=x, w=316, h=28)
            s.add("Text", g.amount(), card_id, x=x, w=160, h=32, advance=False)
            button(s, word(g, "buttons"), card_id, x=x + 172, w=144, h=48)
            if col == 0:
                s.y = top
    return s


@template("shop_product")
def shop_product(g: Gen) -> Screen:
    s, ui = Screen("train.shop"), UI[g.lang]
    item = product(g)
    title(g, s, item if g.r.random() < 0.5 else word(g, "categories"))
    s.add("Image", "", h=240)
    s.add("Text", item, h=48)
    s.add("Text", g.amount(), h=40, w=300, advance=False)
    s.add("Text", word(g, "badges"), x=480, w=200, h=32)
    s.add("Text", ui["sold_by"] + merchant(g), h=32)
    button(s, word(g, "buttons"))
    s.add("Text", ui["reviews"], h=40)
    for _ in range(g.r.randint(1, 3)):
        who = g.name()
        row = s.row(0, flags=[], h=110)
        if g.r.random() < 0.5:
            s.add("Text", g.initials(who), row, h=64, w=64, advance=False)
        s.add("Text", text(("NAME", who)), row, x=112, w=360, h=32, advance=False)
        s.add("Text", rating(g), row, x=500, w=180, h=28, advance=False)
        s.y += 36
        s.add("Text", ui["verified"] if g.r.random() < 0.5 else text(("DATE", g.date())), row, x=112, h=24,
              advance=False)
        s.y += 28
        s.add("Text", word(g, "reviews"), row, x=112, h=32, advance=False)
        s.y -= 64
        s.end_row(110)
    return s


@template("shop_cart")
def shop_cart(g: Gen) -> Screen:
    s, ui = Screen("train.shop"), UI[g.lang]
    title(g, s, ui["cart"])
    s.add("Text", merchant(g) if g.r.random() < 0.5 else word(g, "sections"), h=36)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(1, 4)):
        row = s.row(lst, flags=[], h=100)
        s.add("Text", product(g), row, w=420, h=36, advance=False)
        s.add("Text", g.amount(), row, x=500, w=180, h=32, advance=False)
        s.y += 40
        button(s, "−", row, x=32, w=56, h=48, advance=False)
        s.add("Text", str(g.r.randint(1, 6)), row, x=96, w=40, h=32, advance=False)
        button(s, "+", row, x=144, w=56, h=48, advance=False)
        button(s, word(g, "buttons"), row, x=480, w=200, h=48, advance=False)
        s.y -= 40
        s.end_row(100)
    s.add("TextInput", "", flags=["clickable", "editable"], hint=ui["promo"], h=56)
    if g.r.random() < 0.7:
        s.add("Text", text(ui["for"], ("NAME", g.name())), h=32)
        s.add("Text", house(g), h=32)
    pair_line(s, ui["subtotal"], money(g))
    pair_line(s, ui["fee"], g.amount())  # the shop's delivery price
    pair_line(s, ui["total"], money(g))
    button(s, ui["checkout"])
    return s


@template("shop_checkout")
def shop_checkout(g: Gen) -> Screen:
    s, ui = Screen("train.shop"), UI[g.lang]
    title(g, s, ui["checkout_title"])
    inline = g.r.random() < 0.3
    s.add("Text", ui["address"], h=40)
    fields = [
        ("full_name", lambda: text(("NAME", g.name()))),
        ("street", lambda: text(("ADDRESS", g.address()))),
        ("city", lambda: text(g.r.choice(L.CITIES))),
        ("phone", lambda: text(("PHONE", g.phone()))),
        ("email", lambda: text(("EMAIL", g.email()))),
        ("note", lambda: text(word(g, "notes")) if g.r.random() < 0.6
         else text(("NAME", g.surname()), " – ", word(g, "notes"))),
    ]
    for key, value in g.r.sample(fields, g.r.randint(3, 6)):
        field(s, ui[key], value() if g.r.random() < 0.75 else "", inline)
    s.add("Text", ui["payment"], h=40)
    for method in some(g, "payments", 2, 3):
        s.add("Radio", method, flags=["clickable", "checkable"], h=48)
    if g.r.random() < 0.5:
        s.add("Text", card(g), h=32)
    pair_line(s, ui["total"], money(g))
    button(s, ui["place"])
    return s


@template("shop_orders")
def shop_orders(g: Gen) -> Screen:
    s, ui = Screen("train.shop"), UI[g.lang]
    title(g, s, ui["orders"], back=g.r.random() < 0.5)
    for i, tab in enumerate(some(g, "status", 3, 3)):
        button(s, tab, x=32 + i * 220, w=200, h=48, advance=False)
    s.y += 56
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(2, 5)):
        row = s.row(lst, h=150)
        s.add("Text", text(("ORG", merchant(g))), row, w=440, h=36, advance=False)
        s.add("Text", money(g), row, x=500, w=180, h=32, advance=False)
        s.y += 40
        s.add("Text", text(("DATE", g.date()), f" · {g.r.randint(1, 9)} {ui['items']}"), row, w=360, h=28,
              advance=False)
        s.add("Text", word(g, "status"), row, x=460, w=220, h=28, advance=False)
        s.y += 32
        k = g.r.random()
        extra = (text(ui["for"], ("NAME", g.name())) if k < 0.3 else text(ui["order"], ("ID", order_no(g)))
                 if k < 0.55 else text(product(g), ", ", product(g)))
        s.add("Text", extra, row, w=440, h=28, advance=False)
        button(s, word(g, "buttons"), row, x=500, w=180, h=48, advance=False)
        s.y -= 72
        s.end_row(150)
    if g.r.random() < 0.7:
        s.add("Text", word(g, "sections"), h=36)
        s.add("Text", merchant(g), h=32, w=420, advance=False)
        button(s, word(g, "buttons"), x=500, w=180, h=48)
    nav_bar(g, s)
    return s


@template("shop_tracking")
def shop_tracking(g: Gen) -> Screen:
    s, ui = Screen("train.food"), UI[g.lang]
    title(g, s, text(ui["order"], ("ID", order_no(g))))
    if g.r.random() < 0.5:
        s.add("Image", "", h=220)
    s.add("Text", text(ui["arrives"], ("DATE", g.time())), h=48)
    s.add("Text", text(ui["from"], ("ORG", merchant(g))), h=32)
    steps = WORDS[g.lang]["status"]
    start = g.r.randint(0, len(steps) - 4)
    for step in steps[start:start + g.r.randint(3, 4)]:
        s.add("Text", step, h=32, w=440, advance=False)
        s.add("Text", text(("DATE", g.time())) if g.r.random() < 0.6 else "✓", x=520, w=160, h=28)
    driver = g.given() if g.r.random() < 0.6 else g.name()
    s.add("Text", ui["courier"], h=32)
    row = s.row(0, flags=[], h=90)
    s.add("Text", g.initials(driver), row, h=72, w=72, advance=False)
    s.add("Text", text(("NAME", driver)), row, x=128, w=380, h=36, advance=False)
    s.add("Text", rating(g), row, x=520, w=160, h=28, advance=False)
    s.y += 40
    plate = f"{g.r.choice('BKMWDG')}{g.r.choice('ABRSTZ')} {g.r.randint(1000, 9999)}"
    s.add("Text", text(("ID", plate)) if g.r.random() < 0.4 else word(g, "badges"), row, x=128, h=28, advance=False)
    s.y -= 40
    s.end_row(90)
    if g.r.random() < 0.4:
        s.add("Text", text(("NAME", driver), ui["left"]), h=32)
    button(s, ui["call"], w=320, advance=False)
    button(s, ui["chat"], x=380, w=300)
    s.add("Text", ui["address"], h=32)
    s.add("Text", house(g), h=32)
    return s


@template("shop_receipt")
def shop_receipt(g: Gen) -> Screen:
    s, ui = Screen("train.shop"), UI[g.lang]
    title(g, s, ui["receipt"])
    s.add("Text", text(("ORG", merchant(g))), h=48)
    s.add("Text", house(g), h=32)
    if g.r.random() < 0.5:
        s.add("Text", text(("PHONE", g.phone())), h=32)
    pair_line(s, ui["no"], text(("ID", order_no(g))))
    s.add("Text", text(("DATE", g.date()), " ", ("DATE", g.time())), h=28)
    for _ in range(g.r.randint(2, 6)):
        qty = f"{g.r.randint(1, 4)} × " if g.r.random() < 0.5 else ""
        pair_line(s, qty + product(g), g.amount())
    pair_line(s, ui["tax"] + g.r.choice([" 7%", " 8%", " 19%", " 23%"]), money(g))
    pair_line(s, ui["total"], money(g))
    pair_line(s, ui["card"], card(g))
    if g.r.random() < 0.7:
        s.add("Text", text(ui["cashier"], ("NAME", g.given())), h=32)
    s.add("Text", ui["thanks"], h=32)
    for i, b in enumerate(some(g, "buttons", 2, 2)):
        button(s, b, x=32 + i * 340, w=316, advance=False)
    s.y += 64
    return s


@template("shop_addresses")
def shop_addresses(g: Gen) -> Screen:
    s, ui = Screen("train.account"), UI[g.lang]
    title(g, s, ui["addresses"])
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for place in some(g, "places", 2, 3):
        row = s.row(lst, h=170)
        s.add("Text", place, row, w=300, h=32, advance=False)
        if g.r.random() < 0.4:
            s.add("Text", ui["default"], row, x=360, w=180, h=28, advance=False)
        button(s, ui["edit"], row, x=560, w=120, h=40, advance=False)
        s.y += 36
        s.add("Text", text(("NAME", g.name())), row, h=32, advance=False)
        s.y += 36
        s.add("Text", house(g), row, h=32, advance=False)
        s.y += 36
        s.add("Text", text(("PHONE", g.phone())) if g.r.random() < 0.7 else g.r.choice(L.CITIES), row, h=28,
              advance=False)
        s.y -= 108
        s.end_row(170)
    button(s, ui["add_address"])
    return s


@template("shop_dialog")
def shop_dialog(g: Gen) -> Screen:
    s, ui = Screen("train.dialog"), UI[g.lang]
    s.y = g.r.randint(360, 560)
    if g.r.random() < 0.5:
        s.add("Text", ui["cancel_q"], h=48)
        before, after = ui["cancel_body"]
        s.add("Text", text(before, ("ID", order_no(g)), after), h=64)
        if g.r.random() < 0.5:
            pair_line(s, product(g), g.amount())
        labels = (ui["keep"], ui["cancel"])
    else:
        s.add("Text", ui["sub_q"], h=48)
        s.add("Text", text(("NAME", g.given()), ui["picker"]), h=64)
        for _ in range(2):
            pair_line(s, product(g), g.amount())
        labels = (ui["decline"], ui["accept"])
    button(s, labels[0], w=300, advance=False)
    button(s, labels[1], x=380, w=300)
    return s


@template("shop_updates")
def shop_updates(g: Gen) -> Screen:
    """The shop's inbox: order updates (the user's) between offers (public), in rows of the same shape."""
    s, ui = Screen("train.shop"), UI[g.lang]
    title(g, s, ui["updates"], back=False)
    lst = s.add("List", "", flags=["scrollable"], h=0, advance=False)
    for _ in range(g.r.randint(3, 6)):
        row = s.row(lst, h=130)
        k = g.r.random()
        if k < 0.35:
            head, body = text(word(g, "status")), text(ui["from"], ("ORG", merchant(g)))
        elif k < 0.5:
            head, body = text(("NAME", g.given()), ui["left"]), text(ui["order"], ("ID", order_no(g)))
        elif k < 0.6:
            head, body = text(ui["gift"], ("NAME", g.given())), text(product(g))
        elif k < 0.7:
            head, body = text(word(g, "status")), text(ui["ready"], ("ADDRESS", g.address()))
        else:
            head = text(merchant(g) if g.r.random() < 0.6 else word(g, "sections"))
            body = text(word(g, "badges"), f" · -{g.r.randint(5, 60)}% · ", word(g, "categories"))
        s.add("Text", head, row, w=500, h=36, advance=False)
        s.add("Text", text(("DATE", g.date())), row, x=540, w=150, h=28, advance=False)
        s.y += 40
        s.add("Text", body, row, h=32, advance=False)
        s.y -= 40
        s.end_row(130)
    nav_bar(g, s)
    return s

