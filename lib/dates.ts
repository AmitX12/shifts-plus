import { TZ, utcToLocal } from './tz';

export const pad = (n: number) => String(n).padStart(2, '0');

export const WEEKDAYS_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];

export const nowIL = () => utcToLocal(Date.now(), TZ);
export const todayIL = () => nowIL().slice(0, 10);

const utc = (key: string) => Date.UTC(+key.slice(0, 4), +key.slice(5, 7) - 1, +key.slice(8, 10));

export const weekdayOf = (key: string) => new Date(utc(key)).getUTCDay(); // 0 = Sunday, 6 = Saturday

export const addDays = (key: string, n: number) => {
  const d = new Date(utc(key) + n * 86400000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};

export const daysBetween = (a: string, b: string) => Math.round((utc(b) - utc(a)) / 86400000);

export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();

export const monthKey = (y: number, m: number) => `${y}-${pad(m + 1)}`;

export const dateKey = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

export const addMonths = (y: number, m: number, n: number) => {
  const t = y * 12 + m + n;
  return { y: Math.floor(t / 12), m: ((t % 12) + 12) % 12 };
};

export const monthTitle = (y: number, m: number) =>
  new Date(Date.UTC(y, m, 1)).toLocaleDateString('he-IL', { timeZone: 'UTC', month: 'long', year: 'numeric' });

export const longDate = (key: string) =>
  new Date(utc(key)).toLocaleDateString('he-IL', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });

export const shortDate = (key: string) =>
  new Date(utc(key)).toLocaleDateString('he-IL', { timeZone: 'UTC', day: 'numeric', month: 'long' });
