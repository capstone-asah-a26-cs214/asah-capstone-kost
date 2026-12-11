// panel-figma-v4 R7.4, R7.5, R8.7 ([turunan PF18]): the outcome of one extra
// read of the dashboard. `ok: false` means the read could not reach its data
// source; the card or the item of that read says so, and never shows a 0.
// A plain type, so the pure dashboard modules and the views can use it.

export type Settled<T> = { ok: true; value: T } | { ok: false };

export const settledOk = <T>(value: T): Settled<T> => ({ ok: true, value });
export const SETTLED_FAILED: { ok: false } = { ok: false };
