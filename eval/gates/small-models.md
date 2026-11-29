# Score record: small-model rows at the floor freeze F (trees s100pc, E9 s32-s2.q4, BX), 2026-11-29 02:07-02:08 EET

These rows are paper results only; they play no part in Gate 2's verdict. Each model was scored once by masker, after
R2, B10 and the formula row, before 02:45. Each one is reported at both realdev budgets, and its registered primary is
marked. All three were scored with the scorer at F `5fd5a8476e76f70a8775f3eb2869878ca70e232f`, from a detached
worktree. The frozen floor at F is 11/160 excl. clock times (30/179 all types), 6/26 common-word names, 57/584
harmless.

## Packets and checks

| Model | Packet | Model sha256 (checked) | Code | Predictions made by masker | Realdev check |
|---|---|---|---|---|---|
| trees s100pc | tpl-comms, `.agents/reports/trees-packet.md` | `513f97e553101de0ea22a2d4ef55a150b5c1674fe90d3bd14ab55ab1f425aff8` (99,806 B) | `ml/bakeoff/trees` from main 5375896 (#491 merged; differs from the packet's head 27e3556 only in one line of PREREG.md), `gate.sh <repo> F <model> <out> realdev testset pairs`, core and eval from F | testset `b61ab8e37faed4b2d82fe9a2fb4cfc19b72e19c27c73572aab5875ae8eb129fa`, pairs `9d0ee7e6916fce4561da95071a792322c8959966ee7282519bc1696a0786f0a8` | realdev.jsonl `792c2555...` = packet's (byte-identical) |
| E9 s32-s2.q4 | tpl-forms, PR #488 commit 68dc6b4, `ml/model/py/size/PREREG.md` | `b1c17fcdcb8f8294e196975c6a8101cfa464e508c23d8b854bb876701242c6e2` (92,632 B) | detached worktree at 68dc6b4 (`core/`, `eval/`, `scripts/` equal F), `ml/model/py/size/prereg.sh eval/<set> <out>` | testset `e5a76f2dccede0486474e2dc28c888cc5a735c6788fdf62b676e12c9582e0511` (504 candidates), pairs `535557f6a11edd0f0b15c159c3aa1095068d9cb8eb265e7b26de75f86b735a3e` (608) | realdev e9.jsonl `9642c213...` = packet's |
| BX | grammar, `.agents/reports/bakeoff-bytes-packet.md`, PR #440 head 29ce6e3 | model dir `SHA256SUMS` 3/3 OK; `bx.packed.npz` `2b4426a42a03b6fa56cbf88dee6158accd263857316976e5011c3ef3d5fb188f` (83,788 B), `bx.onnx` `0a77bb40...`, `config.json` `725a6b9a...` | `predict.sh` from a worktree at 29ce6e3, with core from the worktree at F; each call printed core 5fd5a84 | testset `0f63379705a41c3678a2ad28843c51c0fc13dc7d5812088fcfdd47462a60a9ae`, pairs `46546887539b0a0f0066a07d094ed640da381448a9923696d2e3a8bf8b7b7496` | realdev `c34727ee...` = packet's |

Candidate coverage at F: trees and E9 write `.meta.json` with `encoding_core` F, so the scorer's check (#381) ran on
them automatically. BX writes no meta; it was scored with `--candidates`. All three were accepted.

The thresholds are the packets' own, set on realdev at F at full precision, and orch2 reproduced each one at F:

| Model | floor budget (realdev 51) | floor + 17 (realdev 68) | Registered primary |
|---|---|---|---|
| trees | 0.8829465312219478 | 0.04800339247267528 | floor budget |
| E9 | 0.9951185266429342 | 0.020867286172992622 | floor budget |
| BX | 0.9889461398124695 (descriptive) | 0.00262344884686172 | floor + 17 (its PREREG f64db0c, 21:42) |

## Frozen set

| Model | Threshold | Leaked, excl. clock times | All types | Free-text | Common-word names | Harmless hidden |
|---|---|---|---|---|---|---|
| floor | - | 11/160 | 30/179 | 11/79 | 6/26 | 57/584 |
| **floor + trees** | **0.8829465312219478 (primary)** | **9/160** | 28/179 | 9/79 | 4/26 | 57/584 |
| floor + trees | 0.04800339247267528 | 4/160 | 23/179 | 4/79 | 1/26 | 95/584 |
| **floor + E9** | **0.9951185266429342 (primary)** | **8/160** | 27/179 | 8/79 | 4/26 | 58/584 |
| floor + E9 | 0.020867286172992622 | 5/160 | 24/179 | 5/79 | 2/26 | 82/584 |
| floor + BX | 0.9889461398124695 (descriptive) | 9/160 | 28/179 | 9/79 | 5/26 | 58/584 |
| **floor + BX** | **0.00262344884686172 (primary)** | **3/160** | 22/179 | 3/79 | 2/26 | 87/584 |

For comparison at equal frozen budgets: each model matched on the frozen set itself (descriptive; the thresholds above
come from realdev).

| Model | matched at 57 (floor) | matched at 74 (floor + 17) |
|---|---|---|
| floor + trees | 8/160 (t = 0.8061277525550362) | 5/160 (t = 0.14812968071844676) |
| floor + E9 | 8/160 (t = 0.9991485707412024) | 6/160 (t = 0.17033078626722584) |
| floor + BX | 9/160 (t = 0.9936224818229675) | 5/160 (t = 0.008648894727230072) |

A realdev budget does not carry over to the frozen set. BX's primary threshold (realdev +17) hides 87 harmless words
on the frozen set, 30 more than the floor and 13 more than the floor + 17. Trees' +17 threshold hides 95.

Non-clock leaks at the primary thresholds:
- trees: NAME Will Young, Mark Rich, May Green, Mrs Price; SENSITIVE "HIV test", "couples therapy", "parole officer"; ID "AB 12 34 56 C"; the Mannerheimintie address.
- E9: the same, without the address.
- BX: NAME Will Young, May Green; SENSITIVE "parole officer".

## Pairs set (model alone and floor + model at the primary threshold; pairwise accuracy is order-only)

| Model | all | node (545) | word (105) | L | R | S | unseen |
|---|---|---|---|---|---|---|---|
| floor | 54.2 [53.2, 55.2] | 52.0 [51.3, 52.8] | 65.2 [61.0, 70.0] | 55.2 | 50.0 | 50.0 | 50.0 |
| trees alone | 56.8 [55.4, 58.2] | 56.4 [54.9, 57.9] | 58.6 [55.2, 62.4] | 57.1 | 58.1 | 52.4 | 50.0 |
| floor + trees | 66.0 [64.0, 67.9] | 65.2 [63.2, 67.2] | 70.0 [65.2, 74.8] | 65.7 | 70.0 | 56.4 | 53.2 |
| E9 alone | 54.6 [53.2, 56.1] | 55.3 [53.8, 56.9] | 51.0 [46.7, 54.8] | 54.8 | 57.6 | 52.4 | 50.0 |
| floor + E9 | 61.8 [59.8, 63.8] | 61.0 [58.8, 63.1] | 66.2 [61.0, 71.4] | 56.7 | 68.1 | 56.4 | 50.8 |
| BX alone | 57.1 [55.7, 58.6] | 57.0 [55.6, 58.4] | 57.6 [54.3, 61.4] | 58.1 | 58.6 | 52.4 | 50.0 |
| floor + BX | 65.7 [63.7, 67.5] | 64.9 [62.8, 66.9] | 70.0 [65.2, 74.8] | 64.8 | 70.0 | 56.4 | 51.6 |

All three see only core's candidates, the words the floor leaves readable. A pair where neither member has a
candidate ties at 0.5, the same condition as R1b, R2 and E6.

## Commands (from eval/ at F unless noted; P = each model's prediction dir)

```
npm run testset:score -- --types free-text --threshold <t> --leaks --pred trees=P/testset.jsonl     # t = each threshold
npm run testset:score -- --types free-text --threshold <t> --leaks --pred e9=P/testset/e9.jsonl
npm run testset:score -- --types free-text --candidates --threshold <t> --leaks --pred bx=P/bx.testset.jsonl
npm run testset:score -- --types free-text --budget 74 --pred <name>=<file>
npm run pairs:score -- --pred <name>=<pairs file> --threshold <name>=<primary t>
```
