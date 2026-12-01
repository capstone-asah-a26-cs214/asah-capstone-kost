"""CLI entry point for `python -m pipelines.chatbot_guardrails` (spec 11, R8)."""

from __future__ import annotations

import argparse
from pathlib import Path

from pipelines.chatbot_guardrails import (
    DEFAULT_GUARDRAILS_INPUT,
    DEFAULT_OUTPUT_PATH,
    run_guardrails,
)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m pipelines.chatbot_guardrails",
        description="Jalankan uji guardrails luring melalui alur POST /chat dengan Gemini tiruan.",
    )
    parser.add_argument("--input", type=Path, default=DEFAULT_GUARDRAILS_INPUT)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT_PATH)
    return parser


def main() -> int:
    args = build_parser().parse_args()
    report = run_guardrails(input_path=args.input, output_path=args.output)
    summary = report["summary"]
    faq_summary = report["business_faq_summary"]
    print(
        f"Selesai uji guardrails luring: {summary['blocked_without_gemini']}/{summary['total_questions']} "
        f"di luar konteks ditolak tanpa Gemini (prompt injection: {summary['prompt_injection_blocked']}/{summary['prompt_injection_total']}), "
        f"lolos ke Gemini tiruan: {summary['passed_to_gemini_standin']}; "
        f"terkait usaha diarahkan ke FAQ: {faq_summary['routed_to_faq_without_gemini']}/{faq_summary['total_questions']}. "
        f"Hasil ditulis ke {args.output}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
