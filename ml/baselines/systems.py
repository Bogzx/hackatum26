"""Baseline systems (SYNTHESIS §3 rows 1-7). Each scores every span of a screen with character spans.

Heavy imports happen in `load()`. A system keeps every entity type it finds and reports it as
`label`, so a reader can see which types it hides. Model revisions are pinned.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

from common.screens import Screen
from common.textmap import (
    Entity,
    clip,
    label_context,
    label_input,
    one_line,
    screen_chunks,
    spans_from_chunks,
    spans_from_texts,
)


@dataclass
class Info:
    name: str
    version: str
    model_id: str
    licence: str
    params_m: float = 0.0
    size: str = ""
    gpu: bool = True  # False: runs on CPU even when the run asks for cuda


def _mb(n_bytes: float) -> str:
    return f"{n_bytes / 1e6:.1f} MB" if n_bytes < 1e9 else f"{n_bytes / 1e9:.2f} GB"


def _dir_size(path: Path) -> int:
    return sum(p.stat().st_size for p in path.rglob("*") if p.is_file())


def _hf_file(repo: str, rev: str, filename: str) -> Path:
    from huggingface_hub import hf_hub_download

    return Path(hf_hub_download(repo, filename, revision=rev))


class EntitySystem:
    """A detector that returns char-offset entities for a list of texts."""

    info: Info
    max_chars = 1000  # screen-mode chunk size; models with short windows lower it

    def load(self, device: str) -> None:
        raise NotImplementedError

    def entities(self, texts: list[str]) -> list[list[Entity]]:
        raise NotImplementedError

    def cached_entities(self, texts: list[str]) -> list[list[Entity]]:
        """`entities`, memoised per input text for the whole run. The same input then always gets the
        same output: batched inference otherwise varies in the last digits with the batch's padding,
        which breaks the exact ties a text-only system must give on identical node texts."""
        cache: dict[str, list[Entity]] = self.__dict__.setdefault("_cache", {})
        todo = list(dict.fromkeys(t for t in texts if t not in cache))
        if todo:
            cache.update(zip(todo, self.entities(todo), strict=True))
        return [cache[t] for t in texts]

    def score_screen(self, screen: Screen, context: str) -> dict[str, list[Entity]]:
        if context == "span":
            ents = self.cached_entities([s.text for s in screen.spans])
            return spans_from_texts(screen.spans, ents)
        if context == "label":
            inputs = [label_input(s) for s in screen.spans]
            ents = self.cached_entities([t for t, _ in inputs])
            return {
                s.span_id: clip(es, off, off + len(s.text))
                for s, (_, off), es in zip(screen.spans, inputs, ents, strict=True)
            }
        chunks = screen_chunks(screen, self.max_chars)
        return spans_from_chunks(screen, chunks, self.cached_entities([c.text for c in chunks]))


# Labels for the zero-shot GLiNER models, fixed before the first test-set run (2026-11-28 14:40 EET):
# personal-data types that appear on phone screens.
GLINER_LABELS = [
    "person",
    "street address",
    "city",
    "postal code",
    "email address",
    "phone number",
    "iban",
    "bank account number",
    "credit card number",
    "date of birth",
    "username",
    "national id number",
    "passport number",
    "organization",
    "password",
    "medical condition",
]
GLINER_MIN_SCORE = 0.05  # below this the GLiNER models return nothing; such spans score 0


class Gliner(EntitySystem):
    """GLiNER-PII (knowledgator). `large` is the AbI 2602.10139 configuration; `edge` the small one."""

    max_chars = 1200  # GLiNER truncates at 384 words; screen chunks stay well below

    def __init__(self, model_id: str, rev: str, name: str) -> None:
        self.rev = rev
        self.info = Info(name=name, version=f"{model_id}@{rev[:7]}", model_id=model_id, licence="apache-2.0")

    def load(self, device: str) -> None:
        from gliner import GLiNER

        self.model = GLiNER.from_pretrained(self.info.model_id, revision=self.rev).to(device)
        self.model.eval()
        n = sum(p.numel() for p in self.model.parameters())
        self.info.params_m = round(n / 1e6, 1)
        self.info.size = _mb(n * 4) + " fp32"

    def entities(self, texts: list[str]) -> list[list[Entity]]:
        out = self.model.inference(texts, GLINER_LABELS, threshold=GLINER_MIN_SCORE, batch_size=16)
        return [[Entity(e["start"], e["end"], e["score"], e["label"]) for e in es] for es in out]


class Gliner2(EntitySystem):
    """Fastino GLiNER2-PII (arXiv 2605.09973), same label list as GLiNER."""

    max_chars = 1200
    REV = "1cb4166094dc58fa8d836429f060d6c95f62b495"

    def __init__(self) -> None:
        self.info = Info(
            name="gliner2-pii",
            version=f"fastino/gliner2-privacy-filter-PII-multi@{self.REV[:7]}",
            model_id="fastino/gliner2-privacy-filter-PII-multi",
            licence="apache-2.0",
        )

    def load(self, device: str) -> None:
        from gliner2 import GLiNER2

        self.model = GLiNER2.from_pretrained(self.info.model_id, revision=self.REV)
        self.model.to(device)
        n = sum(p.numel() for p in self.model.parameters())
        self.info.params_m = round(n / 1e6, 1)
        self.info.size = _mb(n * 4) + " fp32"

    def entities(self, texts: list[str]) -> list[list[Entity]]:
        res = self.model.batch_extract_entities(
            texts,
            GLINER_LABELS,
            batch_size=16,
            threshold=GLINER_MIN_SCORE,
            include_confidence=True,
            include_spans=True,
        )
        out = []
        for r in res:
            ents = []
            for label, items in r.get("entities", {}).items():
                for it in items:
                    ents.append(Entity(it["start"], it["end"], it["confidence"], label))
            out.append(ents)
        return out


class Newmean(EntitySystem):
    """newmean-pii (4-bit ONNX through ONNX Runtime on CPU). Score per token = 1 - P(O), the same
    knob as their `sensitivity` bias on the outside logit, so a threshold sweep is their bias sweep."""

    max_chars = 400  # the model reads windows of 256 tokens

    def __init__(self, tier: str, rev: str) -> None:
        self.tier, self.rev = tier, rev
        self.info = Info(
            name=f"newmean-pii-{tier}",
            version=f"newmean-ai/pii-{tier}@{rev[:7]} onnx/model_q4.onnx",
            model_id=f"newmean-ai/pii-{tier}",
            licence="apache-2.0",
            gpu=False,
        )

    def load(self, device: str) -> None:
        import json

        import numpy as np
        import onnxruntime as ort
        from tokenizers import Tokenizer

        repo = self.info.model_id
        onnx_path = _hf_file(repo, self.rev, "onnx/model_q4.onnx")
        self.tok = Tokenizer.from_file(str(_hf_file(repo, self.rev, "tokenizer.json")))
        self.tok.no_padding()
        self.tok.no_truncation()
        cfg = json.loads(_hf_file(repo, self.rev, "config.json").read_text())
        self.tags = cfg["tags"]
        self.window = int(cfg["window"])
        so = ort.SessionOptions()
        if device == "cpu":
            so.intra_op_num_threads, so.inter_op_num_threads = 1, 1
        self.sess = ort.InferenceSession(str(onnx_path), so, providers=["CPUExecutionProvider"])
        self.np = np
        self.info.size = _mb(onnx_path.stat().st_size) + " q4 onnx"

    def entities(self, texts: list[str]) -> list[list[Entity]]:
        np = self.np
        out = []
        for text in texts:
            enc = self.tok.encode(text)
            if len(enc.ids) > self.window:
                raise ValueError(f"{len(enc.ids)} tokens > window {self.window}; lower max_chars")
            ids = np.array([enc.ids], dtype=np.int64)
            logits = self.sess.run(None, {"input_ids": ids, "attention_mask": np.ones_like(ids)})[0][0]
            z = logits - logits.max(-1, keepdims=True)
            p = np.exp(z) / np.exp(z).sum(-1, keepdims=True)
            ents = []
            for j, (a, b) in enumerate(enc.offsets):
                if b > a:
                    k = int(p[j, 1:].argmax()) + 1
                    ents.append(Entity(a, b, float(1.0 - p[j, 0]), self.tags[k].split("-", 1)[-1]))
            out.append(ents)
        return out


class Presidio(EntitySystem):
    def __init__(self) -> None:
        self.info = Info(
            name="presidio",
            version="presidio-analyzer 2.2.366 + en_core_web_lg 3.8.0",
            model_id="microsoft/presidio (default recognizers) + spacy/en_core_web_lg",
            licence="MIT (presidio, en_core_web_lg)",
            gpu=False,
        )

    def load(self, device: str) -> None:
        import en_core_web_lg
        from presidio_analyzer import AnalyzerEngine

        self.engine = AnalyzerEngine()  # default: spaCy en_core_web_lg + all default recognizers
        self.info.size = _mb(_dir_size(Path(en_core_web_lg.__file__).parent)) + " (spaCy lg)"

    def entities(self, texts: list[str]) -> list[list[Entity]]:
        out = []
        for t in texts:
            res = self.engine.analyze(text=t, language="en", score_threshold=0.0)
            out.append([Entity(r.start, r.end, r.score, r.entity_type) for r in res])
        return out


class HfNer(EntitySystem):
    """A standard token-classification NER (CoNLL PER/ORG/LOC/MISC); every type is kept as a label."""

    max_chars = 1500  # ~512 tokens of UI text; longer chunks are truncated by the tokenizer

    def __init__(self, model_id: str, rev: str, name: str, licence: str) -> None:
        self.rev = rev
        self.info = Info(name=name, version=f"{model_id}@{rev[:7]}", model_id=model_id, licence=licence)

    def load(self, device: str) -> None:
        from transformers import pipeline

        self.pipe = pipeline(
            "token-classification",
            model=self.info.model_id,
            revision=self.rev,
            aggregation_strategy="simple",
            device=0 if device == "cuda" else -1,
        )
        n = sum(p.numel() for p in self.pipe.model.parameters())
        self.info.params_m = round(n / 1e6, 1)
        self.info.size = _mb(n * 4) + " fp32"

    def entities(self, texts: list[str]) -> list[list[Entity]]:
        out = self.pipe(texts, batch_size=16)
        return [[Entity(e["start"], e["end"], e["score"], e["entity_group"]) for e in es] for es in out]


class SpacyTrf(EntitySystem):
    """spaCy's transformer NER. It has no entity scores, so a found entity scores 1 (one point only)."""

    def __init__(self) -> None:
        self.info = Info(
            name="spacy-trf", version="en_core_web_trf 3.8.0", model_id="spacy/en_core_web_trf", licence="mit"
        )

    def load(self, device: str) -> None:
        import en_core_web_trf
        import spacy

        if device == "cuda":
            spacy.require_gpu()
        self.nlp = spacy.load(
            "en_core_web_trf", disable=["tagger", "parser", "attribute_ruler", "lemmatizer"]
        )
        self.info.size = _mb(_dir_size(Path(en_core_web_trf.__file__).parent))

    def entities(self, texts: list[str]) -> list[list[Entity]]:
        return [
            [Entity(e.start_char, e.end_char, 1.0, e.label_) for e in doc.ents]
            for doc in self.nlp.pipe(texts, batch_size=32)
        ]


PRIVACYGUARD_COMMIT = "61219ad45bdd329b86a16c8e5bcde421473f920e"
PRIVACYGUARD_LEVELS = ("strong", "balanced", "weak")


class PrivacyGuard(EntitySystem):
    """PrivacyGuard's rule detector (arXiv 2610.16778, lexicons + field labels + context, no weights).

    It only says yes or no, so a span's score is the share of its three protection levels
    (strong, balanced, weak) that flag it: 1.0 = flagged even at the loosest level.
    """

    def __init__(self) -> None:
        self.info = Info(
            name="privacyguard",
            version=f"betterzian/PrivacyGuard@{PRIVACYGUARD_COMMIT[:7]} rule detector",
            model_id="github.com/betterzian/PrivacyGuard",
            licence="MIT",
            gpu=False,
        )

    def load(self, device: str) -> None:
        import tempfile

        import privacyguard
        from privacyguard import create_service_runtime
        from privacyguard.application.dto import SanitizeRequest
        from privacyguard.probes import ProbeRecorder

        self._request, self._probe = SanitizeRequest, ProbeRecorder
        self.guard = create_service_runtime(state_dir=tempfile.mkdtemp(prefix="pg-state-"))
        lex = Path(privacyguard.__file__).parent / "resources" / "scanner_lexicons"
        self.info.size = _mb(_dir_size(lex)) + " lexicons"

    def entities(self, texts: list[str]) -> list[list[Entity]]:
        out = []
        for t in texts:
            found: dict[tuple[int, int, str], int] = {}
            for level in PRIVACYGUARD_LEVELS:
                req = self._request(session_id="bench", turn_id=0, prompt_text=t, protection_level=level)
                prepared = self.guard.preprocessor.prepare(req, probe=self._probe(enabled=False))
                for c in self.guard.detector.detect(
                    prepared, session_id="bench", turn_id=0, protection_level=level
                ):
                    if c.span_start is None or c.span_end is None:
                        continue
                    key = (c.span_start, c.span_end, c.attr_type.value)
                    found[key] = found.get(key, 0) + 1
            n = len(PRIVACYGUARD_LEVELS)
            out.append([Entity(a, b, k / n, label) for (a, b, label), k in found.items()])
        return out


JUDGE_PROMPT_VERSION = "judge-v2"  # v2 = per-word question; same text for every context mode
QWEN_REVISION = "b968826d9c46dd6066d109eabc6255188de91218"
WORD = re.compile(r"\w+")
JUDGE_QUESTION = (
    "Is the marked word part of personal data about a specific person here: a name, phone number, email, "
    "street address, bank account, IBAN, card or ID number, a date or amount of their own, a password or code, "
    "or a health, legal or relationship matter? Menu labels, buttons, app names, settings, field labels and "
    "generic text are not personal data. Answer yes or no."
)


# v3: the annotator's labelling policy (eval/testset/README.md "Labelling rules"), so the judge is asked
# the same question the gold labels answer. Tuned only on ml-model's generated dev pairs.
JUDGE_POLICY_V3 = """You decide which words on a phone screen are private before the screen text goes to a cloud AI agent.

A word is private when it is part of a span that identifies or describes a person, or is that person's account,
contact detail, schedule or money:
- a person's full name, given name, surname, or the name part of "Mr/Mrs + surname"; also a person's name inside a
  device, file or folder name ("Aino's phone");
- a phone number, email, IBAN, card number, with its separators;
- a street address with house number, postcode and city when written with it;
- an amount of their money (balance, transaction, invoice, debt), with its currency code;
- a date or time when the user's own things happened or will happen (messages, notes, photos, transactions,
  appointments, birth dates);
- a merchant, employer, school, clinic or firm in the user's transactions or messages;
- booking references, flight numbers, passport and national insurance numbers, order numbers, one-time codes;
- passwords, PINs, door codes;
- words that reveal health, legal or relationship matters.

Not private: app chrome, buttons, menus, settings and their values, app and store names, field labels, a city or
country on its own, relationship labels the user chose ("Landlord", "Dad"), avatar initials, weekday names,
"Today", relative times, durations, example values in help text, the ordinary words of a message around a value,
payment references ("Rent Dec") and transaction descriptions ("Groceries")."""

JUDGE_QUESTION_V3 = "Is the word marked [[ ]] private under these rules? Answer yes or no."

# The contextual pairs set's labelling policy (eval/pairs/README.md "Labelling policy"): the same words are
# private or harmless depending on what they name on this screen.
JUDGE_POLICY_PAIRS = """You decide which words on a phone screen are private before the screen text goes to a cloud AI agent.

The same words can be private on one screen and harmless on another; decide from the screen. A string is
private when it names a person or business the user deals with: a contact, a conversation partner, a payment
counterparty, someone a note is about. It is harmless when it names a thing: a button or menu item, a theme or
ringtone, an installed app or a business's own app title, an invented name in a list of ideas."""

# v3p: the v3 policy plus the pairs policy; v3s: the pairs policy alone (added after v3 and v3p lost to v2 on
# the dev pairs' L range, 2026-11-28 16:45 EET).
JUDGE_POLICY_V3P = JUDGE_POLICY_V3 + "\n\n" + JUDGE_POLICY_PAIRS.split("\n\n", 1)[1]

# Prompt variants: version -> (policy or None, question). v2, v3, v3p fixed before any dev run (16:20 EET).
JUDGE_PROMPTS: dict[str, tuple[str | None, str]] = {
    "judge-v2": (None, JUDGE_QUESTION),
    "judge-v3": (JUDGE_POLICY_V3, JUDGE_QUESTION_V3),
    "judge-v3p": (JUDGE_POLICY_V3P, JUDGE_QUESTION_V3),
    "judge-v3s": (JUDGE_POLICY_PAIRS, JUDGE_QUESTION_V3),
}


class LlmJudge:
    """A local instruct LLM asked per word "is this word personal data here?" (row 7; teacher / upper bound).

    Candidates are every letter/digit run of a span. Score = P(yes) / (P(yes) + P(no)) from the first
    answer token, thinking off. No paid API.
    """

    max_chars = 3000  # screen context per prompt (~800 tokens)
    batch_size = 32
    only: set[str] | None = None  # span ids to judge (the scored nodes); None = every span

    def __init__(self, prompt_version: str = JUDGE_PROMPT_VERSION) -> None:
        if prompt_version not in JUDGE_PROMPTS:
            raise ValueError(f"unknown judge prompt {prompt_version!r}")
        self.prompt_version = prompt_version
        self.info = Info(
            name="qwen3-8b-judge" if prompt_version == "judge-v2" else f"qwen3-8b-{prompt_version}",
            version=f"Qwen/Qwen3-8B@{QWEN_REVISION[:7]} bf16 {prompt_version}",
            model_id="Qwen/Qwen3-8B",
            licence="apache-2.0",
        )

    def load(self, device: str) -> None:
        import torch
        from transformers import AutoModelForCausalLM, AutoTokenizer

        self.torch = torch
        rev = QWEN_REVISION
        self.tok = AutoTokenizer.from_pretrained(self.info.model_id, revision=rev, padding_side="left")
        self.model = AutoModelForCausalLM.from_pretrained(
            self.info.model_id, revision=rev, dtype=torch.bfloat16 if device == "cuda" else torch.float32
        ).to(device)
        self.model.eval()
        self.device = device
        n = sum(p.numel() for p in self.model.parameters())
        self.info.params_m = round(n / 1e6, 1)
        self.info.size = _mb(n * 2) + " bf16"
        self.yes = sorted({self.tok.encode(w, add_special_tokens=False)[0] for w in ("yes", "Yes")})
        self.no = sorted({self.tok.encode(w, add_special_tokens=False)[0] for w in ("no", "No")})

    def prompt(self, line: str, start: int, end: int, bundle: str, context: str | None) -> str:
        marked = f"{line[:start]}[[{line[start:end]}]]{line[end:]}"
        parts = [
            f"Text from a phone screen, about to be sent to a cloud AI agent. App: {bundle or 'unknown'}."
        ]
        if context is not None:
            parts.append(f"Screen text, one element per line:\n{context}")
        parts.append(f"Element, with the word to judge in [[ ]]: {marked}")
        policy, question = JUDGE_PROMPTS[self.prompt_version]
        parts = [*([policy] if policy else []), *parts, question]
        msgs = [{"role": "user", "content": "\n\n".join(parts)}]
        return self.tok.apply_chat_template(
            msgs, tokenize=False, add_generation_prompt=True, enable_thinking=False
        )

    def yes_prob(self, prompts: list[str]) -> list[float]:
        """P(yes) per prompt, memoised per prompt for the run (same reason as `cached_entities`)."""
        cache: dict[str, float] = self.__dict__.setdefault("_cache", {})
        todo = list(dict.fromkeys(p for p in prompts if p not in cache))
        if todo:
            cache.update(zip(todo, self._yes_prob(todo), strict=True))
        return [cache[p] for p in prompts]

    def _yes_prob(self, prompts: list[str]) -> list[float]:
        torch = self.torch
        out: list[float] = [0.0] * len(prompts)
        order = sorted(range(len(prompts)), key=lambda i: len(prompts[i]))
        for k in range(0, len(order), self.batch_size):
            idx = order[k : k + self.batch_size]
            enc = self.tok([prompts[i] for i in idx], return_tensors="pt", padding=True).to(self.device)
            with torch.no_grad():
                logits = self.model(**enc, logits_to_keep=1).logits[:, -1, :].double()
            lp = torch.log_softmax(logits, dim=-1)
            y = torch.logsumexp(lp[:, self.yes], dim=-1)
            n = torch.logsumexp(lp[:, self.no], dim=-1)
            for i, v in zip(idx, torch.sigmoid(y - n).tolist(), strict=True):
                out[i] = float(v)
        return out

    def score_screen(self, screen: Screen, context: str) -> dict[str, list[Entity]]:
        if context == "label":
            return self._score_label(screen)
        # one prompt per (window, line, word); a line repeated on the screen is judged once
        wanted = {(s.bundle, one_line(s.text)) for s in screen.spans if self._wanted(s.span_id)}
        line_ctx: dict[tuple[str, str], str | None] = {}
        if context == "span":
            for key in wanted:
                line_ctx.setdefault(key, None)
        else:
            for chunk in screen_chunks(screen, self.max_chars):
                for _, _, line in chunk.lines:
                    if (chunk.bundle, line) in wanted:
                        line_ctx.setdefault((chunk.bundle, line), chunk.text)
        keys, prompts = [], []
        for (bundle, line), ctx in line_ctx.items():
            for m in WORD.finditer(line):
                keys.append((bundle, line, m.start(), m.end()))
                prompts.append(self.prompt(line, m.start(), m.end(), bundle, ctx))
        by_line: dict[tuple[str, str], list[Entity]] = {}
        for (bundle, line, a, b), p in zip(keys, self.yes_prob(prompts), strict=True):
            by_line.setdefault((bundle, line), []).append(Entity(a, b, p, ""))
        return {s.span_id: by_line.get((s.bundle, one_line(s.text)), []) for s in screen.spans}

    def _wanted(self, span_id: str) -> bool:
        return self.only is None or span_id in self.only

    def _score_label(self, screen: Screen) -> dict[str, list[Entity]]:
        # one prompt per (span, word): the span's field label and neighbours as the only context
        keys, prompts = [], []
        for s in screen.spans:
            if not self._wanted(s.span_id):
                continue
            ctx = "\n".join(label_context(s)) or None
            line = one_line(s.text)
            for m in WORD.finditer(line):
                keys.append((s.span_id, m.start(), m.end()))
                prompts.append(self.prompt(line, m.start(), m.end(), s.bundle, ctx))
        out: dict[str, list[Entity]] = {s.span_id: [] for s in screen.spans}
        for (sid, a, b), p in zip(keys, self.yes_prob(prompts), strict=True):
            out[sid].append(Entity(a, b, p, ""))
        return out


SYSTEMS = {
    "gliner-large": lambda: Gliner(
        "knowledgator/gliner-pii-large-v1.0", "f847f54fbc97ad6e78bfa20ed9c5e5d5c43327b9", "gliner-pii-large"
    ),
    "gliner-edge": lambda: Gliner(
        "knowledgator/gliner-pii-edge-v1.0", "9b7f39b0a2da971a5beea78d35f1539d4009c891", "gliner-pii-edge"
    ),
    "gliner2": Gliner2,
    "newmean-nano": lambda: Newmean("nano", "7dcc20b0c5cd0db24facd0b3d79c5e6e9afe491b"),
    "newmean-large": lambda: Newmean("large", "1434be9ffb6f789468acdfedde9faedaae6f297e"),
    "presidio": Presidio,
    "distilbert-ner": lambda: HfNer(
        "dslim/distilbert-NER", "dfa2838a127384aabb82ed7719e16dab84c42a2a", "distilbert-ner", "apache-2.0"
    ),
    "spacy-trf": SpacyTrf,
    "privacyguard": PrivacyGuard,
    "llm-judge": LlmJudge,
    "llm-judge-v3": lambda: LlmJudge("judge-v3"),
    "llm-judge-v3p": lambda: LlmJudge("judge-v3p"),
}
