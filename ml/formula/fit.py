"""Fit the House Rules rule's constants on development data (never eval/testset or eval/pairs).

    z(w, c) = beta_kappa(c) * pi(w) + alpha * g(c) + b,   beta_kappa = beta_bar + delta_kappa,  delta ~ N(0, omega^2)

Term 1 (context-gated prior): one beta per slot kind kappa, partially pooled towards beta_bar with prior scale omega
(omega = 0 is the paper's single beta: the term dropped). g(c) is the context net's score; while E6's scores are not
here, `--g none` uses a per-kind intercept gamma_kappa as a stand-in context score (said so in RESULTS.md).
Fitted by maximum a posteriori (logistic loss + the Gaussian prior on delta, L-BFGS). Intervals: percentile
bootstrap over layouts (a devhard screen and its 20 variants are one layout).

Term 2 (device evidence, --nu): the conjugate Beta-Binomial update of the word's rate on this phone,
    Lambda_d(w) = log((nu sigma(pi0) + k+) / (nu sigma(-pi0) + k-)) - pi0,   pi0 = beta_bar * pi(w) + b,
added to z at prediction time (k+ / k- from extract.ts --history). Lambda_d = 0 when k+ = k- = 0.

Term 3 (cost-sensitive threshold, --costs + --eta): hide when z > tau + log(C_hide(kappa) / C_leak) with
    C_hide(kappa) = c0 (1 + eta r_kappa),  C_leak constant,
r_kappa from costs.py (how often the planner acts on a node of that kind); tau stays the one global threshold that
matched over-masking sets, so the term is a per-kind shift -log(1 + eta r_kappa) of the score. eta = 0: term off.

Inputs: candidates from extract.ts (--labels) and either
  * --scores: E6's per-candidate scores, JSONL {id, start, end, logit, g}; the prior term is then P = logit - g
    (= E6's beta * pi(w)) and beta_kappa multiplies it, so no prior table is needed; or
  * --prior: a prior table (word -> float, or word -> [floats]: entry --prior-index) with the stand-in context.
Writes the fit (JSON) and, per set, a prediction file in the scorers' format, where each fold's app is predicted by
the fit on the other apps (LOAO) when --loao is given.

  python ml/formula/fit.py --train <cands.jsonl> --prior <pi.json> [--scores <g.jsonl>] --omega 0.5 [--nu <nu>] [--costs <csv> --eta <eta>] [--loao]
      --out <dir> [--predict <name>=<cands.jsonl>[,<g.jsonl>]]...
"""

from __future__ import annotations

import argparse
import json
import math
import unicodedata
from collections import defaultdict
from pathlib import Path

import numpy as np
from scipy.optimize import minimize

KAPPAS = ["input", "prose", "row", "static"]
INVISIBLE = {0x00AD, 0x200B, 0x200C, 0x200D, 0x2060, 0xFEFF}
BOOT = 1000
SEED = 20261128


def word_key(w: str) -> str:
    """The prior table's key, as e6_train.py word_key does it."""
    return "".join(ch for ch in unicodedata.normalize("NFC", w) if ord(ch) not in INVISIBLE).lower()


def read_jsonl(path: str) -> list[dict]:
    with open(path, encoding="utf-8") as fh:
        return [json.loads(line) for line in fh if line.strip()]


def layout_of(cid: str) -> str:
    """A screen id 'chat-thread-1~v07:12' -> its layout 'chat-thread-1'."""
    return cid.split(":")[0].split("~")[0]


class Data:
    def __init__(self, rows: list[dict], table: dict | None, index: int, g: dict | None):
        self.rows = rows
        if g is None:
            assert table is not None, "a prior table or E6's scores"
            self.pi = np.array([prior_of(table, r["word"], index) for r in rows], dtype=np.float64)
        self.k = np.array([KAPPAS.index(r["kappa"]) for r in rows], dtype=np.int64)
        self.y = np.array([r.get("y", -1) for r in rows], dtype=np.float64)
        self.app = np.array([r["app"] for r in rows])
        self.layout = np.array([layout_of(r["id"]) for r in rows])
        self.kp = np.array([r.get("kplus", 0) for r in rows], dtype=np.float64)
        self.km = np.array([r.get("kminus", 0) for r in rows], dtype=np.float64)
        if g is None:
            self.g = None
        else:
            missing = [r for r in rows if (r["id"], r["start"], r["end"]) not in g]
            if missing:
                raise SystemExit(f"{len(missing)} candidates have no g score, first {missing[0]}")
            self.g = np.array([g[(r["id"], r["start"], r["end"])][1] for r in rows], dtype=np.float64)
            self.pi = np.array([g[(r["id"], r["start"], r["end"])][0] for r in rows], dtype=np.float64) - self.g

    def subset(self, mask: np.ndarray) -> "Data":
        d = object.__new__(Data)
        d.rows = [r for r, m in zip(self.rows, mask) if m]
        for f in ("pi", "k", "y", "app", "layout", "kp", "km"):
            setattr(d, f, getattr(self, f)[mask])
        d.g = None if self.g is None else self.g[mask]
        return d


def prior_of(table: dict, word: str, index: int) -> float:
    v = table.get(word_key(word), 0.0)
    return float(v[index]) if isinstance(v, list) else float(v)


def load_g(path: str | None) -> dict | None:
    if path is None:
        return None
    return {(r["id"], r["start"], r["end"]): (float(r["logit"]), float(r["g"])) for r in read_jsonl(path)}


# Parameters: [beta_bar, delta_1..K, alpha, b, gamma_1..K]; with a context score g, gamma is fixed at 0 and alpha is
# fitted; without one (stand-in), alpha is fixed at 0 and gamma_kappa (shrunk towards 0 with scale 1) is the context.
K = len(KAPPAS)


def unpack(p: np.ndarray) -> tuple[float, np.ndarray, float, float, np.ndarray]:
    return p[0], p[1 : 1 + K], p[1 + K], p[2 + K], p[3 + K :]


def logits(p: np.ndarray, d: Data) -> np.ndarray:
    beta_bar, delta, alpha, b, gamma = unpack(p)
    z = (beta_bar + delta[d.k]) * d.pi + b
    if d.g is not None:
        z = z + alpha * d.g
    else:
        z = z + gamma[d.k]
    return z


def device(p: np.ndarray, d: Data, nu: float | None) -> np.ndarray:
    """Term 2, Lambda_d: the log Bayes factor of the phone's own observations of the word (0 without any)."""
    if nu is None:
        return np.zeros(len(d.y))
    beta_bar, _, _, b, _ = unpack(p)
    pi0 = beta_bar * d.pi + b
    sp, sm = 1.0 / (1.0 + np.exp(-pi0)), 1.0 / (1.0 + np.exp(pi0))
    return np.log(nu * sp + d.kp) - np.log(nu * sm + d.km) - pi0


def cost_shift(d: Data, r: dict[str, float] | None, eta: float) -> np.ndarray:
    """Term 3 as a score shift: -log(1 + eta * r_kappa)."""
    if r is None or eta == 0:
        return np.zeros(len(d.y))
    return -np.log1p(eta * np.array([r[KAPPAS[k]] for k in d.k]))


def load_costs(path: str | None) -> dict[str, float] | None:
    if path is None:
        return None
    import csv

    with open(path, encoding="utf-8") as fh:
        return {row["kappa"]: float(row["r"]) for row in csv.DictReader(fh)}


def fit(d: Data, s: float) -> np.ndarray:
    """MAP fit. omega (here s) = 0 ties every beta_kappa to beta_bar (the single-beta rule)."""
    has_g = d.g is not None
    y = d.y

    def loss(p: np.ndarray) -> tuple[float, np.ndarray]:
        p = p.copy()
        if s == 0:
            p[1 : 1 + K] = 0.0
        if has_g:
            p[3 + K :] = 0.0
        else:
            p[1 + K] = 0.0
        z = logits(p, d)
        # logistic loss and its gradient in z
        lz = np.logaddexp(0.0, z) - y * z
        r = 1.0 / (1.0 + np.exp(-z)) - y
        _, delta, _, _, gamma = unpack(p)
        val = lz.sum()
        grad = np.zeros_like(p)
        grad[0] = (r * d.pi).sum()
        grad[1 : 1 + K] = np.bincount(d.k, weights=r * d.pi, minlength=K)
        grad[2 + K] = r.sum()
        if has_g:
            grad[1 + K] = (r * d.g).sum()
        else:
            grad[3 + K :] = np.bincount(d.k, weights=r, minlength=K) + gamma
            val += 0.5 * (gamma**2).sum()
        if s > 0:
            val += 0.5 * (delta**2).sum() / s**2
            grad[1 : 1 + K] += delta / s**2
        else:
            grad[1 : 1 + K] = 0.0
        if has_g:
            grad[3 + K :] = 0.0
        else:
            grad[1 + K] = 0.0
        return float(val), grad

    p0 = np.zeros(3 + 2 * K)
    p0[0] = 1.0
    if has_g:
        p0[1 + K] = 1.0
    res = minimize(loss, p0, jac=True, method="L-BFGS-B", options={"maxiter": 2000})
    if not res.success:
        raise SystemExit(f"fit did not converge: {res.message}")
    return res.x


def describe(p: np.ndarray, has_g: bool) -> dict:
    beta_bar, delta, alpha, b, gamma = unpack(p)
    out = {"beta_bar": beta_bar, "beta": {k: beta_bar + delta[i] for i, k in enumerate(KAPPAS)}, "b": b}
    if has_g:
        out["alpha"] = alpha
    else:
        out["gamma"] = {k: gamma[i] for i, k in enumerate(KAPPAS)}
    return out


def bootstrap(d: Data, s: float) -> dict:
    """95% percentile intervals of each beta_kappa over layouts resampled with replacement."""
    rng = np.random.default_rng(SEED)
    layouts = np.unique(d.layout)
    idx = {lay: np.flatnonzero(d.layout == lay) for lay in layouts}
    draws = []
    for _ in range(BOOT):
        pick = np.concatenate([idx[lay] for lay in rng.choice(layouts, size=len(layouts), replace=True)])
        draws.append(list(describe(fit(subset_idx(d, pick), s), d.g is not None)["beta"].values()))
    a = np.array(draws)
    lo, hi = np.percentile(a, [2.5, 97.5], axis=0)
    return {k: [float(lo[i]), float(hi[i])] for i, k in enumerate(KAPPAS)}


def subset_idx(d: Data, pick: np.ndarray) -> Data:
    e = object.__new__(Data)
    e.rows = [d.rows[i] for i in pick]
    for f in ("pi", "k", "y", "app", "layout", "kp", "km"):
        setattr(e, f, getattr(d, f)[pick])
    e.g = None if d.g is None else d.g[pick]
    return e


def span_pred(d: Data, z: np.ndarray) -> dict[str, list[dict]]:
    pred: dict[str, list[dict]] = defaultdict(list)
    for r, v in zip(d.rows, z):
        pred[r["id"]].append({"start": r["start"], "end": r["end"], "score": 1.0 / (1.0 + math.exp(-float(v)))})
    return pred


def write_pred(path: Path, pred: dict) -> None:
    with open(path, "w", encoding="utf-8") as fh:
        for k in sorted(pred):
            fh.write(json.dumps({"id": k, "spans": pred[k]}) + "\n")


def loao_logits(d: Data, s: float, nu: float | None, shift: np.ndarray) -> np.ndarray:
    """Each app's candidates scored by the fit on the other apps' candidates."""
    z = np.zeros(len(d.y))
    for app in np.unique(d.app):
        held = d.app == app
        p = fit(d.subset(~held), s)
        h = d.subset(held)
        z[held] = logits(p, h) + device(p, h, nu)
    return z + shift


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--train", required=True)
    ap.add_argument("--prior")
    ap.add_argument("--prior-index", type=int, default=0)
    ap.add_argument("--scores")
    ap.add_argument("--omega", type=float, default=0.5)
    ap.add_argument("--nu", type=float, help="term 2's prior strength; omitted: term 2 off")
    ap.add_argument("--costs", help="costs.py CSV (r per kind)")
    ap.add_argument("--eta", type=float, default=0.0)
    ap.add_argument("--constants-out", help="write the constants apply.py reads (needs --scores)")
    ap.add_argument("--loao", action="store_true")
    ap.add_argument("--boot", action="store_true")
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    table = json.load(open(args.prior, encoding="utf-8")) if args.prior else None
    d = Data(read_jsonl(args.train), table, args.prior_index, load_g(args.scores))
    p = fit(d, args.omega)
    shift = cost_shift(d, load_costs(args.costs), args.eta)
    res = {
        "omega": args.omega,
        "nu": args.nu,
        "eta": args.eta,
        "n": len(d.y),
        "positives": int(d.y.sum()),
        "fit": describe(p, d.g is not None),
        "context": "g" if d.g is not None else "stand-in: per-kind intercept",
    }
    if args.boot:
        res["beta_ci95"] = bootstrap(d, args.omega)
    write_pred(out / "fit-pred.jsonl", span_pred(d, logits(p, d) + device(p, d, args.nu) + shift))
    if args.loao:
        write_pred(out / "loao-pred.jsonl", span_pred(d, loao_logits(d, args.omega, args.nu, shift)))
    json.dump(res, open(out / "fit.json", "w"), indent=1)
    if args.constants_out:
        if d.g is None:
            raise SystemExit("--constants-out needs --scores (the stand-in context is not a rule to freeze)")
        r = load_costs(args.costs) or {k: 0.0 for k in KAPPAS}
        f = res["fit"]
        const = {
            "beta": f["beta"],
            "alpha": f["alpha"],
            "b": f["b"],
            "eta": args.eta,
            "r": r,
            "omega": args.omega,
            "kappas": KAPPAS,
        }
        with open(args.constants_out, "w", encoding="utf-8") as fh:
            json.dump(const, fh, indent=1, sort_keys=True)
            fh.write("\n")
    print(json.dumps(res))


if __name__ == "__main__":
    main()
