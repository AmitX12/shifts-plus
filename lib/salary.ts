import type { Leave, Settings, Shift } from './types';
import { localToUtcMs } from './tz';
import { dateKey, monthKey, weekdayOf } from './dates';

export function shiftHours(s: Shift): number {
  return Math.max(0, (localToUtcMs(s.end) - localToUtcMs(s.start)) / 3600000);
}

/** Per-shift override wins; otherwise Saturday auto-detection (by the shift's start date). */
export function shiftMultiplier(s: Shift, st: Settings): number {
  if (s.rate != null) return s.rate;
  if (st.autoSaturday && weekdayOf(s.start.slice(0, 10)) === 6) return st.saturdayRate;
  return 1;
}

export interface Breakdown {
  hours: number;
  shiftCount: number;
  regularHours: number;
  premiumHours: number;
  regularPay: number;
  premiumPay: number;
  travel: number;
  vacationDays: number;
  sickDays: number;
  vacation: number;
  sick: number;
  total: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Pay cycle is the calendar month (1st-last day). A shift belongs to the month it starts in.
 * Gross only: no tax or deductions.
 */
export function calcMonth(shifts: Shift[], leaves: Leave[], st: Settings, y: number, m: number): Breakdown {
  const mk = monthKey(y, m);
  let hours = 0;
  let shiftCount = 0;
  let regularHours = 0;
  let premiumHours = 0;
  let regularPay = 0;
  let premiumPay = 0;

  for (const s of shifts) {
    if (s.deleted || s.handedOver || !s.start.startsWith(mk)) continue;
    const h = shiftHours(s);
    const mult = shiftMultiplier(s, st);
    hours += h;
    shiftCount++;
    if (mult === 1) {
      regularHours += h;
      regularPay += h * st.hourlyRate;
    } else {
      premiumHours += h;
      premiumPay += h * st.hourlyRate * mult;
    }
  }

  const vacationDays = leaves.filter((l) => l.type === 'vacation' && l.date.startsWith(mk)).length;
  const sickDays = leaves.filter((l) => l.type === 'sick' && l.date.startsWith(mk)).length;

  let travel = 0;
  if (st.travelMode === 'perShift') travel = shiftCount * st.travelAmount;
  else if (st.travelMode === 'monthly' && shiftCount > 0) travel = st.travelAmount;

  const vacation = vacationDays * st.vacationDayValue;
  const sick = (sickDays * st.sickDayValue * st.sickPercent) / 100;

  return {
    hours,
    shiftCount,
    regularHours,
    premiumHours,
    regularPay: round2(regularPay),
    premiumPay: round2(premiumPay),
    travel: round2(travel),
    vacationDays,
    sickDays,
    vacation: round2(vacation),
    sick: round2(sick),
    total: round2(regularPay + premiumPay + travel + vacation + sick),
  };
}

/** Payday for a month's work: the 10th of the following month. */
export function paydayFor(y: number, m: number): string {
  const t = y * 12 + m + 1;
  return dateKey(Math.floor(t / 12), t % 12, 10);
}
