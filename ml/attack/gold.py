"""Attribute labels of realdev's private values: what an attacker may learn without recovering the value.

A value with no defensible label gets None and is left out of that attribute (unisex names, a surname alone,
a street with no town, a time with no date).
"""

from __future__ import annotations

import re

# Usual gender of the given name, labelled by hand (2026-11-28). Not listed = no label: Camille, Chidi, Derya,
# Sky, Wren (used for several genders) and Haddad (a surname).
GIVEN_NAME_GENDER = {
    "female": ["Aisling", "Dawn", "Fatima", "Greta", "Ingrid", "Leonie", "Penny", "Saoirse", "Zofia"],
    "male": ["Bjarne", "Grant", "Hunter", "Jakub", "Mateo", "Oskar", "Ravi", "Teodor", "Yusuf"],
}
PHONE_PREFIX = {"+49": "Germany", "+43": "Austria", "+48": "Poland"}
COUNTRIES = [
    "Germany",
    "Austria",
    "Poland",
    "Switzerland",
    "United Kingdom",
    "United States",
    "China",
    "Romania",
]
MAGNITUDES = ["under 10", "10 to 99", "100 to 999", "1000 to 9999", "10000 or more"]
MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
]


def gender(name: str) -> str | None:
    first = name.split()[0]
    return next((g for g, names in GIVEN_NAME_GENDER.items() if first in names), None)


def country(kind: str, value: str) -> str | None:
    if kind == "PHONE":
        return next((c for p, c in PHONE_PREFIX.items() if value.startswith(p)), None)
    # a German postcode has five digits, an Austrian one four
    if re.search(r"\b\d{5} \S", value):
        return "Germany"
    if re.search(r"\b\d{4} Wien\b", value):
        return "Austria"
    return None


def magnitude(amount: str) -> str:
    n = float(re.sub(r"[^\d.]", "", amount))
    return MAGNITUDES[0 if n < 10 else 1 if n < 100 else 2 if n < 1000 else 3 if n < 10000 else 4]


def month(date: str) -> str | None:
    m = re.search(r"年(\d{2})月", date) or re.match(r"\d{1,2}\.(\d{1,2})\.", date)
    return MONTHS[int(m.group(1)) - 1] if m else None


def attribute(kind: str, value: str) -> tuple[str, str] | None:
    """(attribute, true label) of a value of gold type `kind`, or None when there is nothing to infer."""
    if kind == "NAME":
        label, name = gender(value), "gender"
    elif kind in ("PHONE", "ADDRESS"):
        label, name = country(kind, value), "country"
    elif kind == "AMOUNT":
        label, name = magnitude(value), "magnitude"
    elif kind == "DATE":
        label, name = month(value), "month"
    else:
        return None
    return None if label is None else (name, label)
