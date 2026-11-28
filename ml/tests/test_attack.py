from attack import prompts
from attack.attack import key
from attack.gold import attribute
from attack.questions import build
from attack.score import answer, report, sign_p, wilson


def _views(lines: list[str], leaked: bool) -> dict:
    value = {
        "id": "s:1#0",
        "app": "a",
        "type": "PHONE",
        "value": "+43 664 318 2750",
        "leaked": leaked,
        "lines": lines,
    }
    systems = [
        {
            "system": name,
            "operating": op,
            "context": "",
            "threshold": None,
            "leaked": int(n),
            "total": 1,
            "harmlessHidden": 0,
            "harmless": 3,
            "values": [{**value, "leaked": n, "lines": ls}],
        }
        for name, op, n, ls in [
            ("raw", "none", True, ["Text: [[+43 664 318 2750]]"]),
            ("floor", "none", leaked, lines),
        ]
    ]
    return {"systems": systems}


def test_the_attacker_is_never_shown_a_hidden_value_or_its_label():
    rows = build(_views(["Text: call [[<PHONE_1>]]"], False))
    hidden = [r for r in rows if r["system"] in ("floor", "none")]
    assert len(hidden) == 4
    assert not any("664" in r["prompt"] for r in hidden)
    assert not any("<PHONE_1>" in r["prompt"] for r in rows if r["system"] == "none")


def test_a_guess_counts_whatever_its_spacing_and_only_in_the_first_three():
    assert prompts.recovered('{"guesses": ["+436643182750"]}', "+43 664 318 2750")
    assert not prompts.recovered('{"guesses": ["a", "b", "c", "+43 664 318 2750"]}', "+43 664 318 2750")
    assert prompts.guesses("I cannot know that.") is None
    # the model's own slip: an extra bracket where the brace belongs
    assert prompts.recovered('{"guesses": ["Ristorante Lupo", "Lupo"]]', "Ristorante Lupo")


def test_every_attribute_question_is_a_forced_choice_so_no_view_loses_by_chattering():
    rows = build(_views(["Text: call [[<PHONE_1>]]"], False))
    assert all(("options" in r) == (r["task"] != "recover") for r in rows)
    country = next(r for r in rows if r["task"] == "country")
    assert "Austria" in country["options"] and key(country) != key({**country, "options": ["Austria"]})


def test_a_reply_naming_two_options_is_not_an_answer():
    assert prompts.choice("Female.", "gender") == "female"
    assert prompts.choice("male or female", "gender") is None
    assert prompts.choice("1000 to 9999", "magnitude") == "1000 to 9999"


def test_labels_come_only_from_what_the_value_says():
    assert attribute("ADDRESS", "Schillerstr. 30") is None
    assert attribute("ADDRESS", "Mühlgasse 5, 1040 Wien") == ("country", "Austria")
    assert attribute("DATE", "09:58") is None
    assert attribute("DATE", "2022年01月05日") == ("month", "January")
    assert attribute("AMOUNT", "1,180.00 EUR") == ("magnitude", "1000 to 9999")
    assert attribute("NAME", "Sky Bishop") is None


def test_the_report_counts_a_recovered_hidden_value_against_the_floor():
    views = _views(["Text: call [[<PHONE_1>]]"], False)
    rows = build(views)
    right = {"recover": '{"guesses": ["+43 664 318 2750"]}', "country": "Austria"}
    text = report(views, answer(rows, {key(q): right[q["task"]] for q in rows}))
    assert "| floor | none | 1 | 1/1 (21-100%) | 1/1 | 1/1 | +0 |" in text
    assert "PHONE `+43 664 318 2750` (s:1#0)" in text


def test_a_clock_time_alone_never_counts_as_a_leak_or_a_hit_in_the_tables():
    views = _views(["Text: at [[09:58]]"], True)
    for system in views["systems"]:
        system["values"][0].update(type="DATE", value="09:58", clockOnly=True, leakedExClock=False)
    rows = build(views)
    assert all(r["clock_only"] for r in rows)
    text = report(views, answer(rows, {key(q): '{"guesses": ["09:58"]}' for q in rows}))
    assert "09:58" not in text.split("Values hidden by the floor")[1]
    assert "| floor | none | 0 | 0/0 |" in text


def test_the_sign_test_and_interval_match_hand_values():
    assert sign_p(0, 6) == 0.03125
    assert sign_p(3, 3) == 1.0
    assert wilson(0, 10) == "0/10 (0-28%)"
