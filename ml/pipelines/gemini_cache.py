"""Real Gemini for the evaluation pipelines, behind a response cache and a call budget.

chatbot-rag R5.13-R5.15 and chatbot-conversation R11 (owner decision, 3 December 2026): the
evaluations may call Gemini from the PC through Application Default Credentials, with the
same model, location, and thinking level as live, only for test texts, at most 500 new calls
per run. Responses are cached outside the repo; the key is a SHA-256 of the model, location,
thinking level, system instruction, schema, and prompt. Failed calls are never cached.
pytest never uses this module with a real client.
"""

from __future__ import annotations

import hashlib
import json
import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Protocol

DEFAULT_GEMINI_BUDGET = 500
EVAL_GEMINI_TIMEOUT_SECONDS = 30.0


class GeminiBudgetExceeded(RuntimeError):
    """A run needed more new Gemini calls than its budget allows."""


class GeminiCallFailed(RuntimeError):
    """A Gemini call still failed after its retries (chatbot-rag R5.18); the run writes nothing."""


class _Generator(Protocol):
    def generate(
        self,
        prompt: str,
        *,
        timeout_seconds: float,
        system_instruction: str | None = None,
        response_schema: dict[str, Any] | None = None,
    ) -> str: ...


def ensure_outside_repo(cache_dir: Path, repo_root: Path) -> Path:
    resolved = cache_dir.resolve()
    root = repo_root.resolve()
    if resolved == root or root in resolved.parents:
        raise ValueError("Folder cache Gemini harus di luar repo.")
    return resolved


@dataclass
class CachedGemini:
    """Gemini wrapper that answers from the cache first and counts new calls against a budget."""

    inner: _Generator
    cache_dir: Path
    model: str
    location: str
    thinking_level: str | None
    budget: int = DEFAULT_GEMINI_BUDGET
    new_calls: int = 0
    cache_hits: int = 0
    failures: int = 0
    # chatbot-rag R5.18: calls repeated after a failure (pipelines that retry count them here).
    retried_calls: int = 0
    budget_hit: bool = False
    _memory: dict[str, str] = field(default_factory=dict)

    def __post_init__(self) -> None:
        self.cache_dir.mkdir(parents=True, exist_ok=True)

    def key(self, prompt: str, system_instruction: str | None, response_schema: dict[str, Any] | None) -> str:
        material = json.dumps(
            {
                "model": self.model,
                "location": self.location,
                "thinking_level": self.thinking_level,
                "system_instruction": system_instruction,
                "response_schema": response_schema,
                "prompt": prompt,
            },
            ensure_ascii=False,
            sort_keys=True,
        )
        return hashlib.sha256(material.encode("utf-8")).hexdigest()

    def _path(self, key: str) -> Path:
        return self.cache_dir / f"{key}.json"

    def cached(self, key: str) -> str | None:
        if key in self._memory:
            return self._memory[key]
        path = self._path(key)
        if not path.exists():
            return None
        text = json.loads(path.read_text(encoding="utf-8"))["response"]
        self._memory[key] = text
        return text

    def pending(self, items: set[tuple[str, str | None, str | None]]) -> int:
        """How many of these (prompt, system instruction, schema JSON) are not cached yet."""
        count = 0
        for prompt, system_instruction, schema_json in items:
            schema = json.loads(schema_json) if schema_json else None
            if self.cached(self.key(prompt, system_instruction, schema)) is None:
                count += 1
        return count

    @property
    def remaining(self) -> int:
        return self.budget - self.new_calls

    def generate(
        self,
        prompt: str,
        *,
        timeout_seconds: float,
        system_instruction: str | None = None,
        response_schema: dict[str, Any] | None = None,
    ) -> str:
        key = self.key(prompt, system_instruction, response_schema)
        hit = self.cached(key)
        if hit is not None:
            self.cache_hits += 1
            return hit
        if self.new_calls >= self.budget:
            # generate_chat_reply turns every exception into a fallback, so the pipeline checks this
            # flag after the run and refuses to write results.
            self.budget_hit = True
            raise GeminiBudgetExceeded(f"Batas {self.budget} panggilan Gemini baru per run tercapai.")
        self.new_calls += 1
        try:
            text = self.inner.generate(
                prompt,
                timeout_seconds=max(timeout_seconds, EVAL_GEMINI_TIMEOUT_SECONDS),
                system_instruction=system_instruction,
                response_schema=response_schema,
            )
        except Exception:
            self.failures += 1
            raise
        self._memory[key] = text
        self._path(key).write_text(
            json.dumps({"model": self.model, "response": text}, ensure_ascii=False) + "\n",
            encoding="utf-8",
        )
        return text

    def report(self) -> dict[str, Any]:
        return {
            "model": self.model,
            "location": self.location,
            "thinking_level": self.thinking_level,
            "new_calls": self.new_calls,
            "cache_hits": self.cache_hits,
            "failed_calls": self.failures,
            "retried_calls": self.retried_calls,
            "budget": self.budget,
        }


def gemini_from_environment(cache_dir: Path, repo_root: Path, budget: int = DEFAULT_GEMINI_BUDGET) -> CachedGemini:
    """CachedGemini with the live model, location, and thinking level from the environment.

    GOOGLE_CLOUD_PROJECT, GOOGLE_CLOUD_LOCATION, GEMINI_MODEL, and GEMINI_THINKING_LEVEL come from
    the same values as the live kost-ml service; none of them is printed.
    """
    from app.services.gemini import VertexAIGemini

    project = os.environ.get("GOOGLE_CLOUD_PROJECT")
    location = os.environ.get("GOOGLE_CLOUD_LOCATION")
    model = os.environ.get("GEMINI_MODEL")
    thinking = os.environ.get("GEMINI_THINKING_LEVEL") or None
    if not project or not location or not model:
        raise SystemExit("Isi GOOGLE_CLOUD_PROJECT, GOOGLE_CLOUD_LOCATION, dan GEMINI_MODEL seperti kost-ml live.")
    inner = VertexAIGemini(model=model, project=project, location=location, thinking_level=thinking)
    return CachedGemini(
        inner=inner,
        cache_dir=ensure_outside_repo(cache_dir, repo_root),
        model=model,
        location=location,
        thinking_level=(thinking or "").strip().upper() or None,
        budget=budget,
    )
