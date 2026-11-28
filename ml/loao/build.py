"""Leave-one-app-out data, step 2: ml-model's v11 (18 families, core f1b50e2) plus make_oh.sh's stock-app families,
then one training set per fold.

  base/      v11 + oh_* rows (train, dev), families.json of this branch's registry, family.bin remapped to it
  all/       base train + every train-real stock screen (realneg) x30: the model that has seen every app
  no-<fam>/  base train + the realneg screens not of <fam>'s app x30; train.py --holdout-family <fam> then drops
             <fam>'s rows, so the model has seen neither the family nor the app's real screens

Dev, devpairs and split files are symlinks into base/. The x30 repeat is ml-model's v10r/v11r recipe.

Usage: python ml/loao/build.py --v11 <dir> --oh <dir> [--oh <dir>] --out <dir> --fold oh_store=org.oniroproject.oniro_appstore ...
A fold's app may name several bundles joined by + (oh_system: the permission dialogs and Notes).
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "model" / "py"))
import lofo

SEQ = 64
REAL_REPEAT = 30


def read_meta(path: Path) -> list[dict]:
    with open(path, encoding="utf-8") as fh:
        return [json.loads(line) for line in fh]


def screen_apps(screens_jsonl: Path) -> dict[str, str]:
    out = {}
    with open(screens_jsonl, encoding="utf-8") as fh:
        for line in fh:
            rec = json.loads(line)
            out[rec["screen"]] = rec["raw"]["app"]
    return out


def remap(fam: np.ndarray, old: list[str], new: list[str]) -> np.ndarray:
    table = np.array([new.index(n) for n in old], np.uint8)
    return table[fam]


def oh_family(meta: list[dict], names: list[str]) -> np.ndarray:
    from templates import load_all

    by_template = {t.name: t.family for t in load_all().values()}
    return np.array([names.index(lofo.family_of(m["template"], by_template)) for m in meta], np.uint8)


def link(src: Path, dst: Path) -> None:
    if dst.is_symlink() or dst.exists():
        dst.unlink()
    os.symlink(os.path.relpath(src, dst.parent), dst)


def write_train(out: Path, base: Path, ids: np.ndarray, y: np.ndarray, fam: np.ndarray) -> None:
    out.mkdir(parents=True, exist_ok=True)
    ids.astype("<i4").tofile(out / "train.ids.bin")
    y.astype(np.uint8).tofile(out / "train.labels.bin")
    fam.astype(np.uint8).tofile(out / "train.family.bin")
    for f in ["dev.ids.bin", "dev.labels.bin", "dev.family.bin", "dev.meta.jsonl", "devpairs.ids.bin",
              "devpairs.labels.bin", "devpairs.meta.jsonl", "families.json", "split.json", "CORE_COMMIT"]:
        link(base / f, out / f)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--v11", required=True)
    ap.add_argument("--oh", action="append", required=True, help="make_oh.sh output (repeatable)")
    ap.add_argument("--out", required=True)
    ap.add_argument("--fold", action="append", default=[], help="<family>=<app bundle>[+<app bundle>...]")
    a = ap.parse_args()
    v11, ohs, out = Path(a.v11), [Path(p) for p in a.oh], Path(a.out)
    for oh in ohs:
        for f in ["CORE_COMMIT", "split.json"]:
            assert (v11 / f).read_text() == (oh / f).read_text(), f"{f} differs between v11 and {oh}"
    old = json.load(open(v11 / "families.json"))
    names = lofo.family_names()
    assert set(old) <= set(names), "v11 has a family this branch's registry lacks"
    base = out / "base"
    base.mkdir(parents=True, exist_ok=True)
    json.dump(names, open(base / "families.json", "w"))
    for f in ["split.json", "CORE_COMMIT", "devpairs.ids.bin", "devpairs.labels.bin", "devpairs.meta.jsonl"]:
        shutil.copyfile(v11 / f, base / f)

    parts = {}
    for split in ["train", "dev"]:
        ids_l = [np.fromfile(v11 / f"{split}.ids.bin", dtype="<i4").reshape(-1, SEQ)]
        y_l = [np.fromfile(v11 / f"{split}.labels.bin", dtype=np.uint8)]
        fam_l = [remap(np.fromfile(v11 / f"{split}.family.bin", dtype=np.uint8), old, names)]
        for oh in ohs:
            ids_l.append(np.fromfile(oh / f"{split}.ids.bin", dtype="<i4").reshape(-1, SEQ))
            y_l.append(np.fromfile(oh / f"{split}.labels.bin", dtype=np.uint8))
            fam_l.append(oh_family(read_meta(oh / f"{split}.meta.jsonl"), names))
        assert all(len(i) == len(y) == len(f) for i, y, f in zip(ids_l, y_l, fam_l)), split
        ids, y, fam = np.concatenate(ids_l), np.concatenate(y_l), np.concatenate(fam_l)
        parts[split] = (ids, y, fam)
        counts = {n: int(c) for n, c in zip(names, np.bincount(fam, minlength=len(names))) if c}
        print(split, len(ids), counts, flush=True)
    ids, y, fam = parts["dev"]
    ids.astype("<i4").tofile(base / "dev.ids.bin")
    y.tofile(base / "dev.labels.bin")
    fam.tofile(base / "dev.family.bin")
    with open(base / "dev.meta.jsonl", "w", encoding="utf-8") as fh:
        for p in [v11 / "dev.meta.jsonl"] + [oh / "dev.meta.jsonl" for oh in ohs]:
            fh.write(p.read_text(encoding="utf-8"))

    rn_ids = np.fromfile(v11 / "realneg.ids.bin", dtype="<i4").reshape(-1, SEQ)
    rn_y = np.fromfile(v11 / "realneg.labels.bin", dtype=np.uint8)
    assert rn_y.sum() == 0, "realneg holds a positive"
    apps = screen_apps(v11 / "realneg.jsonl")
    rn_app = np.array([apps[m["screen"]] for m in read_meta(v11 / "realneg.meta.jsonl")])
    real = names.index(lofo.REAL)
    tr_ids, tr_y, tr_fam = parts["train"]
    folds = [("all", "", "")] + [(f"no-{f}", f, app) for f, app in (x.split("=", 1) for x in a.fold)]
    manifest = {}
    for name, held, app in folds:
        assert not held or held in names, held
        keep = ~np.isin(rn_app, app.split("+"))
        r_ids = np.repeat(rn_ids[keep], REAL_REPEAT, axis=0)
        write_train(out / name, base, np.concatenate([tr_ids, r_ids]),
                    np.concatenate([tr_y, np.zeros(len(r_ids), np.uint8)]),
                    np.concatenate([tr_fam, np.full(len(r_ids), real, np.uint8)]))
        manifest[name] = {"holdout_family": held, "app": app, "realneg_rows_kept": int(keep.sum()),
                          "realneg_rows_dropped": int((~keep).sum()), "train_rows": int(len(tr_ids) + len(r_ids))}
        print(name, manifest[name], flush=True)
    json.dump(manifest, open(out / "folds.json", "w"), indent=1)


if __name__ == "__main__":
    main()
