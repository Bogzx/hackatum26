"""Generate the masker's common-word allow-lists (core/src/data/words_*.ts).

Run from the repo root:
  uvx --from wordfreq==3.1.1 python core/data/generate.py fetch   # query Wikidata, writes core/data/name_counts.tsv
  uvx --from wordfreq==3.1.1 python core/data/generate.py fetch-places  # writes core/data/place_pops.tsv
  uvx --from wordfreq==3.1.1 python core/data/generate.py build   # writes core/src/data/words_{en,de,pl}.ts

Allow-list per language = the top TOP_N alphabetic words of wordfreq, lowercased, minus
  * words that are common given or family names (Wikidata: at least NAME_MIN people use the label as
    their given name P735 or family name P734),
  * words that are place names (Wikidata: a human settlement, P31/P279* Q486972, with that en/de/pl label and
    a population P1082 of at least PLACE_MIN), so a city in an address is masked, and
  * core/data/sensitive.txt (exact words, or prefixes ending in *).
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


def fetch():
    counts = {}
    cands = candidates()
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


def fetch_places():
    pops = {}
    cands = candidates()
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
    for line in COUNTS.read_text().splitlines():
        if line.startswith('#'):
            continue
        w, n = line.split('\t')
        if int(n) >= NAME_MIN and w not in KEEP:
            names.add(w)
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
        write(lang, words, '%d common %s words from wordfreq 3.1.1 (CC BY-SA 4.0), lowercased; names, '
              'place names and sensitive terms removed.' % (len(words), lang))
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
    {'fetch': fetch, 'fetch-places': fetch_places, 'build': build}[sys.argv[1]]()
