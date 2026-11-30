// Item 17 draft (1 Dec): one-line icons for the kitchen and rider sign-in, on the same lime disc as the alerts bell (.ui-bellbadge, 24 grid, stroke 1.8, round caps, 48 px).
const S = { width: 48, height: 48, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export function KadhaiIcon() {
  return (
    <span aria-hidden="true" className="ui-bellbadge ui-hero-abs">
      <svg {...S}><path d="M3 12h18" /><path d="M4 12c0 4 3 7 8 7s8-3 8-7" /><path d="M2 12h2M20 12h2" /><path d="M9 8c-1-1 1-2 0-3M15 8c-1-1 1-2 0-3" /></svg>
    </span>
  );
}

export function ScooterIcon() {
  return (
    <span aria-hidden="true" className="ui-bellbadge ui-hero-abs">
      <svg {...S}><circle cx="6" cy="17" r="2.5" /><circle cx="18" cy="17" r="2.5" /><path d="M8.5 17H15M18 17l-2-9h-2.5M13 8" /><path d="M5 8h5v5H5z" /></svg>
    </span>
  );
}
