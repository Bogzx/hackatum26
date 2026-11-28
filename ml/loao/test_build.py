"""A leave-one-app-out fold that still held the app's real screens, or mislabelled a family after the merge, would
report a same-app number as an unseen-app one."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
SEQ = 64


def write_split(d: Path, split: str, rows: list[tuple[int, int, str]], fam_names: list[str] | None) -> None:
    """rows: (id marker, label, family or template)."""
    ids = np.zeros((len(rows), SEQ), "<i4")
    ids[:, 0] = [r[0] for r in rows]
    ids.tofile(d / f"{split}.ids.bin")
    np.array([r[1] for r in rows], np.uint8).tofile(d / f"{split}.labels.bin")
    if fam_names is not None:
        np.array([fam_names.index(r[2]) for r in rows], np.uint8).tofile(d / f"{split}.family.bin")
    with open(d / f"{split}.meta.jsonl", "w") as fh:
        for r in rows:
            fh.write(json.dumps({"screen": f"s{r[0]}", "template": r[2]}) + "\n")


def make_inputs(tmp: Path) -> tuple[Path, Path]:
    v11, oh = tmp / "v11", tmp / "oh"
    v11.mkdir()
    oh.mkdir()
    old = ["bank", "chat", "pairs", "real"]
    json.dump(old, open(v11 / "families.json", "w"))
    for d in (v11, oh):
        (d / "CORE_COMMIT").write_text("pin\n")
        (d / "split.json").write_text("{}")
    write_split(v11, "train", [(1, 1, "bank"), (2, 0, "chat"), (3, 1, "pairs")], old)
    write_split(v11, "dev", [(4, 0, "chat")], old)
    write_split(oh, "train", [(5, 1, "oh_store_account"), (6, 0, "ohset_main")], None)
    write_split(oh, "dev", [(7, 1, "oh_store_account")], None)
    for f in ["devpairs.ids.bin", "devpairs.labels.bin", "devpairs.meta.jsonl"]:
        (v11 / f).write_bytes(b"")
    rn = [("store-1", "org.oniroproject.oniro_appstore", 2), ("settings-1", "com.ohos.settings", 1)]
    with open(v11 / "realneg.jsonl", "w") as fh:
        for s, app, _ in rn:
            fh.write(json.dumps({"kind": "screen", "screen": s, "raw": {"app": app}}) + "\n")
    meta = [s for s, _, n in rn for _ in range(n)]
    ids = np.zeros((len(meta), SEQ), "<i4")
    ids[:, 0] = [100 + i for i in range(len(meta))]
    ids.tofile(v11 / "realneg.ids.bin")
    np.zeros(len(meta), np.uint8).tofile(v11 / "realneg.labels.bin")
    with open(v11 / "realneg.meta.jsonl", "w") as fh:
        for s in meta:
            fh.write(json.dumps({"screen": s}) + "\n")
    return v11, oh


def test_unseen_app_fold_holds_none_of_the_apps_real_screens_and_families_survive_the_merge(tmp_path: Path) -> None:
    v11, oh = make_inputs(tmp_path)
    out = tmp_path / "out"
    subprocess.run([sys.executable, str(HERE / "build.py"), "--v11", str(v11), "--oh", str(oh), "--out", str(out),
                    "--fold", "oh_store=org.oniroproject.oniro_appstore",
                    "--fold", "oh_settings=com.ohos.settings+org.oniroproject.oniro_appstore"],
                   check=True, capture_output=True)
    names = json.load(open(out / "base" / "families.json"))
    folds = json.load(open(out / "folds.json"))
    assert folds["no-oh_store"]["realneg_rows_dropped"] == 2 and folds["all"]["realneg_rows_dropped"] == 0
    assert folds["no-oh_settings"]["realneg_rows_dropped"] == 3, "a fold naming two apps drops both apps' screens"

    def train(fold: str) -> tuple[np.ndarray, list[str]]:
        ids = np.fromfile(out / fold / "train.ids.bin", "<i4").reshape(-1, SEQ)[:, 0]
        fam = np.fromfile(out / fold / "train.family.bin", np.uint8)
        return ids, [names[i] for i in fam]

    ids, fams = train("no-oh_store")
    by_marker = dict(zip(ids.tolist(), fams))
    assert by_marker[1] == "bank" and by_marker[2] == "chat" and by_marker[3] == "pairs"
    assert by_marker[5] == "oh_store" and by_marker[6] == "oh_settings"
    real = ids[[f == "real" for f in fams]]
    assert set(real.tolist()) == {102}, "only the Settings screen's rows stay in the App Store fold"
    assert len(real) == 30
    ids_all, fams_all = train("all")
    assert set(ids_all[[f == "real" for f in fams_all]].tolist()) == {100, 101, 102}
    dev_fam = np.fromfile(out / "base" / "dev.family.bin", np.uint8)
    assert [names[i] for i in dev_fam] == ["chat", "oh_store"]
