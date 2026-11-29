'use client';

import { useState } from 'react';
import { useStore } from '@/lib/store';
import { useSync } from '@/lib/useSync';
import { buildIcs } from '@/lib/ics';
import { saveFile } from '@/lib/download';
import { monthKey, monthTitle } from '@/lib/dates';
import { shiftHours, shiftMultiplier } from '@/lib/salary';
import { fmtHours, pct } from '@/lib/format';
import type { Shift } from '@/lib/types';
import { Btn, Field, inputCls } from './ui';

export default function SyncTab({ ym }: { ym: { y: number; m: number } }) {
  const { data } = useStore();
  const { busy, error, run } = useSync();
  const [url, setUrl] = useState(data.icsUrl);
  const [exporting, setExporting] = useState(false);

  const mk = monthKey(ym.y, ym.m);
  const monthShifts = data.shifts
    .filter((s) => !s.deleted && !s.handedOver && s.start.startsWith(mk))
    .sort((a, b) => a.start.localeCompare(b.start));

  const describe = (s: Shift) => {
    const mult = shiftMultiplier(s, data.settings);
    const lines = [`משמרת: ${s.title}`, `שעות: ${fmtHours(shiftHours(s))}`];
    if (mult !== 1) lines.push(`שיעור: ${pct(mult)}`);
    if (s.note) lines.push(`הערה: ${s.note}`);
    return lines.join('\n');
  };

  async function exportMonth() {
    setExporting(true);
    try {
      const ics = buildIcs(monthShifts, { calName: 'משמרות', describe });
      await saveFile(`shifts-${mk}.ics`, ics, 'text/calendar');
    } finally {
      setExporting(false);
    }
  }

  const lastSync = data.lastSync
    ? new Date(data.lastSync).toLocaleString('he-IL', { dateStyle: 'medium', timeStyle: 'short' })
    : null;

  return (
    <div>
      <h1 className="text-2xl font-bold">סנכרון וייצוא</h1>

      <section className="mt-6">
        <h2 className="mb-1 text-base font-semibold">סנכרון מלוח המשמרות</h2>
        <p className="mb-4 text-sm text-mute">
          הדביקו פעם אחת את קישור היומן האישי שלכם (ics או webcal) מהאתר s3.mishmarot.co.il. סנכרון חוזר מעדכן שינויים בלי
          ליצור כפילויות, ושינויים שעשיתם ידנית נשמרים.
        </p>
        <Field label="קישור יומן">
          <input
            dir="ltr"
            className={`${inputCls} text-start`}
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="webcal://s3.mishmarot.co.il/..."
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </Field>
        <Btn variant="primary" className="mt-3 w-full" disabled={busy || !url.trim()} onClick={() => run(url)}>
          {busy ? 'מסנכרן…' : 'שמירה וסנכרון'}
        </Btn>
        {error && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        )}
        {lastSync && !error && (
          <p className="mt-3 text-sm text-mute">
            סונכרן לאחרונה: {lastSync}
            {data.lastSyncInfo && <span className="block">{data.lastSyncInfo}</span>}
          </p>
        )}
      </section>

      <section className="mt-8 border-t border-line pt-6">
        <h2 className="mb-1 text-base font-semibold">ייצוא ליומן</h2>
        <p className="mb-4 text-sm text-mute">
          קובץ ics חד־פעמי עם כל המשמרות של {monthTitle(ym.y, ym.m)} ({monthShifts.length} משמרות). משמרות שנמסרו לא נכללות.
        </p>
        <Btn variant="primary" className="w-full" disabled={exporting || monthShifts.length === 0} onClick={exportMonth}>
          ייצוא ליומן
        </Btn>
        {monthShifts.length === 0 && <p className="mt-2 text-sm text-mute">אין משמרות לייצוא בחודש שמוצג.</p>}
        <p className="mt-4 text-xs leading-5 text-mute">
          באייפון: פתחו את הקובץ שהורד ובחרו ״הוסף הכל״ ביומן. ב־Google Calendar: הגדרות, ייבוא וייצוא, ייבוא. כדי להחליף את
          החודש המוצג, חזרו ללשונית משמרות ועברו חודש.
        </p>
      </section>
    </div>
  );
}
