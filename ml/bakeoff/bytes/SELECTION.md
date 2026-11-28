# BX: selection rule (written 2026-11-28 20:10 EET, before the remaining sweep rows were scored)

- Candidates: every `ho5-bx-*` run (trained on data-v13 without the five held-out families) whose packed weights
  (`bx.packed.npz`) are at most 200 KB.
- Pick: the highest held-out **mean of 5** AUC from `ml/bakeoff/score.sh`; ties within 0.002 go to the smaller file,
  then to the higher devpairs-v2 node %. Realdev is not used to pick the run (76 values: one value is 1.3 points),
  only to set its threshold (floor + 17 = `--budget 105` at f1b50e2, threshold at full precision).
- Seeds: if the pick has seeds 1 and 2, the row reports seed 0 and the 3-seed mean and spread; the frozen run is the
  seed with the median mean-of-5.

Amendment, 20:10 EET, before any seed 1/2 of the 2048-bucket configs was scored (seed rows known then: 4096x32 s0,
s1, s2): configs are compared by their **3-seed mean** of the held-out mean-of-5 AUC; a config with one seed only
is not eligible. Seeds 1 and 2 are queued for 2048x32 and 2048x24.
Note, 21:14 EET: 1024x32 seed 0 scored (83.8 KB); seeds 1 and 2 queued, same rule (3-seed mean).
Note, 23:45 EET, before 1024x32 seed 2 was scored (it started training at 23:44): if seeds 1 and 2 of a config
are not scored when the freeze train is queued (~00:05), that config is not eligible and the pick is 2048x32
(3-seed mean 0.9616 vs 4096x32 0.9613: a tie within 0.002, smaller file). The earlier cutoff of 23:45 only
protected the freeze timeline, which waiting until ~00:05 does not delay.
