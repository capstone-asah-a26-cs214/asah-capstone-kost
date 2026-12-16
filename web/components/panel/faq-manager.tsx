"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import {
  createFaqEntryAction,
  setFaqActiveAction,
  setFaqVerificationAction,
  updateFaqEntryAction,
} from "@/app/pengelola/(panel)/actions";
import { Notice } from "@/components/rooms/notice";
import {
  fieldErrorClass,
  fieldHintClass,
  fieldLabelClass,
  primaryButtonClass,
  secondaryButtonClass,
  sectionTitleClass,
  textAreaClass,
  textFieldClass,
} from "@/components/ui/form-styles";
import { callAction } from "@/lib/action-client";
import { formatWibDateTime } from "@/lib/room-format";
import { fieldMessages } from "@/lib/room-form";
import { toFieldErrors } from "@/lib/schemas/errors";
import {
  type AdminFaqEntry,
  FAQ_ADD_BUTTON_LABEL,
  FAQ_CREATED_MESSAGE,
  FAQ_DEACTIVATE_BUTTON_LABEL,
  FAQ_DEACTIVATED_MESSAGE,
  FAQ_REACTIVATE_BUTTON_LABEL,
  FAQ_REACTIVATED_MESSAGE,
  FAQ_SAVE_EDIT_LABEL,
  FAQ_STATUS_LABELS,
  FAQ_TOPIC_OPTIONS,
  FAQ_UNVERIFIED_MESSAGE,
  FAQ_UNVERIFY_BUTTON_LABEL,
  FAQ_UPDATED_MESSAGE,
  FAQ_VERIFIED_MESSAGE,
  FAQ_VERIFY_BUTTON_LABEL,
  faqCreateSchema,
  faqTopicLabel,
  faqUpdateActionSchema,
  type FaqTopic,
  MAX_FAQ_ANSWER_LENGTH,
  MAX_FAQ_QUESTION_LENGTH,
  MAX_FAQ_SOURCE_NOTE_LENGTH,
} from "@/lib/schemas/faq";

// Interactive FAQ manager for /pengelola/faq (spec kost-faq R2.3–R2.7).
// Mobile-first 360 px single column, >= 44 px touch targets, zero new tokens.

const FIX_FIELDS_MESSAGE = "Ada isian FAQ yang perlu diperbaiki. Lihat pesan di setiap kolom.";

type FormValues = {
  topic: FaqTopic;
  question: string;
  answer: string;
  sourceNote: string;
};

const EMPTY_FORM: FormValues = {
  topic: "jenis_kost",
  question: "",
  answer: "",
  sourceNote: "",
};

type BannerState = { tone: "success" | "error"; text: string } | null;

export function FaqManager({ entries }: { entries: readonly AdminFaqEntry[] }) {
  const router = useRouter();
  const [form, setForm] = useState<FormValues>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);
  const [banner, setBanner] = useState<BannerState>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<FormValues>(EMPTY_FORM);
  const [editErrors, setEditErrors] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const inFlight = useRef(false);

  const activeEntries = entries.filter((entry) => entry.active);
  const inactiveEntries = entries.filter((entry) => !entry.active);
  const verifiedActiveCount = activeEntries.filter((entry) => entry.status === "verified").length;
  const draftActiveCount = activeEntries.filter((entry) => entry.status === "draft").length;

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const checked = faqCreateSchema.safeParse(form);
    if (!checked.success) {
      setFormErrors(fieldMessages(toFieldErrors(checked.error)));
      setBanner({ tone: "error", text: FIX_FIELDS_MESSAGE });
      return;
    }
    inFlight.current = true;
    setCreating(true);
    setFormErrors({});
    setBanner(null);
    const result = await callAction(createFaqEntryAction, checked.data);
    inFlight.current = false;
    setCreating(false);
    if (result.ok) {
      setForm(EMPTY_FORM);
      setBanner({ tone: "success", text: FAQ_CREATED_MESSAGE });
      router.refresh();
      return;
    }
    setFormErrors(fieldMessages(result.error.details));
    setBanner({ tone: "error", text: result.error.message });
  }

  function startEdit(entry: AdminFaqEntry) {
    setEditingId(entry.id);
    setEditForm({
      topic: entry.topic,
      question: entry.question,
      answer: entry.answer,
      sourceNote: entry.sourceNote,
    });
    setEditErrors({});
    setBanner(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditErrors({});
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    if (inFlight.current) return;
    const payload = { id, ...editForm };
    const checked = faqUpdateActionSchema.safeParse(payload);
    if (!checked.success) {
      setEditErrors(fieldMessages(toFieldErrors(checked.error)));
      setBanner({ tone: "error", text: FIX_FIELDS_MESSAGE });
      return;
    }
    inFlight.current = true;
    setBusyId(id);
    setEditErrors({});
    setBanner(null);
    const result = await callAction(updateFaqEntryAction, checked.data);
    inFlight.current = false;
    setBusyId(null);
    if (result.ok) {
      setEditingId(null);
      setBanner({ tone: "success", text: FAQ_UPDATED_MESSAGE });
      router.refresh();
      return;
    }
    setEditErrors(fieldMessages(result.error.details));
    setBanner({ tone: "error", text: result.error.message });
  }

  async function handleToggleVerification(entry: AdminFaqEntry) {
    if (inFlight.current) return;
    const nextStatus = entry.status === "verified" ? "draft" : "verified";
    inFlight.current = true;
    setBusyId(entry.id);
    setBanner(null);
    const result = await callAction(setFaqVerificationAction, { id: entry.id, status: nextStatus });
    inFlight.current = false;
    setBusyId(null);
    if (result.ok) {
      setBanner({
        tone: "success",
        text: nextStatus === "verified" ? FAQ_VERIFIED_MESSAGE : FAQ_UNVERIFIED_MESSAGE,
      });
      router.refresh();
      return;
    }
    setBanner({ tone: "error", text: result.error.message });
  }

  async function handleToggleActive(entry: AdminFaqEntry) {
    if (inFlight.current) return;
    const nextActive = !entry.active;
    inFlight.current = true;
    setBusyId(entry.id);
    setBanner(null);
    const result = await callAction(setFaqActiveAction, { id: entry.id, active: nextActive });
    inFlight.current = false;
    setBusyId(null);
    if (result.ok) {
      if (!nextActive && editingId === entry.id) setEditingId(null);
      setBanner({
        tone: "success",
        text: nextActive ? FAQ_REACTIVATED_MESSAGE : FAQ_DEACTIVATED_MESSAGE,
      });
      router.refresh();
      return;
    }
    setBanner({ tone: "error", text: result.error.message });
  }

  return (
    <div className="space-y-6">
      {/* Summary counts */}
      <dl
        data-testid="faq-summary"
        className="motion-trail grid grid-cols-3 gap-2.5 rounded-2xl border border-card-line bg-surface p-4 text-center"
      >
        <div>
          <dt className="text-xs font-semibold text-ink-3">Terverifikasi</dt>
          <dd data-testid="faq-verified-count" className="text-xl font-bold text-available-ink">
            {verifiedActiveCount}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-ink-3">Draf</dt>
          <dd data-testid="faq-draft-count" className="text-xl font-bold text-unconfirmed-ink">
            {draftActiveCount}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-semibold text-ink-3">Tidak aktif</dt>
          <dd data-testid="faq-inactive-count" className="text-xl font-bold text-ink-2">
            {inactiveEntries.length}
          </dd>
        </div>
      </dl>

      {banner && <Notice tone={banner.tone}>{banner.text}</Notice>}

      {/* Add new FAQ form */}
      <section aria-labelledby="add-faq-heading" className="rounded-2xl border border-card-line bg-surface p-4">
        <h2 id="add-faq-heading" className={sectionTitleClass}>
          {FAQ_ADD_BUTTON_LABEL}
        </h2>
        <p className="mt-1 text-[13px] text-ink-2">
          Entri baru disimpan sebagai draf dulu. Tandai terverifikasi agar tampil di halaman Biaya &amp; aturan dan
          dipakai chatbot.
        </p>

        <form onSubmit={handleCreate} noValidate aria-busy={creating} className="mt-4 space-y-4">
          <div className="space-y-1">
            <label htmlFor="faq-new-topic" className={fieldLabelClass}>
              Topik
            </label>
            <select
              id="faq-new-topic"
              value={form.topic}
              disabled={creating}
              onChange={(event) => setForm((cur) => ({ ...cur, topic: event.target.value as FaqTopic }))}
              className={textFieldClass}
            >
              {FAQ_TOPIC_OPTIONS.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
            {formErrors.topic && <p className={fieldErrorClass}>{formErrors.topic}</p>}
          </div>

          <div className="space-y-1">
            <label htmlFor="faq-new-question" className={fieldLabelClass}>
              Pertanyaan
            </label>
            <input
              id="faq-new-question"
              type="text"
              maxLength={MAX_FAQ_QUESTION_LENGTH}
              value={form.question}
              disabled={creating}
              onChange={(event) => setForm((cur) => ({ ...cur, question: event.target.value }))}
              placeholder="Contoh: Apakah ada jam malam?"
              className={textFieldClass}
            />
            {formErrors.question && <p className={fieldErrorClass}>{formErrors.question}</p>}
          </div>

          <div className="space-y-1">
            <label htmlFor="faq-new-answer" className={fieldLabelClass}>
              Jawaban
            </label>
            <textarea
              id="faq-new-answer"
              maxLength={MAX_FAQ_ANSWER_LENGTH}
              value={form.answer}
              disabled={creating}
              onChange={(event) => setForm((cur) => ({ ...cur, answer: event.target.value }))}
              placeholder="Tulis jawaban singkat dan jelas sesuai aturan kost."
              className={textAreaClass}
            />
            <span className={fieldHintClass}>
              Maksimal {MAX_FAQ_ANSWER_LENGTH} karakter. Jangan tulis nomor rekening atau data pribadi penghuni.
            </span>
            {formErrors.answer && <p className={fieldErrorClass}>{formErrors.answer}</p>}
          </div>

          <div className="space-y-1">
            <label htmlFor="faq-new-source" className={fieldLabelClass}>
              Catatan sumber (opsional)
            </label>
            <input
              id="faq-new-source"
              type="text"
              maxLength={MAX_FAQ_SOURCE_NOTE_LENGTH}
              value={form.sourceNote}
              disabled={creating}
              onChange={(event) => setForm((cur) => ({ ...cur, sourceNote: event.target.value }))}
              placeholder="Contoh: Diisi pengelola"
              className={textFieldClass}
            />
            {formErrors.sourceNote && <p className={fieldErrorClass}>{formErrors.sourceNote}</p>}
          </div>

          {/* panel-figma-v4 K19: one filled button at a time. While an entry is
              being changed, its "Simpan perubahan FAQ" is the blue one. */}
          <button
            type="submit"
            disabled={creating}
            className={editingId === null ? primaryButtonClass : `${secondaryButtonClass} h-12 w-full`}
          >
            {creating ? "Menyimpan…" : FAQ_ADD_BUTTON_LABEL}
          </button>
        </form>
      </section>

      {/* Active entries */}
      <section aria-labelledby="active-faq-heading" className="space-y-3">
        <h2 id="active-faq-heading" className={sectionTitleClass}>
          Daftar FAQ aktif ({activeEntries.length})
        </h2>

        {activeEntries.length === 0 ? (
          <p data-testid="faq-empty" className="rounded-2xl border border-card-line bg-surface p-4 text-sm text-ink-2">
            Belum ada entri FAQ aktif. Tambahkan entri baru lewat formulir di atas.
          </p>
        ) : (
          <ul data-testid="faq-active-list" className="space-y-3">
            {activeEntries.map((entry) => {
              const isEditing = editingId === entry.id;
              const isBusy = busyId === entry.id;
              const updatedLabel = formatWibDateTime(entry.updatedAt);

              return (
                <li
                  key={entry.id}
                  data-testid="faq-item"
                  data-faq-id={entry.id}
                  data-faq-status={entry.status}
                  className="space-y-3 rounded-2xl border border-card-line bg-surface p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-full border border-card-line bg-page px-2.5 py-1 text-xs font-bold text-ink-2">
                      {faqTopicLabel(entry.topic)}
                    </span>
                    <span
                      className={
                        entry.status === "verified"
                          ? "inline-flex items-center rounded-full bg-available-bg px-2.5 py-1 text-xs font-bold text-available-ink"
                          : "inline-flex items-center rounded-full border-[1.5px] border-dashed border-unconfirmed-line bg-unconfirmed-bg px-2.5 py-1 text-xs font-bold text-unconfirmed-ink"
                      }
                    >
                      {FAQ_STATUS_LABELS[entry.status]}
                    </span>
                  </div>

                  {isEditing ? (
                    <form
                      onSubmit={(event) => handleSaveEdit(event, entry.id)}
                      noValidate
                      aria-busy={isBusy}
                      className="space-y-3"
                    >
                      <div className="space-y-1">
                        <label htmlFor={`edit-topic-${entry.id}`} className={fieldLabelClass}>
                          Topik
                        </label>
                        <select
                          id={`edit-topic-${entry.id}`}
                          value={editForm.topic}
                          disabled={isBusy}
                          onChange={(event) =>
                            setEditForm((cur) => ({ ...cur, topic: event.target.value as FaqTopic }))
                          }
                          className={textFieldClass}
                        >
                          {FAQ_TOPIC_OPTIONS.map((option) => (
                            <option key={option.key} value={option.key}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                        {editErrors.topic && <p className={fieldErrorClass}>{editErrors.topic}</p>}
                      </div>

                      <div className="space-y-1">
                        <label htmlFor={`edit-question-${entry.id}`} className={fieldLabelClass}>
                          Pertanyaan
                        </label>
                        <input
                          id={`edit-question-${entry.id}`}
                          type="text"
                          maxLength={MAX_FAQ_QUESTION_LENGTH}
                          value={editForm.question}
                          disabled={isBusy}
                          onChange={(event) => setEditForm((cur) => ({ ...cur, question: event.target.value }))}
                          className={textFieldClass}
                        />
                        {editErrors.question && <p className={fieldErrorClass}>{editErrors.question}</p>}
                      </div>

                      <div className="space-y-1">
                        <label htmlFor={`edit-answer-${entry.id}`} className={fieldLabelClass}>
                          Jawaban
                        </label>
                        <textarea
                          id={`edit-answer-${entry.id}`}
                          maxLength={MAX_FAQ_ANSWER_LENGTH}
                          value={editForm.answer}
                          disabled={isBusy}
                          onChange={(event) => setEditForm((cur) => ({ ...cur, answer: event.target.value }))}
                          className={textAreaClass}
                        />
                        {editErrors.answer && <p className={fieldErrorClass}>{editErrors.answer}</p>}
                      </div>

                      <div className="space-y-1">
                        <label htmlFor={`edit-source-${entry.id}`} className={fieldLabelClass}>
                          Catatan sumber
                        </label>
                        <input
                          id={`edit-source-${entry.id}`}
                          type="text"
                          maxLength={MAX_FAQ_SOURCE_NOTE_LENGTH}
                          value={editForm.sourceNote}
                          disabled={isBusy}
                          onChange={(event) => setEditForm((cur) => ({ ...cur, sourceNote: event.target.value }))}
                          className={textFieldClass}
                        />
                        {editErrors.sourceNote && <p className={fieldErrorClass}>{editErrors.sourceNote}</p>}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button type="submit" disabled={isBusy} className={`${primaryButtonClass} w-auto flex-1`}>
                          {isBusy ? "Menyimpan…" : FAQ_SAVE_EDIT_LABEL}
                        </button>
                        <button type="button" disabled={isBusy} onClick={cancelEdit} className={secondaryButtonClass}>
                          Batal
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <div className="space-y-1">
                        <p className="text-base font-bold text-ink">{entry.question}</p>
                        <p className="text-sm leading-relaxed text-ink-2">{entry.answer}</p>
                      </div>

                      {(entry.sourceNote || updatedLabel) && (
                        <p className="text-xs text-ink-3">
                          {entry.sourceNote ? `Sumber: ${entry.sourceNote}` : ""}
                          {entry.sourceNote && updatedLabel ? " · " : ""}
                          {updatedLabel ? `Diperbarui ${updatedLabel}` : ""}
                        </p>
                      )}

                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => startEdit(entry)}
                          className={secondaryButtonClass}
                        >
                          Ubah
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleVerification(entry)}
                          className={secondaryButtonClass}
                        >
                          {entry.status === "verified" ? FAQ_UNVERIFY_BUTTON_LABEL : FAQ_VERIFY_BUTTON_LABEL}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleActive(entry)}
                          className={secondaryButtonClass}
                        >
                          {FAQ_DEACTIVATE_BUTTON_LABEL}
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Inactive entries */}
      {inactiveEntries.length > 0 && (
        <section
          aria-labelledby="inactive-faq-heading"
          data-testid="faq-inactive-section"
          className="space-y-3 rounded-2xl bg-inactive-bg p-4"
        >
          <h2 id="inactive-faq-heading" className={sectionTitleClass}>
            FAQ tidak aktif ({inactiveEntries.length})
          </h2>
          <p className="text-[13px] text-ink-2">
            Entri tidak aktif tidak tampil di halaman publik dan tidak dikirim ke chatbot.
          </p>
          <ul className="space-y-3">
            {inactiveEntries.map((entry) => {
              const isBusy = busyId === entry.id;
              return (
                <li
                  key={entry.id}
                  data-testid="faq-inactive-item"
                  data-faq-id={entry.id}
                  className="space-y-2 rounded-2xl border border-card-line bg-surface p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-full border border-card-line bg-page px-2.5 py-1 text-xs font-bold text-ink-2">
                      {faqTopicLabel(entry.topic)}
                    </span>
                    <span className="text-xs font-semibold text-ink-3">{FAQ_STATUS_LABELS[entry.status]}</span>
                  </div>
                  <p className="text-sm font-bold text-ink">{entry.question}</p>
                  <p className="text-sm text-ink-2">{entry.answer}</p>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleToggleActive(entry)}
                    className={secondaryButtonClass}
                  >
                    {FAQ_REACTIVATE_BUTTON_LABEL}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
