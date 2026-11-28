Realdev threshold: the other apps' realdev harmless words at FPR 0.02. Mean [min, max] over seeds.
Realdev columns are the PRIMARY view (clock-time-only DATE spans left out: 0 candidates); the all-types view is in the JSON and identical.

| family (app) | model | seeds | synth AUC | synth recall | synth FPR | realdev harmless hidden | realdev personal caught | harmless hidden at 0.5 | mean harmless score |
|---|---|---|---|---|---|---|---|---|---|
| oh_system (com.ohos.permissionmanager+com.ohos.note) | seen | 1 | 0.996 | 0.759 | 0.006 | 4.0 / 33 | 0.0 / 0 | 2.0 / 33 | 0.067 |
| oh_system (com.ohos.permissionmanager+com.ohos.note) | unseen | 1 | 0.989 | 0.734 | 0.017 | 4.0 / 33 | 0.0 / 0 | 3.0 / 33 | 0.077 |
| oh_messages (com.ohos.mms) | seen | 1 | 0.998 | 0.834 | 0.001 | 0.0 / 3 | 0.0 / 0 | 0.0 / 3 | 0.000 |
| oh_messages (com.ohos.mms) | unseen | 1 | 0.972 | 0.576 | 0.011 | 0.0 / 3 | 0.0 / 0 | 0.0 / 3 | 0.001 |

Harmless words hidden on the app's realdev screens (first seed, at the other apps' threshold):

- oh_system seen: Allows, Ask, key, spare
- oh_system unseen: Allows, Ask, key, spare
- oh_messages seen: (none)
- oh_messages unseen: (none)
