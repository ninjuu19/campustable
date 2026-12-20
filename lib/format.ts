/** Client-safe IST formatting (no Node-only deps). */
const time = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true });
const dayTime = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", hour: "numeric", minute: "2-digit", hour12: true });

export const fmtClock = (d: string | number | Date) => time.format(new Date(d)).replace(" ", " ").toLowerCase();
export const fmtDay = (d: string | number | Date) => dayTime.format(new Date(d)).toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
const weekday = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" });
export const fmtWeekday = (d: string | number | Date) => weekday.format(new Date(d));
export const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export function countdown(ms: number): string {
  if (ms <= 0) return "0:00";
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m left`;
  if (m >= 5) return `${m} min left`;
  return `${m}:${String(sec).padStart(2, "0")} left`;
}

export const MEAL_LABEL: Record<string, string> = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner" };
