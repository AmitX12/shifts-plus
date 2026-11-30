export type Theme = 'light' | 'dark' | 'system';

export interface Template {
  id: string;
  name: string;
  start: string; // HH:mm
  end: string; // HH:mm
  color: string;
  multiplier: number; // 1 = 100%
}

export interface Shift {
  id: string;
  uid?: string; // ICS UID for synced shifts
  source: 'ics' | 'manual';
  title: string;
  start: string; // YYYY-MM-DDTHH:mm (Israel local time)
  end: string; // YYYY-MM-DDTHH:mm (Israel local time)
  color: string;
  rate: number | null; // null = automatic (Saturday rule), otherwise multiplier (1.5 = 150%)
  handedOver?: boolean; // given/swapped away, not paid
  note?: string;
  edited?: boolean; // synced shift changed manually - sync will not overwrite it
  deleted?: boolean; // synced shift removed manually - sync will not bring it back
}

export interface Leave {
  id: string;
  date: string; // YYYY-MM-DD
  type: 'vacation' | 'sick';
}

export interface Settings {
  hourlyRate: number;
  saturdayRate: number; // multiplier, 1.5 = 150%
  autoSaturday: boolean;
  travelMode: 'perShift' | 'monthly' | 'off';
  travelAmount: number;
  vacationDayValue: number;
  sickDayValue: number;
  sickPercent: number; // percent of sickDayValue that is paid
}

export interface AppData {
  shifts: Shift[];
  leaves: Leave[];
  templates: Template[];
  settings: Settings;
  icsUrl: string;
  lastSync: string | null;
  lastSyncInfo: string | null;
  theme: Theme;
}

export const DEFAULT_DATA: AppData = {
  shifts: [],
  leaves: [],
  templates: [
    { id: 'tpl-morning', name: 'בוקר', start: '07:00', end: '15:00', color: '#D97706', multiplier: 1 },
    { id: 'tpl-evening', name: 'ערב', start: '15:00', end: '23:00', color: '#2563EB', multiplier: 1 },
    { id: 'tpl-night', name: 'לילה', start: '23:00', end: '07:00', color: '#7C3AED', multiplier: 1 },
    { id: 'tpl-shabbat', name: 'שבת', start: '07:00', end: '19:00', color: '#DB2777', multiplier: 1.5 },
  ],
  settings: {
    hourlyRate: 0,
    saturdayRate: 1.5,
    autoSaturday: true,
    travelMode: 'perShift',
    travelAmount: 0,
    vacationDayValue: 0,
    sickDayValue: 0,
    sickPercent: 100,
  },
  icsUrl: '',
  lastSync: null,
  lastSyncInfo: null,
  theme: 'system',
};
