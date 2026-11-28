"""The Qwen3-8B whole-screen judge (ml/distill/label.py, prompt judge-v2) with the screen's shared prompt prefix
computed once: all candidates of a screen differ only after "Element, with the word to judge", so the model reads the
screen once, then only each candidate's tail. Same prompts, same output format and resume behaviour as distill.label.

  sample: python label_fast.py sample --data <data dir> --candidates N --seed S --out <dir>
          picks about N training candidates of words seen both private and harmless, on random screens, and
          writes <dir>/train.screens.jsonl + train.meta.jsonl
  label:  PYTHONPATH=<repo>/ml python label_fast.py label --in <dir> --out <dir> [--max-minutes 14] [--check 400]
          exit 3 = slice over, run again; --check first compares N probabilities with the unshared judge
"""

from __future__ import annotations

import argparse
import glob
import json
import random
import sys
import time
from pathlib import Path

CUT = "Element, with the word to judge in [[ ]]:"
MAX_BATCH = 64


def split_prompt(prompt: str) -> tuple[str, str]:
    """(shared prefix, candidate tail). The cut is the last occurrence, so screen text cannot move it earlier."""
    at = prompt.rfind(CUT)
    if at <= 0:
        raise ValueError("prompt has no element part")
    return prompt[:at], prompt[at:]


def group_by_prefix(prompts: list[str]) -> dict[str, list[int]]:
    groups: dict[str, list[int]] = {}
    for i, p in enumerate(prompts):
        groups.setdefault(split_prompt(p)[0], []).append(i)
    return groups


def pack(groups: list[tuple[str, list[int]]], size: int) -> list[list[tuple[str, list[int]]]]:
    """Prefix groups packed into batches of at most `size` candidates (a larger group is cut)."""
    batches: list[list[tuple[str, list[int]]]] = []
    count = size
    for prefix, idx in groups:
        for k in range(0, len(idx), size):
            part = idx[k : k + size]
            if count + len(part) > size:
                batches.append([])
                count = 0
            batches[-1].append((prefix, part))
            count += len(part)
    return batches


def make_judge():
    from baselines.systems import LlmJudge

    class PrefixJudge(LlmJudge):
        def _yes_prob(self, prompts: list[str]) -> list[float]:
            from transformers import DynamicCache

            torch = self.torch
            out = [0.0] * len(prompts)
            ids = lambda text: self.tok(text, add_special_tokens=False).input_ids
            groups = sorted(group_by_prefix(prompts).items(), key=lambda g: len(g[0]))
            for batch in pack(groups, MAX_BATCH):
                pres = [ids(prefix) for prefix, _ in batch]
                owner = [k for k, (_, idx) in enumerate(batch) for _ in idx]
                which = [i for _, idx in batch for i in idx]
                tails = [ids(split_prompt(prompts[i])[1]) for i in which]
                plen = max(map(len, pres))
                tlen = max(map(len, tails))
                # prefixes padded on the left, tails on the right: no real token ever sees padding before itself
                # (masked) or after itself (causal)
                pre = torch.tensor([[0] * (plen - len(t)) + t for t in pres], device=self.device)
                pmask = (torch.arange(plen, device=self.device)[None, :] >= plen - torch.tensor(
                    [len(t) for t in pres], device=self.device)[:, None]).long()
                cache = DynamicCache(config=self.model.config)
                with torch.no_grad():
                    self.model.model(input_ids=pre, attention_mask=pmask,
                                     position_ids=(pmask.cumsum(1) - 1).clamp(min=0),
                                     past_key_values=cache, use_cache=True)
                own = torch.tensor(owner, device=self.device)
                cache.batch_select_indices(own)
                lens = torch.tensor([len(t) for t in tails], device=self.device)
                tail = torch.tensor([t + [0] * (tlen - len(t)) for t in tails], device=self.device)
                tmask = (torch.arange(tlen, device=self.device)[None, :] < lens[:, None]).long()
                pos = pmask.sum(1)[own][:, None] + torch.arange(tlen, device=self.device)[None, :]
                with torch.no_grad():
                    h = self.model.model(
                        input_ids=tail, attention_mask=torch.cat([pmask[own], tmask], dim=1), position_ids=pos,
                        past_key_values=cache, use_cache=True,
                    ).last_hidden_state
                    logits = self.model.lm_head(h[torch.arange(len(which), device=self.device), lens - 1]).double()
                lp = torch.log_softmax(logits, dim=-1)
                z = torch.logsumexp(lp[:, self.yes], dim=-1) - torch.logsumexp(lp[:, self.no], dim=-1)
                for i, v in zip(which, torch.sigmoid(z).tolist(), strict=True):
                    out[i] = float(v)
            return out

    return PrefixJudge("judge-v2")


def pick(metas, candidates: int, per_word: int, min_each: int, min_screen: int, seed: int) -> tuple[list[str], set[tuple]]:
    """Screens and candidate keys to judge: only words seen at least `min_each` times private and `min_each` times
    harmless (a word with one label everywhere gives no context preference), at most `per_word` per word, whole
    screens at a time so the screen prefix is shared."""
    seen: dict[str, list[int]] = {}
    by_screen: dict[str, list[tuple[str, int, int]]] = {}
    for m in metas:
        word = m["word"].lower()
        seen.setdefault(word, [0, 0])[1 if m["type"] else 0] += 1
        by_screen.setdefault(m["screen"], []).append((word, m["node"], m["start"]))
    both = {w for w, (neg, pos) in seen.items() if neg >= min_each and pos >= min_each}
    screens = sorted(by_screen)
    random.Random(seed).shuffle(screens)
    used: dict[str, int] = {}
    picked: list[str] = []
    keys: set[tuple] = set()
    for sid in screens:
        take = []
        for word, node, start in by_screen[sid]:
            if word in both and used.get(word, 0) < per_word:
                used[word] = used.get(word, 0) + 1
                take.append((sid, node, start))
        if len(take) < min_screen:
            for _, node, start in take:
                used[next(w for w, n, s in by_screen[sid] if (n, s) == (node, start))] -= 1
        else:
            picked.append(sid)
            keys.update(take)
        if len(keys) >= candidates:
            break
    return picked, keys


def sample(a: argparse.Namespace) -> None:
    data, out = Path(a.data), Path(a.out)
    out.mkdir(parents=True, exist_ok=True)

    def metas():
        with open(data / "train.meta.jsonl", encoding="utf-8") as fh:
            for line in fh:
                m = json.loads(line)
                if not m["template"].startswith("real_"):
                    yield m

    picked, keys = pick(metas(), a.candidates, a.per_word, a.min_each, a.min_screen, a.seed)
    rows: dict[tuple, str] = {}
    with open(data / "train.meta.jsonl", encoding="utf-8") as fh:
        for line in fh:
            m = json.loads(line)
            k = (m["screen"], m["node"], m["start"])
            if k in keys:
                rows[k] = line
    want = set(picked)
    records: dict[str, str] = {}
    for f in sorted(glob.glob(str(data / "chunks" / "train-*.jsonl"))):
        with open(f, encoding="utf-8") as fh:
            for line in fh:
                sid = line[line.index('"screen": "') + 11 :].split('"', 1)[0]
                if sid in want:
                    records[sid] = line
    assert len(records) == len(want), f"{len(want) - len(records)} sampled screens have no record"
    order = {s: i for i, s in enumerate(picked)}
    (out / "train.screens.jsonl").write_text("".join(records[s] for s in picked), encoding="utf-8")
    (out / "train.meta.jsonl").write_text(
        "".join(rows[k] for k in sorted(rows, key=lambda k: (order[k[0]], k[1], k[2]))), encoding="utf-8"
    )
    words = {json.loads(x)["word"].lower() for x in rows.values()}
    print(f"{len(picked)} screens, {len(rows)} candidates, {len(words)} words -> {out}")


def label(a: argparse.Namespace) -> int:
    from distill.label import NOT_FINISHED, Source, _jsonl, label_screens, run_source

    src = Source("train", Path(a.inp) / "train.screens.jsonl", Path(a.inp) / "train.meta.jsonl")
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    deadline = time.monotonic() + a.max_minutes * 60
    if (out / "train.jsonl").exists():
        return 0
    judge = make_judge()
    judge.load("cuda")
    if a.check:
        from baselines.systems import LlmJudge

        cands = _jsonl(src.meta)[: a.check]
        ids = {c["screen"] for c in cands}
        recs = [r for r in _jsonl(src.screens) if r["screen"] in ids]
        t = time.monotonic()
        fast = label_screens(judge, "check", recs, cands)
        t_fast = time.monotonic() - t
        judge._cache = {}
        judge._yes_prob = LlmJudge._yes_prob.__get__(judge)
        t = time.monotonic()
        full = label_screens(judge, "check", recs, cands)
        t_full = time.monotonic() - t
        d = [abs(x["p"] - y["p"]) for x, y in zip(fast, full)]
        flips = sum((x["p"] >= 0.5) != (y["p"] >= 0.5) for x, y in zip(fast, full))
        print(json.dumps({"check": len(d), "max_abs_diff": max(d), "mean_abs_diff": sum(d) / len(d),
                          "flips": flips, "seconds_shared": round(t_fast, 1), "seconds_full": round(t_full, 1)}))
        return 0
    done = run_source(judge, src, out, deadline, group=256)
    print("done" if done else "slice over, run again", flush=True)
    return 0 if done else NOT_FINISHED


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("sample")
    s.add_argument("--data", required=True)
    s.add_argument("--candidates", type=int, required=True)
    s.add_argument("--per-word", type=int, default=600)
    s.add_argument("--min-each", type=int, default=5)
    s.add_argument("--min-screen", type=int, default=4, help="skip screens with fewer such candidates (their "
                   "prefix would be read for little)")
    s.add_argument("--seed", type=int, default=0)
    s.add_argument("--out", required=True)
    lab = sub.add_parser("label")
    lab.add_argument("--in", dest="inp", required=True)
    lab.add_argument("--out", required=True)
    lab.add_argument("--max-minutes", type=float, default=14.0)
    lab.add_argument("--check", type=int, default=0)
    a = ap.parse_args(argv)
    if a.cmd == "sample":
        sample(a)
        return 0
    return label(a)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
