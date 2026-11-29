"""Tests for pipelines.chatbot_dataset (spec 8)."""

from __future__ import annotations

import csv
import hashlib
import io
import json
from pathlib import Path
import re

from pipelines.chatbot_dataset.__main__ import main as cli_main
from pipelines.chatbot_dataset.privacy import scan_row_privacy, scan_text_privacy
from pipelines.chatbot_dataset.review import (
    DEFAULT_REVIEW_DIR,
    apply_review_files,
    compute_group_hash,
    export_review_files,
    parse_review_file,
)
from pipelines.chatbot_dataset.schema import (
    CSV_COLUMNS,
    INTENTS,
    INTENT_ANSWERABLE,
    PRIORITY_ORDER_Q1,
    SIMULATED_SOURCE_TYPES,
    QuestionRow,
    normalize_text,
)
from pipelines.chatbot_dataset.split import (
    DEFAULT_OUT_DIR,
    DEFAULT_SEED,
    DEFAULT_TEST_RATIO,
    MIN_TEST_GROUPS_PER_INTENT,
    MIN_TEST_ROWS_PER_INTENT,
    render_split_bytes,
    stratified_group_split,
    write_split_outputs,
)
from pipelines.chatbot_dataset.validate import (
    DEFAULT_CLEAN_PATH,
    DEFAULT_SIMULATED_PATH,
    REPO_ROOT,
    load_sources,
    read_csv_source,
    validate_dataset,
)


def _write_csv(path: Path, rows: list[list[str]], *, header: list[str] | None = None, newline: str = "\n", bom: bool = False) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator=newline)
    writer.writerow(list(CSV_COLUMNS) if header is None else header)
    writer.writerows(rows)
    data = buf.getvalue().encode("utf-8")
    if bom:
        data = b"\xef\xbb\xbf" + data
    path.write_bytes(data)
    return path


def _make_valid_rows(
    *,
    per_intent: int = 30,
    groups_per_intent: int = 10,
    source_type: str = "team_authored",
    id_prefix: str = "Q",
    review_status: str = "pending",
    reviewed_by: str = "",
) -> list[QuestionRow]:
    rows: list[QuestionRow] = []
    counter = 1
    for intent in INTENTS:
        answerable = INTENT_ANSWERABLE[intent]
        intent_tag = intent.upper()
        for idx in range(per_intent):
            group_idx = (idx % groups_per_intent) + 1
            rows.append(
                QuestionRow(
                    id=f"{id_prefix}{counter:03d}",
                    text=f"Pertanyaan contoh {intent} variasi ke {counter} untuk uji?",
                    intent=intent,
                    paraphrase_group=f"PG_{intent_tag}_{group_idx:02d}",
                    answerable=answerable,
                    source_type=source_type,
                    review_status=review_status,
                    reviewed_by=reviewed_by,
                    source_file="synthetic.csv",
                    line_number=counter + 1,
                    expected_source_type=source_type,
                )
            )
            counter += 1
    return rows


# --- Schema & normalization tests (Task 2) ---


def test_schema_defines_exact_seven_intents_and_excludes_unknown() -> None:
    assert INTENTS == (
        "price",
        "facilities",
        "availability",
        "location_and_contact",
        "ambiguous_or_general",
        "house_rules",
        "out_of_scope",
    )
    assert "unknown" not in INTENTS
    assert set(INTENT_ANSWERABLE.keys()) == set(INTENTS)
    assert INTENT_ANSWERABLE["house_rules"] == "no"
    assert INTENT_ANSWERABLE["ambiguous_or_general"] == "clarify"
    assert INTENT_ANSWERABLE["price"] == "yes"
    assert set(PRIORITY_ORDER_Q1) == set(INTENTS)
    assert len(CSV_COLUMNS) == 8


def test_normalize_text_handles_nfc_casefold_whitespace_and_edge_punctuation() -> None:
    assert normalize_text("  Harga  Kamar   AC?! ") == "harga kamar ac"
    assert normalize_text("(Cafe\u0301\t\tBARU...)") == normalize_text("caf\u00e9 baru")
    assert normalize_text("'[Halo, kak?]'") == "halo, kak"


def test_text_length_uses_unicode_code_points_including_emoji() -> None:
    rows = _make_valid_rows()
    # Exactly 500 emoji code points passes.
    emoji_500 = "\U0001f600" * 500
    rows[0] = QuestionRow(
        **{**rows[0].__dict__, "text": emoji_500},
    )
    assert validate_dataset(rows) == []

    # 501 emoji code points fails text_too_long.
    rows[0] = QuestionRow(
        **{**rows[0].__dict__, "text": "\U0001f600" * 501},
    )
    codes = [issue.code for issue in validate_dataset(rows)]
    assert "text_too_long" in codes


# --- Validation failure cases (Task 2) ---


def test_read_csv_source_rejects_missing_bom_crlf_empty_and_bad_headers(tmp_path: Path) -> None:
    missing_rows, missing_issues = read_csv_source(tmp_path / "nope.csv", "team_authored")
    assert missing_rows == []
    assert [i.code for i in missing_issues] == ["missing_file"]

    bom_path = _write_csv(tmp_path / "bom.csv", [], bom=True)
    _, bom_issues = read_csv_source(bom_path, "team_authored")
    assert "utf8_bom" in [i.code for i in bom_issues]

    crlf_path = _write_csv(tmp_path / "crlf.csv", [], newline="\r\n")
    _, crlf_issues = read_csv_source(crlf_path, "team_authored")
    assert "crlf_line_ending" in [i.code for i in crlf_issues]

    empty_path = tmp_path / "empty.csv"
    empty_path.write_bytes(b"")
    _, empty_issues = read_csv_source(empty_path, "team_authored")
    assert [i.code for i in empty_issues] == ["empty_file"]

    missing_col = _write_csv(tmp_path / "missing_col.csv", [], header=list(CSV_COLUMNS[:-1]))
    _, mc_issues = read_csv_source(missing_col, "team_authored")
    assert [i.code for i in mc_issues] == ["invalid_header"]
    assert "reviewed_by" in mc_issues[0].message

    extra_col = _write_csv(tmp_path / "extra_col.csv", [], header=[*CSV_COLUMNS, "extra"])
    _, ec_issues = read_csv_source(extra_col, "team_authored")
    assert [i.code for i in ec_issues] == ["invalid_header"]
    assert "extra" in ec_issues[0].message

    bad_row = _write_csv(tmp_path / "bad_row.csv", [["Q001", "Halo?"]])
    _, br_issues = read_csv_source(bad_row, "team_authored")
    assert [i.code for i in br_issues] == ["wrong_column_count"]


def test_validate_dataset_catches_row_level_and_group_and_threshold_errors() -> None:
    rows = _make_valid_rows()
    assert validate_dataset(rows) == []

    # Duplicate id
    dup_id_rows = list(rows)
    dup_id_rows[1] = QuestionRow(**{**dup_id_rows[1].__dict__, "id": dup_id_rows[0].id})
    assert "duplicate_id" in [i.code for i in validate_dataset(dup_id_rows)]

    # Empty text & outer whitespace & newline
    bad_text_rows = list(rows)
    bad_text_rows[0] = QuestionRow(**{**bad_text_rows[0].__dict__, "text": ""})
    bad_text_rows[1] = QuestionRow(**{**bad_text_rows[1].__dict__, "text": " spasi tepi "})
    bad_text_rows[2] = QuestionRow(**{**bad_text_rows[2].__dict__, "text": "baris satu\nbaris dua"})
    bad_text_codes = {i.code for i in validate_dataset(bad_text_rows)}
    assert {"text_empty", "text_outer_whitespace", "text_newline"} <= bad_text_codes

    # Duplicate normalized text across categories
    dup_text_rows = list(rows)
    dup_text_rows[35] = QuestionRow(
        **{**dup_text_rows[35].__dict__, "text": dup_text_rows[0].text.upper() + "!!"}
    )
    assert "duplicate_text" in [i.code for i in validate_dataset(dup_text_rows)]

    # Forbidden 'unknown' intent & invalid intent
    unknown_rows = list(rows)
    unknown_rows[0] = QuestionRow(**{**unknown_rows[0].__dict__, "intent": "unknown"})
    unknown_rows[1] = QuestionRow(**{**unknown_rows[1].__dict__, "intent": "unavailable_info"})
    intent_codes = {i.code for i in validate_dataset(unknown_rows)}
    assert {"forbidden_unknown_intent", "invalid_intent"} <= intent_codes

    # Group mixed intent (CP4)
    mixed_group = list(rows)
    mixed_group[0] = QuestionRow(
        **{
            **mixed_group[0].__dict__,
            "intent": "facilities",
            "answerable": "yes",
        }
    )
    mixed_issues = validate_dataset(mixed_group)
    assert any(i.code == "group_mixed_intent" and "PG_PRICE_01" in i.message for i in mixed_issues)

    # Answerable mismatch
    bad_ans = list(rows)
    bad_ans[0] = QuestionRow(**{**bad_ans[0].__dict__, "answerable": "no"})
    assert "answerable_mismatch" in [i.code for i in validate_dataset(bad_ans)]

    # Source type vs folder mismatch (CP6)
    bad_src = list(rows)
    bad_src[0] = QuestionRow(**{**bad_src[0].__dict__, "source_type": "real_anonymized"})
    assert "source_type_folder_mismatch" in [i.code for i in validate_dataset(bad_src)]

    # review_status / reviewed_by alignment (Q3)
    bad_rev = list(rows)
    bad_rev[0] = QuestionRow(**{**bad_rev[0].__dict__, "review_status": "pending", "reviewed_by": "Adis"})
    bad_rev[1] = QuestionRow(**{**bad_rev[1].__dict__, "review_status": "reviewed", "reviewed_by": ""})
    bad_rev[2] = QuestionRow(**{**bad_rev[2].__dict__, "review_status": "approved", "reviewed_by": "Adis"})
    rev_codes = {i.code for i in validate_dataset(bad_rev)}
    assert {"pending_has_reviewer", "reviewed_missing_reviewer", "invalid_review_status"} <= rev_codes

    # Below minimum examples (<30) and groups (<10)
    small_rows = _make_valid_rows(per_intent=20, groups_per_intent=8)
    small_codes = {i.code for i in validate_dataset(small_rows)}
    assert {"below_min_examples", "below_min_groups"} <= small_codes

    # Imbalance ratio > 1.5:1 (46 vs 30 = 1.53:1)
    imbalanced = list(rows)
    for extra in range(16):
        num = 500 + extra
        imbalanced.append(
            QuestionRow(
                id=f"Q{num:03d}",
                text=f"Tambahan pertanyaan harga nomor {num} untuk uji rasio?",
                intent="price",
                paraphrase_group="PG_PRICE_01",
                answerable="yes",
                source_type="team_authored",
                review_status="pending",
                reviewed_by="",
                source_file="synthetic.csv",
                line_number=num,
                expected_source_type="team_authored",
            )
        )
    assert "category_imbalance" in [i.code for i in validate_dataset(imbalanced)]


def test_load_sources_merges_simulated_and_clean_and_rejects_cross_file_duplicates(
    tmp_path: Path,
) -> None:
    sim_rows = _make_valid_rows(per_intent=30, groups_per_intent=10, source_type="team_authored", id_prefix="Q")
    clean_rows = [
        QuestionRow(
            id="R001",
            text="Permisi, kamar AC yang kosong bulan ini ada berapa?",
            intent="availability",
            paraphrase_group="PG_AVAILABILITY_REAL_01",
            answerable="yes",
            source_type="real_anonymized",
            review_status="reviewed",
            reviewed_by="Adis",
        )
    ]
    sim_path = _write_csv(
        tmp_path / "simulated" / "questions.csv",
        [r.to_csv_values() for r in sim_rows],
    )
    clean_path = _write_csv(
        tmp_path / "clean" / "questions.csv",
        [r.to_csv_values() for r in clean_rows],
    )

    loaded, pre_issues = load_sources(sim_path=sim_path, clean_path=clean_path)
    assert pre_issues == []
    assert len(loaded) == len(sim_rows) + 1
    assert validate_dataset(loaded, pre_issues=pre_issues) == []

    # Works when clean file does not exist.
    loaded_sim_only, sim_only_issues = load_sources(sim_path=sim_path, clean_path=tmp_path / "clean" / "absent.csv")
    assert sim_only_issues == []
    assert len(loaded_sim_only) == len(sim_rows)

    # Cross-file duplicate normalized text is rejected.
    dup_clean = _write_csv(
        tmp_path / "clean" / "dup.csv",
        [
            [
                "R002",
                sim_rows[0].text.lower(),
                "price",
                "PG_PRICE_REAL_01",
                "yes",
                "real_anonymized",
                "pending",
                "",
            ]
        ],
    )
    dup_loaded, dup_pre = load_sources(sim_path=sim_path, clean_path=dup_clean)
    assert "duplicate_text" in [i.code for i in validate_dataset(dup_loaded, pre_issues=dup_pre)]

    # Wrong source_type in clean folder is rejected (CP6).
    wrong_clean = _write_csv(
        tmp_path / "clean" / "wrong.csv",
        [
            [
                "R003",
                "Pertanyaan nyata unik yang salah source type?",
                "price",
                "PG_PRICE_REAL_02",
                "yes",
                "team_authored",
                "pending",
                "",
            ]
        ],
    )
    wrong_loaded, wrong_pre = load_sources(sim_path=sim_path, clean_path=wrong_clean)
    assert "source_type_folder_mismatch" in [
        i.code for i in validate_dataset(wrong_loaded, pre_issues=wrong_pre)
    ]


def test_cli_validate_exit_codes_and_messages(tmp_path: Path, capsys: object) -> None:
    sim_rows = _make_valid_rows()
    valid_path = _write_csv(tmp_path / "ok.csv", [r.to_csv_values() for r in sim_rows])
    code_ok = cli_main(["validate", "--simulated", str(valid_path), "--no-clean"])
    assert code_ok == 0

    bad_path = _write_csv(tmp_path / "bad.csv", [sim_rows[0].to_csv_values()])
    code_bad = cli_main(["validate", "--simulated", str(bad_path), "--no-clean"])
    assert code_bad == 1
    captured = capsys.readouterr()  # type: ignore[attr-defined]
    assert "Validasi gagal" in captured.err


# --- Privacy & banned-content scanner tests (Task 3 / Q8 / CP7) ---


def test_privacy_scanner_detects_all_prohibited_patterns_without_echoing_sensitive_text() -> None:
    excluded = "mami" + "kost"
    wa_api = "api." + "whatsapp.com/send?phone=62812"
    cases = [
        ("Hubungi saya di 081234567890 ya kak", "privacy_phone", "081234567890"),
        ("WA saya +62 812-3456-7890 dong", "privacy_phone", "812-3456-7890"),
        ("Nomor 6281234567890 aktif?", "privacy_phone", "6281234567890"),
        ("Transfer ke rekening 1234-5678-9012 bisa?", "privacy_long_digits", "1234-5678-9012"),
        ("Ini NIK saya 3578012345670001", "privacy_long_digits", "3578012345670001"),
        ("Kirim detail ke calon.penghuni@example.com", "privacy_email", "calon.penghuni@example.com"),
        ("Chat lewat https://wa.me/6281234567890 ya", "privacy_social_link", "wa.me/"),
        (f"Atau buka https://{wa_api} sekarang", "privacy_social_link", wa_api),
        ("DM ke instagram.com/akunpribadi kak", "privacy_social_link", "akunpribadi"),
        ("Ada kamar harga 600rb sebulan?", "forbidden_price_600k", "600rb"),
        ("Apakah tarif Rp600.000 sudah termasuk kasur?", "forbidden_price_600k", "600.000"),
        ("Tarif Rp.600.000 per bulan untuk kamar apa kak?", "forbidden_price_600k", "600.000"),
        ("Ada kamar Rp600rb di lantai bawah?", "forbidden_price_600k", "600rb"),
        ("Kamar 600 ribu per bulan masih kosong?", "forbidden_price_600k", "600 ribu"),
        ("Ada yang 600k nggak kak?", "forbidden_price_600k", "600k"),
        ("Kisaran 600an per bulan ada gak kak?", "forbidden_price_600k", "600an"),
        ("Kamar harga 600ribuan masih tersedia?", "forbidden_price_600k", "600ribuan"),
        ("Ada kamar yang sewanya enam ratus sebulan?", "forbidden_price_600k", "enam ratus"),
        ("Apakah harga enam ratus ribu masih ada?", "forbidden_price_600k", "enam ratus ribu"),
        ("Sewa enam ratus rb dapat fasilitas apa aja?", "forbidden_price_600k", "enam ratus rb"),
        ("Kamar harga enam ratusan masih kosong kak?", "forbidden_price_600k", "enam ratusan"),
        (f"Lihat iklan kost ini di {excluded} kemarin", "forbidden_excluded_platform", excluded),
    ]

    for text, expected_code, secret_snippet in cases:
        findings = scan_text_privacy(text)
        codes = [code for code, _ in findings]
        assert expected_code in codes, f"Expected {expected_code} for {text!r}, got {codes}"
        for _, message in findings:
            assert secret_snippet.lower() not in message.lower()


def test_privacy_scanner_allows_legitimate_questions_without_false_positives() -> None:
    allowed_texts = [
        "Kamar 750 ribu masih ada?",
        "Ada kamar harga 750rb per bulan?",
        "Tarif Rp750rb sudah termasuk Wi-Fi?",
        "Kamar yang 900rb masih kosong kak?",
        "Sewa 1 juta sebulan dapat AC gak?",
        "Harga 1.500.000 itu tipe kamar apa?",
        "Harga 1.200.000 sudah termasuk Wi-Fi?",
        "Bisa bayar DP lewat transfer ke rekening kost?",
        "Ada kamar sewa 1.600.000 dengan AC?",
        "Kamar 850rb di rumah belakang masih kosong kak?",
        "Kalau bayar bulanan lewat transfer bank apa bisa?",
    ]
    for text in allowed_texts:
        assert scan_text_privacy(text) == [], f"Unexpected finding for {text!r}"


def test_validate_dataset_integrates_privacy_checks_for_text_and_reviewer() -> None:
    rows = _make_valid_rows()
    rows[0] = QuestionRow(**{**rows[0].__dict__, "text": "Kirim info ke 081234567890 ya kak"})
    rows[1] = QuestionRow(
        **{
            **rows[1].__dict__,
            "review_status": "reviewed",
            "reviewed_by": "adis@example.com",
        }
    )
    rows[2] = QuestionRow(
        **{
            **rows[2].__dict__,
            "review_status": "reviewed",
            "reviewed_by": "User 123456",
        }
    )

    issues = validate_dataset(rows)
    codes = {i.code for i in issues}
    assert {"privacy_phone", "privacy_reviewer_email", "privacy_reviewer_digits"} <= codes
    for issue in issues:
        if issue.code == "privacy_phone":
            assert "081234567890" not in issue.format_line()
    assert scan_row_privacy(
        QuestionRow(**{**rows[3].__dict__, "review_status": "reviewed", "reviewed_by": "Adis"})
    ) == []


# --- Real repo dataset & contract tests (Task 4) ---


def test_repo_questions_csv_passes_full_validation_and_has_valid_review_metadata() -> None:
    rows, pre_issues = load_sources(sim_path=DEFAULT_SIMULATED_PATH, clean_path=DEFAULT_CLEAN_PATH)
    assert pre_issues == []
    issues = validate_dataset(rows, pre_issues=pre_issues)
    assert issues == [], "\n".join(i.format_line() for i in issues)
    assert len(rows) >= 210
    assert {row.intent for row in rows} == set(INTENTS)


def test_repo_questions_csv_starts_all_pending_before_owner_review() -> None:
    rows, pre_issues = load_sources(sim_path=DEFAULT_SIMULATED_PATH, clean_path=DEFAULT_CLEAN_PATH)
    assert pre_issues == []
    # Before task 8 (owner review), every AI-drafted row must stay pending unless
    # reviewed_by is genuinely populated by owner review-apply.
    for row in rows:
        if row.review_status == "pending":
            assert row.reviewed_by == ""
        else:
            assert row.review_status == "reviewed"
            assert row.reviewed_by != ""


def test_api_contract_4_3_lists_all_seven_intents() -> None:
    contract = (REPO_ROOT / "docs" / "api-contract.md").read_text(encoding="utf-8")
    section_start = contract.index("### 4.3 `POST /classify`")
    section_end = contract.index("### 4.4 `POST /chat`")
    section = contract[section_start:section_end]
    for intent in INTENTS:
        assert f"`{intent}`" in section, f"Intent {intent!r} missing from api-contract.md 4.3"
    assert "`unknown`" in section


# --- Owner review workflow tests (Task 5 / Q3, Q4, CP8) ---


def test_review_export_and_apply_happy_path_and_needs_revision(tmp_path: Path) -> None:
    rows = _make_valid_rows(per_intent=30, groups_per_intent=10)
    sim_path = _write_csv(tmp_path / "questions.csv", [r.to_csv_values() for r in rows])
    review_dir = tmp_path / "review"

    written = export_review_files(rows, review_dir=review_dir)
    assert len(written) == len(INTENTS)
    price_md = review_dir / "price.md"
    content = price_md.read_text(encoding="utf-8")
    assert "\r" not in content
    assert "- [ ] Sudah ditinjau" in content
    assert "- Label seharusnya:" in content
    assert "- Catatan:" in content

    # Check PG_PRICE_01 cleanly, add Label seharusnya on PG_PRICE_02 (unchecked),
    # add Catatan on PG_PRICE_03 (unchecked) and Catatan on PG_PRICE_04 (checked).
    blocks = content.split("## ")
    updated_blocks = [blocks[0]]
    for block in blocks[1:]:
        if block.startswith("PG_PRICE_01 "):
            block = block.replace("- [ ] Sudah ditinjau", "- [x] Sudah ditinjau", 1)
        elif block.startswith("PG_PRICE_02 "):
            block = block.replace("- Label seharusnya:", "- Label seharusnya: facilities", 1)
        elif block.startswith("PG_PRICE_03 "):
            block = block.replace("- Catatan:", "- Catatan: Perbaiki typo", 1)
        elif block.startswith("PG_PRICE_04 "):
            block = block.replace("- [ ] Sudah ditinjau", "- [x] Sudah ditinjau", 1)
            block = block.replace("- Catatan:", "- Catatan: Cek ulang kalimat", 1)
        updated_blocks.append(block)
    price_md.write_bytes("## ".join(updated_blocks).encode("utf-8"))

    res = apply_review_files(sim_path=sim_path, review_dir=review_dir, reviewer="Adis")
    assert res.ok is True
    assert res.reviewed_groups == ["PG_PRICE_01"]
    assert res.reviewed_rows == 3
    revision_ids = [item[0] for item in res.needs_revision]
    assert revision_ids == ["PG_PRICE_02", "PG_PRICE_03", "PG_PRICE_04"]

    reloaded, pre = read_csv_source(sim_path, expected_source_type="team_authored")
    assert pre == []
    assert validate_dataset(reloaded) == []
    for row in reloaded:
        if row.paraphrase_group == "PG_PRICE_01":
            assert row.review_status == "reviewed"
            assert row.reviewed_by == "Adis"
        else:
            assert row.review_status == "pending"
            assert row.reviewed_by == ""


def test_review_apply_rejects_conflict_and_hash_mismatch_without_modifying_csv(
    tmp_path: Path,
    capsys: object,
) -> None:
    rows = _make_valid_rows(per_intent=30, groups_per_intent=10)
    sim_path = _write_csv(tmp_path / "questions.csv", [r.to_csv_values() for r in rows])
    review_dir = tmp_path / "review"
    export_review_files(rows, review_dir=review_dir)

    price_md = review_dir / "price.md"
    orig_csv_bytes = sim_path.read_bytes()

    # (a) Conflict: checked [x] AND filled Label seharusnya -> exit 1, CSV untouched.
    conflict_text = price_md.read_text(encoding="utf-8")
    conflict_text = conflict_text.replace(
        "- [ ] Sudah ditinjau\n- Label seharusnya:",
        "- [x] Sudah ditinjau\n- Label seharusnya: facilities",
        1,
    )
    price_md.write_bytes(conflict_text.encode("utf-8"))
    rc_conflict = cli_main(
        ["review-apply", "--simulated", str(sim_path), "--review-dir", str(review_dir), "--reviewer", "Adis"]
    )
    assert rc_conflict == 1
    err_conflict = capsys.readouterr().err  # type: ignore[attr-defined]
    assert "Konflik" in err_conflict
    assert "PG_PRICE_01" in err_conflict
    assert sim_path.read_bytes() == orig_csv_bytes

    # (b) Hash mismatch: clean [x], then edit one word in questions.csv -> exit 1, CSV untouched.
    review_dir_b = tmp_path / "review_b"
    export_review_files(rows, review_dir=review_dir_b)
    price_md_b = review_dir_b / "price.md"
    checked_text = price_md_b.read_text(encoding="utf-8").replace(
        "- [ ] Sudah ditinjau",
        "- [x] Sudah ditinjau",
        1,
    )
    price_md_b.write_bytes(checked_text.encode("utf-8"))
    mutated_rows = list(rows)
    mutated_rows[0] = QuestionRow(**{**mutated_rows[0].__dict__, "text": mutated_rows[0].text + " revisi"})
    _write_csv(sim_path, [r.to_csv_values() for r in mutated_rows])
    mutated_csv_bytes = sim_path.read_bytes()

    rc_hash = cli_main(
        ["review-apply", "--simulated", str(sim_path), "--review-dir", str(review_dir_b), "--reviewer", "Adis"]
    )
    assert rc_hash == 1
    err_hash = capsys.readouterr().err  # type: ignore[attr-defined]
    assert "Hash tidak cocok" in err_hash
    assert "PG_PRICE_01" in err_hash
    assert sim_path.read_bytes() == mutated_csv_bytes

    # (c) Re-export resets changed group to [ ] while keeping unchanged [x] groups.
    checked_two = price_md_b.read_text(encoding="utf-8").replace(
        "- [ ] Sudah ditinjau",
        "- [x] Sudah ditinjau",
        1,
    )
    price_md_b.write_bytes(checked_two.encode("utf-8"))
    export_review_files(mutated_rows, review_dir=review_dir_b)
    parsed = parse_review_file(price_md_b)
    assert parsed["PG_PRICE_01"].checked is False
    assert parsed["PG_PRICE_02"].checked is True

    # (d) Invalid reviewer (email / digits) is rejected without touching CSV.
    res_bad_reviewer = apply_review_files(sim_path=sim_path, review_dir=review_dir_b, reviewer="adis@mail.com")
    assert res_bad_reviewer.ok is False


def test_repo_review_files_are_synced_with_questions_csv() -> None:
    rows, pre_issues = read_csv_source(DEFAULT_SIMULATED_PATH, expected_source_type=SIMULATED_SOURCE_TYPES)
    assert pre_issues == []
    grouped: dict[str, list[QuestionRow]] = {}
    for row in rows:
        grouped.setdefault(row.paraphrase_group, []).append(row)

    parsed_all = {}
    for intent in INTENTS:
        md_path = DEFAULT_REVIEW_DIR / f"{intent}.md"
        assert md_path.is_file(), f"Missing review file: {md_path}"
        assert b"\r" not in md_path.read_bytes()
        parsed_all.update(parse_review_file(md_path))

    assert set(parsed_all.keys()) == set(grouped.keys())
    for group_id, group_rows in grouped.items():
        entry = parsed_all[group_id]
        assert entry.group_hash == compute_group_hash(group_rows)
        if all(r.review_status == "pending" for r in group_rows):
            assert entry.checked is False


# --- Stratified group split tests (Task 6 / Q2, Q6, Q9, Q10, CP1-CP3, CP5) ---


def test_stratified_group_split_enforces_zero_leakage_determinism_and_small_group_swap(
    tmp_path: Path,
) -> None:
    # Build synthetic dataset with many size-2 groups and a few size-4 groups to
    # exercise the deterministic swap that guarantees >= 5 test rows per intent.
    rows: list[QuestionRow] = []
    counter = 1
    sizes = [2, 2, 2, 2, 2, 2, 4, 4, 5, 5]  # 10 groups, 30 rows per intent
    for intent in INTENTS:
        answerable = INTENT_ANSWERABLE[intent]
        tag = intent.upper()
        for g_idx, size in enumerate(sizes, start=1):
            for _ in range(size):
                rows.append(
                    QuestionRow(
                        id=f"Q{counter:03d}",
                        text=f"Kalimat uji split {intent} grup {g_idx} nomor {counter}?",
                        intent=intent,
                        paraphrase_group=f"PG_{tag}_{g_idx:02d}",
                        answerable=answerable,
                        source_type="team_authored",
                        review_status="pending",
                        reviewed_by="",
                        source_file="synthetic.csv",
                        line_number=counter + 1,
                        expected_source_type="team_authored",
                    )
                )
                counter += 1

    train, test = stratified_group_split(rows, seed=DEFAULT_SEED, test_ratio=DEFAULT_TEST_RATIO)
    assert len(train) + len(test) == len(rows)
    assert ({r.paraphrase_group for r in train} & {r.paraphrase_group for r in test}) == set()
    assert ({normalize_text(r.text) for r in train} & {normalize_text(r.text) for r in test}) == set()
    for intent in INTENTS:
        i_test = [r for r in test if r.intent == intent]
        assert len({r.paraphrase_group for r in i_test}) >= MIN_TEST_GROUPS_PER_INTENT
        assert len(i_test) >= MIN_TEST_ROWS_PER_INTENT

    # Byte-for-byte determinism across two independent runs (CP3).
    sim_path = _write_csv(tmp_path / "sim" / "questions.csv", [r.to_csv_values() for r in rows])
    out_a = tmp_path / "out_a"
    out_b = tmp_path / "out_b"
    summary_a, issues_a = write_split_outputs(sim_path=sim_path, clean_path=None, out_dir=out_a)
    summary_b, issues_b = write_split_outputs(sim_path=sim_path, clean_path=None, out_dir=out_b)
    assert issues_a == [] and issues_b == []
    assert summary_a == summary_b
    for name in ("train.csv", "test.csv", "split-summary.json"):
        hash_a = hashlib.sha256((out_a / name).read_bytes()).hexdigest()
        hash_b = hashlib.sha256((out_b / name).read_bytes()).hexdigest()
        assert hash_a == hash_b


def test_split_merges_simulated_and_clean_and_sets_finality_flags_and_protects_outputs_on_error(
    tmp_path: Path,
) -> None:
    # 1. Mixed simulated + clean dataset, all reviewed -> final_reviewed & ready_for_spec_10=True.
    sim_rows = _make_valid_rows(
        per_intent=30,
        groups_per_intent=10,
        source_type="team_authored",
        id_prefix="Q",
        review_status="reviewed",
        reviewed_by="Adis",
    )
    clean_rows = [
        QuestionRow(
            id="R001",
            text="Permisi, kamar AC yang kosong bulan ini ada berapa ya?",
            intent="availability",
            paraphrase_group="PG_AVAILABILITY_REAL_01",
            answerable="yes",
            source_type="real_anonymized",
            review_status="reviewed",
            reviewed_by="Adis",
        ),
        QuestionRow(
            id="R002",
            text="Kamar AC kosong bulan ini sisa berapa unit kak?",
            intent="availability",
            paraphrase_group="PG_AVAILABILITY_REAL_01",
            answerable="yes",
            source_type="real_anonymized",
            review_status="reviewed",
            reviewed_by="Adis",
        ),
    ]
    sim_path = _write_csv(tmp_path / "sim" / "questions.csv", [r.to_csv_values() for r in sim_rows])
    clean_path = _write_csv(tmp_path / "clean" / "questions.csv", [r.to_csv_values() for r in clean_rows])
    out_dir = tmp_path / "out"

    summary, issues = write_split_outputs(sim_path=sim_path, clean_path=clean_path, out_dir=out_dir)
    assert issues == [] and summary is not None
    assert summary["dataset_kind"] == "mixed"
    assert summary["by_source_type"] == {
        "team_authored": 210,
        "interview_informed": 0,
        "real_anonymized": 2,
    }
    assert summary["split_status"] == "final_reviewed"
    assert summary["ready_for_spec_10"] is True
    assert summary["review"]["fully_reviewed"] is True
    assert summary["review"]["pending_rows"] == 0
    assert summary["review"]["reviewers"] == {"Adis": 212}
    assert "pemilik repo" not in summary["review"]["note"]

    # Snapshot existing valid output bytes.
    before_bytes = {
        name: (out_dir / name).read_bytes()
        for name in ("train.csv", "test.csv", "split-summary.json")
    }

    # 2. Validation failure (R4.6) must NOT overwrite existing train/test/summary outputs.
    bad_sim_path = _write_csv(tmp_path / "sim" / "bad.csv", [sim_rows[0].to_csv_values()])
    rc = cli_main(
        ["split", "--simulated", str(bad_sim_path), "--no-clean", "--out-dir", str(out_dir)]
    )
    assert rc == 1
    for name, expected in before_bytes.items():
        assert (out_dir / name).read_bytes() == expected


def test_repo_split_files_have_zero_leakage_and_meet_thresholds() -> None:
    source_rows, pre = load_sources(sim_path=DEFAULT_SIMULATED_PATH, clean_path=DEFAULT_CLEAN_PATH)
    assert pre == []

    train_path = DEFAULT_OUT_DIR / "train.csv"
    test_path = DEFAULT_OUT_DIR / "test.csv"
    summary_path = DEFAULT_OUT_DIR / "split-summary.json"
    assert train_path.is_file() and test_path.is_file() and summary_path.is_file()

    train_rows, train_pre = read_csv_source(train_path, expected_source_type="")
    test_rows, test_pre = read_csv_source(test_path, expected_source_type="")
    assert train_pre == [] and test_pre == []

    # CP1: zero paraphrase_group overlap
    overlap_groups = {r.paraphrase_group for r in train_rows} & {r.paraphrase_group for r in test_rows}
    assert overlap_groups == set(), f"Kebocoran paraphrase_group: {sorted(overlap_groups)}"

    # CP2: zero normalized text overlap and exact row conservation
    overlap_texts = {normalize_text(r.text) for r in train_rows} & {normalize_text(r.text) for r in test_rows}
    assert overlap_texts == set(), f"Kebocoran teks ternormalisasi: {sorted(overlap_texts)}"
    assert len(train_rows) + len(test_rows) == len(source_rows)

    # CP5: every intent present in train & test with >= 2 groups and >= 5 rows in test
    for intent in INTENTS:
        i_test = [r for r in test_rows if r.intent == intent]
        i_train = [r for r in train_rows if r.intent == intent]
        assert len({r.paraphrase_group for r in i_test}) >= MIN_TEST_GROUPS_PER_INTENT
        assert len(i_test) >= MIN_TEST_ROWS_PER_INTENT
        assert len({r.paraphrase_group for r in i_train}) >= 2

    summary = json.loads(summary_path.read_text(encoding="utf-8"))
    if any(r.review_status == "pending" for r in source_rows):
        assert summary["split_status"] == "preliminary_unreviewed"
        assert summary["ready_for_spec_10"] is False
        assert summary["review"]["fully_reviewed"] is False
    else:
        assert summary["split_status"] == "final_reviewed"
        assert summary["ready_for_spec_10"] is True
        assert summary["review"]["fully_reviewed"] is True


def test_repo_split_files_match_fresh_seed_42_run_byte_for_byte() -> None:
    rows, pre = load_sources(sim_path=DEFAULT_SIMULATED_PATH, clean_path=DEFAULT_CLEAN_PATH)
    assert pre == []
    assert validate_dataset(rows, pre_issues=pre) == []

    clean_label = (
        "data/clean/chatbot-questions/questions.csv"
        if DEFAULT_CLEAN_PATH.exists()
        else None
    )
    expected_train, expected_test, expected_summary, _ = render_split_bytes(
        rows,
        seed=DEFAULT_SEED,
        test_ratio=DEFAULT_TEST_RATIO,
        sim_source_label="data/simulated/chatbot-questions/questions.csv",
        clean_source_label=clean_label,
    )

    assert (DEFAULT_OUT_DIR / "train.csv").read_bytes() == expected_train
    assert (DEFAULT_OUT_DIR / "test.csv").read_bytes() == expected_test
    assert (DEFAULT_OUT_DIR / "split-summary.json").read_bytes() == expected_summary


def test_interview_informed_source_type_folder_rules_summary_and_review_tag(
    tmp_path: Path,
) -> None:
    sim_rows = _make_valid_rows(per_intent=30, groups_per_intent=10, source_type="team_authored")
    sim_rows.append(
        QuestionRow(
            id="Q301",
            text="Apakah alat listrik berdaya besar kena biaya tambahan di kamar?",
            intent="house_rules",
            paraphrase_group="PG_HOUSE_RULES_10",
            answerable="no",
            source_type="interview_informed",
            review_status="pending",
            reviewed_by="",
        )
    )
    sim_path = _write_csv(tmp_path / "sim" / "questions.csv", [r.to_csv_values() for r in sim_rows])
    loaded, pre = load_sources(sim_path=sim_path, clean_path=None)
    assert pre == []
    assert validate_dataset(loaded, pre_issues=pre) == []

    out_dir = tmp_path / "out"
    summary, issues = write_split_outputs(sim_path=sim_path, clean_path=None, out_dir=out_dir)
    assert issues == [] and summary is not None
    assert summary["dataset_kind"] == "simulated_only"
    assert summary["by_source_type"] == {
        "team_authored": 210,
        "interview_informed": 1,
        "real_anonymized": 0,
    }

    review_dir = tmp_path / "review"
    export_review_files(loaded, review_dir=review_dir)
    rules_md = (review_dir / "house_rules.md").read_text(encoding="utf-8")
    assert "`Q301` [`interview_informed`]" in rules_md

    # interview_informed must be rejected in clean/ folder (CP6).
    bad_clean = _write_csv(
        tmp_path / "clean" / "questions.csv",
        [
            [
                "R101",
                "Pertanyaan wawancara yang salah ditaruh di folder clean?",
                "house_rules",
                "PG_RULES_BAD_01",
                "no",
                "interview_informed",
                "pending",
                "",
            ]
        ],
    )
    bad_loaded, bad_pre = load_sources(sim_path=sim_path, clean_path=bad_clean)
    assert "source_type_folder_mismatch" in [
        i.code for i in validate_dataset(bad_loaded, pre_issues=bad_pre)
    ]


# --- Closed-list interview-number guard (R2.7, R6.5, Q12) ---

_INTERVIEW_NUMBER_DIGIT_PATTERN = re.compile(
    r"(?i)(?<![\d.,A-Za-z])(?:rp\.?\s*)?(?:100|350|50|600)"
    r"(?:[.,]000)?(?:\s*(?:rb|ribu|k|watt|w)(?:an)?|an)?(?![\dA-Za-z])"
)
_INTERVIEW_NUMBER_WORD_PATTERN = re.compile(
    r"(?i)\b(?:"
    r"seratus(?:an)?"
    r"|tiga\s+ratus(?:\s+lima\s+puluh(?:an)?|an)?"
    r"|lima\s+puluh(?:an)?"
    r"|enam\s+ratus(?:an)?"
    r")(?:\s+(?:rb|ribu|k|watt|w)(?:an)?)?\b"
)


def _find_interview_number_matches(text: str) -> list[str]:
    matches = _INTERVIEW_NUMBER_DIGIT_PATTERN.findall(text)
    matches.extend(_INTERVIEW_NUMBER_WORD_PATTERN.findall(text))
    return matches


def test_interview_number_closed_list_guard_catches_positives_and_allows_negatives() -> None:
    must_catch = [
        "50rb",
        "50 ribu",
        "50an",
        "50ribuan",
        "Rp50.000",
        "rp50rb",
        "Rp.50.000",
        "Rp 350",
        "100w",
        "100 watt",
        "350watt",
        "600rb",
        "600.000",
        "seratus watt",
        "seratusan",
        "tiga ratusan",
        "tiga ratus lima puluh watt",
        "lima puluh ribu",
        "lima puluhan",
        "enam ratus ribu",
        "enam ratusan",
        "Kalau bawa setrika 350watt kena charge Rp50.000 per bulan ya kak?",
        "Listrik alat di atas seratus watt kena biaya lima puluhan ribu?",
    ]
    for sample in must_catch:
        assert _find_interview_number_matches(sample), (
            f"Pola Q12 gagal menangkap kasus positif wajib: {sample!r}"
        )

    must_allow = [
        "750rb",
        "900rb",
        "1 juta",
        "1.500.000",
        "Rp750rb",
        "750 ribu",
        "1.200.000",
        "1.600.000",
        "Kamar harga Rp750rb atau 900rb masih ada gak kak?",
        "Sewa 1 juta sampai 1.500.000 per bulan fasilitasnya apa saja?",
    ]
    for sample in must_allow:
        assert _find_interview_number_matches(sample) == [], (
            f"Pola Q12 memicu false positive pada kasus negatif: {sample!r}"
        )


def test_repo_all_rows_free_of_interview_numbers_and_interview_informed_present() -> None:
    rows, pre = load_sources(sim_path=DEFAULT_SIMULATED_PATH, clean_path=DEFAULT_CLEAN_PATH)
    assert pre == []
    interview_rows = [row for row in rows if row.source_type == "interview_informed"]
    assert len(interview_rows) >= 20

    # R6.5 / Q12: scan ALL dataset rows across every source_type.
    for row in rows:
        matches = _find_interview_number_matches(row.text)
        assert matches == [], (
            f"Angka wawancara terlarang (Q12) terdeteksi pada {row.id} "
            f"({row.source_type}): {matches!r}"
        )


def test_review_apply_preserves_previous_reviewer_and_split_reports_reviewers_counts(
    tmp_path: Path,
) -> None:
    rows = _make_valid_rows(per_intent=30, groups_per_intent=10)
    sim_path = _write_csv(tmp_path / "sim" / "questions.csv", [r.to_csv_values() for r in rows])
    review_dir = tmp_path / "review"
    out_dir = tmp_path / "out"

    export_review_files(rows, review_dir=review_dir)
    price_md = review_dir / "price.md"
    raw = price_md.read_text(encoding="utf-8")
    assert "- [ ] Sudah ditinjau" in raw
    assert "Sudah ditinjau pemilik repo" not in raw

    # First reviewer checks PG_PRICE_01 only.
    first_checked = raw.replace("- [ ] Sudah ditinjau", "- [x] Sudah ditinjau", 1)
    price_md.write_bytes(first_checked.encode("utf-8"))
    res1 = apply_review_files(sim_path=sim_path, review_dir=review_dir, reviewer="Gemini-Antigravity")
    assert res1.ok is True
    assert res1.reviewed_groups == ["PG_PRICE_01"]

    # Second reviewer checks PG_PRICE_02 while PG_PRICE_01 stays checked.
    second_checked = first_checked.replace("- [ ] Sudah ditinjau", "- [x] Sudah ditinjau", 1)
    price_md.write_bytes(second_checked.encode("utf-8"))
    res2 = apply_review_files(sim_path=sim_path, review_dir=review_dir, reviewer="Adis")
    assert res2.ok is True
    assert set(res2.reviewed_groups) == {"PG_PRICE_01", "PG_PRICE_02"}

    reloaded, pre = read_csv_source(sim_path, expected_source_type=SIMULATED_SOURCE_TYPES)
    assert pre == []
    for row in reloaded:
        if row.paraphrase_group == "PG_PRICE_01":
            assert row.review_status == "reviewed"
            assert row.reviewed_by == "Gemini-Antigravity"
        elif row.paraphrase_group == "PG_PRICE_02":
            assert row.review_status == "reviewed"
            assert row.reviewed_by == "Adis"
        else:
            assert row.review_status == "pending"
            assert row.reviewed_by == ""

    summary, issues = write_split_outputs(sim_path=sim_path, clean_path=None, out_dir=out_dir)
    assert issues == [] and summary is not None
    assert summary["split_status"] == "preliminary_unreviewed"
    assert summary["review"]["reviewers"] == {"Adis": 3, "Gemini-Antigravity": 3}
