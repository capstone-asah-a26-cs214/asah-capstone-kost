"""CLI entry point for `python -m pipelines.chatbot_guardrails` (spec 11, R8)."""

from __future__ import annotations

import argparse
from pathlib import Path

from pipelines.chatbot_guardrails import (
    DEFAULT_GUARDRAILS_INPUT,
    DEFAULT_OUTPUT_PATH,
    run_guardrails,
    run_guardrails_faq_round,
)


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
        "--faq-output",
        type=Path,
        default=None,
        help="Berkas laporan putaran kedua, wajib di luar repo.",
    )
    return parser


def main() -> int:
    parser = build_parser()
    args = parser.parse_args()
    if (args.faq_seed is None) != (args.faq_output is None):
        parser.error("--faq-seed dan --faq-output harus diisi bersama.")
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
    if args.faq_seed is not None:
        faq_report = run_guardrails_faq_round(
            faq_seed_path=args.faq_seed,
            output_path=args.faq_output,
            input_path=args.input,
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
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
