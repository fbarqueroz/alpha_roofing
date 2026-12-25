/* Todas las fechas del negocio se interpretan en hora de Chicago (Central Illinois),
   aunque el servidor (Netlify) corra en UTC. */
export const TZ = "America/Chicago";

const parts = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

export function tzParts(date: Date) {
  const get = (t: string) => Number(parts.formatToParts(date).find((p) => p.type === t)!.value);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour") % 24 };
}

function offsetMinutes(utcMs: number) {
  const ps = parts.formatToParts(new Date(utcMs));
  const g = (t: string) => Number(ps.find((p) => p.type === t)!.value);
  const asUtc = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour") % 24, g("minute"), g("second"));
  return (asUtc - utcMs) / 60000;
}

/* Instante UTC que corresponde a "y-m-d hh:mm" en hora de Chicago. */
export function zonedToUtc(y: number, m: number, d: number, hh = 0, mm = 0): Date {
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const off1 = offsetMinutes(guess);
  let t = guess - off1 * 60000;
  const off2 = offsetMinutes(t);
  if (off2 !== off1) t = guess - off2 * 60000;
  return new Date(t);
}

export const monthKey = (date: Date) => {
  const { y, m } = tzParts(date);
  return `${y}-${String(m).padStart(2, "0")}`;
};

export function startOfMonth(y: number, m: number) {
  return zonedToUtc(y, m, 1, 0, 0);
}

/* Claves "YYYY-MM" de los últimos n meses (el actual incluido), del más viejo al más nuevo. */
export function lastMonthKeys(now: Date, n: number): string[] {
  const { y, m } = tzParts(now);
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const idx = y * 12 + (m - 1) - i;
    out.push(`${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`);
  }
  return out;
}
export const yearKeys = (y: number) => Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, "0")}`);

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const monthName = (key: string) => MONTHS[Number(key.slice(5, 7)) - 1];
export const monthShort = (key: string) => monthName(key).slice(0, 3);
export const monthLong = (key: string) => `${monthName(key)} ${key.slice(0, 4)}`;

const dFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, month: "short", day: "numeric", year: "numeric" });
const dtFmt = new Intl.DateTimeFormat("en-US", { timeZone: TZ, month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
export const fmtDate = (d: Date | null | undefined) => (d ? dFmt.format(d) : "—");
export const fmtDateTime = (d: Date | null | undefined) => (d ? dtFmt.format(d) : "—");

/* <input type="date"> */
export function dateInputValue(d: Date | null | undefined) {
  if (!d) return "";
  const { y, m, d: day } = tzParts(d);
  return `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
export function parseDateInput(s: string | undefined | null): Date | null {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return null;
  const date = zonedToUtc(y, mo, d, 12, 0); // mediodía: evita saltos por huso horario
  return tzParts(date).d === d ? date : null;
}

export const daysBetween = (from: Date, to: Date) => Math.floor((to.getTime() - from.getTime()) / 86_400_000);
