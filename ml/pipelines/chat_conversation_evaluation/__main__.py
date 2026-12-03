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
    return parser


def main() -> int:
    args = build_parser().parse_args()
    project = os.environ.get("GOOGLE_CLOUD_PROJECT")
    if not project:
        raise SystemExit("Isi GOOGLE_CLOUD_PROJECT.")
    location = os.environ.get("EMBEDDING_LOCATION") or DEFAULT_LOCATION
    inner = VertexAIEmbedder(model=DEFAULT_MODEL, dimensionality=DEFAULT_DIMENSIONALITY, project=project, location=location)
    embedder = CachingCountingEmbedder(inner, args.cache_dir, repo_root=REPO_ROOT, max_requests=args.max_requests)
    try:
        report = run_conversation_evaluation(
            embedder=embedder,
            output_path=args.output,
            call_report=embedder,
            embedding_location=location,
        )
    finally:
        print(
            f"Panggilan embedding: {embedder.api_requests} permintaan API, {embedder.texts_embedded} teks baru, "
            f"{embedder.cache_hits} dari cache (batas {embedder.max_requests})."
        )
    summary = report["summary"]
    suggestions = report["suggestions"]
    print(
        f"Giliran sesuai harapan: {summary['match']}/{summary['total']}. "
        f"Per kategori: "
        + ", ".join(f"{key} {value['match']}/{value['total']}" for key, value in summary["by_category"].items())
        + ". Per reply_type harapan: "
        + ", ".join(f"{key} {value['match']}/{value['total']}" for key, value in summary["by_expected_reply_type"].items())
        + f". Saran: sumber sendiri terambil {suggestions['own_source_retrieved']}/{suggestions['topics_with_data']}, "
        f"dijawab saat diketuk {suggestions['answered_when_tapped']}/{suggestions['topics_with_data']}. "
        f"Hasil: {args.output}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
