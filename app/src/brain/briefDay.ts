// F5-S03: the brief is always about yesterday on the India clock (web: MA/0017_day_numbers.sql:5, d7bd1305).
import { addDays, istDayOf, istWeekdayOf, type IsoTime, type IstDay } from "./time";

const BRIEF_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const BRIEF_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** The India day before the day of `at`. */
export const briefDayOf = (at: IsoTime): IstDay => addDays(istDayOf(at), -1);

/** The same weekday one week earlier. */
export const briefWeekBefore = (day: IstDay): IstDay => addDays(day, -7);

/** "Thu 10 Dec". No Intl, no locale. */
export function briefTitleOf(day: IstDay): string {
  const [, m, d] = day.split("-").map(Number);
  return `${BRIEF_WEEKDAYS[istWeekdayOf(`${day}T12:00:00+05:30`)]} ${d} ${BRIEF_MONTHS[m - 1]}`;
}
