"""POST /chat and POST /chat/suggestions for kost-ml (docs/api-contract.md 4.4 and 4.4a;
spec 11, chatbot-rag, chatbot-conversation)."""

from __future__ import annotations

import re

import anyio
from fastapi import APIRouter, Request

from app.log import get_logger
from app.responses import ContractJSONResponse
from app.schemas.chat import (
    MAX_SOURCE_IDS,
    ChatRequest,
    ChatResponse,
    ChatSuggestionsRequest,
    ChatSuggestionsResponse,
)
from app.schemas.error import ErrorBody
from app.services.chat import (
    generate_chat_reply,
    guard_plan,
    history_queries,
    pill_retrieval,
    pre_classifier_plan,
    prepare_chat_plan,
    retrieval_query_for,
    room_query_plan,
    rules_summary_retrieval,
    shared_facility_plan,
)
from app.services.chat_faq import TIMEOUT_REPLY
from app.services.chat_suggestions import select_suggestions
from app.services.chat_nearest_topic import Stage, nearest_topic_for
from app.services.classifier import (
    ClassificationResult,
    ClassifierTimeoutError,
    ClassifierUnavailableError,
    DEFAULT_CLASSIFY_TIMEOUT_SECONDS,
    QuestionClassifier,
)
from app.services.gemini import Gemini
from app.services.knowledge_base import Chunk, build_chunks
from app.services.retrieval import RETRIEVAL_TIMEOUT_SECONDS, RetrievalResult, Retriever

router = APIRouter()


def chunk_log_id(chunk: Chunk) -> str:
    """chatbot-conversation R7.1: an id that names a chunk without any of its text."""
    if chunk.source_type in {"faq", "room"}:
        return chunk.source_id
    if chunk.source_type == "profile":
        # Round 2: profile-gender, profile-nearest_campus, profile-shared-<slug> (no free text).
        return f"profile-{chunk.source_id}"
    return f"summary-{chunk.source_id}"


_SOURCE_ID = re.compile(r"^[A-Za-z0-9_-]{1,80}$")


def source_ids_for(retrieval: RetrievalResult | None) -> list[str]:
    """owner-insights (contract 0.22): the ids of the context chunks, as in the log, at most 10."""
    if retrieval is None:
        return []
    ids: list[str] = []
    for hit in retrieval.hits:
        chunk_id = chunk_log_id(hit.chunk)
        if chunk_id not in ids and _SOURCE_ID.match(chunk_id):
            ids.append(chunk_id)
        if len(ids) == MAX_SOURCE_IDS:
            break
    return ids


def _log_answer(
    response: ChatResponse,
    retrieval: RetrievalResult | None,
    retrieval_off: str | None,
    *,
    history_count: int,
    follow_up: bool,
    judge: str = "-",
    room_query: str | None = None,
) -> None:
    """chatbot-rag R4.3 and chatbot-conversation R7.1: one metadata line per answer, never the
    question, history, reply, or chunk text. Since contract 0.16 also `partial` and the fixed
    tokens of the room computation conditions (R17.8), never the budget amount; since 0.17 the
    FAQ topic set (`topic_set=rules|stay_over|-`, R20.6, R21.4)."""
    top_score, pill = "-", "no"
    topic_set = (retrieval.topic_set if retrieval is not None else None) or "-"
    if retrieval is None:
        hits, sources, failure, chunk_ids = 0, "-", retrieval_off or "-", "-"
    else:
        if retrieval.top_score is not None:
            top_score = f"{retrieval.top_score:.2f}"
        pill = "yes" if retrieval.pill else "no"
        hits = len(retrieval.hits)
        sources = ",".join(sorted({hit.chunk.source_type for hit in retrieval.hits})) or "-"
        failure = retrieval.failure or "-"
        ids: list[str] = []
        for hit in retrieval.hits:
            chunk_id = chunk_log_id(hit.chunk)
            if chunk_id not in ids:
                ids.append(chunk_id)
        chunk_ids = ",".join(ids) or "-"
    get_logger().info(
        "chat_answer answer_path=%s intent=%s reply_type=%s fallback_reason=%s hits=%d sources=%s "
        "chunk_ids=%s top_score=%s pill=%s judge=%s partial=%s room_query=%s topic_set=%s suggestions=%d "
        "history=%d follow_up=%s embedding_failure=%s nearest_topic=%s",
        response.answer_path,
        response.intent,
        response.reply_type,
        response.fallback_reason or "-",
        hits,
        sources,
        chunk_ids,
        top_score,
        pill,
        judge,
        "yes" if response.partial else "no",
        room_query or "-",
        topic_set,
        len(response.suggestions),
        history_count,
        "yes" if follow_up else "no",
        failure,
        response.nearest_topic or "-",
    )


@router.post(
    "/chat",
    operation_id="chat_reply",
    summary="Answer room question",
    response_class=ContractJSONResponse,
    responses={
        200: {"model": ChatResponse, "description": "Jawaban chatbot atau jawaban cadangan FAQ statis."},
        400: {"model": ErrorBody, "description": "Body bukan JSON yang sah atau kosong (BAD_REQUEST)."},
        422: {"model": ErrorBody, "description": "Isi permintaan tidak memenuhi aturan validasi (VALIDATION_ERROR)."},
    },
)
async def chat_reply(body: ChatRequest, request: Request) -> ContractJSONResponse:
    classifier: QuestionClassifier = request.app.state.classifier
    gemini: Gemini = request.app.state.gemini
    settings = request.app.state.settings
    retriever: Retriever | None = getattr(request.app.state, "retriever", None)
    retrieval_off: str | None = getattr(request.app.state, "retrieval_disabled_reason", None)
    retrieval_timeout: float = getattr(request.app.state, "retrieval_timeout_seconds", RETRIEVAL_TIMEOUT_SECONDS)
    classify_timeout: float = getattr(
        request.app.state,
        "classify_timeout_seconds",
        DEFAULT_CLASSIFY_TIMEOUT_SECONDS,
    )
    history_count = len(body.history)

    def reply(
        response: ChatResponse,
        retrieval: RetrievalResult | None,
        follow_up: bool = False,
        *,
        guarded: bool = False,
        judge: str = "-",
        room_query: str | None = None,
        stage: Stage = "plan",
        computed: bool = False,
        keyword: bool = False,
        generated: bool = False,
    ) -> ContractJSONResponse:
        # owner-insights R3.1 (contract 0.22): the nearest topic for every reply; the source ids only
        # when Gemini was given the chunks (`generated`).
        response = response.model_copy(
            update={
                "nearest_topic": nearest_topic_for(
                    body,
                    response,
                    retrieval,
                    stage=stage,
                    computed=computed or room_query is not None,
                    keyword=keyword,
                ),
                "source_ids": source_ids_for(retrieval) if generated else [],
            }
        )
        # A guarded, computed, or rules summary answer never reached retrieval, so no "retrieval off"
        # reason is logged.
        no_search = guarded or room_query is not None or (retrieval is not None and retrieval.topic_set == "rules")
        _log_answer(
            response,
            retrieval,
            None if no_search else retrieval_off,
            history_count=history_count,
            follow_up=follow_up,
            judge=judge,
            room_query=room_query,
        )
        return ContractJSONResponse(response.model_dump(), headers={"Cache-Control": "no-store"})

    # chatbot-conversation R2.1 and R5.6: prompt injection in the message or history, then small
    # talk, before the classifier.
    early = pre_classifier_plan(body)
    if early is not None and early.immediate is not None:
        return reply(early.immediate, None, guarded=True, stage="early")

    classification: ClassificationResult | None = None
    try:
        with anyio.fail_after(classify_timeout):
            classification = await anyio.to_thread.run_sync(
                classifier.classify,
                body.message,
                abandon_on_cancel=True,
            )
    except ClassifierUnavailableError:
        get_logger().warning("Chat classifier unavailable (classifier_unavailable).")
    except (TimeoutError, ClassifierTimeoutError):
        get_logger().warning("Chat classifier unavailable (classifier_timeout).")

    # chatbot-rag R3.1: guards run before any embedding call, so a refused message never
    # leaves kost-ml.
    guarded = guard_plan(body, classification)
    if guarded is not None and guarded.immediate is not None:
        return reply(guarded.immediate, None, guarded=True, stage="guard")

    # chatbot-conversation R4.7: a pill is answered from its own sources, without an embedding call.
    retrieval: RetrievalResult | None = pill_retrieval(body)
    # catalog-reach R11 (contract 0.21, step 4e): a shared facility needs no embedding and no Gemini.
    if retrieval is None:
        shared = shared_facility_plan(body, classification)
        if shared is not None and shared.immediate is not None:
            return reply(shared.immediate, None, guarded=True, stage="shared")
    query, follow_up = retrieval_query_for(body)
    # chatbot-conversation R20 (contract 0.17, step 4d): a general rules question needs no embedding.
    if retrieval is None:
        retrieval = rules_summary_retrieval(body)
    # chatbot-conversation R17 (contract 0.16, step 4c): a computed room question needs no embedding.
    computed = room_query_plan(body, classification) if retrieval is None else None
    if retrieval is not None or computed is not None:
        follow_up = False
    elif retriever is not None:
        # chatbot-rag R1.11: site only adds the location marker; its address is never a chunk.
        chunks = build_chunks(body.rooms, body.faq, body.profile, body.site)
        # chatbot-conversation R12.2: earlier questions ride in the same embedding request.
        earlier = history_queries(body)
        try:
            with anyio.fail_after(retrieval_timeout):
                # An abandoned thread keeps filling the chunk vector cache for the next request.
                retrieval = await anyio.to_thread.run_sync(
                    lambda: retriever.search(query, chunks, earlier),
                    abandon_on_cancel=True,
                )
        except TimeoutError:
            retrieval = RetrievalResult([], "timeout")
        if retrieval.failure is not None:
            get_logger().warning("Chat retrieval unavailable (%s); using the FAQ keyword path.", retrieval.failure)

    plan = computed or prepare_chat_plan(
        body,
        classification,
        retrieval,
        follow_up=follow_up,
        out_of_scope_below=retriever.config.out_of_scope_below if retriever is not None else None,
    )
    if plan.immediate is not None:
        return reply(plan.immediate, retrieval, follow_up, computed=computed is not None)
    # Contract 0.17: the chunks the plan was built from (forced chunks in front, rooms that are not
    # available and were not asked about left out), for the log.
    retrieval = plan.retrieval_used or retrieval

    # The effective classification: for the FAQ keyword path (kost-faq R6) the intent is house_rules.
    effective = plan.classification
    prompt = plan.prompt
    assert effective is not None and prompt is not None
    gemini_timeout = float(settings.gemini_timeout_seconds)

    try:
        with anyio.fail_after(gemini_timeout):
            response_model, log_reason, judge = await anyio.to_thread.run_sync(
                lambda: generate_chat_reply(
                    request=body,
                    classification=effective,
                    prompt=prompt,
                    relevant_rooms=plan.relevant_rooms,
                    gemini=gemini,
                    model_name=settings.gemini_model,
                    timeout_seconds=gemini_timeout,
                    faq_match=plan.faq_match,
                    answer_path=plan.answer_path,
                    context_rooms=plan.context_rooms,
                    suggestions=plan.suggestions,
                    judged=plan.judged,
                    pill_key=plan.pill_key,
                    refused_suggestions=plan.refused_suggestions,
                    recommendation=plan.recommendation,
                    allowed_codes=plan.allowed_codes,
                    topic_set=plan.topic_set,
                ),
                abandon_on_cancel=True,
            )
    except TimeoutError:
        get_logger().warning("Chat fallback (timeout).")
        response_model = ChatResponse(
            reply=TIMEOUT_REPLY,
            reply_type="fallback",
            fallback_reason="timeout",
            intent=effective.intent,  # type: ignore[arg-type]
            confidence=effective.confidence,
            is_confident=effective.is_confident,
            room_codes=[],
            generated_by="static_faq",
            model=None,
            faq_match=plan.faq_match,
            answer_path=plan.answer_path,
            suggestions=list(plan.suggestions),
        )
        return reply(
            response_model,
            retrieval,
            follow_up,
            room_query=plan.room_query,
            computed=computed is not None,
            keyword=plan.faq_match == "keyword",
            generated=True,
        )

    if log_reason is not None:
        get_logger().warning("Chat fallback (%s).", log_reason)
    if plan.pill_key is not None and judge in ("not_answerable", "invalid") and retrieval is not None:
        # chatbot-conversation R11.4: a pill the judge refused is a defect of the pill; ids only.
        ids = ",".join(dict.fromkeys(chunk_log_id(hit.chunk) for hit in retrieval.hits)) or "-"
        get_logger().warning("chat_pill_anomaly pill=%s judge=%s chunk_ids=%s", plan.pill_key, judge, ids)

    return reply(
        response_model,
        retrieval,
        follow_up,
        judge=judge,
        room_query=plan.room_query,
        computed=computed is not None,
        keyword=plan.faq_match == "keyword",
        generated=True,
    )


@router.post(
    "/chat/suggestions",
    operation_id="chat_suggestions",
    summary="Suggest questions",
    response_class=ContractJSONResponse,
    responses={
        200: {"model": ChatSuggestionsResponse, "description": "Pil saran dari topik yang ada datanya."},
        400: {"model": ErrorBody, "description": "Body bukan JSON yang sah atau kosong (BAD_REQUEST)."},
        422: {"model": ErrorBody, "description": "Isi permintaan tidak memenuhi aturan validasi (VALIDATION_ERROR)."},
    },
)
async def chat_suggestions(body: ChatSuggestionsRequest) -> ContractJSONResponse:
    """chatbot-conversation R6.6: the same selection as POST /chat, without Gemini or embeddings."""
    response = ChatSuggestionsResponse(suggestions=select_suggestions(body.rooms, body.faq, body.profile))
    return ContractJSONResponse(response.model_dump(), headers={"Cache-Control": "no-store"})
