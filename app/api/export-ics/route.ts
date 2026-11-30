import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_CHARS = 1_000_000;

/**
 * Echoes the calendar text the browser posts with a proper text/calendar response.
 * iPhone Safari then offers "Add All" straight into the built-in Calendar app,
 * which the system share sheet does not do for files. Nothing is stored on the server.
 */
export async function POST(req: Request) {
  let ics = '';
  let name = 'shifts.ics';
  try {
    const form = await req.formData();
    ics = String(form.get('ics') || '');
    const n = String(form.get('name') || '');
    if (/^[\w.\-]{1,60}$/.test(n)) name = n.endsWith('.ics') ? n : `${n}.ics`;
  } catch {
    return NextResponse.json({ error: 'בקשה לא תקינה' }, { status: 400 });
  }
  if (!ics.startsWith('BEGIN:VCALENDAR') || ics.length > MAX_CHARS) {
    return NextResponse.json({ error: 'קובץ יומן לא תקין' }, { status: 400 });
  }
  return new Response(ics, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `inline; filename="${name}"`,
      'Cache-Control': 'no-store',
    },
  });
}
