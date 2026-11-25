"""Tests for pipelines.chatbot_dataset (spec 8)."""

from __future__ import annotations

import csv
import io
from pathlib import Path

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
    QuestionRow,
    normalize_text,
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
        ("Kamar 600 ribu per bulan masih kosong?", "forbidden_price_600k", "600 ribu"),
        ("Ada yang 600k nggak kak?", "forbidden_price_600k", "600k"),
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
    assert "- [ ] Sudah ditinjau pemilik repo" in content
    assert "- Label seharusnya:" in content
    assert "- Catatan:" in content

    # Check PG_PRICE_01 cleanly, add Label seharusnya on PG_PRICE_02 (unchecked),
    # add Catatan on PG_PRICE_03 (unchecked) and Catatan on PG_PRICE_04 (checked).
    blocks = content.split("## ")
    updated_blocks = [blocks[0]]
    for block in blocks[1:]:
        if block.startswith("PG_PRICE_01 "):
            block = block.replace("- [ ] Sudah ditinjau pemilik repo", "- [x] Sudah ditinjau pemilik repo", 1)
        elif block.startswith("PG_PRICE_02 "):
            block = block.replace("- Label seharusnya:", "- Label seharusnya: facilities", 1)
        elif block.startswith("PG_PRICE_03 "):
            block = block.replace("- Catatan:", "- Catatan: Perbaiki typo", 1)
        elif block.startswith("PG_PRICE_04 "):
            block = block.replace("- [ ] Sudah ditinjau pemilik repo", "- [x] Sudah ditinjau pemilik repo", 1)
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
        "- [ ] Sudah ditinjau pemilik repo\n- Label seharusnya:",
        "- [x] Sudah ditinjau pemilik repo\n- Label seharusnya: facilities",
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
        "- [ ] Sudah ditinjau pemilik repo",
        "- [x] Sudah ditinjau pemilik repo",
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
        "- [ ] Sudah ditinjau pemilik repo",
        "- [x] Sudah ditinjau pemilik repo",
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
    rows, pre_issues = read_csv_source(DEFAULT_SIMULATED_PATH, expected_source_type="team_authored")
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
