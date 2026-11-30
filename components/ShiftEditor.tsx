'use client';

import { useState } from 'react';
import { uid, useStore } from '@/lib/store';
import { addDays, todayIL, weekdayOf } from '@/lib/dates';
import { Btn, ColorPicker, Field, PALETTE, Seg, Sheet, inputCls } from './ui';

export type EditorTarget = { kind: 'new'; date: string } | { kind: 'edit'; id: string };

const RATE_VALUES = ['1', '1.25', '1.5', '1.75', '2'];

function rateToChoice(rate: number | null): { choice: string; pct: string } {
  if (rate == null) return { choice: 'auto', pct: '150' };
  const k = String(rate);
  return { choice: RATE_VALUES.includes(k) ? k : 'custom', pct: String(Math.round(rate * 100)) };
}

export default function ShiftEditor({ target, onClose }: { target: EditorTarget | null; onClose: () => void }) {
  if (!target) return null;
  const key = target.kind === 'edit' ? `e-${target.id}` : `n-${target.date}`;
  return <Inner key={key} target={target} onClose={onClose} />;
}

function Inner({ target, onClose }: { target: EditorTarget; onClose: () => void }) {
  const { data, update } = useStore();
  const existing = target.kind === 'edit' ? data.shifts.find((s) => s.id === target.id) : undefined;
  const initRate = rateToChoice(existing ? existing.rate : null);

  const [mode, setMode] = useState<'shift' | 'vacation' | 'sick'>('shift');
  const [date, setDate] = useState(existing ? existing.start.slice(0, 10) : target.kind === 'new' ? target.date : todayIL());
  const [title, setTitle] = useState(existing?.title ?? '');
  const [start, setStart] = useState(existing ? existing.start.slice(11, 16) : '07:00');
  const [end, setEnd] = useState(existing ? existing.end.slice(11, 16) : '15:00');
  const [color, setColor] = useState(existing?.color ?? PALETTE[0]);
  const [rateChoice, setRateChoice] = useState(initRate.choice);
  const [customPct, setCustomPct] = useState(initRate.pct);
  const [handed, setHanded] = useState(!!existing?.handedOver);
  const [note, setNote] = useState(existing?.note ?? '');
  const [tplId, setTplId] = useState<string | null>(null);
  const [untilDate, setUntilDate] = useState('');
  const [skipWeekend, setSkipWeekend] = useState(true);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  if (target.kind === 'edit' && !existing) return null;

  const currentRate = (): number | null => {
    if (rateChoice === 'auto') return null;
    if (rateChoice === 'custom') return (Number(customPct) || 100) / 100;
    return Number(rateChoice);
  };

  function applyTemplate(id: string) {
    const t = data.templates.find((x) => x.id === id);
    if (!t) return;
    setTplId(id);
    setTitle(t.name);
    setStart(t.start);
    setEnd(t.end);
    setColor(t.color);
    const r = rateToChoice(t.multiplier === 1 ? null : t.multiplier);
    setRateChoice(r.choice);
    setCustomPct(r.pct);
  }

  function save() {
    setError('');
    if (!date) {
      setError('בחרו תאריך');
      return;
    }

    if (mode !== 'shift') {
      const last = untilDate && untilDate >= date ? untilDate : date;
      const days: string[] = [];
      for (let d = date, n = 0; d <= last && n < 62; d = addDays(d, 1), n++) {
        const wd = weekdayOf(d);
        if (skipWeekend && (wd === 5 || wd === 6) && last !== date) continue;
        days.push(d);
      }
      const fresh = days.filter((d) => !data.leaves.some((l) => l.date === d));
      if (!fresh.length) {
        setError('כל הימים שנבחרו כבר מסומנים');
        return;
      }
      update((d) => ({ ...d, leaves: [...d.leaves, ...fresh.map((day) => ({ id: uid(), date: day, type: mode }))] }));
      onClose();
      return;
    }

    if (start === end) {
      setError('שעת הסיום חייבת להיות שונה משעת ההתחלה');
      return;
    }
    const endDate = end < start ? addDays(date, 1) : date; // overnight shift ends the next day
    const fields = {
      title: title.trim() || 'משמרת',
      start: `${date}T${start}`,
      end: `${endDate}T${end}`,
      color,
      rate: currentRate(),
      note: note.trim() || undefined,
      handedOver: handed || undefined,
    };
    if (existing) {
      update((d) => ({
        ...d,
        shifts: d.shifts.map((s) =>
          s.id === existing.id ? { ...s, ...fields, edited: s.source === 'ics' ? true : s.edited } : s
        ),
      }));
    } else {
      update((d) => ({ ...d, shifts: [...d.shifts, { id: uid(), source: 'manual', ...fields }] }));
    }
    onClose();
  }

  function remove() {
    if (!existing) return;
    const msg =
      existing.source === 'ics'
        ? 'למחוק את המשמרת? משמרת מסונכרנת תוסתר ולא תחזור בסנכרון הבא.'
        : 'למחוק את המשמרת?';
    if (!confirm(msg)) return;
    update((d) => ({
      ...d,
      shifts:
        existing.source === 'ics'
          ? d.shifts.map((s) => (s.id === existing.id ? { ...s, deleted: true } : s))
          : d.shifts.filter((s) => s.id !== existing.id),
    }));
    onClose();
  }

  function saveAsTemplate() {
    if (start === end) return;
    const name = title.trim() || 'משמרת';
    update((d) => ({
      ...d,
      templates: [...d.templates, { id: uid(), name, start, end, color, multiplier: currentRate() ?? 1 }],
    }));
    setInfo('נשמרה תבנית חדשה');
  }

  const heading = existing ? 'עריכת משמרת' : mode === 'shift' ? 'משמרת חדשה' : mode === 'vacation' ? 'ימי חופשה' : 'ימי מחלה';

  return (
    <Sheet open onClose={onClose} title={heading}>
      <div className="space-y-4">
        {!existing && (
          <Seg
            value={mode}
            onChange={setMode}
            options={[
              { value: 'shift', label: 'משמרת' },
              { value: 'vacation', label: 'חופשה' },
              { value: 'sick', label: 'מחלה' },
            ]}
          />
        )}

        {mode === 'shift' ? (
          <>
            {data.templates.length > 0 && (
              <div>
                <span className="mb-1 block text-sm text-mute">מתבנית</span>
                <div className="flex flex-wrap gap-2">
                  {data.templates.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => applyTemplate(t.id)}
                      aria-pressed={tplId === t.id}
                      className={`flex items-center gap-2 border px-3 py-1.5 text-sm ${
                        tplId === t.id ? 'border-ink' : 'border-line'
                      }`}
                    >
                      <span className="h-3 w-3" style={{ background: t.color }} />
                      {t.name}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-xs text-mute">או הגדירו שעות חופשיות למטה למשמרת חד־פעמית.</p>
              </div>
            )}

            <Field label="שם המשמרת">
              <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="משמרת" />
            </Field>
            <Field label="תאריך">
              <input type="date" dir="ltr" className={`${inputCls} text-start`} value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="התחלה">
                <input type="time" dir="ltr" className={`${inputCls} text-start`} value={start} onChange={(e) => setStart(e.target.value)} />
              </Field>
              <Field label="סיום" hint={end < start ? 'מסתיימת למחרת' : undefined}>
                <input type="time" dir="ltr" className={`${inputCls} text-start`} value={end} onChange={(e) => setEnd(e.target.value)} />
              </Field>
            </div>

            <div>
              <span className="mb-1 block text-sm text-mute">צבע</span>
              <ColorPicker value={color} onChange={setColor} />
            </div>

            <Field label="שיעור תשלום" hint="אוטומטי: שבת לפי ההגדרות, שאר הימים 100%. לחג או משמרת מיוחדת בחרו שיעור ידנית.">
              <select className={inputCls} value={rateChoice} onChange={(e) => setRateChoice(e.target.value)}>
                <option value="auto">אוטומטי</option>
                <option value="1">100%</option>
                <option value="1.25">125%</option>
                <option value="1.5">150%</option>
                <option value="1.75">175%</option>
                <option value="2">200%</option>
                <option value="custom">אחוז מותאם אישית</option>
              </select>
            </Field>
            {rateChoice === 'custom' && (
              <Field label="אחוז">
                <input type="number" inputMode="decimal" className={inputCls} value={customPct} onChange={(e) => setCustomPct(e.target.value)} />
              </Field>
            )}

            <Field label="הערה">
              <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} placeholder="למשל: החלפה עם דני" />
            </Field>

            {existing && (
              <label className="flex items-start gap-3 border border-line p-3 text-sm">
                <input type="checkbox" className="mt-1 h-4 w-4" checked={handed} onChange={(e) => setHanded(e.target.checked)} />
                <span>
                  מסרתי או החלפתי את המשמרת לעמית
                  <span className="block text-xs text-mute">המשמרת תישאר ביומן אבל לא תיחשב בשכר.</span>
                </span>
              </label>
            )}
          </>
        ) : (
          <>
            <Field label={untilDate ? 'מתאריך' : 'תאריך'}>
              <input type="date" dir="ltr" className={`${inputCls} text-start`} value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="עד תאריך (לא חובה)" hint="לטווח של כמה ימים רצופים">
              <input type="date" dir="ltr" className={`${inputCls} text-start`} value={untilDate} min={date} onChange={(e) => setUntilDate(e.target.value)} />
            </Field>
            {untilDate && (
              <label className="flex items-center gap-3 text-sm">
                <input type="checkbox" className="h-4 w-4" checked={skipWeekend} onChange={(e) => setSkipWeekend(e.target.checked)} />
                דלג על שישי ושבת
              </label>
            )}
          </>
        )}

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        {info && <p className="text-sm text-mute">{info}</p>}

        <div className="flex gap-3 pt-1">
          <Btn variant="primary" className="flex-1" onClick={save}>
            {existing ? 'שמירה' : 'הוספה'}
          </Btn>
          {existing && (
            <Btn variant="danger" onClick={remove}>
              מחיקה
            </Btn>
          )}
        </div>
        {mode === 'shift' && (
          <button type="button" onClick={saveAsTemplate} className="text-sm text-accent">
            שמירה כתבנית חדשה
          </button>
        )}
      </div>
    </Sheet>
  );
}
