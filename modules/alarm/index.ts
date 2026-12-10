import { Platform } from 'react-native';
import { requireNativeModule } from 'expo';

export type AlarmSound = { id: string; name: string; group: 'builtin' | 'alarm' | 'ringtone' };

type NativeAlarm = {
  start(id: string, title: string, body: string): void;
  stop(): void;
  notify(tag: string, title: string, body: string): void;
  clearEvent(tag: string): void;
  setRadiusKm(km: number): void;
  getRadiusKm(): number;
  getPendingAlertId(): string | null;
  consumePendingAlertId(): string | null;
  canUseFullScreenIntent(): boolean;
  openFullScreenIntentSettings(): void;
  openBatterySettings(): void;
  listSounds(): AlarmSound[];
  getSound(): string;
  setSound(id: string): void;
  getVolume(): number;
  setVolume(pct: number): void;
  preview(id: string, pct: number): void;
  stopPreview(): void;
};

let native: NativeAlarm | null = null;
if (Platform.OS === 'android') {
  try {
    native = requireNativeModule<NativeAlarm>('Alarm');
  } catch (e) {
    console.warn('Alarm native module not found', e);
  }
}

/** האם רכיב האזעקה קיים בבנייה (בגרסה 1 הוא חסר). */
export const alarmAvailable = native != null;

/** באייפון אין אזעקה מתמשכת – שם מסתמכים על התראה רגילה של המערכת. */
const Alarm = {
  start: (id: string, title: string, body: string) => native?.start(id, title, body),
  stop: () => native?.stop(),
  notify: (tag: string, title: string, body: string) => native?.notify(tag, title, body),
  clearEvent: (tag: string) => native?.clearEvent(tag),
  setRadiusKm: (km: number) => native?.setRadiusKm(km),
  /** 0 = כל מרחק (גם באייפון, שם אין סינון לפי מרחק) */
  getRadiusKm: (): number => native?.getRadiusKm() ?? 0,
  getPendingAlertId: (): string | null => native?.getPendingAlertId() ?? null,
  consumePendingAlertId: (): string | null => native?.consumePendingAlertId() ?? null,
  canUseFullScreenIntent: (): boolean => (native ? native.canUseFullScreenIntent() : true),
  openFullScreenIntentSettings: () => native?.openFullScreenIntentSettings(),
  openBatterySettings: () => native?.openBatterySettings(),

  listSounds: (): AlarmSound[] => native?.listSounds() ?? [],
  getSound: (): string => native?.getSound() ?? 'builtin:siren',
  setSound: (id: string) => native?.setSound(id),
  /** עוצמה באחוזים (10–100) */
  getVolume: (): number => native?.getVolume() ?? 100,
  setVolume: (pct: number) => native?.setVolume(Math.round(pct)),
  preview: (id: string, pct: number) => native?.preview(id, Math.round(pct)),
  stopPreview: () => native?.stopPreview(),
};

export default Alarm;
