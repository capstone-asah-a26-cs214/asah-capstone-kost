"""CLI entry point for `python -m pipelines.rag_evaluation` (spec chatbot-rag R5).

Calls Vertex AI embeddings with Application Default Credentials. The project comes from
--project or GOOGLE_CLOUD_PROJECT and is never printed.
"""

from __future__ import annotations

import argparse
import os
from pathlib import Path

from app.services.embeddings import VertexAIEmbedder
from pipelines.rag_evaluation import (
    DEFAULT_BASELINE_OUTPUT_PATH,
    DEFAULT_CANDIDATE_OUTPUT_PATH,
    DEFAULT_OUTPUT_PATH,
    REPO_ROOT,
    run_rag_evaluation,
)
from pipelines.gemini_cache import DEFAULT_GEMINI_BUDGET, gemini_from_environment
from pipelines.rag_evaluation.embedding_cache import DEFAULT_MAX_REQUESTS, CachingCountingEmbedder

DEFAULT_MODEL = "gemini-embedding-001"
DEFAULT_DIMENSIONALITY = 768
DEFAULT_LOCATION = "asia-southeast1"


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m pipelines.rag_evaluation",
        description="Evaluasi retrieval chatbot RAG dengan embedding Vertex AI dan cache vektor di luar repo.",
    )
    parser.add_argument("--cache-dir", type=Path, required=True, help="Folder cache vektor, wajib di luar repo.")
    parser.add_argument("--model", default=DEFAULT_MODEL)
    parser.add_argument("--dimensionality", type=int, default=DEFAULT_DIMENSIONALITY)
    parser.add_argument("--project", default=None, help="Proyek Google Cloud; bawaan dari GOOGLE_CLOUD_PROJECT.")
    parser.add_argument(
        "--location",
        default=None,
        help="Lokasi Vertex AI untuk embedding; bawaan EMBEDDING_LOCATION atau asia-southeast1.",
    )
    parser.add_argument("--max-requests", type=int, default=DEFAULT_MAX_REQUESTS)
    parser.add_argument("--output", type=Path, default=None, help="Bawaan hasil sesudah atau sebelum pemotongan baru.")
    parser.add_argument(
        "--candidate-output",
        type=Path,
        default=DEFAULT_CANDIDATE_OUTPUT_PATH,
        help="Berkas kandidat hasil kalibrasi (bukan konfigurasi layanan).",
    )
    parser.add_argument(
        "--promote",
        action="store_true",
        help="Juga ganti ml/artifacts/rag-retrieval-config.json dengan hasil run ini, beserta sumber run-nya.",
    )
    parser.add_argument(
        "--baseline-chunking",
        action="store_true",
        help="Pakai pemotongan sebelum putaran 2; hanya menulis laporan, config tidak ditulis.",
    )
    parser.add_argument(
        "--judge",
        action="store_true",
        help="Putaran 3: reply_type dari penilai Gemini sungguhan (model, lokasi, thinking dari env seperti live).",
    )
    parser.add_argument("--gemini-cache-dir", type=Path, default=None, help="Folder cache respons Gemini, di luar repo.")
    parser.add_argument("--gemini-budget", type=int, default=DEFAULT_GEMINI_BUDGET)
    parser.add_argument("--dry-run", action="store_true", help="Dengan --judge: hanya hitung prompt, tanpa panggilan Gemini.")
    parser.add_argument("--before", type=Path, default=None, help="Laporan sebelumnya untuk perbandingan sebelum/sesudah.")
    return parser


def main() -> int:
    args = build_parser().parse_args()
    project = args.project or os.environ.get("GOOGLE_CLOUD_PROJECT")
    # The global endpoint answered 404 for this model in the project (3 December 2026).
    location = args.location or os.environ.get("EMBEDDING_LOCATION") or DEFAULT_LOCATION
    if not project:
        raise SystemExit("Isi --project atau GOOGLE_CLOUD_PROJECT.")
    inner = VertexAIEmbedder(model=args.model, dimensionality=args.dimensionality, project=project, location=location)
    embedder = CachingCountingEmbedder(inner, args.cache_dir, repo_root=REPO_ROOT, max_requests=args.max_requests)
    output = args.output or (DEFAULT_BASELINE_OUTPUT_PATH if args.baseline_chunking else DEFAULT_OUTPUT_PATH)
    judge = None
    if args.judge:
        if args.gemini_cache_dir is None:
            raise SystemExit("Isi --gemini-cache-dir untuk --judge.")
        judge = gemini_from_environment(args.gemini_cache_dir, REPO_ROOT, budget=args.gemini_budget)
    try:
        report = run_rag_evaluation(
            embedder=embedder,
            output_path=output,
            candidate_output_path=args.candidate_output,
            promote=args.promote,
            call_report=embedder,
            embedding_location=location,
            baseline_chunking=args.baseline_chunking,
            judge_gemini=judge,
            dry_run=args.dry_run,
            before_path=args.before,
        )
    finally:
        print(
            f"Panggilan embedding: {embedder.api_requests} permintaan API, {embedder.texts_embedded} teks baru, "
            f"{embedder.cache_hits} dari cache (batas {embedder.max_requests})."
        )
        if judge is not None:
            print(
                f"Panggilan Gemini: {judge.new_calls} baru, {judge.cache_hits} dari cache, "
                f"{judge.failures} gagal, {judge.retried_calls} diulang (batas {judge.budget})."
            )
    if "precount" in report and "selection" not in report:
        print(f"Hitung prompt (tanpa panggilan Gemini): {report['precount']}")
        return 0
    selection = report["selection"]
    rag = report["test"]["rag"]
    legacy = report["test"]["legacy_flow"]
    floor = report["test"]["floor"]
    print(
        f"Model {report['embedding_model']} dimensi {report['output_dimensionality']}, run {report['run_date']}. "
        f"Pemotongan: {'sebelum putaran 2' if args.baseline_chunking else 'putaran 2'}. "
        f"Dipilih di dev: k={selection['top_k']}, ambang={selection['min_similarity']}, "
        f"ambang bawah={selection['out_of_scope_below']}. "
        f"Test RAG: terjawab {rag['answered']}/{rag['answerable_questions']} "
        f"(definisi lama, hasil pencarian saja: {rag['answered_search_hits_only']}/{rag['answerable_questions']}; "
        f"bertambah {rag['answered_definition_changed']['gained']}, berkurang {rag['answered_definition_changed']['lost']}), "
        f"tanpa jawaban ditolak {rag['no_answer_refused']}/{rag['no_answer_questions']}, "
        f"recall@k {rag['recall_at_k_after_threshold']}, precision@k {rag['precision_at_k']}. "
        f"Off_topic jadi out_of_scope {floor['off_topic_out_of_scope']}/{floor['off_topic_questions']}, "
        f"none jadi no_data/clarify {floor['none_no_data_or_clarify']}/{floor['none_questions']}, "
        f"berjawaban di bawah ambang bawah {floor['answerable_reaching_retrieval_with_top_score_below_floor']}. "
        f"Alur lama: terjawab {legacy['answered']}/{legacy['answerable_questions']}, "
        f"ditolak {legacy['no_answer_refused']}/{legacy['no_answer_questions']}. "
        f"Fasilitas terjawab {rag['facility_answered']}/{rag['facility_questions']}, "
        f"soal test ke Gemini {rag['questions_sent_to_gemini']}. "
        f"Hasil: {output}. Kandidat: {args.candidate_output}. "
        + ("Konfigurasi layanan diganti (--promote)." if args.promote else "Konfigurasi layanan tidak diubah.")
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
