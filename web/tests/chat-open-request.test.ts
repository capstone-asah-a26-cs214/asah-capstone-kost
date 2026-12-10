import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OPEN_CHATBOT_EVENT } from "@/lib/chat-text";

// public-redesign R13.1: a "Tanya chatbot" click before the chat widget is
// ready is queued and opens the panel once; afterwards clicks go straight to
// the widget's listener.

type QueueModule = typeof import("@/lib/chat-open-request");

let target: EventTarget;
let opened: number;
let queue: QueueModule;

beforeEach(async () => {
  target = new EventTarget();
  opened = 0;
  target.addEventListener(OPEN_CHATBOT_EVENT, () => {
    opened += 1;
  });
  vi.stubGlobal("window", target);
  vi.resetModules();
  queue = await import("@/lib/chat-open-request");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("chat open request queue", () => {
  it("sends nothing while the widget is not ready", () => {
    queue.requestChatOpen();
    expect(opened).toBe(0);
  });

  it("turns three clicks before the widget is ready into one open", () => {
    queue.requestChatOpen();
    queue.requestChatOpen();
    queue.requestChatOpen();

    expect(queue.markChatReady()).toBe(true);
    expect(opened).toBe(1);
  });

  it("does not open again when the widget becomes ready a second time", () => {
    queue.requestChatOpen();
    queue.markChatReady();
    queue.markChatNotReady();

    expect(queue.markChatReady()).toBe(false);
    expect(opened).toBe(1);
  });

  it("opens nothing on ready when no click came first", () => {
    expect(queue.markChatReady()).toBe(false);
    expect(opened).toBe(0);
  });

  it("sends each click straight to the listener once the widget is ready", () => {
    queue.markChatReady();
    queue.requestChatOpen();
    queue.requestChatOpen();

    expect(opened).toBe(2);
  });

  it("queues again after the widget unmounts", () => {
    queue.markChatReady();
    queue.markChatNotReady();
    queue.requestChatOpen();

    expect(opened).toBe(0);
    expect(queue.markChatReady()).toBe(true);
    expect(opened).toBe(1);
  });
});
