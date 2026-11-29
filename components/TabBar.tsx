'use client';

import { IconClock, IconGear, IconSync } from './ui';

export type Tab = 'shifts' | 'sync' | 'settings';

const TABS: { id: Tab; label: string; Icon: typeof IconClock }[] = [
  { id: 'shifts', label: 'משמרות', Icon: IconClock },
  { id: 'sync', label: 'סנכרון וייצוא', Icon: IconSync },
  { id: 'settings', label: 'הגדרות ותבניות', Icon: IconGear },
];

export default function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav
      aria-label="ניווט ראשי"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto grid max-w-xl grid-cols-3">
        {TABS.map(({ id, label, Icon }) => {
          const active = id === tab;
          return (
            <button
              key={id}
              onClick={() => onChange(id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center gap-1 border-t-2 pb-2 pt-2.5 text-xs font-medium ${
                active ? 'border-accent text-accent' : 'border-transparent text-mute'
              }`}
            >
              <Icon />
              {label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
