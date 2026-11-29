import type { Shift, Template } from './types';
import type { ParsedShift } from './ics';

export const SYNC_COLOR = '#475569';

export interface MergeResult {
  shifts: Shift[];
  added: number;
  updated: number;
  removed: number;
  kept: number;
}

/**
 * Smart merge by ICS UID:
 *  - new UID            -> added
 *  - known UID, changed upstream and not touched locally -> updated
 *  - known UID, edited/deleted/swapped locally           -> left exactly as the user has it
 *  - synced shift that disappeared from the feed (inside the feed's date range) and untouched -> removed
 *  - manual shifts are never touched
 */
export function mergeSynced(
  existing: Shift[],
  incoming: ParsedShift[],
  templates: Template[],
  newId: () => string
): MergeResult {
  const incMap = new Map(incoming.map((i) => [i.uid, i]));
  const knownUids = new Set(existing.filter((s) => s.uid).map((s) => s.uid as string));
  const lo = incoming.length ? incoming.map((i) => i.start).sort()[0] : '';
  const hi = incoming.length ? incoming.map((i) => i.end).sort().slice(-1)[0] : '';
  const inRange = (s: Shift) => incoming.length > 0 && s.start >= lo && s.start <= hi;

  let added = 0;
  let updated = 0;
  let removed = 0;
  let kept = 0;
  const out: Shift[] = [];

  for (const s of existing) {
    if (!s.uid) {
      out.push(s);
      continue;
    }
    const inc = incMap.get(s.uid);
    if (s.edited || s.deleted || s.handedOver) {
      // user's version wins; drop a deletion marker only when the feed no longer has the shift
      if (s.deleted && !inc && inRange(s)) continue;
      if (inc) kept++;
      out.push(s);
      continue;
    }
    if (!inc) {
      if (inRange(s)) {
        removed++;
        continue;
      }
      out.push(s);
      continue;
    }
    if (s.title !== inc.title || s.start !== inc.start || s.end !== inc.end) {
      out.push({ ...s, title: inc.title, start: inc.start, end: inc.end });
      updated++;
    } else {
      out.push(s);
    }
  }

  for (const inc of incoming) {
    if (knownUids.has(inc.uid)) continue;
    const tpl = templates.find((t) => t.name.trim() === inc.title.trim());
    out.push({
      id: newId(),
      uid: inc.uid,
      source: 'ics',
      title: inc.title,
      start: inc.start,
      end: inc.end,
      color: tpl ? tpl.color : SYNC_COLOR,
      rate: tpl && tpl.multiplier !== 1 ? tpl.multiplier : null,
    });
    added++;
  }

  return { shifts: out, added, updated, removed, kept };
}
