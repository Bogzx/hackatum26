# Masker word lists

The masker keeps a word only if it is in the allow-list built from these sources. Everything else is masked.
The lists ship as generated TypeScript modules in `core/src/data/` (ArkTS cannot easily import JSON from a
HAR). Do not edit those files by hand; change the sources here and regenerate.

| Output | Source | License |
|---|---|---|
| `src/data/words_en.ts`, `words_de.ts`, `words_pl.ts` | top 5000 words per language from [wordfreq](https://github.com/rspeer/wordfreq) 3.1.1 (`top_n_list`), alphabetic tokens only, lowercased | wordfreq data: CC BY-SA 4.0 (attribution: Robyn Speer, wordfreq; it includes data from Wikipedia, OpenSubtitles, Google Books, SUBTLEX and others listed in its README) |
| removed from those lists: common given and family names | `name_counts.tsv`: for every candidate word, the largest number of Wikidata humans with that label as their given name (P735) or family name (P734). A word is removed when the count is at least 1000, except for the function words in `KEEP` in `generate.py` | Wikidata: CC0 1.0 |
| removed from those lists: place names | `place_pops.tsv`: for every candidate word, the largest population (P1082) of a human settlement (P31/P279* Q486972) on Wikidata with that word as its en, de or pl label (stored from 10,000). A word is removed when the population is at least 50,000 (`PLACE_MIN`), except for the everyday words in `KEEP_PLACES` in `generate.py` ("mobile", "date", "sale", de "essen", pl "most") | Wikidata: CC0 1.0 |
| removed from those lists: sensitive terms | `sensitive.txt` (health, sex life, religion, politics, migration, criminal records, money trouble) | written for this repo, MIT |
| added to `words_en.ts`: inflections | English words in wordfreq's top 30,000 that regularly inflect an allowed word (-s, -es, -ed, -ing, -er, -est, -ly: "brighter", "albums", "searches"), through the same place and sensitive filters and a stricter name filter (removed when 100 or more Wikidata humans carry the word as a name, `INFLECT_NAME_MIN`). Their names and places come from `fetch-extra`, merged into the two tables | wordfreq: CC BY-SA 4.0; Wikidata: CC0 1.0 |
| `src/data/words_ui.ts` | `ui-words.txt`: generic UI, banking, messaging and settings words that wordfreq ranks too low ("recipient", "invoice", "iban") | written for this repo, MIT |
| `src/data/words_platform.ts` | `platform-words.txt`: the words of the English (and base) UI strings of 33 OpenHarmony stock app HAPs on the Oniro emulator (Settings, Contacts, Messaging, Files, Gallery, Camera, Calendar, SceneBoard, system resources, ...), read from each HAP's `resources.index` by `generate.py extract-platform`. Kept: words written in lower case somewhere in those strings (a name, brand or place is always capitalised) and acronyms of 2-5 capitals, with a wordfreq English frequency of at least 2.0 (zipf). Then the place and sensitive filters and the stricter name filter of the inflections (removed when 100 or more Wikidata humans carry the word as a name: "mark", "green", "lane" stay masked) Plus `platform-zh.tsv`: the Chinese labels of the same HAPs (runs of 2-8 CJK letters from a zh or Chinese base value whose resource has an English text of at most 4 words), kept only when that English text is readable word for word on the final lists. Some stock apps hardcode Chinese labels (Notes: 标题 "Title", 今天 "Today"), and an English-locale phone shows them as they are | words from OpenHarmony applications, Apache-2.0; Wikidata: CC0 1.0 |

Regenerate (from the repo root; `fetch` needs network and takes about 10 minutes, Wikidata rate-limits):

```
uvx --from wordfreq==3.1.1 python core/data/generate.py fetch   # rewrites core/data/name_counts.tsv
uvx --from wordfreq==3.1.1 python core/data/generate.py fetch-places   # rewrites core/data/place_pops.tsv (~5 min)
uvx --from wordfreq==3.1.1 python core/data/generate.py fetch-extra   # names and places of the inflections only
uvx --from wordfreq==3.1.1 python core/data/generate.py extract-platform <dir>   # <dir> holds the stock HAPs (*.hap),
    # pulled with `hdc file recv /system/app/<app>/<name>.hap`; rewrites core/data/platform-words.txt and platform-zh.tsv
uvx --from wordfreq==3.1.1 python core/data/generate.py fetch-platform   # names and places of the new platform words
uvx --from wordfreq==3.1.1 python core/data/generate.py build   # rewrites core/src/data/words_*.ts
```

Known limits: a town under 50,000 people, or one named like an everyday word in `KEEP_PLACES` ("Nice", "Reading",
"Essen"), passes as a word. The name and place filters apply to `ui-words.txt` too, so "bill" and "hall" are masked
("Electricity bill" reads as "Electricity <TEXT_n>" unless the task said "bill"). Names that are rare on Wikidata
(or common words below the 1000 threshold, such as "Will", "May" and "Day", kept on purpose) pass as words; a
surname that is also a common word passes when fewer than 1000 people on Wikidata carry it. Under default-deny
every other name is masked.
