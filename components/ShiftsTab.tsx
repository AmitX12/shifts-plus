'use client';

import { useMemo, useState } from 'react';
import { useStore } from '@/lib/store';
import type { Leave, Shift } from '@/lib/types';
import { calcMonth, paydayFor, shiftHours, shiftMultiplier } from '@/lib/salary';
import {
  WEEKDAYS_SHORT,
  addMonths,
  dateKey,
  daysBetween,
  daysInMonth,
  longDate,
  monthKey,
  monthTitle,
  nowIL,
  shortDate,
  weekdayOf,
} from '@/lib/dates';
import { fmtHours, fmtMoney, pct } from '@/lib/format';
import ShiftEditor, { type EditorTarget } from './ShiftEditor';
import { Btn, IconChevron, IconGrid, IconList, IconPlus, Seg, Sheet } from './ui';

type YM = { y: number; m: number };
type Item =
  | { kind: 'shift'; date: string; sort: string; shift: Shift }
  | { kind: 'leave'; date: string; sort: string; leave: Leave };

const leaveLabel = (t: Leave['type']) => (t === 'vacation' ? 'יום חופשה' : 'יום מחלה');

export default function ShiftsTab({ ym, setYm }: { ym: YM; setYm: (v: YM) => void }) {
  const { data, update } = useStore();
  const { y, m } = ym;
  const mk = monthKey(y, m);
  const now = nowIL();
  const today = now.slice(0, 10);
  const isCurrent = today.startsWith(mk);

  const [view, setView] = useState<'list' | 'grid'>('list');
  const [expanded, setExpanded] = useState(false);
  const [editor, setEditor] = useState<EditorTarget | null>(null);
  const [dayOpen, setDayOpen] = useState<string | null>(null);

  const items = useMemo<Item[]>(() => {
    const a: Item[] = [];
    for (const s of data.shifts) {
      if (s.deleted || !s.start.startsWith(mk)) continue;
      a.push({ kind: 'shift', date: s.start.slice(0, 10), sort: s.start, shift: s });
    }
    for (const l of data.leaves) {
      if (!l.date.startsWith(mk)) continue;
      a.push({ kind: 'leave', date: l.date, sort: l.date + 'T00:00', leave: l });
    }
    return a.sort((p, q) => p.sort.localeCompare(q.sort));
  }, [data.shifts, data.leaves, mk]);

  const bd = useMemo(
    () => calcMonth(data.shifts, data.leaves, data.settings, y, m),
    [data.shifts, data.leaves, data.settings, y, m]
  );

  const next = data.shifts
    .filter((s) => !s.deleted && !s.handedOver && s.end > now)
    .sort((a, b) => a.start.localeCompare(b.start))[0];

  const payday = paydayFor(y, m);
  const diff = daysBetween(today, payday);
  const payText =
    diff > 1
      ? `יום תשלום: ${shortDate(payday)}, בעוד ${diff} ימים`
      : diff === 1
        ? `יום תשלום: ${shortDate(payday)}, מחר`
        : diff === 0
          ? 'יום תשלום: היום'
          : `שולם ב־${shortDate(payday)}`;

  function removeLeave(id: string) {
    if (confirm('להסיר את היום?')) update((d) => ({ ...d, leaves: d.leaves.filter((l) => l.id !== id) }));
  }

  const rows: [string, string][] = [
    [`בסיס 100%, ${fmtHours(bd.regularHours)} שעות`, fmtMoney(bd.regularPay)],
    [`שבת, חג ושיעור מוגדל, ${fmtHours(bd.premiumHours)} שעות`, fmtMoney(bd.premiumPay)],
    ['נסיעות', fmtMoney(bd.travel)],
    [`חופשה, ${bd.vacationDays} ימים`, fmtMoney(bd.vacation)],
    [`מחלה, ${bd.sickDays} ימים`, fmtMoney(bd.sick)],
  ];

  const dayItems = dayOpen ? items.filter((i) => i.date === dayOpen) : [];

  return (
    <div>
      {/* Month navigation */}
      <div className="mb-4 flex items-center justify-between">
        <button aria-label="חודש קודם" onClick={() => setYm(addMonths(y, m, -1))} className="p-2">
          <IconChevron dir="right" />
        </button>
        <div className="text-center">
          <h1 className="text-xl font-bold">{monthTitle(y, m)}</h1>
          {!isCurrent && (
            <button
              className="text-sm text-accent"
              onClick={() => setYm({ y: +today.slice(0, 4), m: +today.slice(5, 7) - 1 })}
            >
              חזרה להיום
            </button>
          )}
        </div>
        <button aria-label="חודש הבא" onClick={() => setYm(addMonths(y, m, 1))} className="p-2">
          <IconChevron dir="left" />
        </button>
      </div>

      {/* Summary */}
      <section className="border border-line border-s-4 border-s-accent bg-surface p-5" aria-label="סיכום חודשי">
        <p className="text-sm text-mute">שכר ברוטו משוער</p>
        <p className="mt-1 text-4xl font-bold tabular-nums">{fmtMoney(bd.total)}</p>
        {data.settings.hourlyRate <= 0 && (
          <p className="mt-2 text-sm text-danger">הגדירו שכר שעתי בלשונית ״הגדרות ותבניות״ כדי לחשב שכר.</p>
        )}
        <div className="mt-4 flex gap-8 text-sm">
          <div>
            <span className="text-mute">שעות </span>
            <span className="font-semibold tabular-nums">{fmtHours(bd.hours)}</span>
          </div>
          <div>
            <span className="text-mute">משמרות </span>
            <span className="font-semibold tabular-nums">{bd.shiftCount}</span>
          </div>
        </div>
        <p className="mt-3 flex items-center gap-2 text-xs text-mute">
          {diff >= 0 && diff <= 10 && <span className="h-1.5 w-1.5 bg-accent" aria-hidden />}
          {payText}
        </p>
        <button
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="mt-3 text-sm font-medium text-accent"
        >
          {expanded ? 'הסתרת פירוט' : 'הצגת פירוט'}
        </button>
        {expanded && (
          <dl className="mt-3 border-t border-line pt-3 text-sm">
            {rows.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 py-1">
                <dt className="text-mute">{label}</dt>
                <dd className="font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {/* Next shift */}
      {next && (
        <button
          onClick={() => setEditor({ kind: 'edit', id: next.id })}
          className="mt-4 flex w-full items-stretch gap-3 border border-line bg-surface p-3 text-start"
        >
          <span className="w-1 shrink-0" style={{ background: next.color }} />
          <span>
            <span className="block text-xs text-mute">המשמרת הבאה</span>
            <span className="block font-medium">
              {longDate(next.start.slice(0, 10))}, {next.start.slice(11, 16)}–{next.end.slice(11, 16)}
            </span>
            <span className="block text-sm text-mute">{next.title}</span>
          </span>
        </button>
      )}

      {/* View toggle */}
      <div className="mb-3 mt-6">
        <Seg
          value={view}
          onChange={setView}
          options={[
            {
              value: 'list',
              label: (
                <span className="flex items-center justify-center gap-2">
                  <IconList className="h-4 w-4" />
                  רשימה
                </span>
              ),
            },
            {
              value: 'grid',
              label: (
                <span className="flex items-center justify-center gap-2">
                  <IconGrid className="h-4 w-4" />
                  לוח חודשי
                </span>
              ),
            },
          ]}
        />
      </div>

      {view === 'list' ? (
        items.length === 0 ? (
          <div className="border border-dashed border-line p-8 text-center">
            <p className="font-medium">אין משמרות בחודש הזה</p>
            <p className="mt-1 text-sm text-mute">הוסיפו משמרת ידנית, או הדביקו קישור יומן בלשונית הסנכרון.</p>
            <Btn variant="primary" className="mt-4" onClick={() => setEditor({ kind: 'new', date: isCurrent ? today : `${mk}-01` })}>
              הוספת משמרת
            </Btn>
          </div>
        ) : (
          <div className="border-t border-line">
            {items.map((it, i) => {
              const first = i === 0 || items[i - 1].date !== it.date;
              const isToday = it.date === today;
              return (
                <div
                  key={it.kind === 'shift' ? it.shift.id : it.leave.id}
                  className={`flex items-stretch gap-3 border-b border-line px-1 py-3 ${isToday ? 'bg-surface' : ''}`}
                >
                  <div className="w-11 shrink-0 text-center">
                    {first && (
                      <>
                        <div className={`text-xl font-semibold leading-6 tabular-nums ${isToday ? 'text-accent' : ''}`}>
                          {+it.date.slice(8, 10)}
                        </div>
                        <div className="text-xs text-mute">{WEEKDAYS_SHORT[weekdayOf(it.date)]}</div>
                      </>
                    )}
                  </div>

                  {it.kind === 'shift' ? (
                    <button
                      onClick={() => setEditor({ kind: 'edit', id: it.shift.id })}
                      className="flex min-w-0 flex-1 items-stretch gap-3 text-start"
                    >
                      <span className="w-1 shrink-0" style={{ background: it.shift.color }} />
                      <span className="min-w-0 flex-1">
                        <span className={`block font-medium ${it.shift.handedOver ? 'text-mute line-through' : ''}`}>
                          {it.shift.title}
                        </span>
                        <span className="block text-sm tabular-nums text-mute">
                          {it.shift.start.slice(11, 16)}–{it.shift.end.slice(11, 16)}
                        </span>
                        {it.shift.note && <span className="block truncate text-xs text-mute">{it.shift.note}</span>}
                      </span>
                      <span className="shrink-0 text-end">
                        <span className="block text-sm font-medium tabular-nums">{fmtHours(shiftHours(it.shift))}</span>
                        <span className="mt-0.5 flex justify-end gap-1 text-[11px] text-mute">
                          {it.shift.handedOver && <span className="border border-line px-1">נמסרה</span>}
                          {!it.shift.handedOver && shiftMultiplier(it.shift, data.settings) !== 1 && (
                            <span className="border border-accent px-1 text-accent">
                              {pct(shiftMultiplier(it.shift, data.settings))}
                            </span>
                          )}
                          {it.shift.source === 'ics' && (
                            <span className="border border-line px-1">{it.shift.edited ? 'נערכה' : 'מסונכרנת'}</span>
                          )}
                        </span>
                      </span>
                    </button>
                  ) : (
                    <button
                      onClick={() => removeLeave(it.leave.id)}
                      className="flex min-w-0 flex-1 items-stretch gap-3 text-start"
                      aria-label={`${leaveLabel(it.leave.type)}, הקישו להסרה`}
                    >
                      <span className="w-1 shrink-0 bg-mute" />
                      <span className="flex-1 font-medium">{leaveLabel(it.leave.type)}</span>
                      <span className="text-xs text-mute">הקישו להסרה</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : (
        <CalendarGrid y={y} m={m} today={today} items={items} onDay={setDayOpen} />
      )}

      {/* Add button */}
      <button
        aria-label="הוספת משמרת"
        onClick={() => setEditor({ kind: 'new', date: isCurrent ? today : `${mk}-01` })}
        className="fixed bottom-[calc(84px+env(safe-area-inset-bottom))] start-4 z-30 flex h-14 w-14 items-center justify-center bg-accent text-accent-ink"
      >
        <IconPlus className="h-7 w-7" />
      </button>

      {/* Day sheet (calendar view) */}
      <Sheet open={!!dayOpen} onClose={() => setDayOpen(null)} title={dayOpen ? longDate(dayOpen) : ''}>
        {dayOpen && (
          <div>
            {dayItems.length === 0 && <p className="text-mute">אין משמרות ביום הזה.</p>}
            <div className="divide-y divide-line">
              {dayItems.map((it) =>
                it.kind === 'shift' ? (
                  <button
                    key={it.shift.id}
                    className="flex w-full items-stretch gap-3 py-3 text-start"
                    onClick={() => {
                      setDayOpen(null);
                      setEditor({ kind: 'edit', id: it.shift.id });
                    }}
                  >
                    <span className="w-1 shrink-0" style={{ background: it.shift.color }} />
                    <span className="flex-1">
                      <span className={`block font-medium ${it.shift.handedOver ? 'text-mute line-through' : ''}`}>
                        {it.shift.title}
                      </span>
                      <span className="block text-sm tabular-nums text-mute">
                        {it.shift.start.slice(11, 16)}–{it.shift.end.slice(11, 16)}
                      </span>
                    </span>
                  </button>
                ) : (
                  <div key={it.leave.id} className="flex items-center justify-between py-3">
                    <span className="font-medium">{leaveLabel(it.leave.type)}</span>
                    <button className="text-sm text-danger" onClick={() => removeLeave(it.leave.id)}>
                      הסרה
                    </button>
                  </div>
                )
              )}
            </div>
            <Btn
              variant="primary"
              className="mt-4 w-full"
              onClick={() => {
                const d = dayOpen;
                setDayOpen(null);
                setEditor({ kind: 'new', date: d });
              }}
            >
              הוספה ליום הזה
            </Btn>
          </div>
        )}
      </Sheet>

      <ShiftEditor target={editor} onClose={() => setEditor(null)} />
    </div>
  );
}

function CalendarGrid({
  y,
  m,
  today,
  items,
  onDay,
}: {
  y: number;
  m: number;
  today: string;
  items: Item[];
  onDay: (key: string) => void;
}) {
  const dim = daysInMonth(y, m);
  const offset = weekdayOf(dateKey(y, m, 1));
  const byDate = new Map<string, Item[]>();
  for (const it of items) byDate.set(it.date, [...(byDate.get(it.date) || []), it]);

  return (
    <div className="grid grid-cols-7 gap-px border border-line bg-line">
      {WEEKDAYS_SHORT.map((w) => (
        <div key={w} className="bg-bg py-1.5 text-center text-xs text-mute">
          {w}
        </div>
      ))}
      {Array.from({ length: offset }).map((_, i) => (
        <div key={`b${i}`} className="bg-bg" />
      ))}
      {Array.from({ length: dim }).map((_, i) => {
        const d = i + 1;
        const key = dateKey(y, m, d);
        const list = byDate.get(key) || [];
        return (
          <button
            key={key}
            onClick={() => onDay(key)}
            aria-label={`${longDate(key)}, ${list.length} פריטים`}
            className="flex h-[72px] flex-col bg-surface p-1 text-start"
          >
            <span className={`self-start px-1 text-sm tabular-nums ${key === today ? 'bg-accent text-accent-ink' : ''}`}>
              {d}
            </span>
            <span className="mt-auto flex flex-col gap-0.5">
              {list.slice(0, 3).map((it) => (
                <span
                  key={it.kind === 'shift' ? it.shift.id : it.leave.id}
                  className="block h-1.5"
                  style={{
                    background: it.kind === 'shift' ? it.shift.color : 'var(--mute)',
                    opacity: it.kind === 'shift' && it.shift.handedOver ? 0.35 : 1,
                  }}
                />
              ))}
              {list.length > 3 && <span className="text-[10px] leading-none text-mute">+{list.length - 3}</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
