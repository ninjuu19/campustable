import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export const TZ = "Asia/Kolkata";

/**
 * Demo clock. In demo mode the ops "Demo clock" control sets an override so judges can
 * jump to 3:59 / 4:00 / 7:30 / 7:50 pm. `runAt` lets the scheduler replay a missed
 * timestamp (e.g. the clock jumped straight past 7:00 pm) so the simulated order
 * lifecycle stays realistic.
 */
type ClockState = { override: number | null; setAt: number; virtual: number | null };
const g = globalThis as unknown as { __campusClock?: ClockState };
const clock: ClockState = (g.__campusClock ??= { override: null, setAt: 0, virtual: null });

/** Current time: a replayed instant, else the demo clock (which keeps ticking), else real. */
export function now(): Date {
  if (clock.virtual !== null) return new Date(clock.virtual);
  if (clock.override !== null) return new Date(clock.override + (Date.now() - clock.setAt));
  return new Date();
}

/** Set the demo clock to `d` as of real time `setAt` (default: now). */
export function setClockOverride(d: Date | null, setAt: number = Date.now()) {
  clock.override = d ? d.getTime() : null;
  clock.setAt = setAt;
}

/** The demo clock's current reading (it advances in real time), or null. */
export function getClockOverride(): Date | null {
  return clock.override === null ? null : new Date(clock.override + (Date.now() - clock.setAt));
}

export function clockSnapshot(): { override: string | null; setAt: number } {
  return { override: clock.override === null ? null : new Date(clock.override).toISOString(), setAt: clock.setAt };
}

export async function runAt<T>(at: Date, fn: () => Promise<T>): Promise<T> {
  const prev = clock.virtual;
  clock.virtual = at.getTime();
  try {
    return await fn();
  } finally {
    clock.virtual = prev;
  }
}

/** Today's date (yyyy-MM-dd) in IST. */
export function istDate(d: Date = now()): string {
  return formatInTimeZone(d, TZ, "yyyy-MM-dd");
}

/** Build a Date for a wall-clock time in IST on the given IST date. */
export function istAt(date: string, hhmm: string): Date {
  return fromZonedTime(`${date}T${hhmm}:00`, TZ);
}

export function fmtTime(d: Date | string | number): string {
  return formatInTimeZone(new Date(d), TZ, "h:mm a").toLowerCase();
}

export function fmtDayTime(d: Date | string | number): string {
  return formatInTimeZone(new Date(d), TZ, "EEE h:mm a");
}

export function addMinutes(d: Date, mins: number): Date {
  return new Date(d.getTime() + mins * 60_000);
}

export function rupees(n: number): string {
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}
