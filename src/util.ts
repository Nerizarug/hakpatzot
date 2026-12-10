/** ממיר מספר ישראלי (050-1234567) לפורמט בינלאומי (+972501234567). */
export function normalizePhone(input: string): string | null {
  let p = input.replace(/[^\d+]/g, '');
  if (p.startsWith('+')) return p.length >= 11 ? p : null;
  if (p.startsWith('972')) return '+' + p;
  if (p.startsWith('0')) p = p.slice(1);
  if (p.length !== 9) return null;
  return '+972' + p;
}

/** מציג מספר בפורמט ישראלי מוכר. */
export function displayPhone(p: string): string {
  if (p.startsWith('+972')) {
    const local = '0' + p.slice(4);
    return local.slice(0, 3) + '-' + local.slice(3);
  }
  return p;
}

/** תואם גם לגרסה שבה exists הוא מאפיין וגם לגרסה שבה הוא פונקציה. */
export function docExists(snap: any): boolean {
  if (!snap) return false;
  return typeof snap.exists === 'function' ? snap.exists() : !!snap.exists;
}

export function formatTime(ts: any): string {
  const d: Date | null = ts?.toDate ? ts.toDate() : null;
  if (!d) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
