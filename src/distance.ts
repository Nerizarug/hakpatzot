import * as Location from 'expo-location';
import Alarm from '../modules/alarm';

type Point = { lat: number; lng: number };

/** מרחק בק"מ בין שתי נקודות (נוסחת Haversine). */
export function distanceKm(a: Point, b: Point): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * המיקום הנוכחי של הטלפון. המיקום לא נשלח לשום מקום, הוא משמש רק לבדיקה בטלפון.
 * קודם מיקום אחרון ידוע (מהיר), ואם אין – מדידה חדשה עם הגבלת זמן.
 */
export async function myPosition(): Promise<Point | null> {
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    if (!perm.granted) return null;

    const recent = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 });
    if (recent) return { lat: recent.coords.latitude, lng: recent.coords.longitude };

    const fresh = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>((r) => setTimeout(() => r(null), 8000)),
    ]);
    if (fresh) return { lat: fresh.coords.latitude, lng: fresh.coords.longitude };

    const old = await Location.getLastKnownPositionAsync();
    return old ? { lat: old.coords.latitude, lng: old.coords.longitude } : null;
  } catch {
    return null;
  }
}

/**
 * האם להקפיץ את הטלפון הזה?
 * כשיש ספק (אין טווח, אין נקודה לאירוע, אין מיקום) – מקפיצים. עדיף להקפיץ סתם מאשר לפספס.
 */
export async function shouldAlertMe(data: Record<string, string>): Promise<boolean> {
  if (data.force === '1') return true; // המנהל בחר "כולם"

  // הטווח הקובע: הקטן מבין מה שהמשתמש הגדיר לעצמו ומה שהמנהל קבע לאירוע
  const mine = Alarm.getRadiusKm();
  const admin = parseFloat(data.maxKm);
  const limits = [mine, admin].filter((r) => r > 0 && isFinite(r));
  if (!limits.length) return true; // אין שום הגבלת מרחק
  const radius = Math.min(...limits);

  const lat = parseFloat(data.lat);
  const lng = parseFloat(data.lng);
  if (isNaN(lat) || isNaN(lng)) return true; // לאירוע אין נקודה על המפה

  const me = await myPosition();
  if (!me) return true; // לא יודעים איפה הטלפון

  return distanceKm(me, { lat, lng }) <= radius;
}
