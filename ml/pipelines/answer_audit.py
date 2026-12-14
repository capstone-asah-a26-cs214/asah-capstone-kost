"""Seeded cases for the private, deterministic answer checker. No chat history is read."""

from __future__ import annotations

from collections import Counter
import json
from pathlib import Path
from random import Random

from sklearn.metrics import accuracy_score, confusion_matrix, precision_recall_fscore_support

from app.schemas.answer_audit import AuditItem
from app.services.answer_audit import check_answer
from pipelines.simulation import LABEL, MARK, ROOT, SEED, SIMULATED, write_results, write_rows

NAME = "chat-answer-grounding-audit"
LABELS = ("consistent", "review", "insufficient")
TOPICS = ("pets", "curfew", "price", "status", "facility")


def _room(code: str, **values) -> dict:
    return dict(kind="room", code=code, status="available", has_ac=False,
                facilities=["bed"], monthly_price=875_000) | values


def _scenario(topic: str, variant: int) -> tuple[dict, tuple[list[str], list[str], list[str]]]:
    """Three independent sets of claims per source. Labels do not use the matcher."""
    code = f"UJI-{topic[0].upper()}{variant + 1}"
    subject = f"Kamar {code}"
    if topic == "pets":
        policy, animal, positive = [
            ("Hewan peliharaan boleh dibawa kecuali anjing.", "Anjing", False),
            ("Dilarang membawa hewan selain kucing.", "Kucing", True),
            ("Kucing tidak diperbolehkan.", "Kucing", False),
            ("Anjing boleh dibawa.", "Anjing", True),
        ][variant]
        yes = [f"{animal} boleh dibawa.", f"Boleh membawa {animal.lower()}.", f"{animal} diizinkan."]
        no = [f"{animal} dilarang.", f"Tidak boleh membawa {animal.lower()}.", f"{animal} tidak diizinkan."]
        unclear = [f"{animal} mungkin diizinkan.", f"Boleh membawa {animal.lower()}?", f"{animal} perlu ditanyakan."]
        if variant >= 2:
            yes = [f"Di sini {animal.lower()} diizinkan.", f"{animal} boleh ikut tinggal.", f"Boleh memelihara {animal.lower()}."]
            no = [f"Dilarang memelihara {animal.lower()}.", f"{animal} tidak boleh ikut.", f"{animal} tidak diperbolehkan."]
            unclear = [f"Kalau membawa {animal.lower()} boleh.", f"Apakah {animal.lower()} diizinkan?", f"Tanyakan soal {animal.lower()}."]
        return (dict(kind="faq", topic="hewan", text=policy),
                (yes, no, unclear) if positive else (no, yes, unclear))
    if topic == "curfew":
        clock = f"{19 + variant}:30"
        wrong = f"{19 + variant}:15"
        timed = [f"Jam malam pukul {clock}.", f"Ada jam malam jam {clock}.", f"Jam malam berlaku {clock}."]
        different = [f"Jam malam pukul {wrong}.", f"Ada jam malam jam {wrong}.", f"Jam malam berlaku {wrong}."]
        unclear = [f"Jam malam mungkin {clock}.", f"Ada jam malam jam {clock}?", f"Tanyakan jam malam {clock}."]
        if variant == 0:
            return (dict(kind="faq", topic="jam_malam", text="Tidak ada jam malam."),
                    (["Tidak ada jam malam.", "Tanpa jam malam.", "Jam malam tidak berlaku."], timed, unclear))
        return dict(kind="faq", topic="jam_malam", text=f"Jam malam pukul {clock}."), (timed, different, unclear)
    if topic == "price":
        price = 825_000 + variant * 75_000

        def quotes(amount: int) -> list[str]:
            formatted = f"{amount:,}".replace(",", ".")
            return [f"{subject} Rp{formatted} per bulan.", f"Sewa bulanan {subject} Rp{amount}.",
                    f"{subject} seharga Rp {formatted}/bulan."]

        return _room(code, monthly_price=price), (quotes(price), quotes(price + 25_000), quotes(price - 15_000))
    if topic == "status":
        status = ("available", "occupied", "unconfirmed", "available")[variant]
        labels = {
            "available": ["masih kosong", "tersedia", "sudah kosong"],
            "occupied": ["sudah terisi", "dihuni", "tersewa"],
            "unconfirmed": ["belum terkonfirmasi", "belum dikonfirmasi", "statusnya belum dikonfirmasi"],
        }
        other = "available" if status == "occupied" else "occupied"
        return _room(code, status=status), (
            [f"{subject} {text}." for text in labels[status]],
            [f"{subject} {text}." for text in labels[other]],
            [f"{subject} segera tersedia.", f"{subject} akan kosong.", f"{subject} mungkin terisi."],
        )
    key, feature = [("bed", "kasur"), ("private_bathroom", "toilet dalam"),
                    ("hot_water", "air panas"), ("ac", "AC")][variant]
    room = _room(code, facilities=[] if key == "ac" else [key], has_ac=key == "ac")
    return room, (
        [f"{subject} {verb} {feature}." for verb in ("memiliki", "dilengkapi", "punya")],
        [f"{subject} {verb} {feature}." for verb in ("tanpa", "tidak memiliki", "tidak ada")],
        [f"{subject} {verb} TV." for verb in ("memiliki", "tanpa", "punya")],
    )


def generate() -> list[dict]:
    rng = Random(SEED)
    rows = []
    for topic in TOPICS:
        test_variant = rng.randrange(4)
        for variant in range(4):
            source, claims = _scenario(topic, variant)
            for label, examples in zip(LABELS, claims, strict=True):
                changed = topic == "price" and label == "insufficient"
                for answer in examples:
                    rows.append({
                        **MARK, "case_id": f"A-{len(rows) + 1:03}", "topic": topic,
                        "source_fact": json.dumps(source, sort_keys=True, ensure_ascii=False),
                        "source_changed": changed, "answer": answer, "expected_label": label,
                        "paraphrase_group": f"{topic}-{variant}-{label}",
                        "split": "test" if variant == test_variant else "dev",
                    })
    return rows


def evaluate(rows: list[dict]) -> dict:
    splits = {part: [r for r in rows if r["split"] == part] for part in ("dev", "test")}
    if not rows or sum(map(len, splits.values())) != len(rows) or any(
        r.get("is_simulated") is not True or r.get("label") != LABEL for r in rows
    ):
        raise ValueError("Data simulasi tidak lengkap.")
    for key in ("paraphrase_group", "answer"):
        if {r[key] for r in splits["dev"]} & {r[key] for r in splits["test"]}:
            raise ValueError("Ada tumpang tindih lintas bagian.")
    scores = {}
    for part, cases in splits.items():
        y = [r["expected_label"] for r in cases]
        if set(y) != set(LABELS):
            raise ValueError("Kelas tidak lengkap.")
        pred = []
        for row in cases:
            # Mirror the historical-evidence gate. A changed source is never sent for checking.
            if row["source_changed"]:
                pred.append("insufficient")
            else:
                item = AuditItem(answer=row["answer"], sources=[json.loads(row["source_fact"])])
                pred.append(check_answer(item).label)
        p, r, f, _ = precision_recall_fscore_support(y, pred, labels=LABELS, zero_division=0)
        scores[part] = {
            "cases": len(cases), "support": dict(Counter(y)), "accuracy": accuracy_score(y, pred),
            "precision": p.tolist(), "recall": r.tolist(), "macro_f1": float(f.mean()),
            "coverage": 1 - pred.count("insufficient") / len(pred),
            "confusion": confusion_matrix(y, pred, labels=LABELS).tolist(),
            "errors": [row["case_id"] for row, expected, got in zip(cases, y, pred, strict=True) if expected != got],
        }
    return {"seed": SEED, "labels": LABELS, **scores}


def report(scores: dict) -> str:
    lines = [
        "# Pemeriksaan fakta jawaban chatbot", "", f"**{LABEL}**", "",
        "Tujuannya menemukan pernyataan untuk ditinjau manusia. Skor berikut hanya menguji aturan pada kalimat buatan.",
        "Tidak ada pertanyaan atau riwayat pengunjung yang dipakai.", "",
        "Jalankan dari `ml` dengan `python -m pipelines.answer_audit`. Seed 42. "
        "Lima topik mencakup hewan dan pengecualian, jam malam, status, harga, serta fasilitas. "
        "Tiap topik memiliki empat skenario dan tiga kelas, masing-masing tiga parafrasa. "
        "Seluruh kelas dalam satu skenario per topik ditahan untuk uji. Tidak ada parameter yang dilatih.", "",
        "Untuk sumber harga yang telah berubah, simulasi menerapkan penahanan lokal sebelum pemeriksaan teks. "
        "Perilaku sebenarnya pada waktu perubahan dokumen diuji terpisah di web.", "",
        "Pengukuran awal tersimpan di `first-run.json`. Akurasi dan macro-F1 uji awal masing-masing 0,978. "
        "Tiga kasus pengembangan dan satu kasus uji dengan kalimat ajakan untuk bertanya tentang jam malam "
        "keliru dianggap pernyataan. Aturan kini menahan ajakan klarifikasi. Sampel dan pembagian tetap. "
        "Angka berikut adalah uji ulang setelah hasil awal dilihat, sehingga tidak memberi validasi independen.", "",
        "Urutan kelas untuk matriks adalah sesuai, perlu diperiksa, bukti tidak cukup. "
        "Baris menunjukkan kelas acuan dan kolom menunjukkan hasil. Cakupan menghitung bagian yang dinilai sesuai atau perlu diperiksa.",
    ]
    for part, title in (("dev", "Pengembangan"), ("test", "Uji")):
        s = scores[part]
        lines += ["", f"## {title}", "",
                  f"{s['cases']} pasangan. Akurasi {s['accuracy']:.3f}, macro-F1 {s['macro_f1']:.3f}, "
                  f"cakupan {s['coverage']:.1%}.", "",
                  "| Kelas | Jumlah | Precision | Recall | Matriks kebingungan |", "| --- | ---: | ---: | ---: | --- |"]
        for i, label in enumerate(LABELS):
            lines.append(f"| {label} | {s['support'][label]} | {s['precision'][i]:.3f} | "
                         f"{s['recall'][i]:.3f} | {s['confusion'][i]} |")
        lines += ["", f"Jumlah hasil berbeda dari acuan sebanyak {len(s['errors'])}. Lihat ID kasus di `metrics.json`."]
    lines += ["", "## Batas penggunaan", "",
              "Kalimat terstruktur sering memakai kosakata yang juga ada dalam aturan. "
              "Skor ini tidak mengukur mutu chatbot produksi. Kalimat majemuk, singkatan, konteks percakapan, "
              "jawaban tanpa kode kamar dan perubahan sumber tetap memerlukan pemeriksaan manusia. "
              "Satu klaim yang cocok tidak menjamin semua kalimat benar."]
    return "\n".join(lines) + "\n"


def run(root: Path = ROOT) -> Path:
    rows = generate()
    scores = evaluate(rows)
    out = root / SIMULATED.relative_to(ROOT) / NAME
    write_rows(out / "pairs.csv", rows)
    write_results(out / "metrics.json", scores)
    target = root / "docs" / "analysis" / f"{NAME}.md"
    target.parent.mkdir(exist_ok=True, parents=True)
    target.write_text(report(scores), encoding="utf-8", newline="\n")
    return target


if __name__ == "__main__":
    print(run())
