import { afterEach, describe, expect, it, vi } from "vitest";
import { watchSectionEntries } from "@/lib/section-entry";

function section(focused = false) {
  return { dataset: { motionSection: "" }, matches: () => focused };
}

function setup(sections: ReturnType<typeof section>[], enabled = true) {
  const observe = vi.fn();
  const unobserve = vi.fn();
  const disconnect = vi.fn();
  const addEventListener = vi.fn();
  const removeEventListener = vi.fn();
  const media = { matches: enabled, addEventListener, removeEventListener };
  let notify!: (entries: object[]) => void;
  vi.stubGlobal("matchMedia", () => media);
  vi.stubGlobal("document", { querySelectorAll: () => sections });
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: typeof notify) { notify = callback; }
    observe = observe;
    unobserve = unobserve;
    disconnect = disconnect;
  });

  const stop = watchSectionEntries();
  function move(target: ReturnType<typeof section>, top: number, isIntersecting: boolean) {
    notify([{ target, boundingClientRect: { top }, rootBounds: { bottom: 800 }, isIntersecting }]);
  }
  return { move, stop, observe, unobserve, disconnect, media };
}

afterEach(() => vi.unstubAllGlobals());

describe("section entrance", () => {
  it("leaves the first viewport, restored position, focus and anchor destinations still", () => {
    const first = section();
    const above = section();
    const focused = section(true);
    const { move, unobserve } = setup([first, above, focused]);
    move(first, 40, true);
    move(above, -600, false);
    move(focused, 900, false);
    move(focused, 100, true);
    for (const item of [first, above, focused]) {
      expect(item.dataset.motionSection).toBe("seen");
      expect(unobserve).toHaveBeenCalledWith(item);
    }
  });

  it("observes once, only from below, and clears completed animations on a change of media", () => {
    const card = section();
    const later = section();
    const { move, observe, unobserve, media, disconnect } = setup([card, later]);
    expect(observe).toHaveBeenCalledTimes(2);
    move(card, 840, false);
    move(later, 1200, false);
    expect(unobserve).not.toHaveBeenCalled();
    move(card, 798, true);
    expect(card.dataset.motionSection).toBe("entered");
    expect(unobserve).toHaveBeenCalledExactlyOnceWith(card);
    const stop = media.addEventListener.mock.calls[0][1];
    media.matches = false;
    stop();
    expect(card.dataset.motionSection).toBe("seen");
    expect(later.dataset.motionSection).toBe("");
    expect(disconnect).toHaveBeenCalledOnce();
    expect(media.removeEventListener).toHaveBeenCalledWith("change", stop);
  });

  it("is optional without browser support, with reduced motion or when there are no sections", () => {
    const card = section();
    expect(setup([card], false).observe).not.toHaveBeenCalled();
    expect(setup([]).stop).toBeUndefined();
    vi.stubGlobal("IntersectionObserver", undefined);
    expect(watchSectionEntries()).toBeUndefined();
    expect(card.dataset.motionSection).toBe("");
  });
});
