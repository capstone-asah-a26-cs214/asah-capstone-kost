"use client";

import { useSyncExternalStore } from "react";
import { MessageIcon } from "@/components/ui/icons";
import { requestChatOpen } from "@/lib/chat-open-request";

// Client trigger button for secondary chatbot entry points (desktop/tablet
// header, mobile "Ada pertanyaan?" card, and room detail panel; spec
// responsive-public R4.4, model-service-chatbot R4.1). Uses
// useSyncExternalStore so SSR / no-JS renders null (zero dead buttons).
// A click before the chat widget is ready is queued, not lost
// (public-redesign R13.1, lib/chat-open-request.ts).
// public-figma-v4 R4.1: the "icon" variant shows only the chat icon and names
// itself through aria-label (the phone header).

const subscribeNoop = () => () => {};
const useIsClient = () => useSyncExternalStore(subscribeNoop, () => true, () => false);

type Props = {
  label: string;
  className?: string;
  showIcon?: boolean;
  testId?: string;
  variant?: "text" | "icon";
};

export function OpenChatButton({ label, className, showIcon = false, testId, variant = "text" }: Props) {
  const mounted = useIsClient();
  if (!mounted) return null;

  if (variant === "icon") {
    return (
      <button type="button" onClick={requestChatOpen} data-testid={testId} aria-label={label} className={className}>
        <MessageIcon className="h-5 w-5 shrink-0" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={requestChatOpen}
      data-testid={testId}
      className={className}
    >
      {showIcon && <MessageIcon className="h-4 w-4 shrink-0" />}
      <span>{label}</span>
    </button>
  );
}
