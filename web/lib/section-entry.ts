// Only enhance sections that started below the viewport. Nothing is hidden
// before hydration or if the observer or the media query is unavailable.
export function watchSectionEntries() {
  if (typeof IntersectionObserver === "undefined" || typeof matchMedia === "undefined") return;
  const motion = matchMedia("screen and (prefers-reduced-motion: no-preference)");
  if (!motion.matches) return;

  const sections = document.querySelectorAll<HTMLElement>('[data-motion-section=""]');
  if (!sections.length) return;

  const observer = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting, boundingClientRect, rootBounds } of entries) {
      const section = target as HTMLElement;
      if (!isIntersecting && boundingClientRect.top >= (rootBounds?.bottom ?? window.innerHeight)) {
        section.dataset.motionSection = "below";
        continue;
      }
      observer.unobserve(target);
      // Do not move a restored scroll position, an anchor or keyboard focus.
      const enter = isIntersecting && motion.matches && section.dataset.motionSection === "below"
        && !section.matches(":target, :focus-within");
      section.dataset.motionSection = enter ? "entered" : "seen";
    }
  });

  function stop() {
    observer.disconnect();
    motion.removeEventListener("change", stop);
    // Printing, a change of preference or restoring a cached route must not
    // restart a finished entrance. Only unreached sections can be observed again.
    for (const section of sections) {
      if (section.dataset.motionSection === "entered") section.dataset.motionSection = "seen";
      if (section.dataset.motionSection === "below") section.dataset.motionSection = "";
    }
  }
  for (const section of sections) observer.observe(section);
  motion.addEventListener("change", stop);
  return stop;
}
