import { readChatRequest } from "@/lib/server/chat-request";
import { AppError } from "@/lib/server/errors";
import { appErrorResponse, errorResponse } from "@/lib/server/http";

// POST /api/chat (requirement 13, docs/api-contract.md section 2.2).
//
// Task 44: validation only (lib/server/chat-request.ts). Every answer is an
// error answer from lib/server/http.ts, so none is cached.

// Temporary until task 47 joins the quota and kost-ml ([turunan] T48).
const CHAT_NOT_READY_MESSAGE = "Chatbot belum siap dipakai.";

export async function POST(request: Request): Promise<Response> {
  try {
    await readChatRequest(request);
    return errorResponse(501, "INTERNAL_ERROR", CHAT_NOT_READY_MESSAGE);
  } catch (error) {
    if (error instanceof AppError) return appErrorResponse(error);
    throw error;
  }
}
