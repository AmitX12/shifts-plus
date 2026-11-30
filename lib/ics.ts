import type { Shift } from './types';
import { TZ, localToUtcMs, utcToLocal } from './tz';

export interface ParsedShift {
  uid: string;
  title: string;
  start: string; // YYYY-MM-DDTHH:mm (Israel local)
  end: string;
}

interface Prop {
  name: string;
  params: Record<string, string>;
  value: string;
}

/* ------------------------------ parsing ------------------------------ */

function unescapeText(s: string): string {
  return s.replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
}

function parseLine(line: string): Prop | null {
  let inQuote = false;
  let colon = -1;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') inQuote = !inQuote;
    else if (c === ':' && !inQuote) {
      colon = i;
      break;
    }
  }
  if (colon < 0) return null;
  const head = line.slice(0, colon);
  const value = line.slice(colon + 1);
  const bits = head.split(';');
  const params: Record<string, string> = {};
  for (const p of bits.slice(1)) {
    const eq = p.indexOf('=');
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, '');
  }
  return { name: bits[0].toUpperCase(), params, value };
}

function parseDt(p: Prop): { local: string; dateOnly: boolean } | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(p.value.trim());
  if (!m) return null;
  const [, y, mo, d, h, mi, , z] = m;
  if (h === undefined) return { local: `${y}-${mo}-${d}T00:00`, dateOnly: true };
  if (z) {
    // UTC instant -> Israel local time
    return { local: utcToLocal(Date.UTC(+y, +mo - 1, +d, +h, +mi), TZ), dateOnly: false };
  }
  // Floating time or TZID (feeds from this service are in Israel time): keep as-is
  return { local: `${y}-${mo}-${d}T${h}:${mi}`, dateOnly: false };
}

function parseDuration(v: string): number | null {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/.exec(v.trim());
  if (!m) return null;
  return ((+(m[1] || 0)) * 24 * 60 + (+(m[2] || 0)) * 60 + +(m[3] || 0)) * 60000;
}

function toShift(c: Record<string, Prop>): ParsedShift | 'skip' | null {
  const st = c.DTSTART;
  if (!st) return null;
  if ((c.STATUS?.value || '').toUpperCase() === 'CANCELLED') return 'skip';
  const a = parseDt(st);
  if (!a) return null;
  if (a.dateOnly) return 'skip'; // all-day events have no hours

  let end: string | null = null;
  if (c.DTEND) {
    const b = parseDt(c.DTEND);
    if (b && !b.dateOnly) end = b.local;
  } else if (c.DURATION) {
    const ms = parseDuration(c.DURATION.value);
    if (ms) end = utcToLocal(localToUtcMs(a.local) + ms, TZ);
  }
  if (!end || end <= a.local) return 'skip';

  const title = unescapeText(c.SUMMARY?.value || '').trim() || 'משמרת';
  let uid = c.UID?.value?.trim() || `${a.local}|${title}`;
  if (c['RECURRENCE-ID']) uid += `#${c['RECURRENCE-ID'].value}`;
  return { uid, title, start: a.local, end };
}

export function parseIcs(text: string): { shifts: ParsedShift[]; skipped: number } {
  const lines = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n[ \t]/g, '') // unfold
    .split('\n');

  const out: ParsedShift[] = [];
  let skipped = 0;
  let cur: Record<string, Prop> | null = null;
  let inAlarm = false;

  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line) continue;
    if (line === 'BEGIN:VEVENT') {
      cur = {};
      inAlarm = false;
      continue;
    }
    if (line === 'END:VEVENT') {
      if (cur) {
        const r = toShift(cur);
        if (r === 'skip') skipped++;
        else if (r) out.push(r);
      }
      cur = null;
      continue;
    }
    if (!cur) continue;
    if (line === 'BEGIN:VALARM') {
      inAlarm = true;
      continue;
    }
    if (line === 'END:VALARM') {
      inAlarm = false;
      continue;
    }
    if (inAlarm) continue;
    const p = parseLine(line);
    if (p && !(p.name in cur)) cur[p.name] = p;
  }

  const byUid = new Map<string, ParsedShift>();
  for (const s of out) byUid.set(s.uid, s);
  return { shifts: Array.from(byUid.values()).sort((a, b) => a.start.localeCompare(b.start)), skipped };
}

/* ------------------------------ building ------------------------------ */

function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

function fold(line: string): string {
  const enc = new TextEncoder();
  let out = '';
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > 73) {
      out += cur + '\r\n ';
      cur = '';
      bytes = 1;
    }
    cur += ch;
    bytes += b;
  }
  return out + cur;
}

const stamp = (ms: number) =>
  new Date(ms)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, ''); // 20260131T070000Z

/** One-time export. Times are written in UTC so Apple and Google Calendar both show them correctly. */
export function buildIcs(shifts: Shift[], opts: { calName: string; describe: (s: Shift) => string }): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Shifts Plus//HE//',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(opts.calName)}`,
    `X-WR-TIMEZONE:${TZ}`,
  ];
  const now = stamp(Date.now());
  for (const s of shifts) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${s.id}@shifts-plus`,
      `DTSTAMP:${now}`,
      `DTSTART:${stamp(localToUtcMs(s.start))}`,
      `DTEND:${stamp(localToUtcMs(s.end))}`,
      `SUMMARY:${escapeText(s.title)}`,
      `DESCRIPTION:${escapeText(opts.describe(s))}`,
      'TRANSP:OPAQUE',
      'END:VEVENT'
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
