'use client';

import { useCallback, useState } from 'react';
import { uid, useStore } from './store';
import { mergeSynced } from './merge';
import { parseIcs, type ParsedShift } from './ics';

export function useSync() {
  const { data, update } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Smart merge of parsed shifts into local data (by UID, keeps manual edits)
  const apply = useCallback(
    (parsed: ParsedShift[], icsUrl?: string) => {
      const r = mergeSynced(data.shifts, parsed, data.templates, uid);
      const info = `${r.added} חדשות, ${r.updated} עודכנו, ${r.removed} הוסרו, ${r.kept} נשמרו עם שינוי ידני`;
      update((d) => ({
        ...d,
        ...(icsUrl !== undefined ? { icsUrl } : {}),
        shifts: r.shifts,
        lastSync: new Date().toISOString(),
        lastSyncInfo: info,
      }));
    },
    [data, update]
  );

  /** Sync from a saved calendar feed URL (server-side fetch). */
  const run = useCallback(
    async (urlOverride?: string): Promise<boolean> => {
      const url = (urlOverride ?? data.icsUrl).trim();
      if (!url) {
        setError('הדביקו קודם את כתובת היומן');
        return false;
      }
      setBusy(true);
      setError('');
      try {
        const res = await fetch('/api/sync-ics', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'הסנכרון נכשל');
        apply((json.shifts || []) as ParsedShift[], url);
        return true;
      } catch (e) {
        if (e instanceof TypeError) setError('אין חיבור לאינטרנט. נסו שוב כשיש רשת.');
        else setError(e instanceof Error ? e.message : 'הסנכרון נכשל');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [data.icsUrl, apply]
  );

  /** Import the schedule file downloaded from the shifts site (parsed on the device). */
  const importFile = useCallback(
    async (file: File): Promise<boolean> => {
      setBusy(true);
      setError('');
      try {
        const text = await file.text();
        if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error('הקובץ אינו קובץ יומן (ics) תקין');
        const { shifts } = parseIcs(text);
        if (!shifts.length) throw new Error('לא נמצאו משמרות בקובץ');
        apply(shifts);
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : 'הייבוא נכשל');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [apply]
  );

  return { busy, error, run, importFile };
}
