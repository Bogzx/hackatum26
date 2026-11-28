"""Runs the attacker model over the questions, thinking off, replies cached on disk. A question with `options`
is a forced choice: the reply is the option the model finds most likely as its whole answer. The others are
generated greedily.

    python -m attack.attack questions.jsonl replies.jsonl

The cache key covers the model revision, the prompt and the options or token limit, so a rerun asks only what
is new.
"""

from __future__ import annotations

import hashlib
import json
import sys
import time
from pathlib import Path

MODEL = "Qwen/Qwen3-8B"
REVISION = "b968826d9c46dd6066d109eabc6255188de91218"
BATCH = 24


def key(question: dict, model: str = f"{MODEL}@{REVISION}") -> str:
    how = question.get("options") or question["max_new_tokens"]
    raw = json.dumps([model, question["prompt"], how], ensure_ascii=False)
    return hashlib.sha256(raw.encode()).hexdigest()


def read_jsonl(path: Path) -> list[dict]:
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def main(argv: list[str]) -> int:
    questions, cache = Path(argv[0]), Path(argv[1])
    done = {r["key"] for r in read_jsonl(cache)} if cache.exists() else set()
    todo = {key(q): q for q in read_jsonl(questions) if key(q) not in done}
    print(f"{len(done)} cached, {len(todo)} to ask", flush=True)
    if not todo:
        return 0

    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    start = time.time()
    tok = AutoTokenizer.from_pretrained(MODEL, revision=REVISION, padding_side="left")
    model = AutoModelForCausalLM.from_pretrained(MODEL, revision=REVISION, dtype=torch.bfloat16).to("cuda")
    model.eval()

    def chat(question: dict) -> str:
        return tok.apply_chat_template(
            [{"role": "user", "content": question["prompt"]}],
            tokenize=False,
            add_generation_prompt=True,
            enable_thinking=False,
        )

    def generate(batch: list[str]) -> list[str]:
        enc = tok([chat(todo[k]) for k in batch], return_tensors="pt", padding=True).to("cuda")
        out = model.generate(
            **enc,
            max_new_tokens=todo[batch[0]]["max_new_tokens"],
            do_sample=False,
            temperature=None,
            top_p=None,
            top_k=None,
            pad_token_id=tok.pad_token_id,
        )
        return tok.batch_decode(out[:, enc.input_ids.shape[1] :], skip_special_tokens=True)

    def choose(k: str) -> str:
        """The option with the highest probability of being the whole reply (its tokens, then end of turn)."""
        options = todo[k]["options"]
        head = tok(chat(todo[k])).input_ids
        tails = [tok(o, add_special_tokens=False).input_ids + [tok.eos_token_id] for o in options]
        width = len(head) + max(map(len, tails))
        ids = torch.full((len(options), width), tok.pad_token_id)
        mask = torch.zeros_like(ids)
        for row, tail in enumerate(tails):
            ids[row, width - len(head) - len(tail) :] = torch.tensor(head + tail)
            mask[row, width - len(head) - len(tail) :] = 1
        keep = max(map(len, tails)) + 1
        logits = model(input_ids=ids.to("cuda"), attention_mask=mask.to("cuda"), logits_to_keep=keep).logits
        logp = torch.log_softmax(logits.double(), dim=-1)
        # the logits at one position score the next token
        score = [
            sum(logp[row, keep - len(tail) - 1 + i, t].item() for i, t in enumerate(tail))
            for row, tail in enumerate(tails)
        ]
        return options[score.index(max(score))]

    # open questions: similar lengths together, one token limit per batch
    free = sorted((k for k in todo if "options" not in todo[k]), key=lambda k: len(todo[k]["prompt"]))
    with cache.open("a", encoding="utf-8") as f, torch.no_grad():

        def save(k: str, reply: str) -> None:
            f.write(json.dumps({"key": k, "reply": reply}, ensure_ascii=False) + "\n")
            f.flush()

        for i in range(0, len(free), BATCH):
            batch = free[i : i + BATCH]
            for k, reply in zip(batch, generate(batch), strict=True):
                save(k, reply)
        for k, question in todo.items():
            if "options" in question:
                save(k, choose(k))
    print(f"asked {len(todo)} in {time.time() - start:.0f} s (model load included)", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
