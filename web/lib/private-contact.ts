// Patterns for private contact details in free text, shared by the chatbot
// answer mask (spec owner-insights R4.3) and the maintenance note check (spec
// maintenance-log R2.1). Pure: no server or browser dependencies.

export const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Nine or more digits, each pair separated by at most one space, dot, or dash,
// with an optional leading "+": 0812-3456-7890, +62 812 3456 7890, 1234567890.
export const LONG_DIGITS_PATTERN = /\+?\d(?:[\s.-]?\d){8,}/g;

// True when the text holds an email address or a phone-like digit run.
// String.match with a /g pattern always starts at the beginning, so the
// shared lastIndex of the patterns is never involved.
export function containsPrivateContact(text: string): boolean {
  return text.match(EMAIL_PATTERN) !== null || text.match(LONG_DIGITS_PATTERN) !== null;
}
