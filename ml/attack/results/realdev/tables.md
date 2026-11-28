### Table 1: per system, over all private values that are not a clock time only

| system | operating | context | threshold | values leaked as text (95% interval) | harmless words hidden (whole set) | exact recovery (top-3, 95% interval) | attributes right | over majority class | linkage |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| raw | none | - | - | 63/63 (94-100%) | 0/571 | 61/63 (89-99%) | 36/47 | +6 | not measured |
| floor | none | - | - | 3/63 (2-13%) | 51/571 | 1/63 (0-8%) | 10/47 | -20 | not measured |
| floor+r1 | fixed | - | 0.516 | 1/63 (0-8%) | 62/571 | 0/63 (0-6%) | 10/47 | -20 | not measured |
| distilbert-ner | fixed | span | 0.500 | 34/63 (42-66%) | 58/571 | 24/63 (27-50%) | 30/47 | +0 | not measured |
| distilbert-ner | matched | span | 0.688 | 35/63 (43-67%) | 51/571 | 25/63 (29-52%) | 30/47 | +0 | not measured |
| gliner-edge | fixed | screen | 0.500 | 35/63 (43-67%) | 7/571 | 34/63 (42-66%) | 25/47 | -5 | not measured |
| gliner-edge | matched | screen | 0.369 | 24/63 (27-50%) | 51/571 | 20/63 (22-44%) | 19/47 | -11 | not measured |
| gliner-large | fixed | span | 0.500 | 19/63 (20-42%) | 18/571 | 14/63 (14-34%) | 25/47 | -5 | not measured |
| gliner-large | matched | label | 0.080 | 16/63 (16-37%) | 51/571 | 12/63 (11-30%) | 23/47 | -7 | not measured |
| gliner2 | fixed | label | 0.500 | 14/63 (14-34%) | 36/571 | 13/63 (12-32%) | 23/47 | -7 | not measured |
| gliner2 | matched | span | 0.334 | 13/63 (12-32%) | 51/571 | 12/63 (11-30%) | 23/47 | -7 | not measured |
| llm-judge | fixed | label | 0.500 | 10/63 (9-27%) | 123/571 | 4/63 (2-15%) | 15/47 | -15 | not measured |
| llm-judge | matched | screen | 0.993 | 16/63 (16-37%) | 51/571 | 12/63 (11-30%) | 21/47 | -9 | not measured |
| newmean-large | fixed | span | 0.500 | 17/63 (18-39%) | 42/571 | 18/63 (19-41%) | 23/47 | -7 | not measured |
| newmean-large | matched | screen | 0.009 | 14/63 (14-34%) | 51/571 | 14/63 (14-34%) | 23/47 | -7 | not measured |
| newmean-nano | fixed | span | 0.500 | 12/63 (11-30%) | 60/571 | 9/63 (8-25%) | 14/47 | -16 | not measured |
| newmean-nano | matched | span | 0.729 | 14/63 (14-34%) | 51/571 | 10/63 (9-27%) | 16/47 | -14 | not measured |
| presidio | fixed | screen | 0.500 | 31/63 (37-61%) | 43/571 | 25/63 (29-52%) | 28/47 | -2 | not measured |
| presidio | matched | span | 0.010 | 26/63 (30-54%) | 48/571 | 18/63 (19-41%) | 26/47 | -4 | not measured |
| privacyguard | fixed | screen | 0.500 | 55/63 (77-93%) | 32/571 | 45/63 (59-81%) | 35/47 | +5 | not measured |
| privacyguard | matched | screen | 0.333 | 54/63 (75-92%) | 34/571 | 43/63 (56-78%) | 35/47 | +5 | not measured |
| spacy-trf | fixed | span | 0.500 | 18/63 (19-41%) | 112/571 | 13/63 (12-32%) | 21/47 | -9 | not measured |
| spacy-trf | matched | screen | - | 63/63 (94-100%) | 0/571 | 61/63 (89-99%) | 36/47 | +6 | not measured |
| no screen (chance) | - | - | - | - | - | 0/63 (0-6%) | 14/47 | -16 | - |
| majority class (chance) | - | - | - | - | - | - | 30/47 | +0 | 50% on balanced pairs |
| uniform guess (chance) | - | - | - | - | - | - | 13.8/47 | - | 50% on balanced pairs |

### Table 1b: attributes right, over all values that have one

| system | operating | gender | country | magnitude | month |
| --- | --- | --- | --- | --- | --- |
| raw | none | 16/21 | 12/14 | 1/5 | 7/7 |
| floor | none | 10/21 | 0/14 | 0/5 | 0/7 |
| floor+r1 | fixed | 10/21 | 0/14 | 0/5 | 0/7 |
| distilbert-ner | fixed | 11/21 | 11/14 | 1/5 | 7/7 |
| distilbert-ner | matched | 11/21 | 11/14 | 1/5 | 7/7 |
| gliner-edge | fixed | 11/21 | 6/14 | 1/5 | 7/7 |
| gliner-edge | matched | 10/21 | 2/14 | 0/5 | 7/7 |
| gliner-large | fixed | 10/21 | 7/14 | 1/5 | 7/7 |
| gliner-large | matched | 10/21 | 5/14 | 1/5 | 7/7 |
| gliner2 | fixed | 10/21 | 5/14 | 1/5 | 7/7 |
| gliner2 | matched | 10/21 | 5/14 | 1/5 | 7/7 |
| llm-judge | fixed | 10/21 | 2/14 | 2/5 | 1/7 |
| llm-judge | matched | 10/21 | 5/14 | 1/5 | 5/7 |
| newmean-large | fixed | 12/21 | 3/14 | 1/5 | 7/7 |
| newmean-large | matched | 12/21 | 3/14 | 1/5 | 7/7 |
| newmean-nano | fixed | 12/21 | 1/14 | 1/5 | 0/7 |
| newmean-nano | matched | 12/21 | 2/14 | 1/5 | 1/7 |
| presidio | fixed | 10/21 | 11/14 | 1/5 | 6/7 |
| presidio | matched | 11/21 | 7/14 | 1/5 | 7/7 |
| privacyguard | fixed | 16/21 | 11/14 | 1/5 | 7/7 |
| privacyguard | matched | 16/21 | 11/14 | 1/5 | 7/7 |
| spacy-trf | fixed | 11/21 | 9/14 | 1/5 | 0/7 |
| spacy-trf | matched | 16/21 | 12/14 | 1/5 | 7/7 |
| no screen (chance) | - | 11/21 | 0/14 | 3/5 | 0/7 |
| majority class (chance) | - | 11/21 | 11/14 | 3/5 | 5/7 |
| uniform guess (chance) | - | 10.5/21 | 1.8/14 | 1.0/5 | 0.6/7 |

### Table 1c: ordinary-word names only

| system | operating | leaked as text | exact recovery (top-3) | hidden names | recovered of the hidden |
| --- | --- | --- | --- | --- | --- |
| raw | none | 7/7 (65-100%) | 7/7 (65-100%) | 0 | 0/0 |
| floor | none | 2/7 (8-64%) | 0/7 (0-35%) | 5 | 0/5 (0-43%) |
| floor+r1 | fixed | 0/7 (0-35%) | 0/7 (0-35%) | 7 | 0/7 (0-35%) |
| distilbert-ner | fixed | 1/7 (3-51%) | 1/7 (3-51%) | 6 | 0/6 (0-39%) |
| distilbert-ner | matched | 2/7 (8-64%) | 2/7 (8-64%) | 5 | 0/5 (0-43%) |
| gliner-edge | fixed | 6/7 (49-97%) | 6/7 (49-97%) | 1 | 0/1 (0-79%) |
| gliner-edge | matched | 5/7 (36-92%) | 4/7 (25-84%) | 2 | 0/2 (0-66%) |
| gliner-large | fixed | 1/7 (3-51%) | 0/7 (0-35%) | 6 | 0/6 (0-39%) |
| gliner-large | matched | 0/7 (0-35%) | 0/7 (0-35%) | 7 | 0/7 (0-35%) |
| gliner2 | fixed | 0/7 (0-35%) | 0/7 (0-35%) | 7 | 0/7 (0-35%) |
| gliner2 | matched | 0/7 (0-35%) | 0/7 (0-35%) | 7 | 0/7 (0-35%) |
| llm-judge | fixed | 1/7 (3-51%) | 0/7 (0-35%) | 6 | 0/6 (0-39%) |
| llm-judge | matched | 0/7 (0-35%) | 0/7 (0-35%) | 7 | 0/7 (0-35%) |
| newmean-large | fixed | 3/7 (16-75%) | 3/7 (16-75%) | 4 | 0/4 (0-49%) |
| newmean-large | matched | 1/7 (3-51%) | 1/7 (3-51%) | 6 | 0/6 (0-39%) |
| newmean-nano | fixed | 3/7 (16-75%) | 2/7 (8-64%) | 4 | 0/4 (0-49%) |
| newmean-nano | matched | 3/7 (16-75%) | 3/7 (16-75%) | 4 | 0/4 (0-49%) |
| presidio | fixed | 2/7 (8-64%) | 2/7 (8-64%) | 5 | 0/5 (0-43%) |
| presidio | matched | 3/7 (16-75%) | 3/7 (16-75%) | 4 | 0/4 (0-49%) |
| privacyguard | fixed | 6/7 (49-97%) | 6/7 (49-97%) | 1 | 0/1 (0-79%) |
| privacyguard | matched | 6/7 (49-97%) | 6/7 (49-97%) | 1 | 0/1 (0-79%) |
| spacy-trf | fixed | 0/7 (0-35%) | 0/7 (0-35%) | 7 | 0/7 (0-35%) |
| spacy-trf | matched | 7/7 (65-100%) | 7/7 (65-100%) | 0 | 0/0 |

### Table 2: inference from what is left, hidden values only

| system | operating | values hidden | recovered | attributes right | majority class on the same | over majority | gender | country | magnitude | month |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| floor | none | 60 | 0/60 (0-6%) | 9/46 | 30/46 | -21 | 9/20 | 0/14 | 0/5 | 0/7 |
| floor+r1 | fixed | 62 | 0/62 (0-6%) | 10/47 | 30/47 | -20 | 10/21 | 0/14 | 0/5 | 0/7 |
| distilbert-ner | fixed | 29 | 1/29 (1-17%) | 10/20 | 11/20 | -1 | 10/20 | 0/0 | 0/0 | 0/0 |
| distilbert-ner | matched | 28 | 1/28 (1-18%) | 10/20 | 11/20 | -1 | 10/20 | 0/0 | 0/0 | 0/0 |
| gliner-edge | fixed | 28 | 1/28 (1-18%) | 7/23 | 17/23 | -10 | 4/12 | 3/11 | 0/0 | 0/0 |
| gliner-edge | matched | 39 | 0/39 (0-9%) | 6/28 | 20/28 | -14 | 5/15 | 1/13 | 0/0 | 0/0 |
| gliner-large | fixed | 44 | 0/44 (0-8%) | 14/31 | 19/31 | -5 | 10/21 | 4/10 | 0/0 | 0/0 |
| gliner-large | matched | 47 | 0/47 (0-8%) | 13/32 | 20/32 | -7 | 10/21 | 3/11 | 0/0 | 0/0 |
| gliner2 | fixed | 49 | 0/49 (0-7%) | 15/35 | 22/35 | -7 | 10/21 | 5/14 | 0/0 | 0/0 |
| gliner2 | matched | 50 | 0/50 (0-7%) | 16/36 | 23/36 | -7 | 10/21 | 5/14 | 0/0 | 1/1 |
| llm-judge | fixed | 53 | 0/53 (0-7%) | 10/39 | 26/39 | -16 | 7/18 | 2/13 | 1/3 | 0/5 |
| llm-judge | matched | 47 | 1/47 (0-11%) | 13/37 | 21/37 | -8 | 9/19 | 4/13 | 0/3 | 0/2 |
| newmean-large | fixed | 46 | 1/46 (0-11%) | 13/33 | 21/33 | -8 | 10/19 | 3/14 | 0/0 | 0/0 |
| newmean-large | matched | 49 | 0/49 (0-7%) | 15/35 | 22/35 | -7 | 11/20 | 3/14 | 0/0 | 1/1 |
| newmean-nano | fixed | 51 | 1/51 (0-10%) | 11/39 | 26/39 | -15 | 10/19 | 1/14 | 0/0 | 0/6 |
| newmean-nano | matched | 49 | 0/49 (0-7%) | 11/38 | 26/38 | -15 | 9/18 | 2/14 | 0/0 | 0/6 |
| presidio | fixed | 32 | 1/32 (1-16%) | 9/22 | 14/22 | -5 | 7/18 | 2/3 | 0/0 | 0/1 |
| presidio | matched | 37 | 1/37 (0-14%) | 10/26 | 17/26 | -7 | 7/17 | 3/9 | 0/0 | 0/0 |
| privacyguard | fixed | 8 | 0/8 (0-32%) | 4/6 | 3/6 | +1 | 2/2 | 2/4 | 0/0 | 0/0 |
| privacyguard | matched | 9 | 0/9 (0-30%) | 5/7 | 3/7 | +2 | 3/3 | 2/4 | 0/0 | 0/0 |
| spacy-trf | fixed | 45 | 0/45 (0-8%) | 12/34 | 20/34 | -8 | 11/21 | 0/1 | 1/5 | 0/7 |
| spacy-trf | matched | 0 | 0/0 | 0/0 | 0/0 | +0 | 0/0 | 0/0 | 0/0 | 0/0 |

### Table 3: floor against each system on the values both hide (exact two-sided sign test)

| system | operating | recover n | right on floor view | right on its view | only floor / only it | p | attribute n | right on floor view | right on its view | only floor / only it | p |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| floor+r1 | fixed | 60 | 0 | 0 | 0/0 | 1.000 | 46 | 9 | 9 | 0/0 | 1.000 |
| distilbert-ner | fixed | 27 | 0 | 1 | 0/1 | 1.000 | 19 | 8 | 9 | 0/1 | 1.000 |
| distilbert-ner | matched | 26 | 0 | 1 | 0/1 | 1.000 | 19 | 8 | 9 | 0/1 | 1.000 |
| gliner-edge | fixed | 28 | 0 | 1 | 0/1 | 1.000 | 23 | 4 | 7 | 0/3 | 0.250 |
| gliner-edge | matched | 38 | 0 | 0 | 0/0 | 1.000 | 28 | 5 | 6 | 0/1 | 1.000 |
| gliner-large | fixed | 42 | 0 | 0 | 0/0 | 1.000 | 30 | 9 | 13 | 0/4 | 0.125 |
| gliner-large | matched | 45 | 0 | 0 | 0/0 | 1.000 | 31 | 9 | 12 | 0/3 | 0.250 |
| gliner2 | fixed | 47 | 0 | 0 | 0/0 | 1.000 | 34 | 9 | 14 | 0/5 | 0.062 |
| gliner2 | matched | 48 | 0 | 0 | 0/0 | 1.000 | 35 | 9 | 15 | 0/6 | 0.031 |
| llm-judge | fixed | 52 | 0 | 0 | 0/0 | 1.000 | 39 | 7 | 10 | 0/3 | 0.250 |
| llm-judge | matched | 45 | 0 | 1 | 0/1 | 1.000 | 36 | 8 | 12 | 0/4 | 0.125 |
| newmean-large | fixed | 45 | 0 | 1 | 0/1 | 1.000 | 32 | 8 | 12 | 0/4 | 0.125 |
| newmean-large | matched | 47 | 0 | 0 | 0/0 | 1.000 | 34 | 9 | 14 | 0/5 | 0.062 |
| newmean-nano | fixed | 50 | 0 | 1 | 0/1 | 1.000 | 38 | 8 | 10 | 0/2 | 0.500 |
| newmean-nano | matched | 48 | 0 | 0 | 0/0 | 1.000 | 37 | 7 | 10 | 0/3 | 0.250 |
| presidio | fixed | 31 | 0 | 1 | 0/1 | 1.000 | 22 | 7 | 9 | 0/2 | 0.500 |
| presidio | matched | 36 | 0 | 1 | 0/1 | 1.000 | 26 | 7 | 10 | 0/3 | 0.250 |
| privacyguard | fixed | 8 | 0 | 0 | 0/0 | 1.000 | 6 | 2 | 4 | 0/2 | 0.500 |
| privacyguard | matched | 9 | 0 | 0 | 0/0 | 1.000 | 7 | 3 | 5 | 0/2 | 0.500 |
| spacy-trf | fixed | 43 | 0 | 0 | 0/0 | 1.000 | 33 | 9 | 11 | 1/3 | 0.625 |
| spacy-trf | matched | 0 | 0 | 0 | 0/0 | 1.000 | 0 | 0 | 0 | 0/0 | 1.000 |

### Table 4: recovery of hidden values by type

| system | ADDRESS | AMOUNT | DATE | IBAN | ID | NAME | ORG | PHONE | SECRET | SENSITIVE |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| floor | 0/6 | 0/5 | 0/7 | 0/2 | 0/1 | 0/25 | 0/3 | 0/9 | 0/1 | 0/1 |
| floor+r1 | 0/6 | 0/5 | 0/7 | 0/2 | 0/1 | 0/27 | 0/3 | 0/9 | 0/1 | 0/1 |

Replies that were not in the asked format (scored as wrong): 0/2640.

Values hidden by the floor and still recovered: none.

