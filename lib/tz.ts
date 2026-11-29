// Shift times are stored as "YYYY-MM-DDTHH:mm" in Israel local time.
// These helpers convert between that and real instants, DST-safe, without any library.
export const TZ = 'Asia/Jerusalem';

const pad = (n: number) => String(n).padStart(2, '0');

function parts(ms: number, tz: string): Record<string, number> {
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const o: Record<string, number> = {};
  for (const p of f.formatToParts(new Date(ms))) {
    if (p.type !== 'literal') o[p.type] = Number(p.value);
  }
  return o;
}

function offsetMs(ms: number, tz: string): number {
  const o = parts(ms, tz);
  return Date.UTC(o.year, o.month - 1, o.day, o.hour, o.minute, o.second) - Math.floor(ms / 1000) * 1000;
}

/** Real instant (ms) -> local "YYYY-MM-DDTHH:mm" in the given zone. */
export function utcToLocal(ms: number, tz: string = TZ): string {
  const o = parts(ms, tz);
  return `${o.year}-${pad(o.month)}-${pad(o.day)}T${pad(o.hour)}:${pad(o.minute)}`;
}

/** Local "YYYY-MM-DDTHH:mm" in the given zone -> real instant (ms). */
export function localToUtcMs(local: string, tz: string = TZ): number {
  const y = +local.slice(0, 4);
  const mo = +local.slice(5, 7);
  const d = +local.slice(8, 10);
  const h = +local.slice(11, 13);
  const mi = +local.slice(14, 16);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let utc = guess - offsetMs(guess, tz);
  utc = guess - offsetMs(utc, tz);
  return utc;
}
