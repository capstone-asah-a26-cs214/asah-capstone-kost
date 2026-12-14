import csv
import json

from fastapi.testclient import TestClient
import pytest

from app.application import create_app
from app.schemas.answer_audit import AuditItem
from app.services.answer_audit import check_answer
from pipelines.answer_audit import NAME, evaluate, generate, run
from tests.support.fakes import FakeGemini, TEST_SETTINGS

PETS = {"kind": "faq", "topic": "hewan", "text": "Boleh membawa hewan peliharaan, kecuali anjing."}
CURFEW = {"kind": "faq", "topic": "jam_malam", "text": "Tidak ada jam malam. Penghuni mendapat kunci."}
ROOM = {"kind": "room", "code": "A-1", "monthly_price": 975_000, "status": "occupied",
        "has_ac": False, "facilities": ["wifi", "bed"]}


@pytest.mark.parametrize(("statement", "label", "topic"), [
    ("Boleh membawa anjing.", "review", "pets"),
    ("Kucing boleh dibawa.", "consistent", "pets"),
    ("Boleh membawa hewan kecuali anjing.", "consistent", "pets"),
    ("Semua hewan boleh dibawa.", "review", "pets"),
    ("Boleh membawa hewan peliharaan.", "insufficient", None),
    ("Tidak ada jam malam.", "consistent", "curfew"),
    ("Jam malam pukul 21.30.", "review", "curfew"),
    ("Tanyakan jam malam pukul 21.30.", "insufficient", None),
    ("Ada jam malam?", "insufficient", None),
    ("Kamar A-1 terisi. Kamar A-1 memiliki AC.", "review", "facility"),
    ("Kamar A-1 non-AC.", "consistent", "facility"),
    ("Kamar A-1 tidak memiliki Wi-Fi.", "review", "facility"),
    ("Kamar A-1 memiliki TV.", "insufficient", None),
    ("Kamar A-1 tersedia.", "review", "status"),
    ("Kamar A-1 segera tersedia.", "insufficient", None),
    ("Kamar A-12 tersedia.", "insufficient", None),
    ("Kamar A-1 belum tersedia.", "insufficient", None),
    ("Kamar A-1 Rp975.000 per bulan.", "consistent", "price"),
    ("Sewa Kamar A-1 Rp 970.000/bulan.", "review", "price"),
    ("Kamar A-1 Rp975.000 per minggu.", "insufficient", None),
    ("Kamar A-1 Rp975.000 atau Rp980.000 per bulan.", "insufficient", None),
])
def test_claims(statement, label, topic):
    result = check_answer(AuditItem(answer=statement, sources=[PETS, CURFEW, ROOM]))
    assert result.label == label
    assert result.topic == topic
    assert result.source_index == {"pets": 0, "curfew": 1, None: None}.get(topic, 2)


def test_order_no_echo_no_gemini_and_closed_body(caplog):
    gemini = FakeGemini()
    client = TestClient(create_app(TEST_SETTINGS, gemini))
    items = [
        {"answer": "PENANDA boleh membawa anjing.", "sources": [PETS]},
        {"answer": "Tidak ada jam malam.", "sources": [CURFEW]},
        {"answer": "Baik.", "sources": [ROOM]},
    ]
    response = client.post("/audit-answer", json={"items": items})
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert [r["label"] for r in response.json()["results"]] == ["review", "consistent", "insufficient"]
    assert "PENANDA" not in response.text
    assert client.post("/audit-answer", content="{").status_code == 400
    for bad in [
        [], items * 17, [items[0] | {"question": "PENANDA"}], [items[0] | {"answer": "   "}],
        [items[0] | {"answer": "x" * 2001}], [items[0] | {"sources": []}], [items[0] | {"sources": [PETS] * 11}],
        *[[items[0] | {"sources": [ROOM | fields]}] for fields in (
            {"monthly_price": -1}, {"has_ac": 1}, {"facilities": ["bed", "bed"]},
            {"facilities": ["other"]}, {"id": "PENANDA"},
        )],
    ]:
        rejected = client.post("/audit-answer", json={"items": bad})
        assert rejected.status_code == 422
        assert "PENANDA" not in rejected.text
    assert "PENANDA" not in caplog.text
    assert gemini.calls == []
    assert "post" in client.get("/openapi.json").json()["paths"]["/audit-answer"]


def test_simulation_reproduces_grouping_support_and_metrics(tmp_path):
    report = run(tmp_path)
    out = tmp_path / "data/simulated" / NAME
    with (out / "pairs.csv").open(encoding="utf-8", newline="") as stream:
        rows = list(csv.DictReader(stream))
    assert len(rows) == 180
    assert all(row["is_simulated"] == "True" and "SIMULASI" in row["label"] for row in rows)
    assert sum(row["source_changed"] == "True" for row in rows) == 12
    summary = json.loads((out / "metrics.json").read_text(encoding="utf-8"))
    assert summary["test"]["cases"] == 45
    assert set(summary["test"]["support"].values()) == {15}
    assert sum(map(sum, summary["test"]["confusion"])) == 45
    assert 0 <= summary["test"]["coverage"] <= 1
    assert "SIMULASI" in report.read_text(encoding="utf-8")
    assert generate() == generate()
    assert summary["test"] == evaluate(generate())["test"]


def test_missing_class_and_overlap_fail():
    rows = generate()
    for bad in ([], [r for r in rows if r["expected_label"] != "review"], rows + [rows[0] | {
        "split": "test" if rows[0]["split"] == "dev" else "dev"
    }]):
        with pytest.raises(ValueError):
            evaluate(bad)
