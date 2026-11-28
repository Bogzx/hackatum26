"""E6 training screens: gen.py's screens and same-string pairs, plus a layout twin for a share of single screens
(the same screen after Gen.augment: renamed container roles, wrapper containers, badges; value node ids stay), so
the layout-invariance term has (c, t(c)) to compare. Pair screens are written as gen.py writes them (A then B).

Usage: python e6_gen.py --out <screens.jsonl> --n <steps> --seed <s> [--start i] [--only/--exclude <families>]
       [--pair-rate 0.25] [--twin-rate 0.5] [--twin-aug 0.6] [--allow-unseen]
A twin is the record right after its original, named "<screen>~t" with "twin_of": "<screen>".
"""

from __future__ import annotations

import argparse
import copy
import json

from gen import Gen, make_pools


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--n", type=int, default=1000)
    ap.add_argument("--seed", type=int, default=0)
    ap.add_argument("--start", type=int, default=0, help="first step index (sharded runs: unique screen names)")
    ap.add_argument("--split-seed", type=int, default=1234)
    ap.add_argument("--allow-unseen", action="store_true")
    ap.add_argument("--only", default="")
    ap.add_argument("--exclude", default="")
    ap.add_argument("--pair-rate", type=float, default=0.25)
    ap.add_argument("--twin-rate", type=float, default=0.5)
    ap.add_argument("--twin-aug", type=float, default=0.6)
    a = ap.parse_args()
    pools = make_pools(a.split_seed)
    from templates import resolve

    g = Gen(a.seed, pools, a.allow_unseen, resolve(a.only, a.exclude))
    from pairs import PairGen, record

    pg = PairGen(g)
    with open(a.out, "w", encoding="utf-8") as fh:
        for i in range(a.start, a.start + a.n):
            if g.r.random() < a.pair_rate:
                g.lang = g.r.choice(["en", "en", "en", "de", "pl"])
                which = g.r.choice(["L", "R", "S", "W"])
                sa, sb, _ = pg.make(which)
                while not (g.ok(sa.nodes) and g.ok(sb.nodes)):
                    sa, sb, _ = pg.make(which)
                for side, sc in (("a", sa), ("b", sb)):
                    fh.write(json.dumps(record(f"pair_{which}-{i}{side}", sc, "pair_" + which, g.lang),
                                        ensure_ascii=False) + "\n")
                continue
            rec = g.screen(i)
            fh.write(json.dumps(rec, ensure_ascii=False) + "\n")
            if g.r.random() < a.twin_rate:
                twin = copy.deepcopy(rec)
                g.augment(twin["raw"]["nodes"], a.twin_aug)
                if g.ok(twin["raw"]["nodes"]):
                    twin["screen"] = rec["screen"] + "~t"
                    twin["twin_of"] = rec["screen"]
                    fh.write(json.dumps(twin, ensure_ascii=False) + "\n")
    with open(a.out + ".split.json", "w", encoding="utf-8") as fh:
        json.dump({"split_seed": a.split_seed, "seen": pools.residue_seen, "unseen": pools.residue_unseen}, fh)


if __name__ == "__main__":
    main()
