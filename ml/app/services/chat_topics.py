"""FAQ topics chosen by phrase, not by similarity (spec chatbot-conversation R20, R21).

Owner decision, 4 December 2026:
- A general question about the kost's rules ("kost bebas ga?", "aturannya apa aja?", "ketat ga?",
  "ada larangan apa?") is answered from EVERY verified FAQ entry on a rules topic, so Gemini
  summarizes all of them, limits included, instead of the one or two entries a search would find.
- A question about staying the night ("teman bisa menginap?") gets the FAQ entries on guests and on
  sharing a room in its context, since those are the entries that bear on it. The similarity
  threshold is not lowered for this.

The phrase lists below were written from the principle (how visitors ask about rules in general,
and how they say "stay the night"), not from a test set.
"""

from __future__ import annotations

import re

from app.schemas.chat import ChatRequest
from app.services.knowledge_base import Chunk, faq_chunk, gender_chunk
from app.services.text_normalization import normalize_question_text

# R20.3: the rules topics, in the order Gemini receives them.
RULE_TOPICS: tuple[str, ...] = ("jam_malam", "tamu", "merokok", "hewan", "sekamar_berdua", "jenis_kost")
# R21.1: the topics that bear on staying the night.
STAY_OVER_TOPICS: tuple[str, ...] = ("tamu", "sekamar_berdua")

# --- R20.1: rules in general -------------------------------------------------------------------
_RULE_WORDS = re.compile(
    r"\b(?:aturan\w*|peraturan\w*|tata\s+tertib|tatib|larangan\w*|dilarang|ketat\w*|"
    r"boleh\s+apa\s+(?:aja|saja|ja)|"
    r"apa\s+(?:aja|saja|ja)\s+yang\s+(?:gak|ga|nggak|ngga|enggak|engga|tidak|tdk|gk|g)\s+boleh|"
    r"yang\s+(?:gak|ga|nggak|ngga|enggak|engga|tidak|tdk|gk|g)\s+boleh\s+apa\s+(?:aja|saja|ja))\b"
)
# "bebas" asks about the rules only when nothing but question particles follow it: "kost bebas
# ga?" does, "bebas asap rokok?" and "bebas banjir?" do not.
_FREE_WORD = "bebas"
_PARTICLES = frozenset(
    {
        "ga", "gak", "nggak", "ngga", "enggak", "engga", "tidak", "tdk", "gk", "g", "nggk", "kah", "ya",
        "yah", "kak", "kakak", "sih", "tuh", "nih", "banget", "bgt", "gitu", "atau", "apa", "an", "kan",
        "dong", "min", "gan", "nya", "kok", "deh", "loh", "lho", "aja", "ndak", "nda", "gimana",
    }
)
# R20.2: a named rules topic (or another topic) makes the question about that topic, answered by
# retrieval. Words grouped by topic; a word list per FAQ topic, not per test question.
_SPECIFIC_TOPIC_WORDS = re.compile(
    r"\b(?:tamu\w*|pacar\w*|teman\w*|temen\w*|lawan\s+jenis|"  # tamu
    r"jam\s+malam|malam|pulang|"  # jam_malam
    r"rokok|merokok|ngerokok|vape|vaping|asap|"  # merokok
    r"hewan\w*|kucing|anjing|peliharaan|"  # hewan
    r"berdua|sekamar|bertiga|pasangan|suami|istri|"  # sekamar_berdua
    r"putra|putri|campur|cewek|cowok|"  # jenis_kost
    r"menginap|nginep|nginap|inap|bermalam|"  # R21
    r"listrik|bayar\w*|pembayaran|deposit|dp|survei|survey|parkir\w*|masak\w*|dapur|cuci|laundry|"
    r"banjir|harga\w*|wifi|kamar\s+mandi)\b"
)

# --- R21.1: staying the night ------------------------------------------------------------------
_STAY_OVER_WORDS = re.compile(r"\b(?:menginap|nginep|nginap|inap|bermalam)\b")


def _free_with_particles(tokens: list[str]) -> bool:
    for index, token in enumerate(tokens):
        if token == _FREE_WORD and all(rest in _PARTICLES for rest in tokens[index + 1 :]):
            return True
    return False


def is_general_rules_question(text: str) -> bool:
    """R20.1-R20.2: a question about the kost's rules in general, naming no rules topic."""
    normalized = normalize_question_text(text)
    if not normalized:
        return False
    if not (_RULE_WORDS.search(normalized) or _free_with_particles(normalized.split())):
        return False
    return not _SPECIFIC_TOPIC_WORDS.search(normalized)


def mentions_stay_over(text: str) -> bool:
    """R21.1: the message asks about staying the night."""
    return bool(_STAY_OVER_WORDS.search(normalize_question_text(text)))


def _faq_topic_chunks(request: ChatRequest, topics: tuple[str, ...]) -> list[Chunk]:
    """The chunks of the request's verified FAQ entries on these topics, topic order first."""
    chunks: list[Chunk] = []
    for topic in topics:
        chunks.extend(faq_chunk(index, entry) for index, entry in enumerate(request.faq) if entry.topic == topic)
    return chunks


def rules_summary_chunks(request: ChatRequest) -> list[Chunk]:
    """R20.3 and R20.5: every FAQ entry on a rules topic, or nothing when there is none.

    The kost type from the profile joins when no FAQ entry covers it.
    """
    if not is_general_rules_question(request.message):
        return []
    chunks = _faq_topic_chunks(request, RULE_TOPICS)
    if not chunks:
        return []
    if request.profile is not None and not any(entry.topic == "jenis_kost" for entry in request.faq):
        chunks.append(gender_chunk(request.profile))
    return chunks


def stay_over_chunks(request: ChatRequest) -> list[Chunk]:
    """R21.1: the FAQ entries on guests and on sharing a room, for a question about staying the night."""
    if not mentions_stay_over(request.message):
        return []
    return _faq_topic_chunks(request, STAY_OVER_TOPICS)
