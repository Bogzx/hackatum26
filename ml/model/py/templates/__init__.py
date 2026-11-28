"""Template registry for the training-screen generator.

One file per family: `templates/<family>.py`; the family is the file stem. A template is a function
`(g: Gen) -> Screen` decorated with `@template("<name>")`; names are unique across families. `gen.py --only` and
`--exclude` take family or template names, so leave-one-family-out runs are `--exclude <family>`.

How to write one (template authors): build a `Screen` with `g`'s helpers (`g.header`, `g.name()`, `g.org()`,
`g.message()`, `g.chrome()`, `g.pick([...])`, `g.decoy()`, ...); mark every personal value with
`text(("NAME", value))`-style pieces so labels come by construction; put look-alike harmless strings (chrome,
categories, product and place names) in the same slots unlabelled. Use only `g.r` for randomness. Never model a
screen on the test sets (`eval/testset/`, `eval/pairs/`) or on `.agents/reports/dumps/`.
"""

from __future__ import annotations

import importlib
import pkgutil
from dataclasses import dataclass
from typing import Callable


@dataclass(frozen=True)
class Template:
    name: str
    family: str
    fn: Callable


REGISTRY: dict[str, Template] = {}


def template(name: str) -> Callable:
    def register(fn: Callable) -> Callable:
        family = fn.__module__.rsplit(".", 1)[-1]
        if name in REGISTRY and REGISTRY[name].fn.__module__ != fn.__module__:
            raise ValueError(f"template {name!r} is registered twice ({REGISTRY[name].family}, {family})")
        REGISTRY[name] = Template(name, family, fn)
        return fn

    return register


def load_all() -> dict[str, Template]:
    """Imports every family file once and returns the registry."""
    for m in pkgutil.iter_modules(__path__):
        importlib.import_module(f"{__name__}.{m.name}")
    return REGISTRY


def families() -> dict[str, list[str]]:
    out: dict[str, list[str]] = {}
    for t in sorted(load_all().values(), key=lambda t: (t.family, t.name)):
        out.setdefault(t.family, []).append(t.name)
    return out


def resolve(only: str = "", exclude: str = "") -> list[str]:
    """Template names from comma-separated family or template names (unknown names are an error)."""
    reg = load_all()
    fams = families()

    def expand(spec: str) -> set[str]:
        out: set[str] = set()
        for part in filter(None, (p.strip() for p in spec.split(","))):
            if part in fams:
                out.update(fams[part])
            elif part in reg:
                out.add(part)
            else:
                raise ValueError(f"unknown family or template {part!r}")
        return out

    names = expand(only) if only else set(reg)
    return sorted(names - expand(exclude))
