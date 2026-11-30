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

const keyOf = (t: { title: string; start: string; end: string }) => `${t.title}|${t.start}|${t.end}`;

/**
 * Smart merge of imported shifts with local ones.
 * A synced shift is matched first by its ICS UID; if the source generates new UIDs on every export,
 * it is matched by content (title + start + end) instead, so re-importing never duplicates.
 *  - new                                   -> added
 *  - matched, changed upstream, untouched  -> updated
 *  - matched, edited/deleted/handed over   -> left exactly as the user has it
 *  - synced, untouched, missing from file (inside the file's date range) -> removed
 *  - manual shifts are never touched
 */
export function mergeSynced(
  existing: Shift[],
  incoming: ParsedShift[],
  templates: Template[],
  newId: () => string
): MergeResult {
  const ics = existing.filter((s) => s.uid);
  const incByUid = new Map(incoming.map((i) => [i.uid, i]));
  const matched = new Map<string, ParsedShift>(); // local shift id -> incoming
  const used = new Set<string>(); // incoming uids already paired

  for (const s of ics) {
    const inc = incByUid.get(s.uid as string);
    if (inc && !used.has(inc.uid)) {
      matched.set(s.id, inc);
      used.add(inc.uid);
    }
  }
  for (const s of ics) {
    if (matched.has(s.id)) continue;
    const inc = incoming.find((i) => !used.has(i.uid) && keyOf(i) === keyOf(s));
    if (inc) {
      matched.set(s.id, inc);
      used.add(inc.uid);
    }
  }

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
    const inc = matched.get(s.id);
    if (s.edited || s.deleted || s.handedOver) {
      // user's version wins; drop a deletion marker only when the file no longer has the shift
      if (s.deleted && !inc && inRange(s)) continue;
      if (inc) kept++;
      out.push(inc ? { ...s, uid: inc.uid } : s);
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
      out.push({ ...s, uid: inc.uid, title: inc.title, start: inc.start, end: inc.end });
      updated++;
    } else {
      out.push({ ...s, uid: inc.uid });
    }
  }

  for (const inc of incoming) {
    if (used.has(inc.uid)) continue;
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
