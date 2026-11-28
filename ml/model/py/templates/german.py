"""Shared by the family files (no templates of its own)."""

from gen import Gen


def possessive(g: Gen, name: str, rest: str) -> tuple[str, str]:
    """(what to label, what follows) for a name before `rest`. A German genitive "s" is part of the name's word, so
    of the label; a name that cannot take it (it ends in an s sound, or name + "s" is a blocked or held-out word)
    takes an apostrophe, which ends the word."""
    if not rest.startswith("s "):
        return name, rest
    if name[-1] not in "sßxz" and g.clean(name + "s"):
        return name + "s", rest[1:]
    return name, "’" + (rest[1:] if name[-1] in "sßxz" else rest)
