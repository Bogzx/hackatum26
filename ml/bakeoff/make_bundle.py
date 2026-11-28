"""The bake-off's shared inputs, cut from one of ml-model's data dirs (python + numpy; run once on the pod).

Usage: python make_bundle.py --data data-v13 --repo repo-v13 --out /workspace/shared/bakeoff

For each set S in devpairs, realdev, heldout: S.screens.jsonl (RawScreen records), S.meta.jsonl (one line per
candidate: id, start, end, word, template; heldout also label and family) and S.ids.bin (pii-encode-v3, N x 64
int32, same order). train.keep.bin: uint8 per row of the data dir's train split, 0 for the held-out families.
"""

import argparse
import json
import random
import shutil
from pathlib import Path

import numpy as np

HELDOUT = ["comms", "media", "orders", "travel", "wallet"]  # E2's draw: random.Random(2026).sample(17 families, 5)
PER_FAMILY = 600
SEED = 2026
SEQ = 64


def read_jsonl(path: Path) -> list[dict]:
    with open(path, encoding="utf-8") as fh:
        return [json.loads(line) for line in fh if line.strip()]


def row(m: dict) -> dict:
    return {"id": f"{m['screen']}:{m['node']}", "screen": m["screen"], "node": m["node"], "start": m["start"],
            "end": m["end"], "word": m["word"], "template": m.get("template", "")}


def write_set(out: Path, name: str, rows: list[dict], ids: np.ndarray, screens: list[str]) -> None:
    with open(out / f"{name}.meta.jsonl", "w", encoding="utf-8") as fh:
        fh.writelines(json.dumps(r, ensure_ascii=False) + "\n" for r in rows)
    ids.astype("<i4").tofile(out / f"{name}.ids.bin")
    (out / f"{name}.screens.jsonl").write_text("".join(screens), encoding="utf-8")
    print(f"{name}: {len(screens)} screens, {len(rows)} candidates")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default="")
    ap.add_argument("--repo", default="", help="the repo copy the data was made from (dev set screens)")
    ap.add_argument("--add", nargs=3, metavar=("SET", "IDS_PREFIX", "SCREENS"),
                    help="add one set from ids-cli output of the bundle's core, and nothing else")
    ap.add_argument("--out", required=True)
    ap.add_argument("--pairs", default="/workspace/shared/devpairs-v2/pairs.jsonl")
    a = ap.parse_args()
    if a.add:
        name, prefix, screens_file = a.add
        meta = read_jsonl(Path(prefix + ".meta.jsonl"))
        ids = np.fromfile(prefix + ".ids.bin", dtype="<i4").reshape(-1, SEQ)
        assert len(ids) == len(meta), name
        write_set(Path(a.out), name, [row(m) for m in meta], ids,
                  Path(screens_file).read_text(encoding="utf-8").splitlines(True))
        return
    if not (a.data and a.repo):
        ap.error("--data and --repo, or --add")
    data, repo, out = Path(a.data), Path(a.repo), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    shutil.copy(a.pairs, out / "pairs.jsonl")
    for name, screens in [("devpairs", repo / "ml/model/out/devpairs-v2/screens.jsonl"),
                          ("realdev", repo / "eval/realdev/screens.jsonl")]:
        meta = read_jsonl(data / f"{name}.meta.jsonl")
        ids = np.fromfile(data / f"{name}.ids.bin", dtype="<i4").reshape(-1, SEQ)
        assert len(ids) == len(meta), name
        write_set(out, name, [row(m) for m in meta], ids, screens.read_text(encoding="utf-8").splitlines(True))

    names = json.loads((data / "families.json").read_text(encoding="utf-8"))
    fam = np.fromfile(data / "dev.family.bin", dtype=np.uint8)
    labels = np.fromfile(data / "dev.labels.bin", dtype=np.uint8)
    ids = np.memmap(data / "dev.ids.bin", dtype="<i4", mode="r").reshape(-1, SEQ)
    held = {names.index(f) for f in HELDOUT}
    by_family: dict[int, list[str]] = {f: [] for f in sorted(held)}
    meta = read_jsonl(data / "dev.meta.jsonl")
    assert len(meta) == len(fam) == len(labels) == len(ids)
    seen = set()
    for m, f in zip(meta, fam):
        if int(f) in held and m["screen"] not in seen:
            seen.add(m["screen"])
            by_family[int(f)].append(m["screen"])
    rng = random.Random(SEED)
    chosen = {s for f in sorted(by_family) for s in rng.sample(by_family[f], min(PER_FAMILY, len(by_family[f])))}
    pick = [i for i, (m, f) in enumerate(zip(meta, fam)) if int(f) in held and m["screen"] in chosen]
    rows = [{**row(meta[i]), "label": int(labels[i]), "family": names[fam[i]]} for i in pick]
    screens, ids_seen = [], []
    for path in sorted((data / "shards").glob("dev-[0-9]*.jsonl")):
        if path.name.endswith((".meta.jsonl", ".raw.jsonl")):
            continue
        with open(path, encoding="utf-8") as fh:
            for line in fh:
                sid = json.loads(line)["screen"]
                if sid in chosen:
                    screens.append(line)
                    ids_seen.append(sid)
    assert sorted(ids_seen) == sorted(chosen), "screen ids must be unique across the dev shards"
    write_set(out, "heldout", rows, np.asarray(ids[pick]), screens)

    tr = np.fromfile(data / "train.family.bin", dtype=np.uint8)
    keep = (~np.isin(tr, list(held))).astype(np.uint8)
    keep.tofile(out / "train.keep.bin")
    print(f"train.keep.bin: {int(keep.sum())} of {len(keep)} rows kept")


if __name__ == "__main__":
    main()
