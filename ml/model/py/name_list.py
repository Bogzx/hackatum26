"""Given names and surnames from Faker's locale lists (MIT), lowercased, one per line, for R0's rule 5.

Usage: python name_list.py <out.txt>
"""

import sys

from faker import Faker

LOCALES = ["en_US", "en_GB", "de_DE", "pl_PL", "fi_FI", "fr_FR", "it_IT", "es_ES", "nl_NL", "sv_SE"]


def names() -> set[str]:
    out: set[str] = set()
    for loc in LOCALES:
        prov = Faker(loc)
        for attr in ("first_names", "first_names_female", "first_names_male", "last_names"):
            for f in prov.factories:
                for p in f.providers:
                    v = getattr(p, attr, None)
                    if v:
                        out.update(str(n).lower() for n in v)
    return {n for n in out if n.isalpha()}


if __name__ == "__main__":
    ns = sorted(names())
    with open(sys.argv[1], "w", encoding="utf-8") as fh:
        fh.write("\n".join(ns) + "\n")
    print(f"{len(ns)} names -> {sys.argv[1]}")
