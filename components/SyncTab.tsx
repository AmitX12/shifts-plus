'use client';

import { useRef, useState } from 'react';
import { useStore } from '@/lib/store';
import { useSync } from '@/lib/useSync';
import { buildIcs } from '@/lib/ics';
import { openInCalendar, saveFile, type CalEntry } from '@/lib/download';
import { monthKey, monthTitle, todayIL } from '@/lib/dates';
import { shiftHours, shiftMultiplier } from '@/lib/salary';
import { fmtHours, pct } from '@/lib/format';
import type { Shift } from '@/lib/types';
import { Btn, Field, Seg, inputCls } from './ui';

type Scope = 'upcoming' | 'month' | 'all';

export default function SyncTab({ ym }: { ym: { y: number; m: number } }) {
  const { data } = useStore();
  const { busy, error, run, importFile } = useSync();
  const [url, setUrl] = useState(data.icsUrl);
  const [scope, setScope] = useState<Scope>('upcoming');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const mk = monthKey(ym.y, ym.m);
  const today = todayIL();
  const exportable = data.shifts
    .filter((s) => !s.deleted && !s.handedOver)
    .filter((s) =>
      scope === 'upcoming' ? s.start.slice(0, 10) >= today : scope === 'month' ? s.start.startsWith(mk) : true
    )
    .sort((a, b) => a.start.localeCompare(b.start));

  const describe = (s: Shift) => {
    const mult = shiftMultiplier(s, data.settings);
    const lines = [`משמרת: ${s.title}`, `שעות: ${fmtHours(shiftHours(s))}`];
    if (mult !== 1) lines.push(`שיעור: ${pct(mult)}`);
    if (s.note) lines.push(`הערה: ${s.note}`);
    return lines.join('\n');
  };

  function exportShifts() {
    setExportError('');
    const entries: CalEntry[] = exportable.map((s) => [
      s.id.slice(0, 18),
      s.title,
      s.start,
      s.end,
      shiftMultiplier(s, data.settings),
      s.note || '',
    ]);
    if (!openInCalendar(entries, `shifts-${today}.ics`)) {
      setExportError('יש יותר מדי משמרות לייצוא אחד. בחרו טווח קטן יותר, למשל החודש המוצג.');
    }
  }

  async function saveAsFile() {
    setExporting(true);
    try {
      const ics = buildIcs(exportable, { calName: 'משמרות', describe });
      await saveFile(`shifts-${today}.ics`, ics, 'text/calendar');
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
        <h2 className="mb-1 text-base font-semibold">ייבוא הסידור מהאתר</h2>
        <p className="mb-4 text-sm text-mute">
          באתר s3.mishmarot.co.il התחברו והורידו את הסידור כקובץ יומן, ואז בחרו אותו כאן. המשמרות מתעדכנות בלי כפילויות,
          ושינויים שעשיתם ידנית בשכר או בשעות נשמרים.
        </p>
        <Btn variant="primary" className="w-full" disabled={busy} onClick={() => fileRef.current?.click()}>
          {busy ? 'מייבא…' : 'ייבוא קובץ סידור'}
        </Btn>
        <input
          ref={fileRef}
          type="file"
          accept=".ics,text/calendar"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) await importFile(f);
            if (fileRef.current) fileRef.current.value = '';
          }}
        />
        {error && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {error}
          </p>
        )}
        {lastSync && !error && (
          <p className="mt-3 text-sm text-mute">
            עודכן לאחרונה: {lastSync}
            {data.lastSyncInfo && <span className="block">{data.lastSyncInfo}</span>}
          </p>
        )}
        <p className="mt-3 text-xs leading-5 text-mute">
          באייפון: אם הקובץ נפתח ישר ביומן, חזרו ב־Safari והחזיקו לחיצה על כפתור ההורדה כדי לשמור אותו בקבצים.
        </p>

        <details className="mt-5 border-t border-line pt-4">
          <summary className="cursor-pointer text-sm font-medium">יש לכם קישור יומן קבוע? (אופציונלי)</summary>
          <p className="mb-3 mt-2 text-sm text-mute">
            אם באתר יש קישור ics או webcal שאפשר להעתיק, הדביקו אותו והאפליקציה תסנכרן לבד בכל פתיחה.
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
          <Btn className="mt-3 w-full" disabled={busy || !url.trim()} onClick={() => run(url)}>
            {busy ? 'מסנכרן…' : 'שמירה וסנכרון'}
          </Btn>
        </details>
      </section>

      <section className="mt-8 border-t border-line pt-6">
        <h2 className="mb-1 text-base font-semibold">ייצוא ליומן</h2>
        <p className="mb-4 text-sm text-mute">
          קובץ אחד שמוסיף ליומן את כל המשמרות. אפשר לייצא שוב כל שבוע: משמרות שכבר יובאו מתעדכנות ולא מוכפלות.
        </p>
        <Seg
          value={scope}
          onChange={setScope}
          options={[
            { value: 'upcoming', label: 'מהיום והלאה' },
            { value: 'month', label: monthTitle(ym.y, ym.m) },
            { value: 'all', label: 'הכול' },
          ]}
        />
        <Btn variant="primary" className="mt-3 w-full" disabled={exportable.length === 0} onClick={exportShifts}>
          {`ייצוא ליומן (${exportable.length})`}
        </Btn>
        <button
          type="button"
          className="mt-3 text-sm text-accent disabled:opacity-50"
          disabled={exporting || exportable.length === 0}
          onClick={saveAsFile}
        >
          שמירה כקובץ במקום
        </button>
        {exportable.length === 0 && <p className="mt-2 text-sm text-mute">אין משמרות לייצוא בטווח שנבחר.</p>}
        {exportError && (
          <p role="alert" className="mt-2 text-sm text-danger">
            {exportError}
          </p>
        )}
        <p className="mt-4 text-xs leading-5 text-mute">
          באייפון: אמור להיפתח חלון של לוח השנה עם ״הוסף הכל״. אם נשאר דף ריק, לחצו ״שמירה כקובץ במקום״, בחרו בחלון השיתוף
          ״שמור בקבצים״, ואז פתחו את הקובץ מאפליקציית קבצים והקישו עליו כדי להוסיף ללוח השנה. ב־Google Calendar: הגדרות,
          ייבוא וייצוא, ייבוא. משמרות שבוטלו או נמסרו לא נמחקות ביומן אוטומטית, מחקו אותן שם ידנית.
        </p>
      </section>
    </div>
  );
}
