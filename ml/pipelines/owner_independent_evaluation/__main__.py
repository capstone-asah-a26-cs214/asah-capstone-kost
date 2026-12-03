"""CLI entry point for `python -m pipelines.owner_independent_evaluation`.

Calls Vertex AI embeddings and real Gemini with Application Default Credentials, both through
caches outside the repo. The project comes from GOOGLE_CLOUD_PROJECT and is never printed.
"""

from __future__ import annotations

import argparse
import os
from pathlib import Path

from app.services.embeddings import VertexAIEmbedder
from pipelines.gemini_cache import DEFAULT_GEMINI_BUDGET, gemini_from_environment
from pipelines.owner_independent_evaluation import DEFAULT_OUTPUT_PATH, REPO_ROOT, run_owner_independent_evaluation
from pipelines.rag_evaluation.embedding_cache import DEFAULT_MAX_REQUESTS, CachingCountingEmbedder

DEFAULT_MODEL = "gemini-embedding-001"
DEFAULT_DIMENSIONALITY = 768
DEFAULT_LOCATION = "asia-southeast1"


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m pipelines.owner_independent_evaluation",
        description="Set uji independen pemilik repo melalui POST /chat dengan Gemini sungguhan dan embedding Vertex AI.",
    )
    parser.add_argument("--cache-dir", type=Path, required=True, help="Folder cache vektor, wajib di luar repo.")
    parser.add_argument("--gemini-cache-dir", type=Path, required=True, help="Folder cache respons Gemini, di luar repo.")
    parser.add_argument("--max-requests", type=int, default=DEFAULT_MAX_REQUESTS)
    parser.add_argument("--gemini-budget", type=int, default=DEFAULT_GEMINI_BUDGET)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT_PATH)
    parser.add_argument("--before", type=Path, default=None, help="Hasil sebelum perbaikan untuk perbandingan.")
    parser.add_argument("--stage", choices=["before", "after"], default="after")
    return parser


def main() -> int:
    args = build_parser().parse_args()
    project = os.environ.get("GOOGLE_CLOUD_PROJECT")
    if not project:
        raise SystemExit("Isi GOOGLE_CLOUD_PROJECT.")
    location = os.environ.get("EMBEDDING_LOCATION") or DEFAULT_LOCATION
    inner = VertexAIEmbedder(model=DEFAULT_MODEL, dimensionality=DEFAULT_DIMENSIONALITY, project=project, location=location)
    embedder = CachingCountingEmbedder(inner, args.cache_dir, repo_root=REPO_ROOT, max_requests=args.max_requests)
    judge = gemini_from_environment(args.gemini_cache_dir, REPO_ROOT, budget=args.gemini_budget)
    try:
        report = run_owner_independent_evaluation(
            embedder=embedder,
            judge_gemini=judge,
            output_path=args.output,
            call_report=embedder,
            before_path=args.before,
            stage=args.stage,
        )
    finally:
        print(
            f"Panggilan embedding: {embedder.api_requests} permintaan API, {embedder.texts_embedded} teks baru, "
            f"{embedder.cache_hits} dari cache (batas {embedder.max_requests})."
        )
        print(
            f"Panggilan Gemini: {judge.new_calls} baru, {judge.cache_hits} dari cache, "
            f"{judge.failures} gagal (batas {judge.budget})."
        )
    for row in report["rows"]:
        print(
            f"{row['question_id']} [{row['expected']}] {row['question']!r}: reply_type={row['reply_type']} "
            f"path={row['answer_path']} chunks={','.join(row['chunk_ids']) or '-'} top={row['top_score']} "
            f"judge={row['judge']} pass={'ya' if row['pass'] else 'tidak'}"
        )
    summary = report["summary"]
    print(
        f"Lulus: {summary['pass']}/{summary['total']}; pertanyaan pemilik {summary['owner_questions']['pass']}/"
        f"{summary['owner_questions']['total']}; "
        + ", ".join(f"{key} {value['pass']}/{value['total']}" for key, value in summary["by_expected"].items())
        + f". Hasil: {args.output}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
