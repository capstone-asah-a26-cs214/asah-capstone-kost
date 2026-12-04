"""Knowledge-base chunks for chatbot retrieval (spec chatbot-rag R1). Offline."""

from __future__ import annotations

from app.schemas.chat import ChatFaqFact, ChatKostProfile, ChatRoomFact
from app.services.knowledge_base import build_chunks, faq_source_id, knowledge_base_hash


def room(code: str, **overrides: object) -> ChatRoomFact:
    data: dict[str, object] = {
        "code": code,
        "name": None,
        "room_type": "Standar",
        "monthly_price": 1_234_000,
        "facilities": ["Kasur", "Lemari"],
        "house_location": "back",
        "has_ac": False,
        "status": "available",
        "status_updated_at": "2026-12-01T03:00:00Z",
        "is_status_simulated": False,
    }
    data.update(overrides)
    return ChatRoomFact(**data)  # type: ignore[arg-type]


def faq() -> list[ChatFaqFact]:
    return [
        ChatFaqFact(topic="hewan", question="Boleh membawa hewan?", answer="Contoh: boleh, kecuali anjing."),
        ChatFaqFact(topic="tamu", question="Tamu boleh menginap?", answer="Contoh: tamu wajib lapor."),
    ]


def profile() -> ChatKostProfile:
    return ChatKostProfile(
        gender="campur",
        shared_facilities=["Parkir motor", "Dapur"],
        nearest_campus="Kampus Contoh",
        distance_km=1.5,
    )


def test_one_chunk_per_room_faq_and_profile_field_plus_room_summaries() -> None:
    chunks = build_chunks([room("SIM-A1", has_ac=True), room("SIM-B2")], faq(), profile())
    assert [chunk.key for chunk in chunks] == [
        "room:SIM-A1",
        "room:SIM-B2",
        "faq:faq-01",
        "faq:faq-02",
        "profile:gender",
        "profile:shared-parkir-motor",
        "profile:shared-dapur",
        "profile:nearest_campus",
        "room_summary:ac",
        "room_summary:availability",
        "room_summary:price",
        # chatbot-conversation R22.4 (contract 0.18): the size summary.
        "room_summary:size",
        "room_summary:facility-kasur",
        "room_summary:facility-lemari",
        # chatbot-rag R1.12 (owner's independent test): the recorded facility list.
        "room_summary:facilities",
    ]
    by_key = {chunk.key: chunk for chunk in chunks}
    assert by_key["room_summary:facilities"].room_codes == ()
    assert "Rp1.234.000" in by_key["room:SIM-A1"].text
    assert "ber-AC" in by_key["room:SIM-A1"].text
    assert by_key["room:SIM-A1"].room_codes == ("SIM-A1",)
    assert by_key["faq:faq-02"].text.endswith("Jawaban: Contoh: tamu wajib lapor.")
    assert by_key["faq:faq-01"].room_codes == ()
    assert "laki-laki dan perempuan" in by_key["profile:gender"].text
    assert "1,5 km" in by_key["profile:nearest_campus"].text
    assert by_key["room_summary:ac"].room_codes == ("SIM-A1", "SIM-B2")
    assert faq_source_id(0) == "faq-01"
    # chatbot-rag R1.8: one natural sentence per shared facility; an unknown label gets the generic one.
    # chatbot-conversation R19.3 (4 December 2026): "untuk semua penghuni".
    assert by_key["profile:shared-parkir-motor"].text == "Kost ini punya parkir motor untuk semua penghuni."
    assert by_key["profile:shared-dapur"].text == "Kost ini punya dapur untuk semua penghuni."


def test_room_facility_summaries_list_only_rooms_that_have_it() -> None:
    """chatbot-rag R1.9, R1.10, R1.13: "Kamar tersedia dengan ...", air conditioning skipped, never an absence."""
    chunks = build_chunks(
        [
            room("SIM-A1", has_ac=True, facilities=["Kasur", "AC", "Kamar mandi dalam", "Wi-Fi"]),
            room("SIM-B2", facilities=["Kasur", "Kipas angin"]),
            room("SIM-C3", facilities=[]),
        ],
        [],
        None,
    )
    by_key = {chunk.key: chunk for chunk in chunks}
    assert by_key["room_summary:facility-kamar-mandi-dalam"].text == "Kamar tersedia dengan kamar mandi dalam: SIM-A1."
    assert by_key["room_summary:facility-kamar-mandi-dalam"].room_codes == ("SIM-A1",)
    assert by_key["room_summary:facility-kasur"].text == "Kamar tersedia dengan kasur: SIM-A1, SIM-B2."
    assert by_key["room_summary:facility-wi-fi"].text == "Kamar tersedia dengan Wi-Fi: SIM-A1."
    assert "room_summary:facility-ac" not in by_key
    for chunk in chunks:
        if chunk.source_id.startswith("facility-") or chunk.source_id.startswith("shared-"):
            assert "tidak ada" not in chunk.text.casefold()
            assert "tanpa" not in chunk.text.casefold()


def test_every_known_shared_facility_has_a_natural_sentence_and_its_own_chunk() -> None:
    from app.services.knowledge_base import SHARED_FACILITY_SENTENCES, slug

    labels = [
        "Parkir mobil",
        "Ruang jemur",
        "Dispenser bersama",
        "Dekat minimarket / warung",
        "Ruang tamu bersama",
        "TV bersama",
        "Ruang cuci",
        "Parkir motor",
        "Wi-Fi bersama",
        "CCTV",
        "Kunci gerbang untuk penghuni",
    ]  # web/lib/schemas/kost-profile.ts KOST_PROFILE_FACILITY_OPTIONS
    assert set(SHARED_FACILITY_SENTENCES) == {label.casefold() for label in labels}
    chunks = build_chunks([], [], ChatKostProfile(gender="putra", shared_facilities=labels))
    shared = [chunk for chunk in chunks if chunk.source_id.startswith("shared-")]
    assert len(shared) == len(labels)
    assert [chunk.source_id for chunk in shared] == [f"shared-{slug(label)}" for label in labels]
    assert slug("Dekat minimarket / warung") == "dekat-minimarket-warung"
    assert slug("Wi-Fi bersama") == "wi-fi-bersama"
    for chunk in shared:
        assert chunk.text.endswith(".") and "tidak" not in chunk.text


def test_simulated_or_unconfirmed_status_is_never_called_available() -> None:
    chunks = build_chunks(
        [room("SIM-A1", is_status_simulated=True), room("SIM-B2", status="unconfirmed"), room("SIM-C3")],
        [],
        None,
    )
    by_key = {chunk.key: chunk for chunk in chunks}
    assert "Status: belum terkonfirmasi." in by_key["room:SIM-A1"].text
    assert "Status: belum terkonfirmasi." in by_key["room:SIM-B2"].text
    availability = by_key["room_summary:availability"].text
    assert "Tersedia: SIM-C3." in availability
    # chatbot-rag R1.13 (4 December 2026): rooms that are not available are counted, never named.
    assert "Belum terkonfirmasi: 2 kamar." in availability
    assert "SIM-A1" not in availability and "SIM-B2" not in availability


def test_missing_price_and_empty_inputs() -> None:
    chunks = build_chunks([room("SIM-A1", monthly_price=None)], [], None)
    by_key = {chunk.key: chunk for chunk in chunks}
    assert "Harga sewa belum tercatat." in by_key["room:SIM-A1"].text
    assert "room_summary:price" not in by_key
    assert build_chunks([], [], None) == []
    only_profile = build_chunks([], [], ChatKostProfile(gender="putra"))
    assert [chunk.key for chunk in only_profile] == ["profile:gender"]


def test_profile_without_distance_names_the_campus_only() -> None:
    chunks = build_chunks([], [], ChatKostProfile(gender="putri", nearest_campus="Kampus Contoh"))
    assert chunks[-1].text == "Kampus terdekat dari kost: Kampus Contoh."


def test_hash_changes_with_content_and_not_with_equal_rebuilds() -> None:
    first = build_chunks([room("SIM-A1")], faq(), profile())
    again = build_chunks([room("SIM-A1")], faq(), profile())
    changed = build_chunks([room("SIM-A1", monthly_price=1_235_000)], faq(), profile())
    assert knowledge_base_hash(first) == knowledge_base_hash(again)
    assert knowledge_base_hash(first) != knowledge_base_hash(changed)
