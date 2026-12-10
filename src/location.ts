/** מיקום של אירוע: תיאור טקסט, ואופציונלית נקודה על המפה ו/או קישור מגוגל מפות. */
export type EventLocation = {
  text: string;
  lat?: number;
  lng?: number;
  url?: string;
};

const PATTERNS = [
  /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, // הנעץ המדויק של המקום
  /[?&](?:q|ll|query|destination|center)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i,
  /@(-?\d+\.\d+),(-?\d+\.\d+)/, // מרכז המפה
  /\/(-?\d{1,2}\.\d{3,}),\s*(-?\d{1,3}\.\d{3,})/,
];

export function extractCoords(s: string): { lat: number; lng: number } | null {
  for (const re of PATTERNS) {
    const m = s.match(re);
    if (m) {
      const lat = parseFloat(m[1]);
      const lng = parseFloat(m[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
    }
  }
  return null;
}

/**
 * מקבל קישור ששותף מגוגל מפות (גם קישור מקוצר maps.app.goo.gl)
 * ומנסה לחלץ ממנו קואורדינטות.
 */
export async function resolveMapsLink(input: string): Promise<{ lat: number; lng: number } | null> {
  const url = (input.match(/https?:\/\/\S+/) ?? [input.trim()])[0];
  const direct = extractCoords(decodeURIComponent(url));
  if (direct) return direct;
  try {
    const res = await fetch(url, { method: 'GET' });
    const fromUrl = extractCoords(decodeURIComponent(res.url || ''));
    if (fromUrl) return fromUrl;
    const html = (await res.text()).slice(0, 300000);
    return extractCoords(html);
  } catch {
    return null;
  }
}

export function extractUrl(input: string): string | null {
  const m = input.match(/https?:\/\/\S+/);
  return m ? m[0] : null;
}

export function wazeUrl(l: EventLocation): string | null {
  return l.lat != null && l.lng != null ? `https://waze.com/ul?ll=${l.lat},${l.lng}&navigate=yes` : null;
}

export function googleMapsUrl(l: EventLocation): string | null {
  if (l.url) return l.url;
  return l.lat != null && l.lng != null ? `https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}` : null;
}
