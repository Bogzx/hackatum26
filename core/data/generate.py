"""Generate the masker's common-word allow-lists (core/src/data/words_*.ts).

Run from the repo root:
  uvx --from wordfreq==3.1.1 python core/data/generate.py fetch   # query Wikidata, writes core/data/name_counts.tsv
  uvx --from wordfreq==3.1.1 python core/data/generate.py fetch-places  # writes core/data/place_pops.tsv
  uvx --from wordfreq==3.1.1 python core/data/generate.py fetch-extra   # names and places of the inflections only
  uvx --from wordfreq==3.1.1 python core/data/generate.py extract-platform <dir of HAPs>  # writes platform-words.txt
  uvx --from wordfreq==3.1.1 python core/data/generate.py fetch-platform  # names and places of the platform words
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
core/data/platform-words.txt (the words of the English UI strings of OpenHarmony's stock apps, extracted from their
HAPs) becomes WORDS_PLATFORM, through the place and sensitive filters and the stricter name filter.
"""

import json
import re
import struct
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

from wordfreq import top_n_list, zipf_frequency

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
PLATFORM = HERE / 'platform-words.txt'
# A platform word must be at least this frequent in English on wordfreq (drops resource keys such as "textfield").
PLATFORM_ZIPF = 2.0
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


def resource_strings(index):
    """The strings of the base and English configurations of an OpenHarmony resources.index in the RestoolV2
    format: a header, the configurations (KEYS: id, then type/value pairs; type 0 = language, 1 = region), the
    resource ids (IDSS: id, item offset, name), then the items (id, size, count, then per configuration its id and
    the offset of a u16-length value)."""
    if not index.startswith(b'RestoolV2'):
        return []
    _, count, data = struct.unpack_from('<III', index, 128)
    pos = 140
    english = set()
    for _ in range(count):
        cid, keys = struct.unpack_from('<II', index, pos + 4)
        params = dict(struct.unpack_from('<II', index, pos + 12 + 8 * k) for k in range(keys))
        pos += 12 + 8 * keys
        lang = params.get(0, 0).to_bytes(4, 'little').rstrip(b'\0')[::-1]
        if set(params) <= {0, 1} and (not params or lang == b'en'):
            english.add(cid)
    ids = index.find(b'IDSS', pos)
    out = []
    for m in re.finditer(rb'(?s)(....)(....)([\x01-\x7f])\x00\x00\x00', index[ids:data]):
        rid, item, _ = struct.unpack_from('<III', index, ids + m.start())
        if item + 12 > len(index) or struct.unpack_from('<III', index, item)[0] != rid:
            continue
        _, size, n = struct.unpack_from('<III', index, item)
        if size != 12 + 8 * n:
            continue
        for k in range(n):
            cid, value = struct.unpack_from('<II', index, item + 12 + 8 * k)
            if cid in english and value + 2 <= len(index):
                length, = struct.unpack_from('<H', index, value)
                out.append(index[value + 2:value + 2 + length].decode('utf8', 'replace'))
    return out


def extract_platform():
    """The words of the English UI strings of every HAP in the directory sys.argv[2]: words written in lower case
    somewhere (a name, brand or place is always capitalised; parts of a domain or file name do not count) and acronyms of 2-5 capitals, at least PLATFORM_ZIPF
    frequent in English. Pull the HAPs from the emulator with `hdc file recv /system/app/<app>/<name>.hap`."""
    import zipfile
    words = set()
    haps = sorted(Path(sys.argv[2]).glob('*.hap'))
    for hap in haps:
        with zipfile.ZipFile(hap) as z:
            strings = resource_strings(z.read('resources.index')) if 'resources.index' in z.namelist() else []
        for s in strings:
            if '{' in s or '<' in s:
                continue
            for m in re.finditer(r"(?<![A-Za-z0-9'’.@_-])[A-Za-z]+(?![A-Za-z0-9'’@_]|[.-][A-Za-z])", s):
                w = m.group()
                if (w.islower() or (w.isupper() and 2 <= len(w) <= 5)) and len(w) >= 2:
                    words.add(w.lower())
    kept = sorted(w for w in words if zipf_frequency(w, 'en') >= PLATFORM_ZIPF)
    PLATFORM.write_text('# Words of the English UI strings of %d OpenHarmony stock app HAPs (Apache-2.0), extracted %s '
                        'by generate.py extract-platform. One word per line.\n%s\n'
                        % (len(haps), time.strftime('%Y-%m-%d'), '\n'.join(kept)))
    print('platform words', len(kept), file=sys.stderr)


def platform_words():
    return [w for w in PLATFORM.read_text().splitlines() if w and not w.startswith('#')]


def fetch_platform():
    """Names and places of the platform words the stored tables lack, merged into them."""
    known = set(read_tsv(COUNTS)) | set(candidates()) | set(inflections(set(candidates())))
    extra = sorted(w for w in platform_words() if w not in known)
    print('platform words to look up', len(extra), file=sys.stderr)
    fetch(extra, merge=True)
    fetch_places(extra, merge=True)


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
    platform = [w for w in platform_words() if w not in names and w not in rare_names and w not in exact
                and not any(w.startswith(p) for p in prefixes)]
    write('platform', platform, '%d words of the English UI strings of OpenHarmony stock apps (core/data/'
          'platform-words.txt); names, place names and sensitive terms removed.' % len(platform))


if __name__ == '__main__':
    {'fetch': fetch, 'fetch-places': fetch_places, 'fetch-extra': fetch_extra, 'extract-platform': extract_platform,
     'fetch-platform': fetch_platform, 'build': build}[sys.argv[1]]()
