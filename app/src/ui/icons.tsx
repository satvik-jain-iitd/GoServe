// One icon family for every GoServe app (design review, CR-0079, CR-0083): a 24 px grid, round ends, one stroke. The paths are the ones on the approved boards.
import type { ReactNode } from "react";

export const ICONS = {
  pin: <><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.800 7 12 7 12z" /><circle cx="12" cy="10" r="2.500" /></>,
  bell: <><path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.600 1.800H4.400z" /><path d="M10 21a2.200 2.200 0 0 0 4 0" /><path d="M12 3v2" /></>,
  later: <><circle cx="12" cy="12" r="8.500" /><path d="M12 7.500V12l3 2" /></>,
  find: <><circle cx="11" cy="11" r="6.500" /><path d="M20 20l-4.200-4.200" /></>,
  here: <><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2.500" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3" /></>,
  share: <path d="M12 15V4M8 7.500L12 3.500l4 4M6 12v8h12v-8" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  next: <path d="M5 12h14M13 6l6 6-6 6" />,
  prev: <path d="M19 12H5M11 6l-6 6 6 6" />,
  down: <path d="M6 9l6 6 6-6" />,
  check: <path d="M5 12.500l4.500 4.500L19 7.500" />,
  list: <path d="M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01" />,
  edit: <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13 7l4 4" /></>,
  bin: <path d="M5 7h14M10 7V4.500h4V7M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5" />,
  call: <path d="M6.200 4h3l1.500 4-2 1.500a11 11 0 0 0 5.800 5.800l1.500-2 4 1.500v3a1.800 1.800 0 0 1-2 1.800A15.500 15.500 0 0 1 4.400 6 1.800 1.800 0 0 1 6.200 4z" />,
  chat: <path d="M4 5.500h16v11H10l-4.500 3.500v-3.500H4z" />,
  sms: <><path d="M4 5.500h16v11H10l-4.500 3.500v-3.500H4z" /><path d="M8.500 11h.01M12 11h.01M15.500 11h.01" /></>,
  out: <path d="M13 4H6v16h7M10 12h10M16.500 8.500L20 12l-3.500 3.500" />,
  swap: <path d="M7 4v14M3.500 14.500L7 18l3.500-3.500M17 20V6M13.500 9.500L17 6l3.500 3.500" />,
  send: <><path d="M20 4L3.500 11l6.500 2.500L12.500 20z" /><path d="M20 4L10 13.500" /></>,
  retry: <><path d="M19.500 13a7.500 7.500 0 1 1-2-6.500L20 9" /><path d="M20 4v5h-5" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600l1.400 1.400M17 17l1.400 1.400M5.600 18.400L7 17M17 7l1.400-1.400" /></>,
  moon: <path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z" />,
  stay: <path d="M4 11.500L12 5l8 6.500M6.500 10v9h11v-9" />,
  bag: <path d="M6 8h12l1 12H5zM9 8a3 3 0 0 1 6 0" />,
  book: <path d="M7 4h10v16.500l-5-4-5 4z" />,
  more: <path d="M6 12h.01M12 12h.01M18 12h.01" strokeWidth="3" />,
  phone: <><rect x="7" y="2.500" width="10" height="19" rx="2.200" /><path d="M11 18.300h2" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3.500 7l8.500 6 8.500-6" /></>,
  cash: <><rect x="3" y="6.5" width="18" height="11" rx="1.5" /><circle cx="12" cy="12" r="2.6" /><path d="M6 9.5v5M18 9.5v5" /></>,
  qr: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h3v3h-3zM20 14v6h-6" />,
  card: <><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h4" /></>,
  wallet: <path d="M4 7.5h14.5a1.5 1.5 0 0 1 1.5 1.5v8.5a1.5 1.5 0 0 1-1.5 1.5H5.5A1.5 1.5 0 0 1 4 17.5zM4 7.5 15.5 4.5v3M16 13.2h4" />,
  bank: <path d="M4 9.5 12 5l8 4.5zM6 10v7M10 10v7M14 10v7M18 10v7M4 19.5h16" />,
  upi: <><rect x="7" y="3" width="10" height="18" rx="2" /><path d="M10.5 17.8h3M10 11l2 2 2-2M12 7v6" /></>,
  up: <path d="M6 15l6-6 6 6" />,
  go: <path d="M9 6l6 6-6 6" />,
  back: <><path d="M7.500 5.500L4 9l3.500 3.500" /><path d="M4 9h10a5.500 5.500 0 0 1 0 11H8" /></>,
  copy: <><rect x="8.500" y="8.500" width="11" height="11" rx="1.500" /><path d="M15.500 8.500v-4h-11v11h4" /></>,
  power: <path d="M12 4v8M7 6.500a7.500 7.500 0 1 0 10 0" />,
} satisfies Record<string, ReactNode>;
export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 22, stroke = 2, className }: { name: IconName; size?: number; stroke?: number; className?: string }) {
  return <svg className={className} aria-hidden="true" viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">{ICONS[name]}</svg>;
}

/** The GoServe rider (CR-0082): the bag and the helmet in his one terracotta, the bike and the body in the colour of the words around him. speed: he rides, so three lines stand behind him and his wheels show their spokes. */
export function Rider({ width = 58, speed = false, className }: { width?: number; speed?: boolean; className?: string }) {
  return (
    <svg className={className} aria-hidden="true" viewBox="-1 0 46 39" width={width} height={Math.round((width * 39) / 46)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" overflow="visible">
      {speed && <g strokeWidth="1.700" opacity="0.700"><path d="M-9 13h8" /><path d="M-14 22h10" /><path d="M-8 31h6" /></g>}
      <rect x="3" y="10.500" width="11.500" height="11.500" rx="1.500" fill="var(--gs-rider)" stroke="var(--gs-rider)" />
      <path d="M2.300 17h12.900" stroke="#fff" strokeWidth="1.700" strokeLinecap="butt" />
      <circle cx="22.600" cy="7.200" r="3" fill="currentColor" />
      <path d="M17.400 9.600V6.600a4.800 4.800 0 0 1 9.500-1l1.900 1.500H21.800l-1 2.500z" fill="var(--gs-rider)" stroke="var(--gs-rider)" strokeWidth="1.500" />
      <path d="M21 11l-2 12M21 13.500l10 4.500M19 23l7 1 1 7M8 24h13M10 32l3-8M15 32h12l5-14M29.500 18h5.500M33 18l5 14" />
      <g className="ui-wheel"><circle cx="10" cy="32" r="5" />{speed && <path d="M6.800 32h6.400M10 28.800v6.400" strokeWidth="1.200" />}</g>
      <g className="ui-wheel"><circle cx="38" cy="32" r="5" />{speed && <path d="M34.800 32h6.400M38 28.800v6.400" strokeWidth="1.200" />}</g>
    </svg>
  );
}
