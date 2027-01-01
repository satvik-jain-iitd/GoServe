// F1: time helpers (architecture.md 4.1). Pure: a time always comes in as an argument.
// India is a fixed shift of 330 minutes with no summer time (as istDayStart in api-client liveAdmin.ts).
// The web's own buckets are the India day and hour: MA/0017_day_numbers.sql:5, MA/0032_dispatch_batch.sql:54,64 (d7bd1305).

/** A moment, as an ISO string with its zone, as the server sends it: "2026-12-11T07:30:00.000Z". */
export type IsoTime = string;
/** A calendar day in India: "2026-12-11". */
export type IstDay = string;
/** An hour of the India clock, 0 to 23. */
export type IstHour = number;
/** 0 is Sunday, 6 is Saturday, on the India calendar. */
export type IstWeekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

const IST_MS = 330 * 60_000;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/** True for an ISO time with its zone that is a real moment. */
export const isIsoTime = (at: unknown): at is IsoTime => typeof at === "string" && ISO.test(at) && !Number.isNaN(Date.parse(at));

/** The India wall clock of a moment, read with getUTC* parts. */
const ist = (at: IsoTime) => new Date(Date.parse(at) + IST_MS);
export const istDayOf = (at: IsoTime): IstDay => ist(at).toISOString().slice(0, 10);
export const istHourOf = (at: IsoTime): IstHour => ist(at).getUTCHours();
export const istWeekdayOf = (at: IsoTime): IstWeekday => ist(at).getUTCDay() as IstWeekday;

/** Minutes from one moment to another, with a sign and no rounding. */
export const minutesBetween = (from: IsoTime, to: IsoTime): number => (Date.parse(to) - Date.parse(from)) / 60_000;

/** A slot's name: the India day, a "T", the India hour in two digits: "2026-12-11T13". It sorts as text. */
export type SlotKey = string;
/** One India clock hour of one India day. `from` is inside it, `to` is not. */
export type Slot = { key: SlotKey; day: IstDay; hour: IstHour; from: IsoTime; to: IsoTime };
/** A meal: a group of hours. The hours of each meal live in params. */
export type DayPart = "breakfast" | "lunch" | "snacks" | "dinner" | "late";
/** What is counted: all orders, the riders needed, or one dish. */
export type ForecastOf = "orders" | "riders" | `dish:${string}`;
/** What really happened in one slot. */
export type SlotCount = { kitchenId: string; slot: SlotKey; of: ForecastOf; count: number };
/** What a forecast says for one slot: always a range, and how many past days it stood on (0 means a default). */
export type SlotForecast = { kitchenId: string; slot: SlotKey; of: ForecastOf; mid: number; lo: number; hi: number; days: number };

const HOUR_MS = 3_600_000;
const pad2 = (n: number) => String(n).padStart(2, "0");

export const slotKeyOf = (at: IsoTime): SlotKey => `${istDayOf(at)}T${pad2(istHourOf(at))}`;

export function slotOf(key: SlotKey): Slot {
  const day = key.slice(0, 10), hour = Number(key.slice(11, 13));
  const [y, m, d] = day.split("-").map(Number);
  const from = Date.UTC(y, m - 1, d, hour) - IST_MS;
  return { key, day, hour, from: new Date(from).toISOString(), to: new Date(from + HOUR_MS).toISOString() };
}

export const slotsOfDay = (day: IstDay): Slot[] => Array.from({ length: 24 }, (_, h) => slotOf(`${day}T${pad2(h)}`));

/** The India day n days later (n may be below zero). */
export function addDays(day: IstDay, n: number): IstDay {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
