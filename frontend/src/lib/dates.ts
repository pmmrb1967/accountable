const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const pad = (n: number) => String(n).padStart(2, "0");

/** The browser's local date as YYYY-MM-DD (spec concern 11). */
export function todayISO(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Value for a datetime-local input, in local time. */
export function localDateTimeInput(d: Date = new Date()): string {
  return `${todayISO(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parts(iso: string): { y: number; m: number; d: number } {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return { y, m, d };
}

function addDays(iso: string, days: number): string {
  const { y, m, d } = parts(iso);
  return todayISO(new Date(y, m - 1, d + days));
}

/** "27 Nov 2026" */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const { y, m, d } = parts(iso);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "Today, 10:12", "Yesterday, 16:05" or "25 Nov 2026, 11:40". */
export function formatWhen(iso: string, today: string): string {
  const day = iso.slice(0, 10);
  const time = iso.slice(11, 16);
  if (day === today) return `Today, ${time}`;
  if (day === addDays(today, -1)) return `Yesterday, ${time}`;
  return `${formatDate(day)}, ${time}`;
}

/** Follow-up dates: "Today" or "2 Dec 2026". */
export function formatDue(iso: string, today: string): string {
  return iso === today ? "Today" : formatDate(iso);
}

/** "Friday 27 Nov 2026" */
export function formatLongDay(iso: string): string {
  const { y, m, d } = parts(iso);
  const weekday = new Date(y, m - 1, d).toLocaleDateString("en-GB", {
    weekday: "long",
  });
  return `${weekday} ${formatDate(iso)}`;
}

/** A record's created_at or updated_at, stored in UTC without a zone, as the
 * local day: "3 Dec 2026". */
export function formatStamp(iso: string): string {
  const zoned = /[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`;
  return formatDate(todayISO(new Date(zoned)));
}
