// Masks a chatbot answer before it is stored in chatAnswers (spec
// owner-insights R4.3, contract 0.22). Pure: the address comes from the
// caller's configuration, nothing is read here.
//
// Order: the configured address, then map and WhatsApp links, then email
// addresses, then long digit runs (phone or account numbers), then the length
// cap. Prices such as "Rp700.000" have fewer than 9 digits and stay.

export const MAX_CHAT_ANSWER_LENGTH = 2000;
export const ADDRESS_MASK = "[alamat]";
export const PRIVATE_MASK = "[disamarkan]";

const LINK_PATTERN = /\bhttps?:\/\/[^\s)]+|\b(?:wa\.me|(?:maps\.app\.)?goo\.gl|g\.page|maps\.google\.[a-z.]+)\/[^\s)]*/gi;
const MASKED_LINK = /maps|goo\.gl|g\.page|wa\.me/i;
const TRAILING_PUNCTUATION = /[.,;:!?]+$/;
const EMAIL_PATTERN = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Nine or more digits, each pair separated by at most one space, dot, or dash,
// with an optional leading "+": 0812-3456-7890, +62 812 3456 7890, 1234567890.
const LONG_DIGITS_PATTERN = /\+?\d(?:[\s.-]?\d){8,}/g;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function addressPattern(address: string): RegExp | null {
  const words = address.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  return new RegExp(words.map(escapeRegExp).join("\\s+"), "gi");
}

export function redactChatAnswer(text: string, address: string | null | undefined): string {
  let result = text;
  const pattern = address ? addressPattern(address) : null;
  if (pattern) result = result.replace(pattern, ADDRESS_MASK);
  result = result.replace(LINK_PATTERN, (match) => {
    // Sentence punctuation right after a link stays outside it.
    const link = match.replace(TRAILING_PUNCTUATION, "");
    return MASKED_LINK.test(link) ? `${PRIVATE_MASK}${match.slice(link.length)}` : match;
  });
  result = result.replace(EMAIL_PATTERN, PRIVATE_MASK);
  result = result.replace(LONG_DIGITS_PATTERN, PRIVATE_MASK);
  const characters = Array.from(result);
  if (characters.length > MAX_CHAT_ANSWER_LENGTH) {
    result = `${characters.slice(0, MAX_CHAT_ANSWER_LENGTH - 1).join("")}…`;
  }
  return result;
}
