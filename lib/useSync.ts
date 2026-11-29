'use client';

import { useCallback, useState } from 'react';
import { uid, useStore } from './store';
import { mergeSynced } from './merge';
import type { ParsedShift } from './ics';

export function useSync() {
  const { data, update } = useStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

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

        const r = mergeSynced(data.shifts, (json.shifts || []) as ParsedShift[], data.templates, uid);
        const info = `${r.added} חדשות, ${r.updated} עודכנו, ${r.removed} הוסרו, ${r.kept} נשמרו עם שינוי ידני`;
        update((d) => ({
          ...d,
          icsUrl: url,
          shifts: r.shifts,
          lastSync: new Date().toISOString(),
          lastSyncInfo: info,
        }));
        return true;
      } catch (e) {
        if (e instanceof TypeError) setError('אין חיבור לאינטרנט. נסו שוב כשיש רשת.');
        else setError(e instanceof Error ? e.message : 'הסנכרון נכשל');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [data, update]
  );

  return { busy, error, run };
}
