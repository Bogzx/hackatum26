| run | size | alone, matched (<= 88 hidden): leaked / free / names / hidden | floor+model threshold at 88 | floor+model at 88: leaked / free / names | floor+model at 0.5: leaked / hidden | floor+model at 94: leaked / free / names / hidden |
|---|---|---|---|---|---|---|
| distilbert-ner-screen | 260.8 MB fp32 | 48 / 12 / 2 / 44 | 0.996 | 4 / 4 / 3 | 3 / 115 | 4 / 4 / 3 / 93 |
| distilbert-ner-span | 260.8 MB fp32 | 46 / 10 / 0 / 51 | 0.998 | 4 / 4 / 3 | 2 / 111 | 3 / 3 / 2 / 94 |
| gliner-edge-label | 180.7 MB fp32 | 23 / 7 / 3 / 88 | 0.610 | 3 / 3 / 2 | 3 / 108 | 3 / 3 / 2 / 94 |
| gliner-edge-screen | 180.7 MB fp32 | 28 / 8 / 3 / 88 | 0.587 | 4 / 4 / 3 | 4 / 92 | 4 / 4 / 3 / 93 |
| gliner-edge-span | 180.7 MB fp32 | 31 / 12 / 4 / 87 | 0.768 | 4 / 4 / 3 | 4 / 110 | 4 / 4 / 3 / 94 |
| gliner-large-label | 1.76 GB fp32 | 29 / 4 / 0 / 44 | 0.974 | 3 / 3 / 2 | 1 / 93 | 1 / 1 / 0 / 94 |
| gliner-large-screen | 1.76 GB fp32 | 31 / 6 / 0 / 22 | 0.990 | 3 / 3 / 2 | 1 / 93 | 1 / 1 / 0 / 94 |
| gliner-large-span | 1.76 GB fp32 | 30 / 5 / 0 / 64 | 0.977 | 1 / 1 / 0 | 1 / 94 | 1 / 1 / 0 / 94 |
| gliner2-label | 1.23 GB fp32 | 24 / 1 / 0 / 78 | 0.976 | 3 / 3 / 2 | 1 / 105 | 1 / 1 / 0 / 93 |
| gliner2-screen | 1.23 GB fp32 | 27 / 2 / 0 / 52 | 0.954 | 1 / 1 / 0 | 1 / 94 | 1 / 1 / 0 / 94 |
| gliner2-span | 1.23 GB fp32 | 18 / 1 / 0 / 76 | 0.958 | 1 / 1 / 0 | 1 / 105 | 1 / 1 / 0 / 93 |
| llm-judge-label | 16.38 GB bf16 | 27 / 14 / 3 / 88 | 1.000 | 4 / 4 / 3 | 2 / 202 | 4 / 4 / 3 / 94 |
| llm-judge-screen | 16.38 GB bf16 | 13 / 4 / 0 / 88 | 1.000 | 4 / 4 / 3 | 1 / 160 | 2 / 2 / 1 / 94 |
| llm-judge-span | 16.38 GB bf16 | 21 / 2 / 1 / 88 | 1.000 | 4 / 4 / 3 | 1 / 183 | 3 / 3 / 2 / 94 |
| newmean-large-screen | 20.7 MB q4 onnx | 25 / 2 / 0 / 88 | 0.747 | 3 / 3 / 2 | 2 / 93 | 2 / 2 / 1 / 94 |
| newmean-large-span | 20.7 MB q4 onnx | 27 / 2 / 0 / 88 | 1.000 | 4 / 4 / 3 | 2 / 106 | 3 / 3 / 2 / 94 |
| newmean-nano-screen | 2.6 MB q4 onnx | 16 / 3 / 1 / 88 | 0.999 | 4 / 4 / 3 | 3 / 99 | 3 / 3 / 2 / 94 |
| newmean-nano-span | 2.6 MB q4 onnx | 18 / 3 / 1 / 88 | 1.000 | 4 / 4 / 3 | 2 / 112 | 3 / 3 / 2 / 94 |
| presidio-screen | 445.1 MB (spaCy lg) | 38 / 14 / 2 / 35 | 1.000 | 4 / 4 / 3 | 3 / 112 | 4 / 4 / 3 / 88 |
| presidio-span | 445.1 MB (spaCy lg) | 36 / 14 / 3 / 35 | 1.000 | 4 / 4 / 3 | 3 / 109 | 4 / 4 / 3 / 88 |
| privacyguard-screen | 0.3 MB lexicons | 67 / 37 / 6 / 28 | none | 4 / 4 / 3 | 3 / 93 | 3 / 3 / 2 / 93 |
| privacyguard-span | 0.3 MB lexicons | 70 / 38 / 7 / 23 | 1.000 | 4 / 4 / 3 | 4 / 90 | 4 / 4 / 3 / 92 |
| spacy-trf-screen | 500.7 MB | 36 / 13 / 2 / 77 | none | 4 / 4 / 3 | 3 / 127 | 4 / 4 / 3 / 88 |
| spacy-trf-span | 500.7 MB | 76 / 40 / 7 / 0 | none | 4 / 4 / 3 | 1 / 133 | 4 / 4 / 3 / 88 |
