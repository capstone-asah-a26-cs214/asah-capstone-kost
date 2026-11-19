// A stand-in for the cookie store that `cookies()` from next/headers returns
// in a Server Action or route handler. Tests install it with
//
//   vi.mock("next/headers", () => ({ cookies: async () => jar.store }));
//
// and read back what the code under test set or deleted.

export type CookieRecord = { name: string; value: string; options?: Record<string, unknown> };

export class TestCookieStore {
  private readonly values = new Map<string, string>();
  readonly sets: CookieRecord[] = [];
  readonly deleted: string[] = [];

  constructor(initial: Record<string, string> = {}) {
    for (const [name, value] of Object.entries(initial)) this.values.set(name, value);
  }

  get(name: string): { name: string; value: string } | undefined {
    const value = this.values.get(name);
    return value === undefined ? undefined : { name, value };
  }

  has(name: string): boolean {
    return this.values.has(name);
  }

  set(name: string, value: string, options?: Record<string, unknown>): this {
    this.values.set(name, value);
    this.sets.push(options ? { name, value, options } : { name, value });
    return this;
  }

  delete(name: string): this {
    this.values.delete(name);
    this.deleted.push(name);
    return this;
  }
}
