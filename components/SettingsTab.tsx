'use client';

import { useRef, useState, type ReactNode } from 'react';
import { normalize, uid, useStore } from '@/lib/store';
import { DEFAULT_DATA, type Settings, type Template, type Theme } from '@/lib/types';
import { saveFile } from '@/lib/download';
import { todayIL } from '@/lib/dates';
import { pct } from '@/lib/format';
import { Btn, ColorPicker, Field, IconPlus, PALETTE, Seg, Sheet, inputCls } from './ui';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 border-t border-line pt-5">
      <h2 className="mb-4 text-base font-semibold">{title}</h2>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

function NumField({
  label,
  value,
  onChange,
  suffix,
  hint,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  suffix?: string;
  hint?: string;
}) {
  return (
    <Field label={label} hint={hint}>
      <div className="flex items-center gap-2">
        <input
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          dir="ltr"
          className={`${inputCls} text-start`}
          value={value === 0 ? '' : value}
          placeholder="0"
          onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        />
        {suffix && <span className="w-8 text-mute">{suffix}</span>}
      </div>
    </Field>
  );
}

export default function SettingsTab() {
  const { data, update, replaceAll } = useStore();
  const st = data.settings;
  const set = (patch: Partial<Settings>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  const setTheme = (theme: Theme) => update((d) => ({ ...d, theme }));

  const [tpl, setTpl] = useState<Template | null>(null);
  const [isNewTpl, setIsNewTpl] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function openNewTemplate() {
    setIsNewTpl(true);
    setTpl({ id: uid(), name: '', start: '08:00', end: '16:00', color: PALETTE[1], multiplier: 1 });
  }

  function saveTemplate(t: Template) {
    const clean = { ...t, name: t.name.trim() || 'משמרת' };
    update((d) => ({
      ...d,
      templates: isNewTpl ? [...d.templates, clean] : d.templates.map((x) => (x.id === clean.id ? clean : x)),
    }));
    setTpl(null);
  }

  function deleteTemplate(id: string) {
    if (!confirm('למחוק את התבנית? משמרות שכבר נוצרו ממנה לא ישתנו.')) return;
    update((d) => ({ ...d, templates: d.templates.filter((x) => x.id !== id) }));
    setTpl(null);
  }

  async function exportBackup() {
    await saveFile(`shifts-plus-backup-${todayIL()}.json`, JSON.stringify(data, null, 2), 'application/json');
  }

  async function importBackup(file: File) {
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.shifts)) throw new Error('bad');
      if (!confirm('הייבוא יחליף את כל הנתונים הקיימים במכשיר הזה. להמשיך?')) return;
      replaceAll(normalize(parsed));
    } catch {
      alert('הקובץ אינו גיבוי תקין של האפליקציה.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function resetAll() {
    if (!confirm('למחוק את כל המשמרות, התבניות וההגדרות מהמכשיר הזה? אי אפשר לבטל.')) return;
    replaceAll({ ...DEFAULT_DATA, theme: data.theme });
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">הגדרות ותבניות</h1>

      <Section title="מראה">
        <Seg
          value={data.theme}
          onChange={setTheme}
          options={[
            { value: 'light', label: 'בהיר' },
            { value: 'dark', label: 'כהה' },
            { value: 'system', label: 'לפי המכשיר' },
          ]}
        />
      </Section>

      <Section title="שכר ברוטו">
        <NumField label="שכר שעתי (100%)" value={st.hourlyRate} onChange={(n) => set({ hourlyRate: n })} suffix="₪" />
        <NumField
          label="שיעור שבת וחג"
          value={Math.round(st.saturdayRate * 100)}
          onChange={(n) => set({ saturdayRate: (n || 100) / 100 })}
          suffix="%"
          hint="ברירת מחדל 150%. אפשר לשנות שיעור לכל משמרת בנפרד."
        />
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 h-4 w-4" checked={st.autoSaturday} onChange={(e) => set({ autoSaturday: e.target.checked })} />
          <span>
            זיהוי אוטומטי של משמרות שבת
            <span className="block text-xs text-mute">משמרת שמתחילה ביום שבת מחושבת בשיעור שבת. חגים מסמנים ידנית במשמרת.</span>
          </span>
        </label>
      </Section>

      <Section title="תוספות">
        <Field label="נסיעות">
          <select className={inputCls} value={st.travelMode} onChange={(e) => set({ travelMode: e.target.value as Settings['travelMode'] })}>
            <option value="perShift">סכום לכל משמרת</option>
            <option value="monthly">סכום חודשי קבוע</option>
            <option value="off">ללא נסיעות</option>
          </select>
        </Field>
        {st.travelMode !== 'off' && (
          <NumField
            label={st.travelMode === 'perShift' ? 'נסיעות למשמרת' : 'נסיעות לחודש'}
            value={st.travelAmount}
            onChange={(n) => set({ travelAmount: n })}
            suffix="₪"
          />
        )}
        <NumField label="שווי יום חופשה" value={st.vacationDayValue} onChange={(n) => set({ vacationDayValue: n })} suffix="₪" />
        <NumField label="שווי יום מחלה" value={st.sickDayValue} onChange={(n) => set({ sickDayValue: n })} suffix="₪" />
        <NumField
          label="אחוז תשלום על יום מחלה"
          value={st.sickPercent}
          onChange={(n) => set({ sickPercent: n })}
          suffix="%"
          hint="למשל 100 לתשלום מלא, 50 לחצי יום."
        />
      </Section>

      <Section title="תבניות משמרת">
        <div className="border-t border-line">
          {data.templates.length === 0 && <p className="py-3 text-sm text-mute">אין תבניות. הוסיפו תבנית כדי להוסיף משמרות במהירות.</p>}
          {data.templates.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setIsNewTpl(false);
                setTpl(t);
              }}
              className="flex w-full items-center gap-3 border-b border-line py-3 text-start"
            >
              <span className="h-8 w-1 shrink-0" style={{ background: t.color }} />
              <span className="flex-1">
                <span className="block font-medium">{t.name}</span>
                <span className="block text-sm tabular-nums text-mute">
                  {t.start}–{t.end}
                </span>
              </span>
              {t.multiplier !== 1 && <span className="border border-accent px-1 text-xs text-accent">{pct(t.multiplier)}</span>}
            </button>
          ))}
        </div>
        <Btn className="flex w-full items-center justify-center gap-2" onClick={openNewTemplate}>
          <IconPlus className="h-4 w-4" />
          תבנית חדשה
        </Btn>
      </Section>

      <Section title="גיבוי ונתונים">
        <p className="text-sm text-mute">הנתונים נשמרים רק במכשיר הזה. כדאי לגבות מדי פעם, במיוחד לפני החלפת טלפון.</p>
        <div className="grid grid-cols-2 gap-3">
          <Btn onClick={exportBackup}>ייצוא גיבוי</Btn>
          <Btn onClick={() => fileRef.current?.click()}>ייבוא גיבוי</Btn>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) importBackup(f);
          }}
        />
        <Btn variant="danger" className="w-full" onClick={resetAll}>
          מחיקת כל הנתונים
        </Btn>
      </Section>

      <Section title="התקנה באייפון">
        <p className="text-sm text-mute">ב־Safari: שיתוף, ואז ״הוסף למסך הבית״. האפליקציה תיפתח במסך מלא כמו אפליקציה רגילה.</p>
      </Section>

      <TemplateSheet
        key={tpl?.id ?? 'none'}
        tpl={tpl}
        isNew={isNewTpl}
        onClose={() => setTpl(null)}
        onSave={saveTemplate}
        onDelete={deleteTemplate}
      />
    </div>
  );
}

function TemplateSheet({
  tpl,
  isNew,
  onClose,
  onSave,
  onDelete,
}: {
  tpl: Template | null;
  isNew: boolean;
  onClose: () => void;
  onSave: (t: Template) => void;
  onDelete: (id: string) => void;
}) {
  const [t, setT] = useState<Template | null>(tpl);
  if (!tpl || !t) return null;
  const patch = (p: Partial<Template>) => setT({ ...t, ...p });

  return (
    <Sheet open onClose={onClose} title={isNew ? 'תבנית חדשה' : 'עריכת תבנית'}>
      <div className="space-y-4">
        <Field label="שם">
          <input className={inputCls} value={t.name} onChange={(e) => patch({ name: e.target.value })} placeholder="למשל: בוקר" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="התחלה">
            <input type="time" dir="ltr" className={`${inputCls} text-start`} value={t.start} onChange={(e) => patch({ start: e.target.value })} />
          </Field>
          <Field label="סיום" hint={t.end < t.start ? 'מסתיימת למחרת' : undefined}>
            <input type="time" dir="ltr" className={`${inputCls} text-start`} value={t.end} onChange={(e) => patch({ end: e.target.value })} />
          </Field>
        </div>
        <div>
          <span className="mb-1 block text-sm text-mute">צבע</span>
          <ColorPicker value={t.color} onChange={(color) => patch({ color })} />
        </div>
        <Field label="שיעור תשלום ברירת מחדל">
          <select className={inputCls} value={String(t.multiplier)} onChange={(e) => patch({ multiplier: Number(e.target.value) })}>
            <option value="1">100%</option>
            <option value="1.25">125%</option>
            <option value="1.5">150%</option>
            <option value="1.75">175%</option>
            <option value="2">200%</option>
          </select>
        </Field>
        <div className="flex gap-3 pt-1">
          <Btn variant="primary" className="flex-1" onClick={() => onSave(t)} disabled={t.start === t.end}>
            שמירה
          </Btn>
          {!isNew && (
            <Btn variant="danger" onClick={() => onDelete(t.id)}>
              מחיקה
            </Btn>
          )}
        </div>
      </div>
    </Sheet>
  );
}
