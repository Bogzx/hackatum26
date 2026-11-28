Realdev threshold: the other apps' realdev harmless words at FPR 0.02. Mean [min, max] over seeds.
Realdev columns are the PRIMARY view (clock-time-only DATE spans left out: 0 candidates); the all-types view is in the JSON and identical.

| family (app) | model | seeds | synth AUC | synth recall | synth FPR | realdev harmless hidden | realdev personal caught | harmless hidden at 0.5 | mean harmless score |
|---|---|---|---|---|---|---|---|---|---|
| oh_store (org.oniroproject.oniro_appstore) | seen | 2 | 0.999 [0.999, 0.999] | 0.920 [0.916, 0.924] | 0.000 [0.000, 0.000] | 0.0 [0.0, 0.0] / 60 | 0.0 [0.0, 0.0] / 0 | 0.0 [0.0, 0.0] / 60 | 0.000 [0.000, 0.000] |
| oh_store (org.oniroproject.oniro_appstore) | unseen | 1 | 0.987 | 0.790 | 0.014 | 2.0 / 60 | 0.0 / 0 | 2.0 / 60 | 0.034 |
| oh_settings (com.ohos.settings) | seen | 2 | 0.999 [0.999, 0.999] | 0.834 [0.824, 0.844] | 0.000 [0.000, 0.000] | 2.5 [2.0, 3.0] / 41 | 0.0 [0.0, 0.0] / 0 | 0.0 [0.0, 0.0] / 41 | 0.003 [0.001, 0.004] |
| oh_settings (com.ohos.settings) | unseen | 1 | 0.977 | 0.462 | 0.007 | 1.0 / 41 | 0.0 / 0 | 0.0 / 41 | 0.001 |
| oh_files (com.ohos.filemanager) | seen | 2 | 0.999 [0.999, 0.999] | 0.765 [0.751, 0.779] | 0.000 [0.000, 0.000] | 0.5 [0.0, 1.0] / 34 | 0.0 [0.0, 0.0] / 0 | 0.5 [0.0, 1.0] / 34 | 0.012 [0.000, 0.023] |
| oh_files (com.ohos.filemanager) | unseen | 1 | 0.980 | 0.500 | 0.015 | 0.0 / 34 | 0.0 / 0 | 0.0 / 34 | 0.000 |
| oh_contacts (com.ohos.contacts) | seen | 2 | 0.994 [0.994, 0.994] | 0.756 [0.722, 0.790] | 0.004 [0.003, 0.005] | 0.0 [0.0, 0.0] / 16 | 1.5 [1.0, 2.0] / 3 | 0.0 [0.0, 0.0] / 16 | 0.000 [0.000, 0.000] |
| oh_contacts (com.ohos.contacts) | unseen | 1 | 0.977 | 0.646 | 0.017 | 0.0 / 16 | 2.0 / 3 | 0.0 / 16 | 0.006 |

Harmless words hidden on the app's realdev screens (first seed, at the other apps' threshold):

- oh_store seen: (none)
- oh_store unseen: Built, CI
- oh_settings seen: Camera, Contacts
- oh_settings unseen: Contacts
- oh_files seen: (none)
- oh_files unseen: (none)
- oh_contacts seen: (none)
- oh_contacts unseen: (none)
