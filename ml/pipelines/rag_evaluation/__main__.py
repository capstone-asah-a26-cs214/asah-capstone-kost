"""CLI entry point for `python -m pipelines.rag_evaluation` (spec chatbot-rag R5).

Calls Vertex AI embeddings with Application Default Credentials. The project comes from
--project or GOOGLE_CLOUD_PROJECT and is never printed.
"""

from __future__ import annotations

import argparse
import os
from pathlib import Path

from app.services.embeddings import VertexAIEmbedder
from pipelines.rag_evaluation import DEFAULT_CONFIG_OUTPUT_PATH, DEFAULT_OUTPUT_PATH, REPO_ROOT, run_rag_evaluation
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
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT_PATH)
    parser.add_argument("--config-output", type=Path, default=DEFAULT_CONFIG_OUTPUT_PATH)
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
    try:
        report = run_rag_evaluation(
            embedder=embedder,
            output_path=args.output,
            config_output_path=args.config_output,
            call_report=embedder,
            embedding_location=location,
        )
    finally:
        print(
            f"Panggilan embedding: {embedder.api_requests} permintaan API, {embedder.texts_embedded} teks baru, "
            f"{embedder.cache_hits} dari cache (batas {embedder.max_requests})."
        )
    selection = report["selection"]
    rag = report["test"]["rag"]
    legacy = report["test"]["legacy_flow"]
    print(
        f"Model {report['embedding_model']} dimensi {report['output_dimensionality']}, run {report['run_date']}. "
        f"Dipilih di dev: k={selection['top_k']}, ambang={selection['min_similarity']}. "
        f"Test RAG: terjawab {rag['answered']}/{rag['answerable_questions']}, "
        f"tanpa jawaban ditolak {rag['no_answer_refused']}/{rag['no_answer_questions']}, "
        f"recall@k {rag['recall_at_k_after_threshold']}, precision@k {rag['precision_at_k']}. "
        f"Alur lama: terjawab {legacy['answered']}/{legacy['answerable_questions']}, "
        f"ditolak {legacy['no_answer_refused']}/{legacy['no_answer_questions']}. "
        f"Hasil: {args.output}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
