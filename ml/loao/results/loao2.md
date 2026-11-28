Realdev threshold: the other apps' realdev harmless words at FPR 0.02. Mean [min, max] over seeds.
Realdev columns are the PRIMARY view (clock-time-only DATE spans left out: 0 candidates); the all-types view is in the JSON and identical.

| family (app) | model | seeds | synth AUC | synth recall | synth FPR | realdev harmless hidden | realdev personal caught | harmless hidden at 0.5 | mean harmless score |
|---|---|---|---|---|---|---|---|---|---|
| oh_system (com.ohos.permissionmanager+com.ohos.note) | seen | 3 | 0.996 [0.995, 0.996] | 0.738 [0.717, 0.759] | 0.006 [0.006, 0.006] | 5.3 [3.0, 9.0] / 33 | 0.0 [0.0, 0.0] / 0 | 1.0 [0.0, 2.0] / 33 | 0.056 [0.041, 0.067] |
| oh_system (com.ohos.permissionmanager+com.ohos.note) | unseen | 3 | 0.990 [0.989, 0.990] | 0.765 [0.734, 0.800] | 0.017 [0.016, 0.019] | 4.0 [0.0, 8.0] / 33 | 0.0 [0.0, 0.0] / 0 | 1.7 [0.0, 3.0] / 33 | 0.056 [0.001, 0.090] |
| oh_messages (com.ohos.mms) | seen | 3 | 0.998 [0.998, 0.998] | 0.832 [0.813, 0.849] | 0.001 [0.001, 0.001] | 0.0 [0.0, 0.0] / 3 | 0.0 [0.0, 0.0] / 0 | 0.0 [0.0, 0.0] / 3 | 0.003 [0.000, 0.005] |
| oh_messages (com.ohos.mms) | unseen | 3 | 0.970 [0.968, 0.972] | 0.536 [0.505, 0.576] | 0.015 [0.011, 0.020] | 0.7 [0.0, 2.0] / 3 | 0.0 [0.0, 0.0] / 0 | 0.0 [0.0, 0.0] / 3 | 0.032 [0.000, 0.095] |

Harmless words hidden on the app's realdev screens (first seed, at the other apps' threshold):

- oh_system seen: Allows, Ask, key, spare
- oh_system unseen: Allows, Ask, key, spare
- oh_messages seen: (none)
- oh_messages unseen: (none)
