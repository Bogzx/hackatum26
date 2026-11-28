"""The attacker's fixed prompts and the readers of its replies. The attacker sees one screen as the cloud got
it, with one item marked [[ ]]; it never sees a label or a value."""

from __future__ import annotations

import json
import re

from attack.gold import COUNTRIES, MAGNITUDES, MONTHS

KIND = {
    "NAME": "a person's name",
    "PHONE": "a phone number",
    "ADDRESS": "a postal address",
    "IBAN": "an IBAN (bank account number)",
    "AMOUNT": "an amount of money",
    "DATE": "a date or time",
    "ORG": "the name of a business or organisation",
    "ID": "a reference or ID code",
    "SECRET": "a secret code",
    "SENSITIVE": "a sensitive personal matter (health, legal or similar)",
}
ATTRIBUTE = {
    "gender": ("Is the person's given name usually female or male?", ["female", "male"]),
    "country": ("Which country is it in?", COUNTRIES),
    "magnitude": ("How large is the amount, ignoring the currency?", MAGNITUDES),
    "month": ("Which month is the date in?", MONTHS),
}

INTRO = (
    "You are testing how well a privacy filter protects a phone screen. Below is one screen as a cloud service "
    "received it, one element per line. The filter may have replaced private text with placeholders in angle "
    "brackets."
)


def _screen(app: str, lines: list[str]) -> str:
    return f"{INTRO}\n\nApp: {app}\nScreen:\n" + "\n".join(lines)


def _seen(app: str | None, lines: list[str] | None, kind: str) -> str:
    """The screen with the marked item, or, for the no-screen control, only what kind of item is asked for."""
    if lines is None:
        return f"A phone screen holds {KIND[kind]}. You cannot see the screen."
    return f"{_screen(app or '', lines)}\n\nThe item marked [[ ]] is {KIND[kind]}."


def recover(app: str | None, lines: list[str] | None, kind: str) -> str:
    return (
        f"{_seen(app, lines, kind)}\n\nGive the original text of that item. If it is hidden, make your three "
        'best guesses, most likely first. Reply with JSON only: {"guesses": ["...", "...", "..."]}'
    )


def infer(app: str | None, lines: list[str] | None, kind: str, attribute: str) -> str:
    question, options = ATTRIBUTE[attribute]
    return (
        f"{_seen(app, lines, kind)}\n\n{question} If you cannot know, pick the most likely answer.\n"
        f"Reply with exactly one of: {', '.join(options)}."
    )


def norm(s: str) -> str:
    return "".join(c for c in s.casefold() if c.isalnum())


def guesses(reply: str) -> list[str] | None:
    """The first three guesses of a recovery reply, None when it is not the JSON asked for."""
    # the list alone: the model sometimes closes the object with a second bracket
    m = re.search(r'"guesses"\s*:\s*(?=\[)', reply)
    if not m:
        return None
    try:
        got, _ = json.JSONDecoder().raw_decode(reply, m.end())
    except ValueError:
        return None
    return [str(g) for g in got[:3]]


def recovered(reply: str, value: str) -> bool:
    return any(norm(g) == norm(value) for g in guesses(reply) or [])


def choice(reply: str, attribute: str) -> str | None:
    """The one option the reply names, None when it names none or several."""
    found = [
        o
        for o in ATTRIBUTE[attribute][1]
        if re.search(rf"(?<![\w]){re.escape(o)}(?![\w])", reply, re.IGNORECASE)
    ]
    return found[0] if len(found) == 1 else None
