"""The clock-time rule on generated screens: what the floor keeps readable is never a training label."""

from relabel import TIME, relabel
from templates import REGISTRY
from test_templates import build


def all_screens():
    for name in REGISTRY:
        yield from build(name, n=20)


def date_values(rec):
    texts = {n["id"]: n["text"] for n in rec["raw"]["nodes"]}
    return [texts[v["node"]][v["start"]:v["end"]] for v in rec["values"] if v["type"] == "DATE"]


def test_no_date_label_holds_a_clock_time_after_the_rule():
    timed = 0
    for rec in all_screens():
        before = date_values(rec)
        timed += sum(1 for d in before if TIME.search(d))
        after = date_values(relabel(rec))
        assert not any(TIME.search(d) for d in after), (rec["screen"], before, after)
    assert timed > 100  # the families do label clock times; the rule has work to do


def test_a_date_with_a_time_keeps_its_date_part_and_other_labels_stay():
    kept = 0
    for rec in all_screens():
        new = relabel(rec)
        assert [v for v in rec["values"] if v["type"] != "DATE"] == [v for v in new["values"] if v["type"] != "DATE"]
        for d in date_values(rec):
            m = TIME.search(d)
            if m and any(c.isdigit() for c in d[: m.start()]):
                kept += 1
        for d in date_values(new):
            assert d == d.strip() and any(c.isalnum() for c in d), (rec["screen"], d)
    assert kept > 0
    rec = next(r for r in all_screens() if any(TIME.search(d) and any(c.isdigit() for c in d[:TIME.search(d).start()])
                                               for d in date_values(r)))
    full = [d for d in date_values(rec) if TIME.search(d) and any(c.isdigit() for c in d[: TIME.search(d).start()])][0]
    assert full[: TIME.search(full).start()].strip(" ,") in date_values(relabel(rec))


# What core's masker (core/clock-times 82f3b4e, maskText) shows for each text: the clock times it keeps readable.
CORE_READABLE = {
    "Friday 19:30": ["19:30"],
    "10:00 - 12:00": ["10:00", "12:00"],
    "10:00-12:00": ["10:00"],
    "21.11. um 09:40": ["09:40"],
    "Today 13:38": ["13:38"],
    "6:30 PM": ["6:30 PM"],
    "1:05": ["1:05"],
    "2026-11-28 14:02": ["14:02"],
    "at 08:15:30.": ["08:15:30"],
    "24:00": [],
    "29:15": [],
    "12:30:5": [],
    "123:45": [],
    "09:40h": [],
    "7:5": [],
    "x9:30": [],
    "12:30:45:10": [],
    "6:30PM": [],
}


def test_a_label_is_dropped_only_where_core_shows_the_clock_time():
    for text, readable in CORE_READABLE.items():
        assert [m.group(0) for m in TIME.finditer(text)] == readable, text
