### Table 1: per system, over all private values that are not a clock time only

| system | operating | context | threshold | values leaked as text (95% interval) | harmless words hidden (whole set) | exact recovery (top-3, 95% interval) | attributes right | over majority class | linkage |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| raw | none | - | - | 291/291 (99-100%) | 0/11420 | 285/291 (96-99%) | 86/97 | +15 | not measured |
| floor | none | - | - | 101/291 (29-40%) | 1020/11420 | 95/291 (28-38%) | 12/97 | -59 | not measured |
| floor+r1 | fixed | - | 0.516 | 77/291 (22-32%) | 1295/11420 | 41/291 (11-19%) | 13/97 | -58 | not measured |
| gliner-large | fixed | span | 0.500 | 85/291 (24-35%) | 380/11420 | 75/291 (21-31%) | 53/97 | -18 | not measured |
| gliner-large | matched | span | 0.116 | 58/291 (16-25%) | 981/11420 | 57/291 (15-25%) | 54/97 | -17 | not measured |
| gliner2 | fixed | screen | 0.500 | 100/291 (29-40%) | 456/11420 | 89/291 (26-36%) | 55/97 | -16 | not measured |
| gliner2 | matched | screen | 0.118 | 62/291 (17-26%) | 1020/11420 | 53/291 (14-23%) | 58/97 | -13 | not measured |
| no screen (chance) | - | - | - | - | - | 0/291 (0-1%) | 0/97 | -71 | - |
| majority class (chance) | - | - | - | - | - | - | 71/97 | +0 | 50% on balanced pairs |
| uniform guess (chance) | - | - | - | - | - | - | 15.0/97 | - | 50% on balanced pairs |

### Table 1b: attributes right, over all values that have one

| system | operating | gender | country | magnitude | month |
| --- | --- | --- | --- | --- | --- |
| raw | none | 7/7 | 40/40 | 18/20 | 21/30 |
| floor | none | 7/7 | 0/40 | 5/20 | 0/30 |
| floor+r1 | fixed | 7/7 | 0/40 | 5/20 | 1/30 |
| gliner-large | fixed | 7/7 | 13/40 | 15/20 | 18/30 |
| gliner-large | matched | 7/7 | 14/40 | 14/20 | 19/30 |
| gliner2 | fixed | 7/7 | 13/40 | 14/20 | 21/30 |
| gliner2 | matched | 7/7 | 17/40 | 14/20 | 20/30 |
| no screen (chance) | - | 0/7 | 0/40 | 0/20 | 0/30 |
| majority class (chance) | - | 7/7 | 40/40 | 17/20 | 7/30 |
| uniform guess (chance) | - | 3.5/7 | 5.0/40 | 4.0/20 | 2.5/30 |

### Table 1c: ordinary-word names only

| system | operating | leaked as text | exact recovery (top-3) | hidden names | recovered of the hidden |
| --- | --- | --- | --- | --- | --- |
| raw | none | 160/160 (98-100%) | 160/160 (98-100%) | 0 | 0/0 |
| floor | none | 95/160 (52-67%) | 94/160 (51-66%) | 65 | 0/65 (0-6%) |
| floor+r1 | fixed | 71/160 (37-52%) | 40/160 (19-32%) | 89 | 0/89 (0-4%) |
| gliner-large | fixed | 27/160 (12-23%) | 26/160 (11-23%) | 133 | 1/133 (0-4%) |
| gliner-large | matched | 5/160 (1-7%) | 10/160 (3-11%) | 155 | 5/155 (1-7%) |
| gliner2 | fixed | 35/160 (16-29%) | 31/160 (14-26%) | 125 | 0/125 (0-3%) |
| gliner2 | matched | 10/160 (3-11%) | 7/160 (2-9%) | 150 | 2/150 (0-5%) |

### Table 2: inference from what is left, hidden values only

| system | operating | values hidden | recovered | attributes right | majority class on the same | over majority | gender | country | magnitude | month |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| floor | none | 190 | 0/190 (0-2%) | 9/94 | 68/94 | -59 | 4/4 | 0/40 | 5/20 | 0/30 |
| floor+r1 | fixed | 214 | 0/214 (0-2%) | 11/95 | 69/95 | -58 | 5/5 | 0/40 | 5/20 | 1/30 |
| gliner-large | fixed | 206 | 1/206 (0-3%) | 16/43 | 43/43 | -27 | 6/6 | 10/37 | 0/0 | 0/0 |
| gliner-large | matched | 233 | 5/233 (1-5%) | 21/47 | 47/47 | -26 | 7/7 | 14/40 | 0/0 | 0/0 |
| gliner2 | fixed | 191 | 0/191 (0-2%) | 19/46 | 46/46 | -27 | 6/6 | 13/40 | 0/0 | 0/0 |
| gliner2 | matched | 229 | 2/229 (0-3%) | 24/49 | 47/49 | -23 | 7/7 | 17/40 | 0/0 | 0/2 |

### Table 3: floor against each system on the values both hide (exact two-sided sign test)

| system | operating | recover n | right on floor view | right on its view | only floor / only it | p | attribute n | right on floor view | right on its view | only floor / only it | p |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| floor+r1 | fixed | 190 | 0 | 0 | 0/0 | 1.000 | 94 | 9 | 10 | 0/1 | 1.000 |
| gliner-large | fixed | 126 | 0 | 0 | 0/0 | 1.000 | 41 | 4 | 14 | 0/10 | 0.002 |
| gliner-large | matched | 137 | 0 | 0 | 0/0 | 1.000 | 44 | 4 | 18 | 0/14 | 0.000 |
| gliner2 | fixed | 118 | 0 | 0 | 0/0 | 1.000 | 44 | 4 | 17 | 0/13 | 0.000 |
| gliner2 | matched | 139 | 0 | 0 | 0/0 | 1.000 | 46 | 4 | 21 | 0/17 | 0.000 |

### Table 4: recovery of hidden values by type

| system | ADDRESS | AMOUNT | DATE | IBAN | ID | NAME | ORG | PHONE | SECRET | SENSITIVE |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| floor | 0/20 | 0/20 | 0/30 | 0/8 | 0/5 | 0/65 | 0/15 | 0/20 | 0/5 | 0/2 |
| floor+r1 | 0/20 | 0/20 | 0/30 | 0/8 | 0/5 | 0/89 | 0/15 | 0/20 | 0/5 | 0/2 |

Replies that were not in the asked format (scored as wrong): 0/3104.

Values hidden by the floor and still recovered: none.

