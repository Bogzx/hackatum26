"""Build the word prior v2: name and firm evidence against a word frequency that is not share-alike.

    pi(w)      = ln(max(p_name(w), p_firm(w)) + EPS) - ln(p_word(w) + EPS)
    pi_name(w) = ln(p_name(w) + EPS) - ln(p_word(w) + EPS)
    pi_firm(w) = ln(p_firm(w) + EPS) - ln(p_word(w) + EPS)

p_name(w): the chance that a random name token (given or family) of a person is w, the largest over
  * en: US Census 1990 name files (as v1, build_pi.py),
  * pl: PESEL registry 2026-01-20, CC0 1.0 (as v1),
  * de: Munich's first names of newborns 2013-2025 (opendata.muenchen.de, dl-de/by-2.0), summed over the years;
    a count published as "5 oder weniger" counts as 3. No open German surname list was found, so the German
    surname share is 0 and p_name_de = p_given_de / 2 (the same definition as en and pl).
p_firm(w): the share of w among the word tokens of legal entity names in the GLEIF LEI golden copy (CC0 1.0),
  by the legal address's country: en = US GB IE CA AU NZ, de = DE AT CH LI, pl = PL; the largest of the three.
  Dropped first (GLEIF's ISO 20275 ELF code list): the words of each entity's own legal form, the short
  abbreviation words (<= 5 letters) of every legal form of its country, and single letters, so "GmbH",
  "Sp. z o.o.", "Ltd" and "L.P." are not firm evidence.
p_word(w): word frequency, the largest over en, de, pl, from
  * leipzig (default): Leipzig Corpora Collection news 2023, 1M sentences per language, the words.txt counts,
    lowercased and summed, alphabetic tokens only; or
  * wordfreq: wordfreq 3.1.1 word_frequency, as v1 (CC BY-SA 4.0 data).
EPS is the same on both sides, so a word with no evidence and every word not in the table get 0 (DEFAULT).

Run from the repo root (files are downloaded to --cache and checked against their pinned sha256):
  python ml/model/py/prior/build_pi_v2.py --out <dir> [--cache <dir>] [--words leipzig|wordfreq]
  (--words wordfreq needs: uvx --from wordfreq==3.1.1 python ...)
Writes <dir>/pi-v2.json (word -> float), pi-v2.components.json (word -> [pi_name, pi_firm]), pi-v2.meta.json and
pi-v2.debug.tsv. Deterministic for the same inputs. GLEIF's file is 0.5 GB zipped (5 GB of CSV), read as a stream.
"""

import argparse
import csv
import hashlib
import io
import json
import re
import sys
import tarfile
import urllib.request
import zipfile
from pathlib import Path

import build_pi as V1

EPS = V1.EPS
DEFAULT = V1.DEFAULT
LANGS = V1.LANGS
SMALL_COUNT = 3  # Munich publishes counts below 6 as "5 oder weniger"
LEIPZIG = "https://downloads.wortschatz-leipzig.de/corpora/"
LEIPZIG_CORPORA = {
    "en": ("eng_news_2023_1M", "c8a5a5e72897aa5e367b0319c1884831c02aaf29bf81342de31ca1b1cc8f3e4c"),
    "de": ("deu_news_2023_1M", "392065f34be70e3612d6ef6b3edc6687b026524e57e00eef47f0528456deb1ba"),
    "pl": ("pol_news_2023_1M", "b21b8a91e3b4499f1c9150eec98772afbdf400ac9e231ca6891c335cedf97419"),
}
# A dated golden copy; GLEIF publishes a new one daily, so this URL may expire (the file is kept on the GPU box).
GLEIF_URL = (
    "https://goldencopy.gleif.org/storage/golden-copy-files/2026/11/28/1306595/"
    "20261128-0800-gleif-goldencopy-lei2-golden-copy.csv.zip"
)
GLEIF_SHA = "47173f3f4b972a5b24295cb6630740cfb5ab2404cd50f327889ac065e9827ea1"
ELF_URL = (
    "https://www.gleif.org/lei-data/code-lists/iso-20275-entity-legal-forms-code-list/"
    "2026-02-19-elf-code-list-v1.6.csv"
)
ELF_SHA = "c55edc421e49ce362457f772d6bfa41f5fc63ecaadea74db5735722625506ef4"
FIRM_COUNTRIES = {
    "en": {"US", "GB", "IE", "CA", "AU", "NZ"},
    "de": {"DE", "AT", "CH", "LI"},
    "pl": {"PL"},
}
MUNICH = "https://opendata.muenchen.de/dataset/99ad40ec-9d7b-4a2e-87eb-9bac783fb57a/resource/"
MUNICH_FILES = {
    "2025": (
        "6388c83a-266d-437c-824a-7bbcb7ceec63/download/vornamen_muenchen2025.csv",
        "69d95e5536b6eb9d0a462cf035c7f27e439841ee3d6dfe4bf7d4a02a254eca58",
    ),
    "2024": (
        "9f393a00-aa64-4733-8c8c-80eabc18f95a/download/vornamen_muenchen2024.csv",
        "d01a7b8d4a98b7229b0a19aca449a947213018ee9f3cb47350502c3c703afd67",
    ),
    "2023": (
        "02ab322e-d33e-4447-a9ab-23df63dfa7e1/download/vornamen-muenchen-2023.csv",
        "07c61e65920e7f608f06d91b17a2a3bb8fcb76dea11fd4d321fcc89c7b82f972",
    ),
    "2022": (
        "5f11d3a0-4779-4f64-b113-b59326e6d839/download/open_data_portal_2022.csv",
        "0e60aee9fee9bcf401c405112890a71bfd7861a959c3fc8ec72ff1d456a78f17",
    ),
    "2021": (
        "dc6170db-f7f4-4bdc-b790-13df55f0cf64/download/vornamen_2021.csv",
        "34a1e062d76b8fc2f3a50756d9fd72c22a2a6721c980c31fccf5a14dd2e94daa",
    ),
    "2020": (
        "48a4c5fd-f5f2-4c0c-bcb3-222fd9ebda67/download/vornamen_2020.csv",
        "7af48917c4b8458fa8df49c153bc5b6035134358041311b926ef2258abdbf1fa",
    ),
    "2019": (
        "523d5860-25eb-4bea-96e3-193d1dacfb8f/download/vornamen2019.csv",
        "e3c01b8475b7725e1083ffc351a143fa2a679d34a4209f6cddc8c9deee514ad7",
    ),
    "2018": (
        "23fdd53e-485a-46bd-abb6-d7a51b2ebb18/download/vornamen_2018.csv",
        "977653cd80a3b490eb5e80f66bc3df29e5d398ca56811e1132fc87233d184a78",
    ),
    "2017": (
        "2c70d289-8b1a-4071-9739-866c5e532b77/download/vornamen2017.csv",
        "5661080c47b74356a1a8c814da2788f038b2240df191a016bb95a9dc1edda2d1",
    ),
    "2016": (
        "6655ec3c-251a-4a5e-9a57-d60c4ad59ca3/download/vornamen2016.csv",
        "6d0f880fdfe797c975f9b9bdf86872a58fde951f80d0022d9d0afc637ef5a463",
    ),
    "2015": (
        "c11e8fef-94c8-4e16-a769-70dc6b98b69b/download/vornamen_2015.csv",
        "38b73fb904a479973a63ce53c628780eb5e8e4e6b48907bd5a36b94b5f50eaf2",
    ),
    "2014": (
        "5d581ba3-4c7e-4057-8be1-04d56bb0d8d6/download/vornamen_2014.csv",
        "a2f37057ed251a0f991b30959415a569b91b26820dbb6b47252681d48babdd2f",
    ),
    "2013": (
        "17c4915d-6b8b-470f-a6b6-31f61b10a285/download/vornamen_2013.csv",
        "0268e63c7f0f93ff14b70ecd4db77909bf231eb8f31c3a7ab8f21b284de276a7",
    ),
}
WORD = re.compile(r"[^\W\d_]+")


def sources() -> dict[str, tuple[str, str]]:
    out = dict(V1.SOURCES)
    for lang, (corpus, sha) in LEIPZIG_CORPORA.items():
        out[f"leipzig_{lang}"] = (LEIPZIG + corpus + ".tar.gz", sha)
    out["gleif_lei2"] = (GLEIF_URL, GLEIF_SHA)
    out["gleif_elf"] = (ELF_URL, ELF_SHA)
    for year, (path, sha) in MUNICH_FILES.items():
        out[f"munich_{year}"] = (MUNICH + path, sha)
    return out


def fetch_path(name: str, url: str, sha: str, cache: Path) -> Path:
    """Downloads url to cache/name once and checks its sha256 (streamed, so large files stay out of memory)."""
    path = cache / name
    if not path.exists():
        req = urllib.request.Request(url, headers={"User-Agent": "blindfold-prior-builder/0.2"})
        tmp = path.with_suffix(".part")
        with urllib.request.urlopen(req, timeout=600) as resp, open(tmp, "wb") as fh:
            while chunk := resp.read(1 << 20):
                fh.write(chunk)
        tmp.rename(path)
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        while chunk := fh.read(1 << 20):
            h.update(chunk)
    if h.hexdigest() != sha:
        raise SystemExit(f"{name}: sha256 {h.hexdigest()} != pinned {sha} ({url})")
    return path


def munich_counts(text: str) -> dict[str, int]:
    """Munich CSV vorname,anzahl,geschlecht; "5 oder weniger" counts as SMALL_COUNT -> name -> count."""
    out: dict[str, int] = {}
    rows = csv.reader(io.StringIO(text.lstrip("﻿")))
    next(rows)
    for row in rows:
        if len(row) < 2 or not row[0].strip():
            continue
        n = int(row[1]) if row[1].strip().isdigit() else SMALL_COUNT
        key = row[0].strip().lower()
        out[key] = out.get(key, 0) + n
    return out


def leipzig_counts(lines, keep: set[str]) -> tuple[dict[str, int], int]:
    """Leipzig words.txt lines "id<TAB>word<TAB>count" -> (lowercased kept word -> count, alphabetic tokens)."""
    counts: dict[str, int] = {}
    total = 0
    for line in lines:
        parts = line.rstrip("\n").split("\t")
        if len(parts) != 3 or not WORD.fullmatch(parts[1]):
            continue
        n = int(parts[2])
        total += n
        w = parts[1].lower()
        if w in keep:
            counts[w] = counts.get(w, 0) + n
    return counts, total


def legal_form_tokens(rows) -> tuple[dict[str, set[str]], dict[str, set[str]]]:
    """ISO 20275 ELF code list rows (dicts) -> (ELF code -> the words of its local name and abbreviations,
    country code -> the short words (<= 5 letters) of all its forms' abbreviations: ltd, inc, gmbh, sp, z, o)."""
    by_code: dict[str, set[str]] = {}
    by_country: dict[str, set[str]] = {}
    for r in rows:
        toks: set[str] = set()
        for k in (
            "Entity Legal Form name Local name",
            "Entity Legal Form name Transliterated name (per ISO 01-140-10)",
        ):
            toks.update(WORD.findall(r[k].lower()))
        short: set[str] = set()
        for k in ("Abbreviations Local language", "Abbreviations transliterated"):
            for t in WORD.findall(r[k].lower()):
                toks.add(t)
                if len(t) <= 5:
                    short.add(t)
        by_code[r["ELF Code"]] = toks
        by_country.setdefault(r["Country Code (ISO 3166-1)"], set()).update(short)
    return by_code, by_country


def firm_counts(rows, keep: set[str], forms) -> dict[str, tuple[dict[str, int], int]]:
    """GLEIF golden-copy CSV rows (header first) -> per language group: (kept word -> count, word tokens).
    Dropped from each name before counting: the words of the entity's own legal form (its ELF code), the short
    legal-form abbreviations of its country (many names carry a form other than their code, or code 8888/9999),
    and single letters (initials and dotted abbreviations such as "J.P.", "e.V.")."""
    by_code, by_country = forms
    header = next(rows)
    i_name = header.index("Entity.LegalName")
    i_country = header.index("Entity.LegalAddress.Country")
    i_form = header.index("Entity.LegalForm.EntityLegalFormCode")
    group = {c: lang for lang, cs in FIRM_COUNTRIES.items() for c in cs}
    counts: dict[str, dict[str, int]] = {lang: {} for lang in FIRM_COUNTRIES}
    totals = {lang: 0 for lang in FIRM_COUNTRIES}
    empty: set[str] = set()
    for row in rows:
        lang = group.get(row[i_country]) if len(row) > i_form else None
        if lang is None:
            continue
        own = by_code.get(row[i_form], empty)
        national = by_country.get(row[i_country], empty)
        c = counts[lang]
        for w in WORD.findall(row[i_name].lower()):
            if len(w) == 1 or w in own or w in national:
                continue
            totals[lang] += 1
            if w in keep:
                c[w] = c.get(w, 0) + 1
    return {lang: (counts[lang], totals[lang]) for lang in FIRM_COUNTRIES}


def share(counts: dict[str, int], total: int) -> dict[str, float]:
    return {k: v / total for k, v in counts.items()}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--cache", type=Path, default=Path.home() / ".cache" / "blindfold-prior")
    ap.add_argument("--root", type=Path, default=Path("."))
    ap.add_argument("--words", choices=["leipzig", "wordfreq"], default="leipzig")
    args = ap.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    args.out.mkdir(parents=True, exist_ok=True)
    src = sources()

    def path(name: str) -> Path:
        url, sha = src[name]
        return fetch_path(name, url, sha, args.cache)

    def text(name: str) -> str:
        return path(name).read_bytes().decode("utf-8")

    words, hashes = V1.allow_list(args.root)
    keep = set(words)

    female = V1.census_shares(text("census_female_first"))
    male = V1.census_shares(text("census_male_first"))
    given_en = {k: (female.get(k, 0.0) + male.get(k, 0.0)) / 2.0 for k in set(female) | set(male)}
    name_en = V1.name_shares(given_en, V1.census_shares(text("census_all_last")))
    first_pl = V1.pesel_counts(text("pesel_male_first"))
    for k, v in V1.pesel_counts(text("pesel_female_first")).items():
        first_pl[k] = first_pl.get(k, 0) + v
    last_pl = V1.pesel_counts(text("pesel_male_last"))
    for k, v in V1.pesel_counts(text("pesel_female_last")).items():
        last_pl[k] = last_pl.get(k, 0) + v
    name_pl = V1.name_shares(V1.normalise(first_pl), V1.normalise(last_pl))
    first_de: dict[str, int] = {}
    for year in sorted(MUNICH_FILES):
        for k, v in munich_counts(text(f"munich_{year}")).items():
            first_de[k] = first_de.get(k, 0) + v
    name_de = V1.name_shares(V1.normalise(first_de), {})

    forms = legal_form_tokens(csv.DictReader(io.StringIO(text("gleif_elf").lstrip("\ufeff"))))
    with zipfile.ZipFile(path("gleif_lei2")) as zf:
        member = zf.namelist()[0]
        with zf.open(member) as raw:
            rows = csv.reader(io.TextIOWrapper(raw, encoding="utf-8", newline=""))
            firms = firm_counts(rows, keep, forms)
    firm = {lang: share(c, t) for lang, (c, t) in firms.items()}

    word: dict[str, dict[str, float]] = {}
    word_totals: dict[str, int] = {}
    if args.words == "leipzig":
        for lang, (corpus, _) in LEIPZIG_CORPORA.items():
            with tarfile.open(path(f"leipzig_{lang}"), "r:gz") as tf:
                fh = tf.extractfile(f"{corpus}/{corpus}-words.txt")
                c, t = leipzig_counts(io.TextIOWrapper(fh, encoding="utf-8"), keep)
            word[lang] = share(c, t)
            word_totals[lang] = t
    else:
        from importlib.metadata import version

        import wordfreq

        if version("wordfreq") != V1.WORDFREQ_VERSION:
            raise SystemExit(f"wordfreq {version('wordfreq')}, need {V1.WORDFREQ_VERSION}")
        word = {lang: {w: wordfreq.word_frequency(w, lang) for w in words} for lang in LANGS}

    table: dict[str, float] = {}
    parts: dict[str, list[float]] = {}
    rows_out = ["word\tp_name_en\tp_name_de\tp_name_pl\tp_firm_en\tp_firm_de\tp_firm_pl\tp_word\tpi"]
    for w in words:
        pn = [name_en.get(w, 0.0), name_de.get(w, 0.0), name_pl.get(w, 0.0)]
        pf = [firm[lang].get(w, 0.0) for lang in LANGS]
        pw = max(word[lang].get(w, 0.0) for lang in LANGS)
        v = round(V1.prior(max(max(pn), max(pf)), pw), 3)
        table[w] = v
        parts[w] = [round(V1.prior(max(pn), pw), 3), round(V1.prior(max(pf), pw), 3)]
        cells = "\t".join(f"{x:.3e}" for x in pn + pf + [pw])
        rows_out.append(f"{w}\t{cells}\t{v}")

    def dump(name: str, obj) -> None:
        (args.out / name).write_text(
            json.dumps(obj, ensure_ascii=False, sort_keys=True, indent=0) + "\n", encoding="utf-8"
        )

    dump("pi-v2.json", table)
    dump("pi-v2.components.json", parts)
    (args.out / "pi-v2.debug.tsv").write_text("\n".join(rows_out) + "\n", encoding="utf-8")
    meta = {
        "formula": "pi(w) = ln(max(p_name(w), p_firm(w)) + EPS) - ln(p_word(w) + EPS)",
        "components": "pi-v2.components.json: word -> [pi_name, pi_firm], same EPS and p_word",
        "eps": EPS,
        "default": DEFAULT,
        "small_count": SMALL_COUNT,
        "words": len(table),
        "word_source": args.words,
        "word_tokens": word_totals,
        "firm_tokens": {lang: t for lang, (_, t) in firms.items()},
        "firm_countries": {k: sorted(v) for k, v in FIRM_COUNTRIES.items()},
        "sources": {k: {"url": u, "sha256": s} for k, (u, s) in sorted(src.items())},
        "allow_lists_sha256": hashes,
        "licences": {
            "census 1990 names": "US Census Bureau, work of the US federal government",
            "pesel": "dane.gov.pl datasets 1667 and 1681: CC0 1.0",
            "munich first names": "opendata.muenchen.de 'Vornamen von Nulljaehrigen Muenchen': Datenlizenz "
            "Deutschland Namensnennung 2.0 (dl-by-de/2.0); attribution: Landeshauptstadt Muenchen, Statistisches Amt",
            "gleif": "GLEIF LEI data: CC0 1.0 (gleif.org LEI data terms of use)",
            "gleif elf code list": "used only to drop legal-form words; no licence line on its page; none of it is "
            "in the table",
            "leipzig": "Leipzig Corpora Collection downloads: CC BY per its terms of usage (not read: the page is "
            "behind a bot challenge); attribution: Leipzig Corpora Collection, Universitaet Leipzig",
            "wordfreq": "CC BY-SA 4.0 (only with --words wordfreq)",
        },
    }
    (args.out / "pi-v2.meta.json").write_text(
        json.dumps(meta, indent=2, sort_keys=True) + "\n", encoding="utf-8"
    )
    print(f"{len(table)} words, words={args.words} -> {args.out / 'pi-v2.json'}", file=sys.stderr)


if __name__ == "__main__":
    main()
