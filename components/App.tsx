'use client';

import { useEffect, useRef, useState } from 'react';
import { StoreProvider, useStore } from '@/lib/store';
import { useSync } from '@/lib/useSync';
import { nowIL } from '@/lib/dates';
import TabBar, { type Tab } from './TabBar';
import ShiftsTab from './ShiftsTab';
import SyncTab from './SyncTab';
import SettingsTab from './SettingsTab';

export default function App() {
  return (
    <StoreProvider>
      <Shell />
    </StoreProvider>
  );
}

function Shell() {
  const { data, ready } = useStore();
  const { run } = useSync();
  const [tab, setTab] = useState<Tab>('shifts');
  const [ym, setYm] = useState(() => {
    const n = nowIL();
    return { y: +n.slice(0, 4), m: +n.slice(5, 7) - 1 };
  });

  // Quietly re-sync on launch if a feed is saved and the last sync is older than an hour
  const autoSynced = useRef(false);
  useEffect(() => {
    if (!ready || autoSynced.current) return;
    autoSynced.current = true;
    if (data.icsUrl && (!data.lastSync || Date.now() - Date.parse(data.lastSync) > 3600_000)) run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  if (!ready) {
    return <div className="p-10 text-center text-mute">טוען…</div>;
  }

  return (
    <>
      <main className="mx-auto max-w-xl px-4 pb-[calc(96px+env(safe-area-inset-bottom))] pt-[calc(env(safe-area-inset-top)+16px)]">
        {tab === 'shifts' && <ShiftsTab ym={ym} setYm={setYm} />}
        {tab === 'sync' && <SyncTab ym={ym} />}
        {tab === 'settings' && <SettingsTab />}
      </main>
      <TabBar tab={tab} onChange={setTab} />
    </>
  );
}
