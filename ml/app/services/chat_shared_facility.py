"""Shared facilities answered without Gemini (spec catalog-reach R11, contract 0.21, step 4e).

"kamar mana yang ada parkir" asks about the kost's motorcycle parking, which serves every tenant
(chatbot-conversation R19). Gemini's judge sometimes refused that question even with the right
chunk in its context (owner's set #2 Q09, 5 December 2026), so a message that only names shared
facilities is answered from the profile with a fixed sentence.

The mapping is the rule of chatbot-conversation R19.1 (knowledge_base.is_shared_facility): the
name in the message, written without spaces, equals the first whole words of the label. "parkir"
is "Parkir motor", "wifi" or "wi fi" is "Wi-Fi bersama". A standard shared facility that is not
in the profile and is named in full ("parkir mobil" when only "Parkir motor" is recorded) is never
matched to its sibling; it stays no_data (R11.3).

The filler words below were written from the principle (how a visitor asks whether a facility
exists) before any evaluation set was run on this step, and are not tuned to one (CR16). Any other
word, such as a room code, "AC", "kamar mandi", a price, or another topic, sends the message back
to the earlier steps (R11.4).
"""

from __future__ import annotations

from dataclasses import dataclass

from app.schemas.chat import ChatKostProfile
from app.services.knowledge_base import SHARED_FACILITY_SENTENCES, facility_key, shared_facility_source_id

# Question words, the "is there" verbs, negations used in a yes/no question, words for the place,
# words about facilities, joiners, and short particles or forms of address.
FILLER_WORDS = frozenset(
    {
        # asking
        "ada", "adakah", "apa", "apakah", "kah", "mana", "gimana", "bagaimana", "gmn",
        # yes/no question tails
        "ga", "gak", "gk", "nggak", "ngga", "enggak", "engga", "tidak", "tdk", "nda", "ndak", "kan",
        # the place
        "kamar", "kamarnya", "kmr", "kost", "kostnya", "kos", "kosnya", "kosan", "kostan", "sini", "disini",
        "di", "yang", "yg", "ini", "tempat",
        # about facilities
        "tersedia", "disediakan", "sedia", "punya", "dapat", "dapet", "fasilitas", "fasilitasnya",
        "bersama", "untuk", "buat", "penghuni", "juga", "info",
        # joiners
        "dan", "atau", "sama",
        # particles and forms of address
        "dong", "ya", "yah", "sih", "deh", "nih", "kak", "ka", "kakak", "min", "admin", "mas", "mbak",
        "bu", "pak",
    }
)

# Labels whose own knowledge-base sentence reads better than "... tersedia sebagai fasilitas
# bersama untuk semua penghuni" (CR17): they are not a thing every tenant may use.
_OWN_SENTENCE_LABELS = frozenset({"dekat minimarket / warung", "cctv", "kunci gerbang untuk penghuni"})

_NYA = "nya"


@dataclass(frozen=True)
class SharedMatch:
    """Recorded shared facilities the message asks about, as written in the profile."""

    labels: tuple[str, ...]

    @property
    def chunk_keys(self) -> frozenset[str]:
        return frozenset(f"profile:{shared_facility_source_id(label)}" for label in self.labels)


@dataclass(frozen=True)
class SharedUnrecorded:
    """A standard shared facility, named in full, that the profile does not record."""


@dataclass(frozen=True)
class _Candidate:
    label: str
    recorded: bool
    words: tuple[str, ...]


def _candidates(profile: ChatKostProfile) -> list[_Candidate]:
    seen: set[str] = set()
    candidates: list[_Candidate] = []
    for label in profile.shared_facilities:
        words = tuple(facility_key(label))
        if words and "".join(words) not in seen:
            seen.add("".join(words))
            candidates.append(_Candidate(label.strip(), True, words))
    for label in SHARED_FACILITY_SENTENCES:
        words = tuple(facility_key(label))
        if words and "".join(words) not in seen:
            seen.add("".join(words))
            candidates.append(_Candidate(label, False, words))
    return candidates


def _match_at(tokens: list[str], start: int, words: tuple[str, ...]) -> tuple[int, int]:
    """(words matched, tokens used) of the longest prefix of `words` starting at tokens[start].

    The prefix, written without spaces, must equal one or more whole tokens joined without spaces;
    a trailing "nya" on the last token is ignored ("parkirnya"). (0, 0) when nothing matches.
    """
    best = (0, 0)
    for end in range(1, len(words) + 1):
        phrase = "".join(words[:end])
        joined = ""
        for used in range(1, len(tokens) - start + 1):
            joined += tokens[start + used - 1]
            if joined == phrase or (joined.endswith(_NYA) and joined[: -len(_NYA)] == phrase):
                best = max(best, (end, used))
                break
            if len(joined) >= len(phrase) + len(_NYA):
                break
    return best


def match_shared_facility(message: str, profile: ChatKostProfile | None) -> SharedMatch | SharedUnrecorded | None:
    """R11: the shared facilities this message asks about, or None for the earlier flow."""
    if profile is None or not profile.shared_facilities:
        return None
    tokens = facility_key(message)
    if not tokens:
        return None
    candidates = _candidates(profile)
    recorded: list[str] = []
    unrecorded = False
    index = 0
    while index < len(tokens):
        scored = [(candidate, *_match_at(tokens, index, candidate.words)) for candidate in candidates]
        # A standard facility that is not recorded counts only when named in full (R11.3).
        scored = [
            (candidate, matched, used)
            for candidate, matched, used in scored
            if matched > 0 and (candidate.recorded or matched == len(candidate.words))
        ]
        if not scored:
            if tokens[index] not in FILLER_WORDS:
                return None
            index += 1
            continue
        most = max(matched for _, matched, _ in scored)
        winners = [(candidate, used) for candidate, matched, used in scored if matched == most]
        recorded_winners = [(candidate, used) for candidate, used in winners if candidate.recorded]
        if recorded_winners:
            for candidate, _ in recorded_winners:
                if candidate.label not in recorded:
                    recorded.append(candidate.label)
            index += max(used for _, used in recorded_winners)
        else:
            unrecorded = True
            index += max(used for _, used in winners)
    if recorded and not unrecorded:
        return SharedMatch(tuple(recorded))
    if unrecorded and not recorded:
        return SharedUnrecorded()
    return None


def _in_sentence(label: str) -> str:
    """"Parkir motor" -> "parkir motor" after the first label; "Wi-Fi bersama", "TV bersama" stay."""
    first = label.split(" ", 1)[0]
    if first[:1].isupper() and first[1:] == first[1:].lower() and "-" not in first:
        return label[:1].lower() + label[1:]
    return label


def shared_facility_reply(match: SharedMatch) -> str:
    """The fixed reply (R11.1): "Parkir motor tersedia sebagai fasilitas bersama untuk semua penghuni.\""""
    plain = [label for label in match.labels if label.casefold() not in _OWN_SENTENCE_LABELS]
    own = [label for label in match.labels if label.casefold() in _OWN_SENTENCE_LABELS]
    sentences: list[str] = []
    if plain:
        names = [plain[0]] + [_in_sentence(label) for label in plain[1:]]
        joined = names[0] if len(names) == 1 else f"{', '.join(names[:-1])} dan {names[-1]}"
        sentences.append(f"{joined[:1].upper()}{joined[1:]} tersedia sebagai fasilitas bersama untuk semua penghuni.")
    sentences.extend(SHARED_FACILITY_SENTENCES[label.casefold()] for label in own)
    return " ".join(sentences)
