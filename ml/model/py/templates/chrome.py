"""Shared hard-negative chrome for every template family (no templates here): short UI strings that look like
names or titles (Capitalised, one to three words) but are never personal: status words, categories, menu and
button labels, section headers, product and place categories, activities, time words, and name-like words of
the interface itself (tiers, colours, ringtones, wallpapers, modes, sizes, genres, weather).

Written from general knowledge of phone UI conventions (EN/DE/PL); never taken from the test sets or the dumps.
Any family can use it: `from templates import chrome` then `chrome.pick(g, "status")` (in the screen's
language) or the pools directly. Synthetic, harmless by construction: a slot filled from here is unlabelled.
"""

from __future__ import annotations

import re

from gen import Gen

STATUS = {
    "en": ["Outgoing", "Incoming", "Missed", "Delivered", "Pending", "Shipped", "Declined", "Approved", "Active",
           "Paused", "Online", "Offline", "Busy", "Away", "Draft", "Sent", "Read", "Unread", "Archived", "Expired",
           "Verified", "Synced", "Connected", "In progress", "Completed", "Cancelled", "Out for delivery",
           "Waiting", "Confirmed", "On hold", "Open", "Closed", "Paid", "Due soon", "Overdue", "New", "Blocked",
           "Muted", "Favourite", "Shared", "Private", "Public", "Available", "Sold out", "Low stock", "Refunded",
           "Failed", "Processing", "Scheduled", "Live", "Ended", "Upcoming", "Boarding", "Delayed", "On time",
           "Checked in", "Ready", "Picked up", "Returned", "Disconnected", "Charging", "Full", "Not set",
           "Recommended", "Trending", "Popular", "Bestseller", "Limited", "Exclusive", "Featured", "Seen",
           "Typing…", "Last seen recently", "Do not disturb", "Rejected", "Accepted", "Signed", "Under review"],
    "de": ["Ausgehend", "Eingehend", "Verpasst", "Zugestellt", "Ausstehend", "Versendet", "Abgelehnt",
           "Genehmigt", "Aktiv", "Pausiert", "Online", "Offline", "Beschäftigt", "Entwurf", "Gesendet", "Gelesen",
           "Ungelesen", "Archiviert", "Abgelaufen", "Bestätigt", "Verbunden", "In Bearbeitung", "Erledigt",
           "Storniert", "Bezahlt", "Überfällig", "Neu", "Blockiert", "Stumm", "Geteilt", "Privat", "Verfügbar",
           "Ausverkauft", "Erstattet", "Fehlgeschlagen", "Geplant", "Beendet", "Verspätet", "Pünktlich",
           "Eingecheckt", "Bereit", "Abgeholt", "Zurückgesendet", "Getrennt", "Lädt", "Empfohlen", "Beliebt",
           "Angenommen", "Unterschrieben", "In Prüfung", "Nicht festgelegt"],
    "pl": ["Wychodzące", "Przychodzące", "Nieodebrane", "Dostarczono", "Oczekuje", "Wysłano", "Odrzucono",
           "Zatwierdzono", "Aktywne", "Wstrzymane", "Online", "Offline", "Zajęty", "Szkic", "Przeczytane",
           "Nieprzeczytane", "Zarchiwizowane", "Wygasło", "Potwierdzone", "Połączono", "W toku", "Zakończone",
           "Anulowane", "Zapłacono", "Zaległe", "Nowe", "Zablokowane", "Wyciszone", "Udostępnione", "Prywatne",
           "Wyprzedane", "Zwrócono", "Nieudane", "Zaplanowane", "Opóźniony", "Na czas", "Gotowe", "Odebrano",
           "Rozłączono", "Ładowanie", "Polecane", "Popularne", "Zaakceptowano", "Podpisano", "W weryfikacji"],
}

MENU = {  # button, menu and toolbar labels
    "en": ["Open", "Save", "Edit", "Delete", "Share", "Copy", "Paste", "Cut", "Undo", "Redo", "Rename", "Move",
           "Duplicate", "Print", "Export", "Import", "Download", "Upload", "Refresh", "Sort", "Filter", "Select",
           "Select all", "Clear", "Reset", "Apply", "Done", "Cancel", "Close", "Back", "Next", "Skip", "Finish",
           "Continue", "Confirm", "Submit", "Send", "Reply", "Reply all", "Forward", "Archive", "Mute", "Unmute",
           "Pin", "Unpin", "Pin to top", "Mark as read", "Mark as unread", "Add to favourites", "Report",
           "Report spam", "Block", "Unblock", "Follow", "Unfollow", "Subscribe", "Join", "Leave", "Invite",
           "Accept", "Decline", "Allow", "Deny", "Retry", "Try again", "Learn more", "See all", "Show more",
           "Show less", "View details", "Get started", "Sign in", "Sign out", "Log out", "Add account",
           "Add to cart", "Buy now", "Checkout", "Track order", "Write a review", "Add to home screen",
           "Open in browser", "Set as wallpaper", "Turn on", "Turn off", "Install", "Update", "Uninstall",
           "Restore", "Back up now", "Scan", "Zoom", "Rotate", "Crop", "Play", "Pause", "Shuffle", "Repeat",
           "Like", "Comment", "Save draft", "Discard", "Attach", "Record", "Call back", "New group", "Settings"],
    "de": ["Öffnen", "Speichern", "Bearbeiten", "Löschen", "Teilen", "Kopieren", "Einfügen", "Ausschneiden",
           "Rückgängig", "Umbenennen", "Verschieben", "Drucken", "Exportieren", "Herunterladen", "Hochladen",
           "Aktualisieren", "Sortieren", "Filtern", "Auswählen", "Alle auswählen", "Zurücksetzen", "Anwenden",
           "Fertig", "Abbrechen", "Schließen", "Zurück", "Weiter", "Überspringen", "Bestätigen", "Senden",
           "Antworten", "Weiterleiten", "Archivieren", "Stummschalten", "Anheften", "Als gelesen markieren",
           "Melden", "Blockieren", "Folgen", "Abonnieren", "Beitreten", "Verlassen", "Einladen", "Annehmen",
           "Ablehnen", "Erlauben", "Erneut versuchen", "Mehr erfahren", "Alle anzeigen", "Mehr anzeigen",
           "Details", "Anmelden", "Abmelden", "In den Warenkorb", "Jetzt kaufen", "Zur Kasse", "Installieren",
           "Wiederherstellen", "Abspielen", "Pause", "Zufallswiedergabe", "Gefällt mir", "Kommentieren",
           "Verwerfen", "Anhängen", "Zurückrufen", "Einstellungen"],
    "pl": ["Otwórz", "Zapisz", "Edytuj", "Usuń", "Udostępnij", "Kopiuj", "Wklej", "Wytnij", "Cofnij",
           "Zmień nazwę", "Przenieś", "Drukuj", "Eksportuj", "Pobierz", "Prześlij", "Odśwież", "Sortuj", "Filtruj",
           "Zaznacz", "Zaznacz wszystko", "Wyczyść", "Zastosuj", "Gotowe", "Anuluj", "Zamknij", "Wstecz", "Dalej",
           "Pomiń", "Potwierdź", "Wyślij", "Odpowiedz", "Przekaż", "Archiwizuj", "Wycisz", "Przypnij",
           "Oznacz jako przeczytane", "Zgłoś", "Zablokuj", "Obserwuj", "Subskrybuj", "Dołącz", "Opuść", "Zaproś",
           "Akceptuj", "Odrzuć", "Zezwól", "Spróbuj ponownie", "Dowiedz się więcej", "Zobacz wszystko",
           "Pokaż więcej", "Szczegóły", "Zaloguj", "Wyloguj", "Dodaj do koszyka", "Kup teraz", "Zainstaluj",
           "Przywróć", "Odtwórz", "Wstrzymaj", "Losowo", "Lubię to", "Skomentuj", "Odrzuć szkic", "Załącz",
           "Oddzwoń", "Ustawienia"],
}

HEADERS = {  # section and screen titles
    "en": ["Recent", "All", "Details", "More", "Overview", "Pinned", "Suggested", "Favourites", "Today",
           "Yesterday", "This week", "Earlier", "Older", "Upcoming", "Past", "Suggested for you", "Top picks",
           "Recently played", "Continue watching", "Frequently contacted", "Recently added", "Most popular",
           "New arrivals", "Trending now", "Because you liked this", "Nearby", "Saved", "Downloads", "Shared with you",
           "Your library", "Your orders", "Your cart", "Wishlist", "Deals", "Activity", "Notifications", "Inbox",
           "Requests", "Archived", "Blocked", "Starred", "Drafts", "General", "Display", "Sound", "Privacy",
           "Security", "Accounts", "Storage", "Battery", "About", "Help", "Advanced", "Developer options",
           "Accessibility", "Connected devices", "Appearance", "Payment methods", "Linked accounts", "Members",
           "Highlights", "Summary", "Statistics", "Insights", "Results", "Categories", "Collections", "Albums",
           "Playlists", "Themes", "Wallpapers", "Ringtones", "Stickers", "Fonts", "Plans", "Rewards", "Offers"],
    "de": ["Zuletzt", "Alle", "Details", "Mehr", "Übersicht", "Angeheftet", "Vorschläge", "Favoriten", "Heute",
           "Gestern", "Diese Woche", "Früher", "Demnächst", "Für dich", "Zuletzt gespielt", "Weiterschauen",
           "Häufig kontaktiert", "Neu hinzugefügt", "Am beliebtesten", "Neuheiten", "In der Nähe", "Gespeichert",
           "Mit dir geteilt", "Deine Bibliothek", "Deine Bestellungen", "Warenkorb", "Wunschliste", "Angebote",
           "Aktivität", "Mitteilungen", "Posteingang", "Anfragen", "Archiviert", "Entwürfe", "Allgemein",
           "Anzeige", "Ton", "Datenschutz", "Sicherheit", "Konten", "Speicher", "Akku", "Info", "Hilfe",
           "Erweitert", "Bedienungshilfen", "Verbundene Geräte", "Darstellung", "Zahlungsarten", "Mitglieder",
           "Zusammenfassung", "Statistik", "Ergebnisse", "Kategorien", "Sammlungen", "Alben", "Motive",
           "Hintergründe", "Klingeltöne", "Tarife", "Prämien"],
    "pl": ["Ostatnie", "Wszystkie", "Szczegóły", "Więcej", "Przegląd", "Przypięte", "Sugerowane", "Ulubione",
           "Dzisiaj", "Wczoraj", "Ten tydzień", "Wcześniej", "Nadchodzące", "Dla ciebie", "Ostatnio odtwarzane",
           "Oglądaj dalej", "Częste kontakty", "Ostatnio dodane", "Najpopularniejsze", "Nowości", "W pobliżu",
           "Zapisane", "Udostępnione tobie", "Twoja biblioteka", "Twoje zamówienia", "Koszyk", "Lista życzeń",
           "Promocje", "Aktywność", "Powiadomienia", "Odebrane", "Prośby", "Zarchiwizowane", "Wersje robocze",
           "Ogólne", "Wyświetlacz", "Dźwięk", "Prywatność", "Bezpieczeństwo", "Konta", "Pamięć", "Bateria",
           "Informacje", "Pomoc", "Zaawansowane", "Ułatwienia dostępu", "Połączone urządzenia", "Wygląd",
           "Metody płatności", "Członkowie", "Podsumowanie", "Statystyki", "Wyniki", "Kategorie", "Kolekcje",
           "Albumy", "Motywy", "Tapety", "Dzwonki", "Pakiety", "Nagrody"],
}

CATEGORY = {  # spending, content and file categories
    "en": ["Groceries", "Travel", "Health", "Shopping", "Entertainment", "Utilities", "Transport", "Dining",
           "Fitness", "Education", "Work", "Family", "Kids", "Home", "Garden", "Pets", "Sports", "Music", "Books",
           "Electronics", "Clothing", "Beauty", "Gifts", "Insurance", "Savings", "Income", "Fees", "Rent",
           "Subscriptions", "Charity", "Taxes", "Investments", "Cash", "Transfers", "Other", "Uncategorised",
           "News", "Games", "Movies", "Podcasts", "Photos", "Videos", "Documents", "Audio", "Archives", "Apps",
           "Social", "Productivity", "Finance", "Lifestyle", "Weather", "Navigation", "Food & drink"],
    "de": ["Lebensmittel", "Reisen", "Gesundheit", "Einkaufen", "Freizeit", "Verkehr", "Essen", "Sport",
           "Bildung", "Arbeit", "Familie", "Kinder", "Haushalt", "Garten", "Haustiere", "Musik", "Bücher",
           "Elektronik", "Kleidung", "Geschenke", "Versicherung", "Sparen", "Einkommen", "Gebühren", "Miete",
           "Abos", "Spenden", "Steuern", "Bargeld", "Überweisungen", "Sonstiges", "Nachrichten", "Spiele",
           "Filme", "Fotos", "Videos", "Dokumente", "Finanzen", "Wetter", "Navigation"],
    "pl": ["Zakupy spożywcze", "Podróże", "Zdrowie", "Zakupy", "Rozrywka", "Transport", "Jedzenie", "Sport",
           "Edukacja", "Praca", "Rodzina", "Dzieci", "Dom", "Ogród", "Zwierzęta", "Muzyka", "Książki", "Elektronika",
           "Ubrania", "Prezenty", "Ubezpieczenie", "Oszczędności", "Dochód", "Opłaty", "Czynsz", "Subskrypcje",
           "Darowizny", "Podatki", "Gotówka", "Przelewy", "Inne", "Wiadomości", "Gry", "Filmy", "Zdjęcia",
           "Dokumenty", "Finanse", "Pogoda", "Nawigacja"],
}

PRODUCT_CATEGORY = {
    "en": ["Fresh produce", "Dairy", "Bakery", "Frozen", "Snacks", "Drinks", "Coffee", "Tea", "Wine", "Beer",
           "Household", "Cleaning", "Personal care", "Baby", "Pet food", "Phones", "Laptops", "Tablets",
           "Headphones", "Cameras", "Smart home", "Kitchen", "Furniture", "Lighting", "Bedding", "Toys",
           "Outdoor", "Cycling", "Running", "Swimwear", "Shoes", "Bags", "Watches", "Jewellery", "Accessories",
           "Stationery", "Office", "Tools", "Car care", "Garden tools", "Plants", "Gift cards", "Sale"],
    "de": ["Obst und Gemüse", "Milchprodukte", "Backwaren", "Tiefkühl", "Snacks", "Getränke", "Kaffee", "Tee",
           "Wein", "Bier", "Haushalt", "Putzmittel", "Körperpflege", "Baby", "Tierfutter", "Handys", "Laptops",
           "Kopfhörer", "Kameras", "Küche", "Möbel", "Beleuchtung", "Spielzeug", "Schuhe", "Taschen", "Uhren",
           "Schmuck", "Zubehör", "Büro", "Werkzeug", "Pflanzen", "Gutscheine", "Sale"],
    "pl": ["Warzywa i owoce", "Nabiał", "Pieczywo", "Mrożonki", "Przekąski", "Napoje", "Kawa", "Herbata", "Wino",
           "Piwo", "Chemia", "Kosmetyki", "Dziecko", "Karma", "Telefony", "Laptopy", "Słuchawki", "Aparaty",
           "Kuchnia", "Meble", "Oświetlenie", "Zabawki", "Buty", "Torby", "Zegarki", "Biżuteria", "Akcesoria",
           "Biuro", "Narzędzia", "Rośliny", "Karty podarunkowe", "Wyprzedaż"],
}

PLACE_CATEGORY = {
    "en": ["Pharmacy", "Bakery", "Gym", "Cafe", "Park", "Library", "Airport", "Train station", "Bus stop",
           "Hospital", "Post office", "Supermarket", "Cinema", "Museum", "Beach", "Office", "Parking",
           "Petrol station", "Restaurant", "Hotel", "School", "Stadium", "Market", "Harbour", "City centre",
           "Bank", "ATM", "Bar", "Pub", "Club", "Theatre", "Zoo", "Church", "Town hall", "Police", "Dentist",
           "Clinic", "Hairdresser", "Laundry", "Car wash", "Charging station", "Bike rental", "Viewpoint",
           "Campsite", "Ski resort", "Shopping centre", "Food court", "Home", "Work"],
    "de": ["Apotheke", "Bäckerei", "Fitnessstudio", "Café", "Park", "Bibliothek", "Flughafen", "Bahnhof",
           "Haltestelle", "Krankenhaus", "Post", "Supermarkt", "Kino", "Museum", "Strand", "Büro", "Parkplatz",
           "Tankstelle", "Restaurant", "Hotel", "Schule", "Stadion", "Markt", "Hafen", "Innenstadt", "Bank",
           "Geldautomat", "Kneipe", "Theater", "Zoo", "Kirche", "Rathaus", "Polizei", "Zahnarzt", "Friseur",
           "Waschanlage", "Ladestation", "Aussichtspunkt", "Campingplatz", "Einkaufszentrum", "Zuhause"],
    "pl": ["Apteka", "Piekarnia", "Siłownia", "Kawiarnia", "Park", "Biblioteka", "Lotnisko", "Dworzec",
           "Przystanek", "Szpital", "Poczta", "Supermarket", "Kino", "Muzeum", "Plaża", "Biuro", "Parking",
           "Stacja paliw", "Restauracja", "Hotel", "Szkoła", "Stadion", "Rynek", "Port", "Centrum", "Bank",
           "Bankomat", "Bar", "Teatr", "Kościół", "Ratusz", "Policja", "Dentysta", "Fryzjer", "Myjnia",
           "Stacja ładowania", "Punkt widokowy", "Kemping", "Galeria handlowa", "Dom", "Praca"],
}

ACTIVITY = {  # calendar and reminder titles with no person in them
    "en": ["Lunch", "Team standup", "Gym", "Dentist", "Flight", "Yoga", "Dinner", "Call", "Haircut", "Training",
           "Breakfast", "Coffee", "Review", "Planning", "Swimming", "Running", "Football", "Piano lesson",
           "Book club", "Date night", "Movie night", "Shopping", "Cleaning", "Laundry", "Meditation", "Workout",
           "Weekly sync", "All hands", "Retro", "Demo", "Deadline", "Pay rent", "Take out the bins",
           "Water the plants", "Grocery run", "School run", "Check-in", "Boarding", "Concert", "Match"],
    "de": ["Mittagessen", "Teammeeting", "Sport", "Zahnarzt", "Flug", "Yoga", "Abendessen", "Anruf", "Friseur",
           "Training", "Frühstück", "Kaffee", "Planung", "Schwimmen", "Laufen", "Fußball", "Klavierstunde",
           "Kinoabend", "Einkaufen", "Putzen", "Wäsche", "Abgabe", "Miete zahlen", "Müll rausbringen",
           "Pflanzen gießen", "Konzert", "Spiel"],
    "pl": ["Obiad", "Spotkanie zespołu", "Siłownia", "Dentysta", "Lot", "Joga", "Kolacja", "Telefon", "Fryzjer",
           "Trening", "Śniadanie", "Kawa", "Planowanie", "Pływanie", "Bieganie", "Piłka nożna", "Lekcja pianina",
           "Wieczór filmowy", "Zakupy", "Sprzątanie", "Pranie", "Termin oddania", "Zapłacić czynsz",
           "Wynieść śmieci", "Podlać kwiaty", "Koncert", "Mecz"],
}

TIME_WORDS = {
    "en": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday",
           "Saturday", "Sunday", "Weekdays", "Weekends", "Every day", "Never", "Today", "Yesterday", "Tomorrow",
           "Last week", "This month", "Morning", "Afternoon", "Evening", "Night", "Now", "Just now", "Soon",
           "January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
           "November", "December", "Spring", "Summer", "Autumn", "Winter"],
    "de": ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag",
           "Samstag", "Sonntag", "Werktags", "Täglich", "Nie", "Heute", "Gestern", "Morgen", "Letzte Woche",
           "Vormittag", "Nachmittag", "Abend", "Nacht", "Jetzt", "Gerade eben", "Januar", "Februar", "März",
           "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember", "Frühling",
           "Sommer", "Herbst", "Winter"],
    "pl": ["Pon", "Wt", "Śr", "Czw", "Pt", "Sob", "Nd", "Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek",
           "Sobota", "Niedziela", "Codziennie", "Nigdy", "Dzisiaj", "Wczoraj", "Jutro", "Zeszły tydzień", "Rano",
           "Popołudnie", "Wieczór", "Noc", "Teraz", "Przed chwilą", "Styczeń", "Luty", "Marzec", "Kwiecień", "Maj",
           "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień", "Wiosna", "Lato",
           "Jesień", "Zima"],
}

# Name-like words of the interface itself: one Capitalised word, often also a given name or a surname.
NAMEISH = {
    "tier": ["Gold", "Silver", "Bronze", "Platinum", "Diamond", "Premium", "Basic", "Pro", "Plus", "Max",
             "Lite", "Starter", "Family", "Student", "Business", "Ultra", "Classic", "Prime", "Elite"],
    "colour": ["Rose", "Amber", "Olive", "Ruby", "Coral", "Ivory", "Hazel", "Jade", "Pearl", "Violet",
               "Lavender", "Indigo", "Scarlet", "Sienna", "Sage", "Mint", "Navy", "Teal", "Crimson", "Saffron",
               "Graphite", "Midnight", "Sky", "Sand", "Slate", "Rosé", "Champagne", "Ebony"],
    "ringtone": ["Chime", "Harmony", "Breeze", "Aurora", "Echo", "Ripple", "Cascade", "Bell", "Melody",
                 "Pulse", "Radiance", "Sunrise", "Twinkle", "Crystal", "Serenity", "Bloom", "Glow", "Summit"],
    "wallpaper": ["Ocean", "Forest", "Meadow", "Horizon", "Sierra", "Savanna", "Glacier", "Canyon", "Dune",
                  "Lagoon", "Tundra", "Valley", "River", "Lake", "Coast", "Island", "Prairie", "Dawn", "Dusk"],
    "model": ["Nova", "Mate", "Pura", "Atlas", "Orion", "Titan", "Phoenix", "Vega", "Luna", "Nexus", "Apex",
              "Zen", "Neo", "Edge", "Flip", "Fold", "Mini", "Air", "Spark", "Pixel"],
    "mode": ["Eco", "Sport", "Comfort", "Night", "Day", "Auto", "Manual", "Silent", "Normal", "Focus",
             "Driving", "Sleep", "Gaming", "Reading", "Vivid", "Natural", "Standard", "Balanced", "Turbo"],
    "size": ["Small", "Medium", "Large", "King", "Queen", "Twin", "Double", "Single", "Regular", "Grande",
             "Compact", "Jumbo", "Petite", "Tall", "Short"],
    "genre": ["Rock", "Jazz", "Soul", "Blues", "Country", "Folk", "Indie", "Pop", "Classical", "Metal", "Punk",
              "Reggae", "Disco", "House", "Techno", "Gospel", "Opera", "Lounge", "Chill"],
    "weather": ["Sunny", "Cloudy", "Storm", "Rain", "Snow", "Frost", "Fog", "Hail", "Wind", "Clear", "Showers",
                "Drizzle", "Thunder", "Mist", "Haze", "Sleet"],
    "zodiac": ["Leo", "Virgo", "Libra", "Aries", "Taurus", "Gemini", "Cancer", "Scorpio", "Sagittarius",
               "Capricorn", "Aquarius", "Pisces"],
    "chess": ["King", "Queen", "Bishop", "Knight", "Rook", "Pawn", "Checkmate"],
}
# The label a slot holding that kind of name-like word shows (EN/DE/PL), so a family can frame it.
NAMEISH_LABEL = {
    "tier": {"en": "Plan", "de": "Tarif", "pl": "Pakiet"},
    "colour": {"en": "Colour", "de": "Farbe", "pl": "Kolor"},
    "ringtone": {"en": "Ringtone", "de": "Klingelton", "pl": "Dzwonek"},
    "wallpaper": {"en": "Wallpaper", "de": "Hintergrund", "pl": "Tapeta"},
    "model": {"en": "Model", "de": "Modell", "pl": "Model"},
    "mode": {"en": "Mode", "de": "Modus", "pl": "Tryb"},
    "size": {"en": "Size", "de": "Größe", "pl": "Rozmiar"},
    "genre": {"en": "Genre", "de": "Genre", "pl": "Gatunek"},
    "weather": {"en": "Weather", "de": "Wetter", "pl": "Pogoda"},
    "zodiac": {"en": "Star sign", "de": "Sternzeichen", "pl": "Znak zodiaku"},
    "chess": {"en": "Piece", "de": "Figur", "pl": "Figura"},
}

PRODUCT = {  # product names in a shop or an order, no brand or person in them
    "en": ["Coffee beans", "Phone case", "Running shoes", "Desk lamp", "Notebook", "Tea set", "Headphones",
           "Water bottle", "Yoga mat", "Backpack", "Wall clock", "Rain jacket", "Wool socks", "Garden hose",
           "Dog food", "Olive oil", "Green tea", "Blue jeans", "Night cream", "Travel adapter", "Bike light",
           "Desk chair", "Kitchen scale", "Board game", "Puzzle", "Sunglasses", "Screen protector",
           "Charging cable", "Power bank", "Scented candle", "Bath towel", "Frying pan", "Rice cooker"],
    "de": ["Kaffeebohnen", "Handyhülle", "Laufschuhe", "Schreibtischlampe", "Notizbuch", "Teeservice",
           "Kopfhörer", "Trinkflasche", "Rucksack", "Wanduhr", "Regenjacke", "Wollsocken", "Olivenöl", "Grüner Tee",
           "Fahrradlicht", "Bürostuhl", "Küchenwaage", "Brettspiel", "Sonnenbrille", "Ladekabel", "Duftkerze",
           "Bratpfanne"],
    "pl": ["Kawa ziarnista", "Etui na telefon", "Buty do biegania", "Lampka", "Notes", "Słuchawki", "Butelka",
           "Plecak", "Zegar ścienny", "Kurtka przeciwdeszczowa", "Skarpety", "Oliwa", "Zielona herbata",
           "Krzesło biurowe", "Waga kuchenna", "Gra planszowa", "Okulary przeciwsłoneczne", "Kabel do ładowania",
           "Świeca zapachowa", "Patelnia"],
}

# Real stock chrome: UI strings of the stock Oniro apps (Settings, Contacts, Files, Camera, App Store, permission
# dialogs) exactly as `eval/train-real/screens.jsonl` shows them, by the slot they sit in. Only interface text:
# no value a dump maker typed, no developer's personal name, nothing from a chat, a saved contact or a note title.
REAL = {
    "title": ["WLAN", "Bluetooth", "Mobile network", "More connectivity options", "Home screen & style",
              "Sounds & vibration", "Add language", "Contacts", "New contact", "Recently deleted", "Oniro App Store",
              "Discover", "Delivery", "Chats"],
    "row": ["Airplane mode", "Mobile data", "SIM management", "Personal hotspot", "Manage data usage", "VPN",
            "ScreenCast", "My wallpaper", "Wallpaper Display", "Home screen settings", "Select from the photo library",
            "Phone ringtone", "Message tone", "Notification tone", "Sound mode", "Volume", "Alarms", "Ringtone",
            "Phone number", "Save to: Phone", "Sort by time", "Select multiple", "About this app", "Trust & safety",
            "Verified developer", "Built from source", "Checked before install", "All languages", "Added", "Size",
            "Version", "API level", "Downloads", "Full name", "Street and number", "Post code and city", "Phone"],
    "value": ["Off", "Default", "Mobile - Unknown", "Fill the screen", "Sound", "Vibrate", "Silent", "English",
              "Simplified Chinese", "Traditional Chinese", "Tibetan", "Uyghur", "Tune Harmony", "Leap", "Rise",
              "简体中文", "繁體中文", "བོད་སྐད།", "ئۇيغۇرچە"],
    "tab": ["Phone", "Contacts", "Favorites", "Discover", "Apps", "Games", "Library", "Photo", "Video", "Popular",
            "Suggested"],
    "button": ["Allow", "Deny", "Get", "Update", "Open", "Installed", "Try again", "See all", "More", "Send",
               "Review order", "Search"],
    "hint": ["Search apps and games", "Name", "Phone", "Message", "Full name", "Street and number",
             "Post code and city"],
    "line": ["Open apps for your device", "No contacts", "No content", "Can't reach the store",
             "Check your connection and try again.", "Allow Contacts to access your contacts?",
             "Used to manage contacts.", "The store has confirmed who publishes this app.",
             "The download is matched against the SHA-256 the store published.",
             "OpenHarmony Oniro test app for hardware features",
             "For Settings and other features, tap or swipe up on the arrow at the bottom.",
             "Files will be permanently deleted after the number of days shown (up to 30 days).",
             ("To improve positioning accuracy, apps and services can scan for WLAN networks even when WLAN is "
              "disabled. You can change this in Advanced settings."),
             "Ringtones (Ringer, Messages, Notifications)", "Media (Music, Videos, Games)",
             "Demo app, synthetic data"],
    "category": ["Utility", "Essential Apps", "Casual Game", "Official Example", "System Tool", "Weather", "Browser",
                 "Game", "Health", "Video", "App Center"],
    "app": ["Oniro App Store", "Oniro Browser", "Oniro HW Tester", "VLC", "OpenCalc", "F-OH", "MyMeteo",
            "Solitaire", "Tetris", "Eclipse Oniro for OpenHarmony"],
}

# Stock OpenHarmony chrome in EN/DE/PL: the real strings above plus the rest of the stock apps' interface, written
# from general OpenHarmony conventions (never from the test sets or the dumps), by slot.
STOCK = {
    "title": {
        "en": REAL["title"] + ["Settings", "About device", "Language & region", "Notifications", "Apps", "Storage",
                               "Users & accounts", "Display & brightness", "Battery", "Privacy", "Security",
                               "System & updates", "Accessibility", "Files", "Gallery", "Camera", "Notes",
                               "Phone", "Favorites", "Call log", "Groups", "Permissions", "Biometrics & password",
                               "Date & time", "Location", "Paired devices", "Hotspot", "Data usage"],
        "de": ["Einstellungen", "WLAN", "Bluetooth", "Mobilfunknetz", "Weitere Verbindungen", "Startbildschirm & Stil",
               "Töne & Vibration", "Sprache hinzufügen", "Kontakte", "Neuer Kontakt", "Zuletzt gelöscht",
               "Über das Gerät", "Sprache & Region", "Benachrichtigungen", "Apps", "Speicher", "Nutzer & Konten",
               "Anzeige & Helligkeit", "Akku", "Datenschutz", "Sicherheit", "System & Updates", "Dateien",
               "Galerie", "Kamera", "Notizen", "Telefon", "Favoriten", "Anrufliste", "Gruppen", "Berechtigungen",
               "Datum & Uhrzeit", "Standort", "Gekoppelte Geräte"],
        "pl": ["Ustawienia", "WLAN", "Bluetooth", "Sieć komórkowa", "Więcej połączeń", "Ekran główny i styl",
               "Dźwięki i wibracje", "Dodaj język", "Kontakty", "Nowy kontakt", "Ostatnio usunięte",
               "O urządzeniu", "Język i region", "Powiadomienia", "Aplikacje", "Pamięć", "Użytkownicy i konta",
               "Wyświetlacz i jasność", "Bateria", "Prywatność", "Bezpieczeństwo", "System i aktualizacje",
               "Pliki", "Galeria", "Aparat", "Notatki", "Telefon", "Ulubione", "Rejestr połączeń", "Grupy",
               "Uprawnienia", "Data i godzina", "Lokalizacja", "Sparowane urządzenia"],
    },
    "row": {
        "en": REAL["row"] + ["Dark mode", "Brightness", "Auto-rotate", "Font size", "Screen timeout", "Do not disturb",
                             "Vibrate on ring", "Keyboard sounds", "Lock screen", "Screen lock password",
                             "Fingerprint", "Face unlock", "App permissions", "Location services", "Battery saver",
                             "Battery usage", "Storage cleanup", "Software update", "Developer options", "Reset",
                             "Backup & restore", "System navigation", "Date & time", "Languages", "Region",
                             "Input method", "Notification style", "Show on lock screen", "Banners", "Badges",
                             "Allow notifications", "Paired devices", "Available devices", "Rename this device",
                             "Received files", "Saved networks", "Add network", "More settings", "Advanced settings",
                             "Model", "Software version", "Build number", "Processor", "Memory", "Storage", "IMEI",
                             "Status", "Legal information", "Open source licenses", "Wallpaper", "Theme",
                             "Icon style", "Hide notch", "Usage time", "Data saver", "Cellular data", "Groups",
                             "My card", "Blocked numbers", "Import/Export", "Merge duplicates", "Call settings",
                             "Voicemail", "Speed dial", "Recent", "Documents", "Internal storage", "Images",
                             "Audio", "Archives", "Installation packages"],
        "de": ["Flugmodus", "Mobile Daten", "SIM-Verwaltung", "Persönlicher Hotspot", "Datennutzung verwalten",
               "VPN", "Bildschirmübertragung", "Mein Hintergrund", "Startbildschirm-Einstellungen", "Klingelton",
               "Nachrichtenton", "Benachrichtigungston", "Tonmodus", "Lautstärke", "Wecker", "Telefonnummer",
               "Nach Zeit sortieren", "Mehrere auswählen", "Über diese App", "Größe", "Version", "Downloads",
               "Dunkelmodus", "Helligkeit", "Automatisch drehen", "Schriftgröße", "Bildschirm-Timeout",
               "Nicht stören", "Sperrbildschirm", "Fingerabdruck", "Gesichtserkennung", "App-Berechtigungen",
               "Standortdienste", "Energiesparmodus", "Softwareupdate", "Entwickleroptionen", "Zurücksetzen",
               "Sichern & wiederherstellen", "Sprachen", "Region", "Eingabemethode", "Benachrichtigungen zulassen",
               "Gekoppelte Geräte", "Verfügbare Geräte", "Gerät umbenennen", "Empfangene Dateien",
               "Gespeicherte Netzwerke", "Netzwerk hinzufügen", "Weitere Einstellungen", "Erweiterte Einstellungen",
               "Modell", "Softwareversion", "Build-Nummer", "Prozessor", "Arbeitsspeicher", "Speicher",
               "Hintergrund", "Design", "Gruppen", "Meine Karte", "Blockierte Nummern", "Mailbox", "Zuletzt",
               "Dokumente", "Interner Speicher", "Bilder"],
        "pl": ["Tryb samolotowy", "Dane mobilne", "Zarządzanie kartami SIM", "Osobisty hotspot",
               "Zarządzaj użyciem danych", "VPN", "Przesyłanie ekranu", "Moja tapeta", "Ustawienia ekranu głównego",
               "Dzwonek telefonu", "Dźwięk wiadomości", "Dźwięk powiadomień", "Tryb dźwięku", "Głośność", "Alarmy",
               "Numer telefonu", "Sortuj według czasu", "Zaznacz kilka", "O aplikacji", "Rozmiar", "Wersja",
               "Pobrania", "Tryb ciemny", "Jasność", "Autoobracanie", "Rozmiar czcionki", "Wygaszanie ekranu",
               "Nie przeszkadzać", "Ekran blokady", "Odcisk palca", "Rozpoznawanie twarzy", "Uprawnienia aplikacji",
               "Usługi lokalizacji", "Oszczędzanie baterii", "Aktualizacja oprogramowania", "Opcje programisty",
               "Resetuj", "Kopia zapasowa i przywracanie", "Języki", "Region", "Metoda wprowadzania",
               "Zezwalaj na powiadomienia", "Sparowane urządzenia", "Dostępne urządzenia", "Zmień nazwę urządzenia",
               "Odebrane pliki", "Zapisane sieci", "Dodaj sieć", "Więcej ustawień", "Ustawienia zaawansowane",
               "Model", "Wersja oprogramowania", "Numer kompilacji", "Procesor", "Pamięć", "Tapeta", "Motyw",
               "Grupy", "Moja wizytówka", "Zablokowane numery", "Poczta głosowa", "Ostatnie", "Dokumenty",
               "Pamięć wewnętrzna", "Obrazy"],
    },
    "value": {  # a row's right-hand value or second line
        "en": REAL["value"] + ["On", "Never", "Always", "Automatic", "Not set", "None", "Connected", "Not connected",
                               "Paired", "Saved", "Saved, encrypted", "Encrypted", "Open", "Disabled", "Enabled",
                               "Standard", "Large", "Small", "Follow system", "30 seconds", "Allowed", "Denied",
                               "Ask every time", "While in use", "Only this time", "Up to date", "Unknown",
                               "Mobile", "Work", "Home", "Other", "Ring", "Classic", "Natural", "Vivid",
                               "Unknown number", "Outgoing", "Missed", "Incoming", "Gestures", "Three-key navigation",
                               "Sound & vibration", "Banners and sounds", "Silent notifications"],
        "de": ["Aus", "An", "Standard", "Nie", "Immer", "Automatisch", "Nicht festgelegt", "Keine", "Verbunden",
               "Nicht verbunden", "Gekoppelt", "Gespeichert", "Verschlüsselt", "Offen", "Deaktiviert",
               "Aktiviert", "Groß", "Klein", "Wie System", "30 Sekunden", "Erlaubt", "Abgelehnt", "Jedes Mal fragen",
               "Bei Nutzung", "Nur dieses Mal", "Aktuell", "Unbekannt", "Mobil", "Arbeit", "Privat", "Andere",
               "Ton", "Vibrieren", "Lautlos", "Deutsch", "Englisch", "Ausgehend", "Verpasst", "Eingehend",
               "Gesten", "Mobil - Unbekannt"],
        "pl": ["Wył.", "Wł.", "Domyślne", "Nigdy", "Zawsze", "Automatycznie", "Nie ustawiono", "Brak", "Połączono",
               "Nie połączono", "Sparowano", "Zapisano", "Zabezpieczona", "Otwarta", "Wyłączone", "Włączone", "Duży",
               "Mały", "Jak system", "30 sekund", "Dozwolone", "Odmówiono", "Pytaj za każdym razem",
               "Podczas używania", "Tylko tym razem", "Aktualne", "Nieznany", "Komórka", "Praca", "Dom", "Inne",
               "Dźwięk", "Wibracje", "Cichy", "Polski", "Angielski", "Wychodzące", "Nieodebrane", "Przychodzące",
               "Gesty", "Komórka - Nieznany"],
    },
    "tab": {
        "en": REAL["tab"] + ["Recent", "Albums", "Browse", "Calls", "Updates", "Categories", "Me", "Moments",
                             "Keypad", "Groups", "All", "Notes", "To-dos", "Portrait", "Night", "More"],
        "de": ["Telefon", "Kontakte", "Favoriten", "Entdecken", "Apps", "Spiele", "Bibliothek", "Foto", "Video",
               "Zuletzt", "Alben", "Durchsuchen", "Anrufe", "Updates", "Kategorien", "Ich", "Tastenfeld",
               "Gruppen", "Alle", "Notizen", "Porträt", "Nacht", "Mehr"],
        "pl": ["Telefon", "Kontakty", "Ulubione", "Odkrywaj", "Aplikacje", "Gry", "Biblioteka", "Zdjęcie", "Wideo",
               "Ostatnie", "Albumy", "Przeglądaj", "Połączenia", "Aktualizacje", "Kategorie", "Ja", "Klawiatura",
               "Grupy", "Wszystkie", "Notatki", "Portret", "Noc", "Więcej"],
    },
    "button": {
        "en": REAL["button"] + ["Cancel", "OK", "Done", "Save", "Delete", "Allow while using the app",
                                "Allow only this time", "Don't allow", "Settings", "Got it", "Turn on", "Close",
                                "Uninstall", "Clear data", "Force stop", "Restore", "Share", "Rename", "Call",
                                "Edit", "Add", "Create", "Skip", "Next"],
        "de": ["Erlauben", "Ablehnen", "Laden", "Aktualisieren", "Öffnen", "Installiert", "Erneut versuchen",
               "Alle anzeigen", "Mehr", "Senden", "Suchen", "Abbrechen", "OK", "Fertig", "Speichern", "Löschen",
               "Bei Nutzung der App erlauben", "Nur dieses Mal", "Nicht erlauben", "Einstellungen", "Verstanden",
               "Einschalten", "Schließen", "Deinstallieren", "Daten löschen", "Beenden erzwingen", "Teilen",
               "Umbenennen", "Anrufen", "Bearbeiten", "Hinzufügen"],
        "pl": ["Zezwól", "Odmów", "Pobierz", "Aktualizuj", "Otwórz", "Zainstalowano", "Spróbuj ponownie",
               "Zobacz wszystko", "Więcej", "Wyślij", "Szukaj", "Anuluj", "OK", "Gotowe", "Zapisz", "Usuń",
               "Zezwalaj podczas używania aplikacji", "Tylko tym razem", "Nie zezwalaj", "Ustawienia", "Rozumiem",
               "Włącz", "Zamknij", "Odinstaluj", "Wyczyść dane", "Wymuś zatrzymanie", "Udostępnij", "Zmień nazwę",
               "Zadzwoń", "Edytuj", "Dodaj"],
    },
    "section": {  # a list's group header
        "en": ["Sound mode", "Volume", "Paired devices", "Available devices", "Saved networks", "Available networks",
               "Personal", "Accounts", "Device", "Connections", "Display", "System", "General", "Recently used",
               "All apps", "System apps", "Added", "All languages", "Suggested", "Popular", "Favorites",
               "Frequently contacted", "Starred", "Groups", "Today", "Yesterday", "Earlier", "Albums",
               "Other albums", "Locations", "Storage", "Trust & safety", "About this app", "Notifications",
               "Permissions", "Advanced"],
        "de": ["Tonmodus", "Lautstärke", "Gekoppelte Geräte", "Verfügbare Geräte", "Gespeicherte Netzwerke",
               "Verfügbare Netzwerke", "Persönlich", "Konten", "Gerät", "Verbindungen", "Anzeige", "System",
               "Allgemein", "Zuletzt verwendet", "Alle Apps", "System-Apps", "Hinzugefügt", "Alle Sprachen",
               "Vorschläge", "Beliebt", "Favoriten", "Häufig kontaktiert", "Gruppen", "Heute", "Gestern", "Früher",
               "Alben", "Orte", "Speicher", "Berechtigungen", "Erweitert"],
        "pl": ["Tryb dźwięku", "Głośność", "Sparowane urządzenia", "Dostępne urządzenia", "Zapisane sieci",
               "Dostępne sieci", "Osobiste", "Konta", "Urządzenie", "Połączenia", "Wyświetlacz", "System", "Ogólne",
               "Ostatnio używane", "Wszystkie aplikacje", "Aplikacje systemowe", "Dodane", "Wszystkie języki",
               "Sugerowane", "Popularne", "Ulubione", "Częste kontakty", "Grupy", "Dzisiaj", "Wczoraj",
               "Wcześniej", "Albumy", "Miejsca", "Pamięć", "Uprawnienia", "Zaawansowane"],
    },
    "hint": {
        "en": REAL["hint"] + ["Search", "Search settings", "Search files", "Search contacts", "Search notes",
                              "Phone number", "Email", "Company", "Address", "Notes", "Enter a name",
                              "Network name", "Password"],
        "de": ["Suchen", "Einstellungen durchsuchen", "Dateien suchen", "Kontakte suchen", "Name", "Telefon",
               "Telefonnummer", "E-Mail", "Firma", "Adresse", "Notizen", "Nachricht", "Netzwerkname", "Passwort"],
        "pl": ["Szukaj", "Szukaj w ustawieniach", "Szukaj plików", "Szukaj kontaktów", "Imię i nazwisko",
               "Telefon", "Numer telefonu", "E-mail", "Firma", "Adres", "Notatki", "Wiadomość", "Nazwa sieci",
               "Hasło"],
    },
    "line": {  # empty states, summaries, dialog bodies and hints with no value in them
        "en": REAL["line"] + ["Account, cloud & more", "WLAN, Bluetooth, mobile network", "No recent calls",
                              "No favorites", "No files", "No notes", "No notifications", "Searching for devices…",
                              "Visible to nearby devices", "Turn on Bluetooth to connect to nearby devices.",
                              "Used to take photos and record videos.", "Used to access your files.",
                              "Used to show your location.", "Used to send notifications.",
                              "Changes take effect after a restart.", "Tap to add a contact.",
                              "Items are kept for 30 days.", "Apps can't use this permission.",
                              "Swipe up to see all apps.", "Updated recently", "Connected devices appear here."],
        "de": ["Konto, Cloud & mehr", "WLAN, Bluetooth, Mobilfunknetz", "Keine Kontakte", "Keine Inhalte",
               "Keine letzten Anrufe", "Keine Favoriten", "Keine Dateien", "Keine Notizen",
               "Keine Benachrichtigungen", "Suche nach Geräten…", "Für Geräte in der Nähe sichtbar",
               "Wird zum Verwalten von Kontakten verwendet.", "Wird zum Aufnehmen von Fotos verwendet.",
               "Änderungen gelten nach einem Neustart.", "Tippen, um einen Kontakt hinzuzufügen.",
               "Verbindung prüfen und erneut versuchen.", "Der Store ist nicht erreichbar."],
        "pl": ["Konto, chmura i więcej", "WLAN, Bluetooth, sieć komórkowa", "Brak kontaktów", "Brak zawartości",
               "Brak ostatnich połączeń", "Brak ulubionych", "Brak plików", "Brak notatek", "Brak powiadomień",
               "Wyszukiwanie urządzeń…", "Widoczne dla urządzeń w pobliżu", "Służy do zarządzania kontaktami.",
               "Służy do robienia zdjęć.", "Zmiany zaczną działać po ponownym uruchomieniu.",
               "Dotknij, aby dodać kontakt.", "Sprawdź połączenie i spróbuj ponownie.",
               "Nie można połączyć ze sklepem."],
    },
    "category": {
        "en": REAL["category"] + ["Tools", "Education", "Music", "Photography", "Productivity", "Communication",
                                  "Finance", "Travel", "Shopping", "News", "Puzzle", "Action", "Strategy"],
        "de": ["Werkzeuge", "Unverzichtbare Apps", "Gelegenheitsspiel", "Offizielles Beispiel", "Systemtool",
               "Wetter", "Browser", "Spiel", "Gesundheit", "Video", "Bildung", "Musik", "Fotografie",
               "Produktivität", "Kommunikation", "Finanzen", "Reisen", "Puzzle"],
        "pl": ["Narzędzia", "Niezbędne aplikacje", "Gra casualowa", "Oficjalny przykład", "Narzędzie systemowe",
               "Pogoda", "Przeglądarka", "Gra", "Zdrowie", "Wideo", "Edukacja", "Muzyka", "Fotografia",
               "Produktywność", "Komunikacja", "Finanse", "Podróże", "Łamigłówki"],
    },
    "app": {  # app and publisher names on the store and the launcher: public, never personal
        "en": REAL["app"] + ["Settings", "Contacts", "Files", "Gallery", "Camera", "Notes", "Clock", "Calendar",
                             "Calculator", "Phone", "Messages", "Music", "Weather", "Browser", "Notepad", "Compass",
                             "OpenHarmony Samples", "Oniro Project", "Demo Chat", "Demo Shop"],
        "de": REAL["app"] + ["Einstellungen", "Kontakte", "Dateien", "Galerie", "Kamera", "Notizen", "Uhr",
                             "Kalender", "Rechner", "Telefon", "Nachrichten", "Musik", "Wetter"],
        "pl": REAL["app"] + ["Ustawienia", "Kontakty", "Pliki", "Galeria", "Aparat", "Notatki", "Zegar",
                             "Kalendarz", "Kalkulator", "Telefon", "Wiadomości", "Muzyka", "Pogoda"],
    },
}

POOLS = {"status": STATUS, "menu": MENU, "header": HEADERS, "category": CATEGORY,
         "product_category": PRODUCT_CATEGORY, "place_category": PLACE_CATEGORY, "activity": ACTIVITY,
         "time": TIME_WORDS, "product": PRODUCT}
WORD = re.compile(r"[^\W\d_]+")


def usable(g: Gen, s: str) -> bool:
    """No identifying test or pairs value, and (training files) no held-out residue word: those words are
    positives only in dev files, so a training file must not teach them as harmless either."""
    if g.screen_block.search(s):
        return False
    return g.allow_unseen or not any(w.lower() in g.p.unseen for w in WORD.findall(s))


def _choose(g: Gen, opts: list[str]) -> str:
    for _ in range(50):
        s = g.r.choice(opts)
        if usable(g, s):
            return s
    raise RuntimeError("no usable chrome string in 50 tries")


def pick(g: Gen, pool: str) -> str:
    """One string from a pool in the screen's language (`g.lang`); `nameish` draws across its kinds."""
    if pool == "nameish":
        return nameish(g)[1]
    return _choose(g, POOLS[pool][g.lang])


def nameish(g: Gen, kind: str | None = None) -> tuple[str, str]:
    """(label in g.lang, word): a name-like interface word and the label its slot shows ("Colour", "Rose")."""
    kind = kind or g.r.choice(sorted(NAMEISH))
    return NAMEISH_LABEL[kind][g.lang], _choose(g, NAMEISH[kind])


def stock(g: Gen, kind: str) -> str:
    """One stock OpenHarmony interface string for a slot kind (`STOCK`: title, row, value, tab, button, section,
    hint, line, category, app) in the screen's language."""
    return _choose(g, STOCK[kind][g.lang])


def real(g: Gen, kind: str) -> str:
    """One string of the real stock chrome (`REAL`, English as the emulator shows it) for a slot kind."""
    return _choose(g, REAL[kind])
