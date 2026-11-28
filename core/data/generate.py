"""Generate the masker's common-word allow-lists (core/src/data/words_*.ts).

Run from the repo root:
  uvx --from wordfreq==3.1.1 python core/data/generate.py fetch   # query Wikidata, writes core/data/name_counts.tsv
  uvx --from wordfreq==3.1.1 python core/data/generate.py fetch-places  # writes core/data/place_pops.tsv
  uvx --from wordfreq==3.1.1 python core/data/generate.py fetch-extra   # names and places of the inflections only
  uvx --from wordfreq==3.1.1 python core/data/generate.py build   # writes core/src/data/words_{en,de,pl}.ts

Allow-list per language = the top TOP_N alphabetic words of wordfreq, lowercased, minus
  * words that are common given or family names (Wikidata: at least NAME_MIN people use the label as
    their given name P735 or family name P734),
  * words that are place names (Wikidata: a human settlement, P31/P279* Q486972, with that en/de/pl label and
    a population P1082 of at least PLACE_MIN), so a city in an address is masked, and
  * core/data/sensitive.txt (exact words, or prefixes ending in *).
English also gets the regular inflections (-s, -es, -ed, -ing, -er, -est, -ly) of its allowed words that are in
wordfreq's top INFLECT_N ("brighter", "albums", "searches"), through the same place and sensitive filters and a
stricter name filter (INFLECT_NAME_MIN), so a surname that looks inflected ("walker", "potter") stays masked.
core/data/ui-words.txt (our own generic UI words) becomes WORDS_UI, also minus sensitive terms.
"""

import json
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

from wordfreq import top_n_list

LANGS = ['en', 'de', 'pl']
TOP_N = 5000
INFLECT_N = 30000
# Inflections are a new class of words ("potter", "summers", "morales"), so they pass only when fewer people than
# this carry them as a given or family name on Wikidata.
INFLECT_NAME_MIN = 100
SUFFIXES = ['s', 'es', 'ed', 'ing', 'er', 'est', 'ly']
NAME_MIN = 1000
# Function words that are also (rare-ish) names; the planner needs them, and they say nothing about a person.
KEEP = {'else', 'can', 'just', 'even', 'are', 'he', 'an', 'de', 'des', 'da', 'bin', 'art', 'job', 'ago', 'will',
        'may', 'grant', 'constant', 'hope', 'chance', 'edit', 'beat', 'junior', 'gene', 'see', 'by', 'son',
        'day'}
# Place names that are also everyday or UI words in en/de/pl ("Mobile data", "Date", "Sale", de "essen", pl "most");
# they stay readable, so a town with such a name passes (docs/KNOWN.md).
KEEP_PLACES = {
    'allen', 'ani', 'bath', 'bay', 'bei', 'bergen', 'bo', 'centre', 'centrum', 'clay', 'czyta', 'dali', 'dania',
    'date', 'enterprise', 'essen', 'halle', 'hit', 'ho', 'independence', 'kara', 'kina', 'klang', 'kota', 'leiden',
    'male', 'man', 'marka', 'mission', 'mitte', 'mobile', 'most', 'mut', 'naval', 'nice', 'nord', 'normal', 'oral',
    'orange', 'ost', 'reading', 'rugby', 'sale', 'salt', 'siegen', 'split', 'spring', 'surprise', 'süd', 'temple',
    'union', 'university', 'van', 'wedding', 'west', 'wilde', 'wola', 'zentrum'}
PLACE_MIN = 50000
HERE = Path(__file__).resolve().parent
COUNTS = HERE / 'name_counts.tsv'
PLACES = HERE / 'place_pops.tsv'
OUT = HERE.parent / 'src' / 'data'
ENDPOINT = 'https://query.wikidata.org/sparql'
UA = 'blindfold-wordlist-generator/0.1 (hackathon build tool)'
QUERY = (
    'SELECT ?lab (COUNT(DISTINCT ?p) AS ?n) WHERE {{ VALUES ?lab {{ {vals} }} ?i rdfs:label ?lab . '
    'VALUES ?c {{ {classes} }} ?i wdt:P31 ?c . ?p wdt:{prop} ?i }} GROUP BY ?lab'
)
PLACE_QUERY = (
    'SELECT ?lab (MAX(?pop) AS ?n) WHERE {{ VALUES ?lab {{ {vals} }} ?i rdfs:label ?lab . ?i wdt:P1082 ?pop . '
    'FILTER(?pop >= {min}) ?i wdt:P31/wdt:P279* wd:Q486972 . }} GROUP BY ?lab'
)
PLACE_FETCH_MIN = 10000  # stored, so build can move PLACE_MIN without a refetch
GIVEN = ('P735', 'wd:Q202444 wd:Q12308941 wd:Q11879590 wd:Q3409032')
FAMILY = ('P734', 'wd:Q101352')


def candidates():
    words = set()
    for lang in LANGS:
        for w in top_n_list(lang, TOP_N):
            if w.isalpha():
                words.add(w)
    return sorted(words)


def stems(w):
    """The words w can be a regular English inflection of ("scanning" -> scan, "cities" -> city, "making" -> make)."""
    out = set()
    for suf in SUFFIXES:
        if w.endswith(suf) and len(w) - len(suf) >= 3:
            stem = w[:-len(suf)]
            out.add(stem)
            if suf in ('ed', 'ing', 'er', 'est'):
                out.add(stem + 'e')
                if stem[-1] == stem[-2]:
                    out.add(stem[:-1])
            if suf != 's' and suf != 'ing' and stem.endswith('i'):
                out.add(stem[:-1] + 'y')
    return out


def inflections(base):
    """English words in wordfreq's top INFLECT_N, outside the top TOP_N, that inflect a word of `base`."""
    top = set(top_n_list('en', TOP_N))
    return [w for w in top_n_list('en', INFLECT_N)
            if w.isalpha() and w not in top and any(st in base for st in stems(w))]


def query(q):
    req = urllib.request.Request(ENDPOINT, data=urllib.parse.urlencode({'query': q}).encode(),
                                 headers={'Accept': 'application/sparql-results+json', 'User-Agent': UA})
    for attempt in range(3):
        try:
            return json.load(urllib.request.urlopen(req, timeout=90))['results']['bindings']
        except Exception as e:  # noqa: BLE001 - network tool, retry then give up loudly
            print('retry', e, file=sys.stderr)
            time.sleep(5)
    raise SystemExit('Wikidata query failed')


def fetch(cands=None, merge=False):
    counts = read_tsv(COUNTS) if merge else {}
    cands = candidates() if cands is None else cands
    for prop, classes in (GIVEN, FAMILY):
        for k in range(0, len(cands), 400):
            vals = ' '.join('"%s"@en' % (w[:1].upper() + w[1:]) for w in cands[k:k + 400])
            for b in query(QUERY.format(vals=vals, classes=classes, prop=prop)):
                w = b['lab']['value'].lower()
                counts[w] = max(counts.get(w, 0), int(b['n']['value']))
            print(prop, k, len(cands), file=sys.stderr)
    with COUNTS.open('w') as f:
        f.write('# word\tmax people with this given or family name on Wikidata (CC0), fetched %s\n'
                % time.strftime('%Y-%m-%d'))
        for w in sorted(counts):
            f.write('%s\t%d\n' % (w, counts[w]))


def fetch_places(cands=None, merge=False):
    pops = read_tsv(PLACES) if merge else {}
    cands = candidates() if cands is None else cands
    for k in range(0, len(cands), 200):
        vals = ' '.join('"%s"@%s' % (w[:1].upper() + w[1:], lang) for w in cands[k:k + 200] for lang in LANGS)
        for b in query(PLACE_QUERY.format(vals=vals, min=PLACE_FETCH_MIN)):
            w = b['lab']['value'].lower()
            pops[w] = max(pops.get(w, 0), int(float(b['n']['value'])))
        print('places', k, len(cands), file=sys.stderr)
    with PLACES.open('w') as f:
        f.write('# word\tlargest population of a human settlement with this en/de/pl label on Wikidata (CC0), '
                'fetched %s\n' % time.strftime('%Y-%m-%d'))
        for w in sorted(pops):
            f.write('%s\t%d\n' % (w, pops[w]))


def read_tsv(path):
    out = {}
    for line in path.read_text().splitlines():
        if not line.startswith('#'):
            w, n = line.split('\t')
            out[w] = int(n)
    return out


def fetch_extra():
    """Names and places of the English inflections only, merged into the stored tables (no refetch of the rest)."""
    extra = inflections(set(w for w in top_n_list('en', TOP_N) if w.isalpha()))
    print('inflections', len(extra), file=sys.stderr)
    fetch(extra, merge=True)
    fetch_places(extra, merge=True)


def sensitive():
    exact, prefixes = set(), []
    for line in (HERE / 'sensitive.txt').read_text().splitlines():
        line = line.strip()
        if not line or line.startswith('#'):
            continue
        if line.endswith('*'):
            prefixes.append(line[:-1])
        else:
            exact.add(line)
    return exact, prefixes


def write(name, words, header):
    body = ' '.join(words)
    (OUT / ('words_%s.ts' % name)).write_text(
        '// Generated by core/data/generate.py. Do not edit.\n// %s\n'
        'export const WORDS_%s: string =\n  \'%s\';\n' % (header, name.upper(), body.replace("'", "\\'")))
    print(name, len(words), file=sys.stderr)


def build():
    names = set()
    rare_names = set()
    for line in COUNTS.read_text().splitlines():
        if line.startswith('#'):
            continue
        w, n = line.split('\t')
        if int(n) >= NAME_MIN and w not in KEEP:
            names.add(w)
        if int(n) >= INFLECT_NAME_MIN:
            rare_names.add(w)
    for line in PLACES.read_text().splitlines():
        if line.startswith('#'):
            continue
        w, n = line.split('\t')
        if int(n) >= PLACE_MIN and w not in KEEP_PLACES:
            names.add(w)
    exact, prefixes = sensitive()
    OUT.mkdir(parents=True, exist_ok=True)
    for lang in LANGS:
        words = []
        for w in top_n_list(lang, TOP_N):
            if not w.isalpha() or w in names or w in exact or any(w.startswith(p) for p in prefixes):
                continue
            words.append(w)
        header = '%d common %s words from wordfreq 3.1.1 (CC BY-SA 4.0), lowercased' % (len(words), lang)
        if lang == 'en':
            allowed = set(words)
            extra = [w for w in inflections(allowed) if w not in names and w not in rare_names and w not in exact
                     and not any(w.startswith(p) for p in prefixes)]
            words += extra
            header += ', and %d of their inflections in the top %d' % (len(extra), INFLECT_N)
        write(lang, words, header + '; names, place names and sensitive terms removed.')
    ui = []
    for line in (HERE / 'ui-words.txt').read_text().splitlines():
        if line.startswith('#'):
            continue
        for w in line.split():
            if (w.isalpha() and w not in names and w not in exact and not any(w.startswith(p) for p in prefixes)
                    and w not in ui):
                ui.append(w)
    write('ui', ui, '%d generic UI words from core/data/ui-words.txt (MIT); names and place names removed.' % len(ui))


if __name__ == '__main__':
    {'fetch': fetch, 'fetch-places': fetch_places, 'fetch-extra': fetch_extra, 'build': build}[sys.argv[1]]()
