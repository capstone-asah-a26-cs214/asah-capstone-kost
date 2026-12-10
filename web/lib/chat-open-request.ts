import { OPEN_CHATBOT_EVENT } from "./chat-text";

// A request to open the chat panel from a secondary "Tanya chatbot" button
// (header, "Ada pertanyaan?" card, room page) can come before the chat
// widget has mounted and attached its listener: the buttons hydrate in their
// own Suspense boundaries, the widget in another, and a window event with no
// listener is lost (public-redesign Task 12, R12.9; logs 1801-1803). The
// request is therefore kept here until the widget is ready (R13.1). The value
// is a boolean, so several clicks before the widget is ready open the panel
// once. The state lives in the tab's memory only.

let widgetReady = false;
let pendingOpen = false;

// Called by the buttons: opens the panel now when the widget listens, or
// keeps one request for the moment it does.
export function requestChatOpen(): void {
  if (widgetReady) {
    window.dispatchEvent(new CustomEvent(OPEN_CHATBOT_EVENT));
    return;
  }
  pendingOpen = true;
}

// Called by the widget once its listener is attached. A waiting request is
// cleared and sent as the open event, so the panel opens once through the
// listener. Returns whether a request was waiting.
export function markChatReady(): boolean {
  widgetReady = true;
  const hadPending = pendingOpen;
  pendingOpen = false;
  if (hadPending) window.dispatchEvent(new CustomEvent(OPEN_CHATBOT_EVENT));
  return hadPending;
}

// Called by the widget when it unmounts (or re-runs its effect).
export function markChatNotReady(): void {
  widgetReady = false;
}
