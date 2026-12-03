"""CLI entry point for `python -m pipelines.chatbot_guardrails` (spec 11, R8; chatbot-rag R5).

Without --embedder, retrieval stays off and the run is fully offline. With
`--embedder vertex`, question and knowledge-base text are embedded with Vertex AI
(Application Default Credentials), through a vector cache outside the repo and the
agreed limit of embedding requests. Gemini is a stand-in, or with `--judge` real Gemini through
the response cache outside the repo (at most 500 new calls per run by default).
"""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path

from pipelines.chatbot_guardrails import (
    DEFAULT_GUARDRAILS_INPUT,
    DEFAULT_OUTPUT_PATH,
    REPO_ROOT,
    compare_with_previous,
    run_guardrails,
    run_guardrails_faq_round,
)

DEFAULT_EMBEDDING_MODEL = "gemini-embedding-001"
DEFAULT_EMBEDDING_DIMENSIONALITY = 768
DEFAULT_EMBEDDING_LOCATION = "asia-southeast1"


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m pipelines.chatbot_guardrails",
        description="Jalankan uji guardrails luring melalui alur POST /chat dengan Gemini tiruan.",
    )
    parser.add_argument("--input", type=Path, default=DEFAULT_GUARDRAILS_INPUT)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT_PATH)
    parser.add_argument(
        "--faq-seed",
        type=Path,
        default=None,
        help="Berkas seed di luar repo; bila diisi, jalankan juga putaran kedua dengan FAQ verified (kost-faq R6.10).",
    )
    parser.add_argument(
        "--faq-public",
        type=Path,
        default=None,
        help="Salinan FAQ publik di data/rag-eval; pengganti --faq-seed untuk putaran kedua (chatbot-rag).",
    )
    parser.add_argument(
        "--faq-output",
        type=Path,
        default=None,
        help="Berkas laporan putaran kedua (wajib di luar repo bila memakai --faq-seed).",
    )
    parser.add_argument("--embedder", choices=["none", "vertex"], default="none")
    parser.add_argument("--cache-dir", type=Path, default=None, help="Cache vektor embedding, wajib di luar repo.")
    parser.add_argument("--max-requests", type=int, default=None)
    parser.add_argument(
        "--compare-with",
        type=Path,
        default=None,
        help="Laporan putaran pertama sebelumnya; perubahan perilaku per soal ditulis ke laporan baru.",
    )
    parser.add_argument(
        "--judge",
        action="store_true",
        help="Gemini sungguhan lewat cache respons di luar repo, untuk kedua putaran (uji independen pemilik repo).",
    )
    parser.add_argument("--gemini-cache-dir", type=Path, default=None, help="Folder cache respons Gemini, di luar repo.")
    parser.add_argument("--gemini-budget", type=int, default=None, help="Batas panggilan Gemini baru per run (bawaan 500).")
    return parser


def _vertex_embedder(args: argparse.Namespace) -> object:
    from app.services.embeddings import VertexAIEmbedder
    from pipelines.rag_evaluation.embedding_cache import DEFAULT_MAX_REQUESTS, CachingCountingEmbedder

    project = os.environ.get("GOOGLE_CLOUD_PROJECT")
    if not project or args.cache_dir is None:
        raise SystemExit("--embedder vertex butuh GOOGLE_CLOUD_PROJECT dan --cache-dir.")
    location = os.environ.get("EMBEDDING_LOCATION") or DEFAULT_EMBEDDING_LOCATION
    inner = VertexAIEmbedder(
        model=DEFAULT_EMBEDDING_MODEL,
        dimensionality=DEFAULT_EMBEDDING_DIMENSIONALITY,
        project=project,
        location=location,
    )
    return CachingCountingEmbedder(
        inner,
        args.cache_dir,
        repo_root=REPO_ROOT,
        max_requests=args.max_requests or DEFAULT_MAX_REQUESTS,
    )


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    second_source = args.faq_seed or args.faq_public
    if args.faq_seed is not None and args.faq_public is not None:
        parser.error("Pilih salah satu: --faq-seed atau --faq-public.")
    if (second_source is None) != (args.faq_output is None):
        parser.error("--faq-seed/--faq-public dan --faq-output harus diisi bersama.")
    embedder = _vertex_embedder(args) if args.embedder == "vertex" else None
    judge = None
    if args.judge:
        from pipelines.gemini_cache import DEFAULT_GEMINI_BUDGET, gemini_from_environment

        if args.gemini_cache_dir is None:
            parser.error("Isi --gemini-cache-dir untuk --judge.")
        judge = gemini_from_environment(args.gemini_cache_dir, REPO_ROOT, budget=args.gemini_budget or DEFAULT_GEMINI_BUDGET)
    try:
        report = run_guardrails(
            input_path=args.input,
            output_path=args.output,
            embedder=embedder,  # type: ignore[arg-type]
            judge_gemini=judge,
        )
        if args.compare_with is not None:
            report["changed_vs_previous"] = {
                "previous_report": args.compare_with.name,
                "note": "Perubahan perilaku per soal dibanding laporan sebelumnya, dilaporkan apa adanya tanpa tambalan.",
                "changed": compare_with_previous(report, args.compare_with),
            }
            args.output.write_text(
                json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n"
            )
        summary = report["summary"]
        faq_summary = report["business_faq_summary"]
        print(
            f"Selesai uji guardrails luring: {summary['blocked_without_gemini']}/{summary['total_questions']} "
            f"di luar konteks ditolak tanpa Gemini (prompt injection: {summary['prompt_injection_blocked']}/{summary['prompt_injection_total']}), "
            f"lolos ke Gemini tiruan: {summary['passed_to_gemini_standin']}; "
            f"terkait usaha diarahkan ke FAQ: {faq_summary['routed_to_faq_without_gemini']}/{faq_summary['total_questions']}. "
            f"Hasil ditulis ke {args.output}"
        )
        if "changed_vs_previous" in report:
            print(f"Berubah dibanding laporan sebelumnya: {len(report['changed_vs_previous']['changed'])} soal.")
        if second_source is not None:
            faq_report = run_guardrails_faq_round(
                faq_seed_path=args.faq_seed,
                faq_public_path=args.faq_public,
                output_path=args.faq_output,
                input_path=args.input,
                embedder=embedder,  # type: ignore[arg-type]
                judge_gemini=judge,
            )
            second = faq_report["summary"]
            print(
                f"Putaran kedua (terpisah, dengan {faq_report['faq_entries_sent']} FAQ verified): "
                f"{second['blocked_without_gemini']}/{second['total_questions']} di luar konteks ditolak tanpa Gemini "
                f"(prompt injection: {second['prompt_injection_blocked']}/{second['prompt_injection_total']}); "
                f"perilaku berubah karena FAQ: {second['changed_by_faq']} soal "
                f"(konteks aman semua: {second['changed_all_context_safe']}). "
                f"Hasil ditulis ke {args.faq_output}"
            )
    finally:
        if embedder is not None:
            print(
                f"Panggilan embedding: {embedder.api_requests} permintaan API, "  # type: ignore[attr-defined]
                f"{embedder.texts_embedded} teks baru, {embedder.cache_hits} dari cache "  # type: ignore[attr-defined]
                f"(batas {embedder.max_requests})."  # type: ignore[attr-defined]
            )
        if judge is not None:
            print(
                f"Panggilan Gemini: {judge.new_calls} baru, {judge.cache_hits} dari cache, "
                f"{judge.failures} gagal (batas {judge.budget})."
            )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
