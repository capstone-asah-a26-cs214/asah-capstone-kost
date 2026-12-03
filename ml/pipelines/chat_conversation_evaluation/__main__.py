"""CLI entry point for `python -m pipelines.chat_conversation_evaluation` (spec chatbot-conversation R8).

Calls Vertex AI embeddings with Application Default Credentials, through the vector cache outside
the repo and the agreed limit of embedding requests. The project comes from GOOGLE_CLOUD_PROJECT
and is never printed. Gemini stays a stand-in.
"""

from __future__ import annotations

import argparse
import os
from pathlib import Path

from app.services.embeddings import VertexAIEmbedder
from pipelines.chat_conversation_evaluation import DEFAULT_OUTPUT_PATH, REPO_ROOT, run_conversation_evaluation
from pipelines.gemini_cache import DEFAULT_GEMINI_BUDGET, gemini_from_environment
from pipelines.rag_evaluation.embedding_cache import DEFAULT_MAX_REQUESTS, CachingCountingEmbedder

DEFAULT_MODEL = "gemini-embedding-001"
DEFAULT_DIMENSIONALITY = 768
DEFAULT_LOCATION = "asia-southeast1"


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m pipelines.chat_conversation_evaluation",
        description="Evaluasi percakapan chatbot melalui POST /chat dengan Gemini tiruan dan embedding Vertex AI.",
    )
    parser.add_argument("--cache-dir", type=Path, required=True, help="Folder cache vektor, wajib di luar repo.")
    parser.add_argument("--max-requests", type=int, default=DEFAULT_MAX_REQUESTS)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT_PATH)
    parser.add_argument("--judge", action="store_true", help="Putaran 3: Gemini sungguhan lewat penilai, dengan cache.")
    parser.add_argument("--gemini-cache-dir", type=Path, default=None, help="Folder cache respons Gemini, di luar repo.")
    parser.add_argument("--gemini-budget", type=int, default=DEFAULT_GEMINI_BUDGET)
    parser.add_argument("--before", type=Path, default=None, help="Laporan sebelumnya untuk perbandingan.")
    return parser


def main() -> int:
    args = build_parser().parse_args()
    project = os.environ.get("GOOGLE_CLOUD_PROJECT")
    if not project:
        raise SystemExit("Isi GOOGLE_CLOUD_PROJECT.")
    location = os.environ.get("EMBEDDING_LOCATION") or DEFAULT_LOCATION
    inner = VertexAIEmbedder(model=DEFAULT_MODEL, dimensionality=DEFAULT_DIMENSIONALITY, project=project, location=location)
    embedder = CachingCountingEmbedder(inner, args.cache_dir, repo_root=REPO_ROOT, max_requests=args.max_requests)
    judge = None
    if args.judge:
        if args.gemini_cache_dir is None:
            raise SystemExit("Isi --gemini-cache-dir untuk --judge.")
        judge = gemini_from_environment(args.gemini_cache_dir, REPO_ROOT, budget=args.gemini_budget)
    try:
        report = run_conversation_evaluation(
            embedder=embedder,
            output_path=args.output,
            call_report=embedder,
            embedding_location=location,
            judge_gemini=judge,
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
                f"{judge.failures} gagal (batas {judge.budget})."
            )
    refused = report["suggestions"]["refused_by_judge"]
    if refused:
        print("Pil yang tidak dijawab: " + "; ".join(f"{row['topic']} {row['sources']}" for row in refused))
    summary = report["summary"]
    suggestions = report["suggestions"]
    print(
        f"Giliran sesuai harapan: {summary['match']}/{summary['total']}. "
        f"Per kategori: "
        + ", ".join(f"{key} {value['match']}/{value['total']}" for key, value in summary["by_category"].items())
        + ". Per reply_type harapan: "
        + ", ".join(f"{key} {value['match']}/{value['total']}" for key, value in summary["by_expected_reply_type"].items())
        + f". Pil: dijawab saat diketuk {suggestions['answered_when_tapped']}/{suggestions['pills']}, "
        f"retrieval biasa menemukan sumbernya {suggestions['plain_retrieval_finds_own_source']}/{suggestions['pills']}. "
        f"Hasil: {args.output}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
