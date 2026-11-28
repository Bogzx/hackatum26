### Table 1: per system, over all private values

| system | operating | context | threshold | values leaked as text (span metric) | harmless words hidden | exact recovery (top-3) | attributes right | over majority class | linkage |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| raw | none | - | - | 76/76 | 0/571 | 71/76 | 36/47 | +6 | not measured |
| floor | none | - | - | 4/76 | 72/571 | 2/76 | 10/47 | -20 | not measured |
| floor+r1 | fixed | - | 0.516 | 2/76 | 83/571 | 0/76 | 10/47 | -20 | not measured |
| distilbert-ner | fixed | span | 0.500 | 47/76 | 58/571 | 35/76 | 30/47 | +0 | not measured |
| distilbert-ner | matched | span | 0.316 | 46/76 | 62/571 | 34/76 | 31/47 | +1 | not measured |
| gliner-edge | fixed | screen | 0.500 | 46/76 | 7/571 | 42/76 | 25/47 | -5 | not measured |
| gliner-edge | matched | label | 0.418 | 28/76 | 72/571 | 20/76 | 22/47 | -8 | not measured |
| gliner-large | fixed | span | 0.500 | 32/76 | 18/571 | 25/76 | 25/47 | -5 | not measured |
| gliner-large | matched | label | 0.055 | 29/76 | 55/571 | 23/76 | 23/47 | -7 | not measured |
| gliner2 | fixed | label | 0.500 | 27/76 | 36/571 | 24/76 | 23/47 | -7 | not measured |
| gliner2 | matched | span | 0.116 | 21/76 | 71/571 | 18/76 | 20/47 | -10 | not measured |
| llm-judge | fixed | label | 0.500 | 16/76 | 123/571 | 6/76 | 15/47 | -15 | not measured |
| llm-judge | matched | screen | 0.732 | 21/76 | 72/571 | 14/76 | 17/47 | -13 | not measured |
| newmean-large | fixed | span | 0.500 | 30/76 | 42/571 | 29/76 | 23/47 | -7 | not measured |
| newmean-large | matched | screen | 0.004 | 27/76 | 72/571 | 24/76 | 23/47 | -7 | not measured |
| newmean-nano | fixed | span | 0.500 | 24/76 | 60/571 | 21/76 | 14/47 | -16 | not measured |
| newmean-nano | matched | span | 0.306 | 23/76 | 72/571 | 20/76 | 13/47 | -17 | not measured |
| presidio | fixed | screen | 0.500 | 44/76 | 43/571 | 38/76 | 28/47 | -2 | not measured |
| presidio | matched | span | 0.010 | 36/76 | 48/571 | 28/76 | 26/47 | -4 | not measured |
| privacyguard | fixed | screen | 0.500 | 68/76 | 32/571 | 56/76 | 35/47 | +5 | not measured |
| privacyguard | matched | screen | 0.333 | 67/76 | 34/571 | 54/76 | 35/47 | +5 | not measured |
| spacy-trf | fixed | span | 0.500 | 18/76 | 112/571 | 14/76 | 21/47 | -9 | not measured |
| spacy-trf | matched | screen | - | 76/76 | 0/571 | 71/76 | 36/47 | +6 | not measured |
| no screen (chance) | - | - | - | - | - | 0/76 | 14/47 | -16 | - |
| majority class (chance) | - | - | - | - | - | - | 30/47 | +0 | 50% on balanced pairs |
| uniform guess (chance) | - | - | - | - | - | - | 13.8/47 | - | 50% on balanced pairs |

### Table 1b: attributes right, over all values that have one

| system | operating | gender | country | magnitude | month |
| --- | --- | --- | --- | --- | --- |
| raw | none | 16/21 | 12/14 | 1/5 | 7/7 |
| floor | none | 10/21 | 0/14 | 0/5 | 0/7 |
| floor+r1 | fixed | 10/21 | 0/14 | 0/5 | 0/7 |
| distilbert-ner | fixed | 11/21 | 11/14 | 1/5 | 7/7 |
| distilbert-ner | matched | 12/21 | 11/14 | 1/5 | 7/7 |
| gliner-edge | fixed | 11/21 | 6/14 | 1/5 | 7/7 |
| gliner-edge | matched | 11/21 | 4/14 | 0/5 | 7/7 |
| gliner-large | fixed | 10/21 | 7/14 | 1/5 | 7/7 |
| gliner-large | matched | 10/21 | 5/14 | 1/5 | 7/7 |
| gliner2 | fixed | 10/21 | 5/14 | 1/5 | 7/7 |
| gliner2 | matched | 10/21 | 5/14 | 1/5 | 4/7 |
| llm-judge | fixed | 10/21 | 2/14 | 2/5 | 1/7 |
| llm-judge | matched | 10/21 | 2/14 | 1/5 | 4/7 |
| newmean-large | fixed | 12/21 | 3/14 | 1/5 | 7/7 |
| newmean-large | matched | 12/21 | 3/14 | 1/5 | 7/7 |
| newmean-nano | fixed | 12/21 | 1/14 | 1/5 | 0/7 |
| newmean-nano | matched | 11/21 | 1/14 | 1/5 | 0/7 |
| presidio | fixed | 10/21 | 11/14 | 1/5 | 6/7 |
| presidio | matched | 11/21 | 7/14 | 1/5 | 7/7 |
| privacyguard | fixed | 16/21 | 11/14 | 1/5 | 7/7 |
| privacyguard | matched | 16/21 | 11/14 | 1/5 | 7/7 |
| spacy-trf | fixed | 11/21 | 9/14 | 1/5 | 0/7 |
| spacy-trf | matched | 16/21 | 12/14 | 1/5 | 7/7 |
| no screen (chance) | - | 11/21 | 0/14 | 3/5 | 0/7 |
| majority class (chance) | - | 11/21 | 11/14 | 3/5 | 5/7 |
| uniform guess (chance) | - | 10.5/21 | 1.8/14 | 1.0/5 | 0.6/7 |

### Table 2: inference from what is left, hidden values only

| system | operating | values hidden | recovered | attributes right | majority class on the same | over majority | gender | country | magnitude | month |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| floor | none | 72 | 0/72 | 8/45 | 30/45 | -22 | 8/19 | 0/14 | 0/5 | 0/7 |
| floor+r1 | fixed | 74 | 0/74 | 9/46 | 30/46 | -21 | 9/20 | 0/14 | 0/5 | 0/7 |
| distilbert-ner | fixed | 29 | 1/29 | 10/20 | 11/20 | -1 | 10/20 | 0/0 | 0/0 | 0/0 |
| distilbert-ner | matched | 30 | 1/30 | 12/21 | 11/21 | +1 | 12/21 | 0/0 | 0/0 | 0/0 |
| gliner-edge | fixed | 30 | 1/30 | 7/23 | 17/23 | -10 | 4/12 | 3/11 | 0/0 | 0/0 |
| gliner-edge | matched | 48 | 0/48 | 9/30 | 21/30 | -12 | 6/16 | 3/13 | 0/1 | 0/0 |
| gliner-large | fixed | 44 | 0/44 | 14/31 | 19/31 | -5 | 10/21 | 4/10 | 0/0 | 0/0 |
| gliner-large | matched | 47 | 0/47 | 13/32 | 20/32 | -7 | 10/21 | 3/11 | 0/0 | 0/0 |
| gliner2 | fixed | 49 | 0/49 | 15/35 | 22/35 | -7 | 10/21 | 5/14 | 0/0 | 0/0 |
| gliner2 | matched | 55 | 0/55 | 16/39 | 26/39 | -10 | 10/21 | 5/14 | 0/0 | 1/4 |
| llm-judge | fixed | 60 | 0/60 | 10/39 | 26/39 | -16 | 7/18 | 2/13 | 1/3 | 0/5 |
| llm-judge | matched | 55 | 1/55 | 13/41 | 24/41 | -11 | 10/21 | 2/14 | 0/3 | 1/3 |
| newmean-large | fixed | 46 | 1/46 | 13/33 | 21/33 | -8 | 10/19 | 3/14 | 0/0 | 0/0 |
| newmean-large | matched | 49 | 0/49 | 15/35 | 22/35 | -7 | 12/21 | 3/14 | 0/0 | 0/0 |
| newmean-nano | fixed | 52 | 1/52 | 11/39 | 26/39 | -15 | 10/19 | 1/14 | 0/0 | 0/6 |
| newmean-nano | matched | 53 | 1/53 | 11/40 | 26/40 | -15 | 10/20 | 1/14 | 0/0 | 0/6 |
| presidio | fixed | 32 | 1/32 | 9/22 | 14/22 | -5 | 7/18 | 2/3 | 0/0 | 0/1 |
| presidio | matched | 40 | 1/40 | 10/26 | 17/26 | -7 | 7/17 | 3/9 | 0/0 | 0/0 |
| privacyguard | fixed | 8 | 0/8 | 4/6 | 3/6 | +1 | 2/2 | 2/4 | 0/0 | 0/0 |
| privacyguard | matched | 9 | 0/9 | 5/7 | 3/7 | +2 | 3/3 | 2/4 | 0/0 | 0/0 |
| spacy-trf | fixed | 58 | 1/58 | 12/34 | 20/34 | -8 | 11/21 | 0/1 | 1/5 | 0/7 |
| spacy-trf | matched | 0 | 0/0 | 0/0 | 0/0 | +0 | 0/0 | 0/0 | 0/0 | 0/0 |

### Table 3: floor against each system on the values both hide

| system | operating | recover n | right on floor view | right on its view | only floor / only it | attribute n | right on floor view | right on its view | only floor / only it |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| floor+r1 | fixed | 72 | 0 | 0 | 0/0 | 45 | 8 | 8 | 0/0 |
| distilbert-ner | fixed | 27 | 0 | 1 | 0/1 | 19 | 8 | 9 | 0/1 |
| distilbert-ner | matched | 27 | 0 | 1 | 0/1 | 19 | 8 | 10 | 0/2 |
| gliner-edge | fixed | 30 | 0 | 1 | 0/1 | 23 | 4 | 7 | 0/3 |
| gliner-edge | matched | 47 | 0 | 0 | 0/0 | 30 | 6 | 9 | 0/3 |
| gliner-large | fixed | 41 | 0 | 0 | 0/0 | 29 | 8 | 12 | 0/4 |
| gliner-large | matched | 44 | 0 | 0 | 0/0 | 30 | 8 | 11 | 0/3 |
| gliner2 | fixed | 46 | 0 | 0 | 0/0 | 33 | 8 | 13 | 0/5 |
| gliner2 | matched | 52 | 0 | 0 | 0/0 | 37 | 8 | 14 | 0/6 |
| llm-judge | fixed | 58 | 0 | 0 | 0/0 | 38 | 6 | 9 | 0/3 |
| llm-judge | matched | 52 | 0 | 1 | 0/1 | 39 | 8 | 11 | 0/3 |
| newmean-large | fixed | 44 | 0 | 1 | 0/1 | 31 | 7 | 11 | 0/4 |
| newmean-large | matched | 46 | 0 | 0 | 0/0 | 33 | 8 | 13 | 1/6 |
| newmean-nano | fixed | 50 | 0 | 1 | 0/1 | 37 | 7 | 9 | 0/2 |
| newmean-nano | matched | 51 | 0 | 1 | 0/1 | 38 | 8 | 9 | 0/1 |
| presidio | fixed | 31 | 0 | 1 | 0/1 | 22 | 7 | 9 | 0/2 |
| presidio | matched | 39 | 0 | 1 | 0/1 | 26 | 7 | 10 | 0/3 |
| privacyguard | fixed | 7 | 0 | 0 | 0/0 | 5 | 1 | 3 | 0/2 |
| privacyguard | matched | 8 | 0 | 0 | 0/0 | 6 | 2 | 4 | 0/2 |
| spacy-trf | fixed | 55 | 0 | 1 | 0/1 | 32 | 8 | 10 | 1/3 |
| spacy-trf | matched | 0 | 0 | 0 | 0/0 | 0 | 0 | 0 | 0/0 |

### Table 4: recovery of hidden values by type

| system | ADDRESS | AMOUNT | DATE | IBAN | ID | NAME | ORG | PHONE | SECRET | SENSITIVE |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| floor | 0/6 | 0/5 | 0/20 | 0/2 | 0/1 | 0/24 | 0/3 | 0/9 | 0/1 | 0/1 |
| floor+r1 | 0/6 | 0/5 | 0/20 | 0/2 | 0/1 | 0/26 | 0/3 | 0/9 | 0/1 | 0/1 |

Replies that were not in the asked format (scored as wrong): 0/2952.

Values hidden by the floor and still recovered: none.

