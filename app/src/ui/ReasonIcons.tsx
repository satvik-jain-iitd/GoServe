// The small signs of the reasons (CR-0103), as drawn.
import type { ReasonIcon as Name } from "../lib/orderEnd";

const D: Record<Name, React.ReactNode> = {
  taste: <path d="M7 3v7a2.500 2.500 0 0 0 5 0V3M9.500 3v18M17 21v-7M17 14c-2 0-2.500-2-2.500-5S15.500 3 17 3z" />,
  hot: <><path d="M8 4c-1.500 2 1.500 3 0 5M12 4c-1.500 2 1.500 3 0 5M16 4c-1.500 2 1.500 3 0 5" /><path d="M4 13h16a8 7 0 0 1-16 0z" /></>,
  bowl: <><path d="M3.500 11h17a8.500 8 0 0 1-17 0zM8 19.500h8" /><path d="M7 8c1-2 3-3 5-3s4 1 5 3" /></>,
  box: <><path d="M4 8l8-4 8 4v8l-8 4-8-4z" /><path d="M4 8l8 4 8-4M12 12v8" /></>,
  rupee: <path d="M7 5h10M7 9h10M7 5h3.500a4 4 0 0 1 0 8H7l7 7" />,
  pen: <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13 7l4 4" /></>,
  leaf: <><path d="M5 19c0-9 5-14 14-14 0 9-5 14-14 14z" /><path d="M5 19l7-7" /></>,
  cold: <path d="M12 3v18M4.500 7.500l15 9M19.500 7.500l-15 9" />,
  bag: <><path d="M6 8h12l1 12H5zM9 8a3 3 0 0 1 6 0" /><path d="M10 13.500l4 3.500M14 13.500L10 17" /></>,
  drop: <path d="M12 3.500s6 6.500 6 10.500a6 6 0 0 1-12 0c0-4 6-10.500 6-10.500z" />,
  clock: <><circle cx="12" cy="12" r="8.500" /><path d="M12 7.500V12l3 2" /></>,
  smile: <><circle cx="12" cy="12" r="8.500" /><path d="M8.500 14c1 1.500 2.200 2 3.500 2s2.500-.5 3.500-2M9 9.500h.01M15 9.500h.01" /></>,
  sad: <><circle cx="12" cy="12" r="8.500" /><path d="M8.500 16c1-1.500 2.200-2 3.500-2s2.500.5 3.500 2M9 9.500h.01M15 9.500h.01" /></>,
  care: <path d="M12 20s-7.500-4.500-7.500-10A4 4 0 0 1 12 7.500 4 4 0 0 1 19.500 10c0 5.500-7.500 10-7.500 10z" />,
  pin: <><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.800 7 12 7 12z" /><circle cx="12" cy="10" r="2.500" /></>,
  neat: <path d="M8 4l4 2.500L16 4l4 3-2 3.500-1.500-.8V20h-9V9.700L6 10.500 4 7z" />,
};
export const ReasonSign = ({ name }: { name: Name }) => <svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{D[name]}</svg>;
export const Camera = () => <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z" /><circle cx="12" cy="13" r="3.400" /></svg>;
