Realdev threshold: the other apps' realdev harmless words at FPR 0.02. Mean [min, max] over seeds.
Realdev columns are the PRIMARY view (clock-time-only DATE spans left out: 0 candidates); the all-types view is in the JSON and identical.

| family (app) | model | seeds | synth AUC | synth recall | synth FPR | realdev harmless hidden | realdev personal caught | harmless hidden at 0.5 | mean harmless score |
|---|---|---|---|---|---|---|---|---|---|
| oh_store (org.oniroproject.oniro_appstore) | seen | 3 | 0.999 [0.999, 0.999] | 0.924 [0.916, 0.932] | 0.000 [0.000, 0.000] | 0.0 [0.0, 0.0] / 60 | 0.0 [0.0, 0.0] / 0 | 0.0 [0.0, 0.0] / 60 | 0.000 [0.000, 0.000] |
| oh_store (org.oniroproject.oniro_appstore) | unseen | 3 | 0.986 [0.984, 0.987] | 0.749 [0.701, 0.790] | 0.012 [0.011, 0.014] | 2.3 [2.0, 3.0] / 60 | 0.0 [0.0, 0.0] / 0 | 2.7 [2.0, 3.0] / 60 | 0.043 [0.034, 0.050] |
| oh_settings (com.ohos.settings) | seen | 3 | 0.999 [0.999, 0.999] | 0.825 [0.808, 0.844] | 0.000 [0.000, 0.000] | 2.3 [2.0, 3.0] / 41 | 0.0 [0.0, 0.0] / 0 | 0.0 [0.0, 0.0] / 41 | 0.002 [0.001, 0.004] |
| oh_settings (com.ohos.settings) | unseen | 3 | 0.975 [0.973, 0.977] | 0.452 [0.419, 0.474] | 0.008 [0.007, 0.008] | 1.7 [1.0, 2.0] / 41 | 0.0 [0.0, 0.0] / 0 | 0.7 [0.0, 1.0] / 41 | 0.014 [0.001, 0.022] |
| oh_files (com.ohos.filemanager) | seen | 3 | 0.999 [0.999, 0.999] | 0.756 [0.739, 0.779] | 0.000 [0.000, 0.000] | 0.3 [0.0, 1.0] / 34 | 0.0 [0.0, 0.0] / 0 | 0.3 [0.0, 1.0] / 34 | 0.008 [0.000, 0.023] |
| oh_files (com.ohos.filemanager) | unseen | 3 | 0.977 [0.976, 0.980] | 0.495 [0.466, 0.518] | 0.017 [0.015, 0.019] | 0.7 [0.0, 2.0] / 34 | 0.0 [0.0, 0.0] / 0 | 0.0 [0.0, 0.0] / 34 | 0.005 [0.000, 0.016] |
| oh_contacts (com.ohos.contacts) | seen | 3 | 0.994 [0.994, 0.994] | 0.753 [0.722, 0.790] | 0.004 [0.003, 0.005] | 0.0 [0.0, 0.0] / 16 | 1.7 [1.0, 2.0] / 3 | 0.0 [0.0, 0.0] / 16 | 0.000 [0.000, 0.000] |
| oh_contacts (com.ohos.contacts) | unseen | 3 | 0.977 [0.976, 0.977] | 0.640 [0.598, 0.677] | 0.019 [0.017, 0.022] | 0.0 [0.0, 0.0] / 16 | 1.7 [1.0, 2.0] / 3 | 0.0 [0.0, 0.0] / 16 | 0.003 [0.000, 0.006] |

Harmless words hidden on the app's realdev screens (first seed, at the other apps' threshold):

- oh_store seen: (none)
- oh_store unseen: Built, CI
- oh_settings seen: Camera, Contacts
- oh_settings unseen: Contacts
- oh_files seen: (none)
- oh_files unseen: (none)
- oh_contacts seen: (none)
- oh_contacts unseen: (none)
