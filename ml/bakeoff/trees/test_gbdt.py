"""The compact tree file scores like the model it was exported from: python -m pytest -q test_gbdt.py (needs
lightgbm and numpy)."""

import json

import numpy as np

import gbdt
import loao_pred


def test_compact_file_scores_like_lightgbm():
    import lightgbm as lgb

    r = np.random.default_rng(0)
    x = np.stack([r.integers(0, 300, 4000), r.integers(-500, 500, 4000)], axis=1).astype(np.float32)
    y = ((x[:, 0] % 7 == 0) ^ (x[:, 1] > 40)).astype(int)
    booster = lgb.train({"objective": "binary", "num_leaves": 15, "verbosity": -1, "min_data_per_group": 5, "num_threads": 1},
                        lgb.Dataset(x, y, categorical_feature=[0]), 20)
    dump = booster.dump_model()
    blob, trees = gbdt.pack(dump)
    assert trees == 20
    assert any(b"==" in str(t).encode() for t in dump["tree_info"]), "no categorical split exercised"
    assert np.abs(gbdt.unpack_predict(blob, x.astype(int)[:500]) - booster.predict(x[:500])).max() < 2e-3


def test_size_limit_keeps_whole_leading_trees():
    leaf = {"tree_structure": {"leaf_value": 0.5}}
    blob, trees = gbdt.pack({"tree_info": [leaf] * 10}, max_bytes=6 + 3 * 8)
    assert (trees, len(blob)) == (3, 30)
    assert gbdt.unpack_predict(blob, np.zeros((1, 1)))[0] > 0.8


def test_leave_one_app_out_scores_an_app_only_with_the_model_that_never_saw_it():
    app_of = {"s1": "a", "s2": "b"}
    row = lambda screen, score: {"id": f"{screen}:1", "spans": [{"start": 0, "end": 1, "score": score}]}
    got = loao_pred.merge(app_of, [row("s1", 0.1), row("s2", 0.2)], {"a": [row("s1", 0.9), row("s2", 0.8)]})
    assert {r["id"]: r["spans"][0]["score"] for r in got} == {"s1:1": 0.9, "s2:1": 0.2}


def test_dropping_the_name_prior_drops_every_column_that_reads_it():
    names = ["cand_pi", "cand_pi_known", "node_other_pi_max", "tok_prev1_pi", "nb_b1_pi", "pos_index", "cand_len"]
    drop = ["cand_pi", "node_other_pi", "*_pi"]
    assert [n for n in names if not any(gbdt.matches(n, p) for p in drop)] == ["pos_index", "cand_len"]


def test_a_run_from_feature_files_writes_a_model_that_holds_a_family_out(tmp_path):
    r = np.random.default_rng(0)
    data = tmp_path / "data"
    data.mkdir()
    (data / "features.json").write_text(json.dumps({"names": ["cand_word", "pos_index"], "categorical": [0]}))
    for split, n in [("train", 3000), ("dev", 800), ("realneg", 20), ("devpairs", 4), ("realdev", 4)]:
        x = np.stack([r.integers(0, 900, n), r.integers(0, 9, n)], axis=1).astype("<i2")
        y = ((x[:, 0] % 3 == 0) & (split != "realneg")).astype(np.uint8)
        x.tofile(data / f"{split}.x.bin")
        y.tofile(data / f"{split}.labels.bin")
        meta = [{"screen": "s", "node": i, "start": 0, "end": 1,
                 "template": "pair_L" if i % 2 else "real_x"} for i in range(n)]
        (data / f"{split}.meta.jsonl").write_text("".join(json.dumps(m) + "\n" for m in meta))
    pairs = tmp_path / "pairs.jsonl"
    side = lambda i: {"id": f"s:{i}", "start": 0, "end": 1}
    pairs.write_text("".join(json.dumps({"kind": k, "a": side(0), "b": side(1)}) + "\n" for k in ["node", "word"]))
    gbdt.main(["--data", str(data), "--run", str(tmp_path / "run"), "--pairs", str(pairs), "--realdev-nodes", "",
               "--rounds", "5", "--cat-bins", "1023", "--threads", "1", "--holdout-family", "pairs",
               "--min-leaf", "20"])
    m = json.loads((tmp_path / "run" / "metrics.json").read_text())
    assert m["holdout"]["n"] == 400 and m["rows"] == 1500 + 30 * 20
    assert m["trees"] == 5 and m["parity_realdev"] < 2e-3
