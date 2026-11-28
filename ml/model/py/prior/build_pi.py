"""Build the word prior pi(w) for every word the masker's floor lets through (core's allow-list).

    pi(w) = ln(p_name(w) + EPS) - ln(p_word(w) + EPS)

p_name(w): how often w is a person's name, the larger of
  * en: US Census 1990 "Frequently Occurring Names" (given names: mean of the female and male shares; surnames:
    the share of dist.all.last), p = (p_given + p_surname) / 2, the chance that a random name token
    (given or family) of a person is w;
  * pl: PESEL registry, living persons, 2026-01-20 (dane.gov.pl, CC0 1.0): the same formula from counts.
  de: no public frequency list was found, so German words get only the en/pl name evidence.
p_word(w): wordfreq 3.1.1 word_frequency(w, lang), the largest over en, de, pl (wordfreq counts every use of the
  token, including its uses as a name, so p_word is an upper bound on ordinary use).
The two sides are normalised differently (per person name vs per word token), so pi is a log-ratio up to an
additive constant, which the model's bias absorbs. EPS is the same on both sides, so a word with no evidence on
either side, and every word not in the table, gets 0 (DEFAULT).

Run from the repo root (downloads go to --cache, each checked against its pinned sha256):
  uvx --from wordfreq==3.1.1 python ml/model/py/prior/build_pi.py --out <dir> [--cache <dir>]
Writes <dir>/pi.json (word -> float, 3 decimals, sorted), <dir>/pi.meta.json (sources, hashes, constants) and
<dir>/pi.debug.tsv (word, p_name_en, p_name_pl, p_word, pi). Deterministic for the same inputs.

The table is derived from wordfreq's data (CC BY-SA 4.0), so it is not committed: the script is.
"""

import argparse
import csv
import hashlib
import io
import json
import math
import re
import sys
import urllib.request
from pathlib import Path

EPS = 1e-7
DEFAULT = 0.0
WORDFREQ_VERSION = "3.1.1"
LANGS = ["en", "de", "pl"]
CENSUS = "https://www2.census.gov/topics/genealogy/1990surnames/"
PESEL = "https://api.dane.gov.pl/resources/"
SOURCES = {
    "census_female_first": (
        CENSUS + "dist.female.first",
        "bd2f310fc4e5d5e5ea122c9d4342c9821145823118eb20db1647f305ec77b358",
    ),
    "census_male_first": (
        CENSUS + "dist.male.first",
        "0a5078ef6effe3b483d15b0f7f95047662126c9bfb624ecd5e5b978fc0f2470b",
    ),
    "census_all_last": (
        CENSUS + "dist.all.last",
        "b0e2b3743ccbad641ca48b344c24cdebcd1d9a1f76dc6dbf05986f2919f0b4e1",
    ),
    "pesel_male_first": (
        PESEL + "1159669,lista-imion-meskich-w-rejestrze-pesel-stan-na-20012026-imie-pierwsze/csv",
        "6a6e30832a880d5006ac5b884828235599cd5180aa2b4bb92e69adf004ca7853",
    ),
    "pesel_female_first": (
        PESEL + "1159670,lista-imion-zenskich-w-rejestrze-pesel-stan-na-20012026-imie-pierwsze/csv",
        "95dcfa121ef81d2102705e865744cfa433dcecd4a582157881f94cbde339f73a",
    ),
    "pesel_male_last": (
        PESEL + "1148808,nazwiska-meskie-stan-na-2026-01-20/csv",
        "ce4238feda85e75c73b16a229eb8afc1dfccb8854a7809111ab85fb8672b62f4",
    ),
    "pesel_female_last": (
        PESEL + "1148811,nazwiska-zenskie-stan-na-2026-01-20/csv",
        "c508680d084dd21949ca7c817339fd63d31342ee5318320c5266c6bf4909f6e6",
    ),
}
ALLOW_LISTS = ["words_en", "words_de", "words_pl", "words_ui", "words_platform"]


def fetch(name: str, cache: Path) -> bytes:
    url, sha = SOURCES[name]
    path = cache / name
    if not path.exists():
        req = urllib.request.Request(url, headers={"User-Agent": "blindfold-prior-builder/0.1"})
        with urllib.request.urlopen(req, timeout=120) as resp:
            path.write_bytes(resp.read())
    data = path.read_bytes()
    got = hashlib.sha256(data).hexdigest()
    if got != sha:
        raise SystemExit(f"{name}: sha256 {got} != pinned {sha} ({url})")
    return data


def census_shares(text: str) -> dict[str, float]:
    """Census 1990 name file: NAME, frequency in percent, cumulative percent, rank -> name -> share (0..1)."""
    out: dict[str, float] = {}
    for line in text.splitlines():
        parts = line.split()
        if len(parts) == 4:
            out[parts[0].lower()] = float(parts[1]) / 100.0
    return out


def pesel_counts(text: str) -> dict[str, int]:
    """PESEL CSV with a header; the name is the first column, the count the last -> lowercased name -> count."""
    out: dict[str, int] = {}
    rows = csv.reader(io.StringIO(text))
    next(rows)
    for row in rows:
        if len(row) >= 2 and row[-1].strip().isdigit():
            key = row[0].strip().lower()
            out[key] = out.get(key, 0) + int(row[-1])
    return out


def name_shares(given: dict[str, float], surname: dict[str, float]) -> dict[str, float]:
    """The chance that a random name token (given or family) is w: the mean of the two shares."""
    keys = set(given) | set(surname)
    return {k: (given.get(k, 0.0) + surname.get(k, 0.0)) / 2.0 for k in keys}


def normalise(counts: dict[str, int]) -> dict[str, float]:
    total = sum(counts.values())
    return {k: v / total for k, v in counts.items()}


def prior(p_name: float, p_word: float) -> float:
    return math.log(p_name + EPS) - math.log(p_word + EPS)


def allow_list(root: Path) -> tuple[list[str], dict[str, str]]:
    words: set[str] = set()
    hashes: dict[str, str] = {}
    for name in ALLOW_LISTS:
        path = root / "core" / "src" / "data" / f"{name}.ts"
        text = path.read_text(encoding="utf-8")
        hashes[name] = hashlib.sha256(text.encode("utf-8")).hexdigest()
        m = re.search(r"=\s*'([^']*)'", text)
        if m is None:
            raise SystemExit(f"{path}: no word string")
        words.update(w for w in m.group(1).split(" ") if w)
    return sorted(words), hashes


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--cache", type=Path, default=Path.home() / ".cache" / "blindfold-prior")
    ap.add_argument("--root", type=Path, default=Path("."))
    args = ap.parse_args()
    from importlib.metadata import version

    import wordfreq

    if version("wordfreq") != WORDFREQ_VERSION:
        raise SystemExit(f"wordfreq {version('wordfreq')}, need {WORDFREQ_VERSION}")
    args.cache.mkdir(parents=True, exist_ok=True)
    args.out.mkdir(parents=True, exist_ok=True)

    def text(name: str) -> str:
        return fetch(name, args.cache).decode("utf-8")

    female = census_shares(text("census_female_first"))
    male = census_shares(text("census_male_first"))
    given_en = {k: (female.get(k, 0.0) + male.get(k, 0.0)) / 2.0 for k in set(female) | set(male)}
    name_en = name_shares(given_en, census_shares(text("census_all_last")))
    first_pl = pesel_counts(text("pesel_male_first"))
    for k, v in pesel_counts(text("pesel_female_first")).items():
        first_pl[k] = first_pl.get(k, 0) + v
    last_pl = pesel_counts(text("pesel_male_last"))
    for k, v in pesel_counts(text("pesel_female_last")).items():
        last_pl[k] = last_pl.get(k, 0) + v
    name_pl = name_shares(normalise(first_pl), normalise(last_pl))

    words, hashes = allow_list(args.root)
    table: dict[str, float] = {}
    rows = ["word\tp_name_en\tp_name_pl\tp_word\tpi"]
    for w in words:
        pe, pp = name_en.get(w, 0.0), name_pl.get(w, 0.0)
        pw = max(wordfreq.word_frequency(w, lang) for lang in LANGS)
        v = round(prior(max(pe, pp), pw), 3)
        table[w] = v
        rows.append(f"{w}\t{pe:.3e}\t{pp:.3e}\t{pw:.3e}\t{v}")

    (args.out / "pi.json").write_text(
        json.dumps(table, ensure_ascii=False, sort_keys=True, indent=0) + "\n", encoding="utf-8"
    )
    (args.out / "pi.debug.tsv").write_text("\n".join(rows) + "\n", encoding="utf-8")
    meta = {
        "formula": "pi(w) = ln(p_name(w) + EPS) - ln(p_word(w) + EPS)",
        "eps": EPS,
        "default": DEFAULT,
        "words": len(table),
        "wordfreq": WORDFREQ_VERSION,
        "langs": LANGS,
        "sources": {k: {"url": u, "sha256": s} for k, (u, s) in SOURCES.items()},
        "allow_lists_sha256": hashes,
        "licences": {
            "wordfreq data": "CC BY-SA 4.0 (README, License): this table is derived from it, so it is not committed",
            "census 1990 names": "US Census Bureau, work of the US federal government",
            "pesel": "dane.gov.pl datasets 1667 and 1681: CC0 1.0",
        },
    }
    (args.out / "pi.meta.json").write_text(
        json.dumps(meta, indent=2, sort_keys=True) + "\n", encoding="utf-8"
    )
    print(f"{len(table)} words -> {args.out / 'pi.json'}", file=sys.stderr)


if __name__ == "__main__":
    main()
