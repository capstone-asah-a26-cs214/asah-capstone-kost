"use client";

import { useSyncExternalStore } from "react";
import { BotIcon } from "@/components/ui/icons";
import { requestChatOpen } from "@/lib/chat-open-request";

// The footer and room controls render only with JavaScript and queue
// early clicks until the widget is ready (public-redesign R13.1).
// The compact room action has an icon and an accessible label.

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
        <BotIcon className="h-5 w-5 shrink-0" />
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
      {showIcon && <BotIcon className="h-[18px] w-[18px] shrink-0" />}
      <span>{label}</span>
    </button>
  );
}
