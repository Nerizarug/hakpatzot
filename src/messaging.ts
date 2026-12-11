import type { RemoteMessage } from '@react-native-firebase/messaging';
import { getAuth } from '@react-native-firebase/auth';
import Alarm from '../modules/alarm';
import { shouldAlertMe } from './distance';

/**
 * מטפל בהודעה שהגיעה מהשרת (גם כשהאפליקציה סגורה).
 * מחזיר את מזהה האירוע אם הופעלה אזעקה.
 */
export async function handleRemoteMessage(
  msg: RemoteMessage,
  appInForeground = false
): Promise<string | null> {
  const d = (msg.data ?? {}) as Record<string, string>;
  const id = d.alertId;
  if (!id) return null;

  // מי ששלח את ההקפצה או העדכון לא צריך שהטלפון שלו יצלצל
  if (d.type !== 'end' && d.sender && d.sender === getAuth().currentUser?.uid) return null;

  switch (d.type) {
    case 'alarm':
      // מחוץ לטווח שהמשתמש הגדיר – לא מקפיצים (האירוע עדיין מופיע באפליקציה)
      if (!(await shouldAlertMe(d))) return null;
      Alarm.start(id, d.title || '🚨 הקפצה', d.body || '');
      return id;

    case 'notify':
      if (appInForeground) return null;
      if (!(await shouldAlertMe(d))) return null;
      Alarm.notify(id, d.title || 'עדכון', d.body || '');
      return null;

    case 'end':
      // חזרה לשגרה – תמיד, בלי קשר למרחק
      if (Alarm.getPendingAlertId() === id) {
        Alarm.stop();
        Alarm.consumePendingAlertId();
      }
      Alarm.clearEvent(id);
      Alarm.notify('end', d.title || '✅ חזרה לשגרה', d.body || '');
      return null;
  }
  return null;
}
