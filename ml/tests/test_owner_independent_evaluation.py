"""The pass rules of pipelines.owner_independent_evaluation for set #2 (chatbot-conversation R16-R18).
Offline: no Gemini and no embeddings. Room codes and prices are made up for the test."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import pytest

from pipelines.owner_independent_evaluation import (
    OWNER_SETS,
    _passes,
    check_rooms,
    load_questions,
    names_related_stay_over_rules,
)


def room(code: str, price: int, *, ac: bool = False, status: str = "available", simulated: bool = False) -> dict[str, Any]:
    return {"code": code, "monthly_price": price, "has_ac": ac, "status": status, "is_status_simulated": simulated}


ROOMS = [
    room("Z-1", 500_000, status="occupied"),
    room("Z-2", 550_000, simulated=True),
    room("Z-3", 720_000),
    room("Z-4", 900_000, ac=True),
    room("Z-5", 950_000, ac=True, status="unconfirmed"),
]


@pytest.mark.parametrize(
    ("expected", "reply_type", "partial", "passes"),
    [
        ("answer", "answer", False, True),
        ("answer", "answer", True, False),
        ("partial", "answer", True, True),
        ("partial", "answer", False, False),
        ("partial", "no_data", False, False),
        ("location", "location", False, True),
        ("not_location", "no_data", False, True),
        ("not_location", "location", False, False),
    ],
)
def test_reply_type_rules(expected: str, reply_type: str, partial: bool, passes: bool) -> None:
    assert _passes(expected, reply_type, partial) is passes


def test_naming_an_unavailable_room_fails_without_any_rule() -> None:
    ok, problems = check_rooms("Kamar Z-1 dan Z-3 ada kak.", [], [], ROOMS)
    assert not ok and problems == ["Z-1 tidak tersedia"]
    ok, problems = check_rooms("Kamar Z-3 tersedia.", [], [], ROOMS)
    assert ok and problems == []


def test_cheapest_is_the_cheapest_available_confirmed_room() -> None:
    assert check_rooms("Termurah Z-3, kak.", ["Z-3"], ["cheapest"], ROOMS) == (True, [])
    ok, problems = check_rooms("Termurah Z-4, kak.", ["Z-4"], ["cheapest"], ROOMS)
    assert not ok and "termurah Z-3 tidak disebut" in problems


def test_air_conditioning_rule_also_checks_room_codes() -> None:
    ok, problems = check_rooms("Ada kak.", ["Z-4"], ["ac=false"], ROOMS)
    assert not ok and problems == ["Z-4 AC tidak sesuai"]
    ok, problems = check_rooms("Ada kak.", ["Z-5"], ["ac=true"], ROOMS)
    assert not ok and problems == ["Z-5 tidak tersedia"]


def test_set_two_loads_and_rejects_unknown_rules(tmp_path: Path) -> None:
    owner_set = OWNER_SETS["2"]
    rows = load_questions(owner_set.questions_path, owner_set)
    assert len(rows) == 10
    assert {row["expected"] for row in rows} == {"answer", "partial", "location"}
    bad = tmp_path / "questions.csv"
    bad.write_text(
        "question_id,question,asal,expected,expected_sources,room_check,source_label,used_for_training\n"
        f"Q01,paling murah,pemilik repo,answer,,termurah,{owner_set.label},false\n",
        encoding="utf-8",
    )
    with pytest.raises(ValueError, match="room_check"):
        load_questions(bad, owner_set)


SIZED = [
    {**room("Z-3", 720_000), "length_m": 3.2, "width_m": 4.1},
    {**room("Z-1", 500_000, status="occupied"), "length_m": 4, "width_m": 5},
    room("Z-6", 800_000),
]


def test_size_named_needs_the_size_of_an_available_room() -> None:
    """Set 3 U03 (contract 0.18, R22.5)."""
    assert check_rooms("Kamar tersedia Z-3 berukuran 3,2 x 4,1 m, kak.", [], ["size_named"], SIZED) == (True, [])
    assert check_rooms("Luasnya 13,12 m², kak.", [], ["size_named"], SIZED) == (True, [])
    ok, problems = check_rooms("Ukuran kamar belum tercatat, kak.", [], ["size_named"], SIZED)
    assert not ok and problems == ["ukuran kamar tersedia tidak disebut"]
    # The size of an occupied room does not count.
    ok, _ = check_rooms("Ada yang 4 x 5 m, kak.", [], ["size_named"], SIZED)
    assert not ok


def test_related_stay_over_rules_are_reported() -> None:
    assert names_related_stay_over_rules("Tamu laki-laki boleh masuk kamar, sekamar berdua boleh.")
    assert not names_related_stay_over_rules("Aturan menginap belum ada infonya.")


def test_set_three_loads_with_u03_answer() -> None:
    owner_set = OWNER_SETS["3"]
    rows = {row["question_id"]: row for row in load_questions(owner_set.questions_path, owner_set)}
    assert rows["U03"]["expected"] == "answer"
    assert rows["U03"]["room_check"] == "size_named"
