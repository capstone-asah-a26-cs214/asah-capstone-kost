import csv
import json

from fastapi.testclient import TestClient
import pytest

from app.application import create_app
from app.services.catalog_search import parse_catalog_search
from app.services.chat_prompts import build_computed_context
from app.services.room_query import compute_rooms, parse_room_query
from pipelines.catalog_search import NAME, evaluate, generate, run
from tests.support.fakes import FakeGemini, TEST_SETTINGS
from tests.test_room_query import request_for, room


@pytest.mark.parametrize(("text", "ac", "bath", "limit", "operator", "available"), [
    ("kamar toilet dalam di bawah 1 juta", None, "inside", 1_000_000, "lt", False),
    ("kosong gak pake AC maks Rp975.000", False, None, 975_000, "lte", True),
    ("non-AC KM dalem kurang dari 0,9 jt", False, "inside", 900_000, "lt", False),
    ("kamar AC toilet luar maksimal Rp 1.100.000", True, "outside", 1_100_000, "lte", False),
    ("cari kos tersedia", None, None, None, None, True),
    ("KMD ber-AC budget 950rb", True, "inside", 950_000, "lte", False),
    ("mau kamar nonAC 850k", False, None, 850_000, "lte", False),
    ("kamar tanpa AC di bawah 1,25 jt", False, None, 1_250_000, "lt", False),
])
def test_catalog_criteria(text, ac, bath, limit, operator, available):
    parsed = parse_catalog_search(text)
    assert parsed.status == "parsed"
    assert (parsed.ac, parsed.bathroom, parsed.price_limit, parsed.operator, parsed.available_only) == (
        ac, bath, limit, operator, available
    )


@pytest.mark.parametrize("text", [
    "AC dan non AC", "tanpa KMD", "AC maksimal", "AC minimal 1 jt",
    "kamar mandi luar atau dalam", "AC 1 juta 950 rb", "di bawah 1.0.1 jt", "kamar AC 0k",
    "kamar Rp100.000.000", "AC sekitar 700k", "tidak tersedia", "kamar harga 2",
    "kamar toilet dalam pakai kipas", "listrik kamar AC", "cuaca besok", "hotel AC",
])
def test_no_silent_partial_filter(text):
    result = parse_catalog_search(text)
    assert result.status in {"ambiguous", "out_of_scope"}
    assert result.ac is result.bathroom is result.price_limit is result.operator is None
    assert not result.available_only


@pytest.mark.parametrize(("operator", "matched"), [("di bawah", ["N-1"]), ("maksimal", ["N-1", "N-2"])])
def test_chat_and_catalog_agree_on_equality_and_bathroom_alias(operator, matched):
    text = f"kamar toilet dalam {operator} 1 juta"
    rows = [
        room("N-1", 950_000, facilities=["Kamar mandi dalam"]),
        room("N-2", 1_000_000, facilities=["Kamar mandi dalam"]),
        room("N-3", 875_000, facilities=["Kamar mandi luar"]),
        room("N-4", 800_000, status="occupied", facilities=["Kamar mandi dalam"]),
    ]
    request = request_for(text, rows)
    chat = parse_room_query(text, request.rooms)
    criteria = parse_catalog_search(text)
    assert chat.bathroom == criteria.bathroom == "inside"
    assert chat.max_price == criteria.price_limit == 1_000_000
    assert chat.exclusive_max == (criteria.operator == "lt")
    result = compute_rooms(chat, request.rooms)
    assert [fact.code for fact in result.matches] == matched
    context = build_computed_context(query=chat, result=result, request=request)
    key = "budget_kurang_dari" if chat.exclusive_max else "budget_maks"
    assert context["syarat"][key] == "Rp1.000.000"


def test_endpoint_schema_and_no_echo_or_generation(caplog):
    gemini = FakeGemini()
    client = TestClient(create_app(TEST_SETTINGS, gemini))
    response = client.post("/parse-room-query", json={"query": "AC PENANDA"})
    assert response.status_code == 200
    assert response.json()["status"] == "out_of_scope"
    assert response.headers["cache-control"] == "no-store"
    assert "PENANDA" not in response.text
    assert client.post("/parse-room-query", content="{").status_code == 400
    for invalid in ({"query": " "}, {"query": "x" * 201}, {"query": 1}, {"query": "AC", "other": "PENANDA"}):
        response = client.post("/parse-room-query", json=invalid)
        assert response.status_code == 422
        assert "PENANDA" not in response.text
    assert "PENANDA" not in caplog.text and not gemini.calls
    assert "post" in client.get("/openapi.json").json()["paths"]["/parse-room-query"]


def test_grouped_simulation_and_no_leakage(tmp_path):
    report = run(tmp_path)
    base = tmp_path / "data/simulated" / NAME
    with (base / "queries.csv").open(encoding="utf-8", newline="") as stream:
        rows = list(csv.DictReader(stream))
    assert len(rows) == len({r["query"] for r in rows}) == 150
    assert all(r["is_simulated"] == "True" for r in rows)
    metrics = json.loads((base / "metrics.json").read_text(encoding="utf-8"))
    assert metrics["test"]["support"] == {"parsed": 20, "ambiguous": 5, "out_of_scope": 5}
    assert metrics["test"]["budget_cases"] > 0
    assert sum(map(sum, metrics["test"]["confusion"])) == 30
    assert "SIMULASI" in report.read_text(encoding="utf-8")
    cases = generate()
    assert evaluate(cases) == evaluate(generate())
    for invalid in ([], cases[:100], cases + [cases[0] | {"split": "test" if cases[0]["split"] == "dev" else "dev"}]):
        with pytest.raises(ValueError):
            evaluate(invalid)
