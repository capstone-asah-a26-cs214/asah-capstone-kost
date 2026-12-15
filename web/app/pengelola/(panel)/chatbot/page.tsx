import { DocumentSuspense as Suspense } from "@/components/ui/document-suspense";
import { ChatAnswersView } from "@/components/chat-answers/chat-answers-view";
import { AdminGate } from "@/components/panel/admin-gate";
import { LoadFailed } from "@/components/rooms/load-failed";
import { CHAT_ANSWERS_ROUTE } from "@/lib/chat-topics";
import type { RawSearchParams } from "@/lib/room-filter";
import { auditAnswers } from "@/lib/server/answer-audit";
import { listRecentChatAnswers } from "@/lib/server/chat-answers";
import { AppError } from "@/lib/server/errors";

// /pengelola/chatbot (spec owner-insights R4.7 to R4.9, R4.12). Admin-only
// page checked via AdminGate inside Suspense; reads the latest chatAnswers on
// every request. Only an explicit audit invokes kost-ml.

const LOADING_TEXT = "Memuat riwayat jawaban chatbot…";
const FAILED_TITLE = "Riwayat jawaban chatbot belum bisa dimuat";

type PageProps = { searchParams: Promise<RawSearchParams> };

export default function ChatAnswersPage({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<ChatAnswersLoading />}>
      <AdminGate>{() => <ChatAnswersSection searchParams={searchParams} />}</AdminGate>
    </Suspense>
  );
}

function ChatAnswersLoading() {
  return (
    <p role="status" className="text-sm text-ink-2">
      {LOADING_TEXT}
    </p>
  );
}

async function ChatAnswersSection({ searchParams }: PageProps) {
  const checking = (await searchParams).audit === "1";
  let answers: Awaited<ReturnType<typeof listRecentChatAnswers>>;
  try {
    answers = await listRecentChatAnswers();
  } catch (error) {
    if (error instanceof AppError && error.code === "SERVICE_UNAVAILABLE") {
      return <LoadFailed title={FAILED_TITLE} message={error.message} retryHref={CHAT_ANSWERS_ROUTE} />;
    }
    throw error;
  }
  const audit = checking && answers.length ? await auditAnswers(answers) : undefined;
  return <ChatAnswersView answers={answers} audit={audit} />;
}
