'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_DATA, type AppData } from './types';

const KEY = 'shifts-plus:v1';

interface Ctx {
  data: AppData;
  ready: boolean;
  update: (fn: (d: AppData) => AppData) => void;
  replaceAll: (d: AppData) => void;
}

const StoreCtx = createContext<Ctx | null>(null);

export function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function normalize(raw: any): AppData {
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    shifts: Array.isArray(r.shifts) ? r.shifts : [],
    leaves: Array.isArray(r.leaves) ? r.leaves : [],
    templates: Array.isArray(r.templates) ? r.templates : DEFAULT_DATA.templates,
    settings: { ...DEFAULT_DATA.settings, ...(r.settings && typeof r.settings === 'object' ? r.settings : {}) },
    icsUrl: typeof r.icsUrl === 'string' ? r.icsUrl : '',
    lastSync: typeof r.lastSync === 'string' ? r.lastSync : null,
    lastSyncInfo: typeof r.lastSyncInfo === 'string' ? r.lastSyncInfo : null,
    theme: r.theme === 'light' || r.theme === 'dark' || r.theme === 'system' ? r.theme : 'system',
  };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(DEFAULT_DATA);
  const [ready, setReady] = useState(false);

  // Load once on the client
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setData(normalize(JSON.parse(raw)));
    } catch {
      /* corrupted or blocked storage: start fresh */
    }
    setReady(true);
  }, []);

  // Persist on every change
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      /* storage full or blocked */
    }
  }, [data, ready]);

  // Theme
  useEffect(() => {
    if (!ready) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = data.theme === 'dark' || (data.theme === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
      document
        .querySelectorAll('meta[name="theme-color"]')
        .forEach((m) => m.setAttribute('content', dark ? '#0B0D11' : '#F6F7F9'));
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [data.theme, ready]);

  const update = useCallback((fn: (d: AppData) => AppData) => setData(fn), []);
  const replaceAll = useCallback((d: AppData) => setData(d), []);
  const value = useMemo(() => ({ data, ready, update, replaceAll }), [data, ready, update, replaceAll]);

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore(): Ctx {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore must be used inside StoreProvider');
  return c;
}
