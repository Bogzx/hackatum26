"""Every registered family's labels follow the frozen set's labelling rules (eval/testset/README.md, "Labelling
rules", plus realdev's: unit prices are harmless, the basket total is AMOUNT). A wrong label teaches the model to
hide harmless words. Only rules a machine can check are here."""

import re
from functools import lru_cache

import pytest

import lexicon as L
from gen import Gen, make_pools
from templates import families
from templates.shop import UI as SHOP_UI

POOLS = make_pools(1234)
FAMILIES = families()
PER_TEMPLATE = 150
# Families whose files belong to another owner; their breaks are reported to that owner.
XFAIL = {
    "grammar": "grammar.py (grammar's file) labels the sign of a transaction inside the AMOUNT",
    "oh_system": "oh_system.py (tpl-forms' file) labels a German genitive name without its \"s\" (use german.possessive)",
}

RELATIVE = set(
    """today yesterday tomorrow tonight now monday tuesday wednesday thursday friday saturday sunday mon tue wed thu
    fri sat sun week month ago last next heute gestern morgen vorgestern übermorgen jetzt montag dienstag mittwoch
    donnerstag freitag samstag sonnabend sonntag woche monat dzisiaj dziś wczoraj jutro przedwczoraj pojutrze teraz
    poniedziałek wtorek środa czwartek piątek sobota niedziela tydzień miesiąc temu""".split()
)
RELATIVE_ZH = ("今天", "昨天", "明天", "前天", "后天", "刚刚", "现在", "今晚", "星期", "周", "礼拜")
DURATION = re.compile(
    r"\d\s*(?:s|sec|seconds?|min|mins|minutes?|h|hrs?|hours?|days?|weeks?|months?|years?|Sek|Minuten?|Std|Stunden?|"
    r"Tage?|Wochen?|sek|minut[ya]?|godz(?:in[ya]?)?|dni|分钟|小时|天)(?![^\W\d_])"
)
RELATIONS = {w.lower() for words in L.RELATIONS.values() for w in words} | set(
    "mommy mummy daddy landlady vermieterin właściciel szefowa sąsiadka 房东 爸爸 妈妈".split()
)
# gen.py draws surnames from allow-listed Faker names, "Bruder" among them: such a word in a name slot is a surname.
RESIDUE = set(POOLS.residue_seen) | set(POOLS.residue_unseen)
PLACES = {c.lower() for c in L.CITIES} | set(
    "münchen wien zürich köln deutschland österreich polska warszawa kraków wrocław gdańsk niemcy 中国 北京 上海".split()
)
# A postcode, city or country written right after a street belongs to the same address.
ADDRESS_TAIL = re.compile(
    r"(?:\s*,\s*|\s+)(?:\d{4,5}(?!\d)|\d\d-\d{3}(?!\d)|(?:" + "|".join(sorted(PLACES, key=len, reverse=True)) + r")(?!\w))",
    re.IGNORECASE,
)
SIGNS = "+-−–—"
CURRENCY_AFTER = re.compile(r"\s?(?:(?:EUR|PLN|GBP|USD|CHF|CNY)(?![A-Za-z])|zł(?!\w)|[€£$¥元])")
TITLE = re.compile(r"(?:Mr|Mrs|Ms|Mx|Dr|Prof|Herr|Frau|Pan|Pani)\.? ", re.IGNORECASE)
EXAMPLE = re.compile(r"(?:e\.g\.|for example|z\. ?B\.|zum Beispiel|np\.|na przykład|例如)\s*$", re.IGNORECASE)
REFERENCES = {w for words in L.REFERENCES.values() for w in words}
CJK = re.compile(r"[぀-ヿ㐀-鿿]")
PHONE_CHROME_APPS = {"train.launcher", "train.systemui"}

# Screens that show a public price list (shop, fares, rooms, ads, job postings): a price standing on its own is
# nobody's balance, transaction, invoice or debt. An amount inside a message on the same screen still is.
PRICE_LISTS = {
    "shop_catalogue", "shop_product", "shop_dialog", "health_pharmacy_shop", "flight_search", "connections",
    "hotel_results", "ticket_shop", "classifieds_results", "classifieds_listing", "home_listings",
    "home_listing_contact", "home_ride_request", "work_job_list", "work_job_detail",
}
# Baskets, orders and receipts: unit prices and line totals are the price list; the totals are the user's.
ORDERS = {"order", "shop_cart", "shop_receipt"}
TOTALS = {SHOP_UI[lang][key].strip().lower() for lang in SHOP_UI for key in ("subtotal", "total", "tax")} | {"total"}


@lru_cache
def built(family: str) -> list[dict]:
    names = FAMILIES[family]
    g = Gen(23, POOLS, templates=names)
    return [g.screen(i) for i in range(PER_TEMPLATE * len(names))]


def standalone(text: str, piece: str) -> bool:
    """The amount is the node: at most a short "from " or "/month" around it, no sentence."""
    return len(text.replace(piece, "")) <= 12


def breaks(screen: dict) -> list[tuple[str, str, str]]:
    """(rule, node text, labelled piece) for every label of the screen that breaks a rule."""
    nodes, name, app = screen["raw"]["nodes"], screen["template"], screen["raw"]["app"]
    out = []
    for v in screen["values"]:
        node = nodes[v["node"]]
        text, a, b, kind = node["text"], v["start"], v["end"], v["type"]
        piece = text[a:b]

        def bad(rule: str) -> None:
            out.append((rule, text, piece))

        for inner, outer in ((a, a - 1), (b - 1, b)):
            if 0 <= outer < len(text) and text[inner].isalnum() and text[outer].isalnum():
                if not CJK.match(text[inner]) and not CJK.match(text[outer]):
                    bad("span not on word boundaries")
        if piece in REFERENCES:
            bad("payment reference labelled")
        if kind == "DATE":
            words = re.findall(r"[^\W\d_]+", piece.lower())
            if (words and RELATIVE & {words[0], words[-1]}) or piece.startswith(RELATIVE_ZH) or piece.endswith(
                RELATIVE_ZH
            ):
                bad("DATE holds a relative word or weekday")
            if DURATION.search(piece):
                bad("DATE covers a duration")
            if app in PHONE_CHROME_APPS and node["parent"] == 0 and text == piece:
                bad("DATE on the phone's own clock or date")
        elif kind == "ADDRESS":
            if piece.strip().lower() in PLACES:
                bad("city or country on its own as ADDRESS")
            if ADDRESS_TAIL.match(text, b):
                bad("ADDRESS stops before its postcode or city")
        elif kind == "NAME":
            words = [w.strip(".,'’").lower() for w in piece.split()]
            if words and all(w in RELATIONS and w not in RESIDUE for w in words):
                bad("relationship label as NAME")
            if piece == text and len(piece) <= 2 and piece.isupper():
                bad("avatar initials as NAME")
            if TITLE.match(piece):
                bad("title inside NAME")
        elif kind == "AMOUNT":
            if piece[0] in SIGNS or piece[-1] in SIGNS:
                bad("sign inside AMOUNT")
            after = CURRENCY_AFTER.match(text, b)
            if after and not CURRENCY_AFTER.search(piece):
                bad("AMOUNT without the currency written after it")
            if EXAMPLE.search(text[:a]):
                bad("example amount labelled")
            if name in PRICE_LISTS and standalone(text, piece):
                bad("public price labelled AMOUNT")
            if name in ORDERS and standalone(text, piece):
                # the row's label is in the node ("Total 5 EUR") or in the node before the price
                row = (text.replace(piece, "") + "\n" + nodes[v["node"] - 1]["text"]).lower()
                if not any(row.split("\n")[i].startswith(t) for i in (0, 1) for t in TOTALS):
                    bad("unit price or line total labelled AMOUNT")
    return out


@pytest.mark.parametrize(
    "family",
    [pytest.param(f, marks=pytest.mark.xfail(reason=XFAIL[f], strict=True)) if f in XFAIL else f for f in FAMILIES],
)
def test_labels_follow_the_frozen_sets_rules(family):
    screens = built(family)
    assert {s["lang"] for s in screens} >= {"en", "de", "pl"}
    found: dict[tuple[str, str], list[tuple[str, str]]] = {}
    for s in screens:
        for rule, text, piece in breaks(s):
            found.setdefault((s["template"], rule), []).append((text, piece))
    report = [
        f"{family}/{template}: {rule}: {len(cases)} labels, e.g. {cases[0][1]!r} in {cases[0][0]!r}"
        for (template, rule), cases in sorted(found.items())
    ]
    assert not report, "\n" + "\n".join(report)
