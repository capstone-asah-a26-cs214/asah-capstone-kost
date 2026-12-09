// Back layer of the catalogue opening (spec public-refresh R3.1, R3.2;
// design.md 6): a plain drawing of two houses, one in front of the other.
// It is a picture of the idea "two houses", not a plan or a view of the real
// buildings: no room count, no house number, no colours of the real kost, and
// no text inside. Decorative only, so screen readers skip it.
//
// The class hero-houses carries the one scroll-driven motion of the public
// pages (globals.css).

export function HeroHouses({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 320 160"
      aria-hidden="true"
      focusable="false"
      data-testid="hero-houses"
      className={`hero-houses pointer-events-none${className ? ` ${className}` : ""}`}
    >
      <g className="stroke-ink-3" strokeOpacity={0.55} strokeWidth={2} strokeLinejoin="round">
        {/* Back house: larger, on the right, partly behind the front one. */}
        <polygon points="142,64 216,20 290,64" className="fill-card-line" />
        <rect x="152" y="62" width="128" height="88" className="fill-surface" />
        <rect x="186" y="78" width="20" height="18" className="fill-backdrop" />
        <rect x="222" y="78" width="20" height="18" className="fill-backdrop" />
        <rect x="250" y="78" width="20" height="18" className="fill-backdrop" />
        <rect x="236" y="112" width="22" height="38" className="fill-backdrop" />

        {/* Front house: smaller, on the left, in front. */}
        <polygon points="48,88 114,46 180,88" className="fill-card-line" />
        <rect x="58" y="86" width="112" height="64" className="fill-surface" />
        <rect x="70" y="100" width="20" height="18" className="fill-backdrop" />
        <rect x="138" y="100" width="20" height="18" className="fill-backdrop" />
        <rect x="103" y="114" width="22" height="36" className="fill-backdrop" />
      </g>
      <line x1="16" y1="150" x2="304" y2="150" className="stroke-ink-3" strokeOpacity={0.55} strokeWidth={2} />
    </svg>
  );
}
