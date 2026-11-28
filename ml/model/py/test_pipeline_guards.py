"""The pod scripts stop instead of handing on stale or unchecked files: a failed export copies nothing, and encode
runs only on screens the gates passed. ssh, rsync and the pod's python are stand-ins; the scripts are the real ones."""

import hashlib
import os
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent  # ml/model


def fake_pod(tmp: Path, export_ok: bool) -> dict:
    pod = tmp / "pod"
    (pod / "code").mkdir(parents=True)
    (pod / "runs" / "r").mkdir(parents=True)
    bin_ = tmp / "bin"
    bin_.mkdir()
    # the pod's python: export.py writes its artifacts in the same mtime tick the export started in (the edge a coarse
    # kernel clock makes common), or fails like a crashed export
    write = ('touch -r "$RUNS/r/.export-start" "$RUNS/r/pii.onnx" "$RUNS/r/golden-io.json"; echo exported'
             if export_ok else "echo Traceback; exit 3")
    (pod / "python").write_text(f'#!/bin/bash\nRUNS={pod}/runs\n{write}\n')
    (bin_ / "ssh").write_text(
        "#!/bin/bash\n"
        f'cmd=$(printf "%s" "$2" | sed "s#/root/ml-model/venv/bin/python#{pod}/python#g; s#/workspace/ml-model#{pod}#g")\n'
        'exec bash -c "$cmd"\n')
    (bin_ / "rsync").write_text(f'#!/bin/bash\ntouch {tmp}/RSYNC_REACHED\nexit 1\n')
    for f in [pod / "python", bin_ / "ssh", bin_ / "rsync"]:
        f.chmod(0o755)
    return {**os.environ, "PATH": f"{bin_}:{os.environ['PATH']}"}


def old_artifacts(tmp: Path) -> None:
    run = tmp / "pod" / "runs" / "r"
    for name in ["pii.onnx", "golden-io.json", "model.pt"]:
        (run / name).write_text("old")
    os.utime(run / "pii.onnx", (1, 1))
    os.utime(run / "golden-io.json", (1, 1))


def test_a_failed_export_in_finalize_copies_no_older_model_under_the_run_name(tmp_path):
    env = fake_pod(tmp_path, export_ok=False)
    old_artifacts(tmp_path)
    p = subprocess.run([str(HERE / "finalize.sh"), "r", "0.5"], env=env, capture_output=True, text=True, check=False,
                       cwd=tmp_path)
    assert p.returncode != 0
    assert not (tmp_path / "RSYNC_REACHED").exists()


def test_a_successful_export_in_finalize_goes_on_to_copy_the_fresh_artifacts(tmp_path):
    env = fake_pod(tmp_path, export_ok=True)
    old_artifacts(tmp_path)
    subprocess.run([str(HERE / "finalize.sh"), "r", "0.5"], env=env, capture_output=True, cwd=tmp_path, check=False)
    assert (tmp_path / "RSYNC_REACHED").exists()


def test_rdscore_never_scores_an_onnx_older_than_the_trained_model_when_the_export_fails(tmp_path):
    env = fake_pod(tmp_path, export_ok=False)
    old_artifacts(tmp_path)  # pii.onnx older than model.pt: a previous model under the same run name
    p = subprocess.run([str(HERE / "rdscore.sh"), "r", "data", "ids"], env=env, capture_output=True, cwd=tmp_path, check=False)
    assert p.returncode != 0
    assert not (tmp_path / "RSYNC_REACHED").exists()


def encode(out: Path, tmp: Path) -> subprocess.CompletedProcess:
    bin_ = tmp / "bin"
    bin_.mkdir(exist_ok=True)
    (bin_ / "npx").write_text("#!/bin/bash\nexit 7\n")  # encoding itself is not under test
    (bin_ / "npx").chmod(0o755)
    env = {**os.environ, "PATH": f"{bin_}:{os.environ['PATH']}", "JOBS": "1"}
    return subprocess.run([str(HERE / "pod-data.sh"), "encode", str(out)], env=env, capture_output=True, text=True, check=False)


def test_encode_refuses_screens_the_gates_never_passed(tmp_path):
    out = tmp_path / "data"
    p = encode(out, tmp_path)
    assert p.returncode != 0 and "SCREENS.manifest" in p.stdout


def test_encode_refuses_a_screen_file_changed_after_the_gates_and_accepts_it_unchanged(tmp_path):
    out = tmp_path / "data"
    (out / "shards").mkdir(parents=True)
    shard = out / "shards" / "train-0.jsonl"
    shard.write_text('{"screen": "a"}\n')
    digest = hashlib.sha256(shard.read_bytes()).hexdigest()
    (out / "SCREENS.manifest").write_text(f"origin x\ncode y\n{digest}  shards/train-0.jsonl\n")
    ok = encode(out, tmp_path)
    assert "screens changed" not in ok.stdout and "SCREENS.manifest" not in ok.stdout
    shard.write_text('{"screen": "b"}\n')
    p = encode(out, tmp_path)
    assert p.returncode != 0 and "screens changed" in p.stdout


def test_rdscore_reuses_an_onnx_exported_in_the_same_mtime_tick_as_the_model_without_exporting_again(tmp_path):
    env = fake_pod(tmp_path, export_ok=False)  # an export attempt would fail the script
    run = tmp_path / "pod" / "runs" / "r"
    for name in ["pii.onnx", "model.pt"]:
        (run / name).write_text("x")
        os.utime(run / name, (1_000_000, 1_000_000))
    subprocess.run([str(HERE / "rdscore.sh"), "r", "data", "ids"], env=env, capture_output=True, cwd=tmp_path,
                   check=False)
    assert (tmp_path / "RSYNC_REACHED").exists()
