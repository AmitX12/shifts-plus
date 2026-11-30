import { NextResponse } from 'next/server';
import { parseIcs } from '@/lib/ics';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_CHARS = 5 * 1024 * 1024;

// Only calendar feeds from the shifts service are proxied (prevents this route being used as an open proxy).
// To allow more hosts, set the ALLOWED_ICS_HOSTS env var on Vercel, e.g. "calendar.google.com,example.com".
function allowedHosts(): string[] {
  const extra = (process.env.ALLOWED_ICS_HOSTS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return ['mishmarot.co.il', ...extra];
}

function isAllowed(host: string): boolean {
  const h = host.toLowerCase();
  return allowedHosts().some((a) => h === a || h.endsWith('.' + a));
}

function normalizeUrl(raw: string): URL | null {
  const u = raw.trim().replace(/^(webcals?|http):\/\//i, 'https://');
  try {
    const url = new URL(u);
    if (url.protocol !== 'https:') return null;
    if (url.port && url.port !== '443') return null;
    if (url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail('בקשה לא תקינה', 400);
  }

  const raw = (body as { url?: unknown })?.url;
  let url = typeof raw === 'string' ? normalizeUrl(raw) : null;
  if (!url) return fail('כתובת היומן אינה תקינה', 400);
  if (!isAllowed(url.hostname)) return fail('הכתובת אינה כתובת יומן נתמכת של שירות המשמרות', 400);

  let res: Response | undefined;
  for (let hop = 0; hop < 4; hop++) {
    try {
      res = await fetch(url.toString(), {
        redirect: 'manual',
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
        headers: { Accept: 'text/calendar, text/plain, */*', 'User-Agent': 'shifts-plus/1.0' },
      });
    } catch {
      return fail('לא ניתן להתחבר לשרת היומן', 502);
    }
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) break;
      let next: URL;
      try {
        next = new URL(loc, url);
      } catch {
        return fail('הפניה לא תקינה משרת היומן', 502);
      }
      if (next.protocol !== 'https:' || !isAllowed(next.hostname)) {
        return fail('שרת היומן הפנה לכתובת שאינה מאושרת', 400);
      }
      url = next;
      continue;
    }
    break;
  }

  if (!res || !res.ok) return fail(`שרת היומן החזיר שגיאה (${res ? res.status : '—'})`, 502);

  const text = await res.text();
  if (text.length > MAX_CHARS) return fail('קובץ היומן גדול מדי', 413);
  if (!/BEGIN:VCALENDAR/i.test(text)) return fail('הקישור לא מחזיר קובץ יומן תקין. בדקו שהעתקתם את הקישור המלא.', 422);

  const { shifts, skipped } = parseIcs(text);
  return NextResponse.json({ shifts, skipped });
}
