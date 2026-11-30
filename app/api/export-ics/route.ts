import { NextResponse } from 'next/server';
import { buildIcs } from '@/lib/ics';
import { shiftHours } from '@/lib/salary';
import { fmtHours, pct } from '@/lib/format';
import type { Shift } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const DT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

type Entry = [string, string, string, string, number, string]; // id, title, start, end, multiplier, note

function isEntry(e: unknown): e is Entry {
  return (
    Array.isArray(e) &&
    e.length === 6 &&
    typeof e[0] === 'string' &&
    typeof e[1] === 'string' &&
    typeof e[2] === 'string' &&
    DT.test(e[2]) &&
    typeof e[3] === 'string' &&
    DT.test(e[3]) &&
    typeof e[4] === 'number' &&
    Number.isFinite(e[4]) &&
    typeof e[5] === 'string'
  );
}

/**
 * Builds the calendar from the shifts encoded in the URL and answers with a plain text/calendar response.
 * A normal GET link to a calendar file is what iPhone Safari turns into the native "Add All" sheet
 * for the built-in Calendar app. Nothing is stored on the server.
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const d = u.searchParams.get('d') || '';
  const n = u.searchParams.get('n') || '';

  let raw: unknown;
  try {
    raw = JSON.parse(Buffer.from(d.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
  } catch {
    return NextResponse.json({ error: 'קישור לא תקין' }, { status: 400 });
  }
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 500 || !raw.every(isEntry)) {
    return NextResponse.json({ error: 'קישור לא תקין' }, { status: 400 });
  }
  const entries = raw as Entry[];

  const mult = new Map<string, number>();
  const shifts: Shift[] = entries.map((e) => {
    const id = e[0].slice(0, 40);
    mult.set(id, e[4]);
    return {
      id,
      source: 'manual',
      title: e[1].slice(0, 100),
      start: e[2],
      end: e[3],
      color: '',
      rate: null,
      note: e[5] ? e[5].slice(0, 300) : undefined,
    };
  });

  const ics = buildIcs(shifts, {
    calName: 'משמרות',
    describe: (s) => {
      const lines = [`משמרת: ${s.title}`, `שעות: ${fmtHours(shiftHours(s))}`];
      const m = mult.get(s.id) ?? 1;
      if (m !== 1) lines.push(`שיעור: ${pct(m)}`);
      if (s.note) lines.push(`הערה: ${s.note}`);
      return lines.join('\n');
    },
  });

  const name = /^[\w.\-]{1,60}$/.test(n) ? (n.endsWith('.ics') ? n : `${n}.ics`) : 'shifts.ics';
  return new Response(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `inline; filename="${name}"`,
      'Cache-Control': 'no-store',
    },
  });
}
