"""יוצר את אייקוני האפליקציה (בלי ספריות חיצוניות): סימן קריאה לבן על רקע אדום."""
import struct, sys, zlib, os

RED = (183, 28, 28)


def png(path, w, h, pixel):
    rows = bytearray()
    for y in range(h):
        rows.append(0)
        for x in range(w):
            rows.extend(pixel(x, y))
    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
    data += chunk(b'IDAT', zlib.compress(bytes(rows), 9)) + chunk(b'IEND', b'')
    with open(path, 'wb') as f:
        f.write(data)


def mark_coverage(x, y, s, scale):
    """כמה מהפיקסל מכוסה בסימן הקריאה (0..1), עם החלקת קצוות פשוטה."""
    cx = s / 2
    w = s * 0.11 * scale
    top, bot = s / 2 - s * 0.26 * scale, s / 2 + s * 0.08 * scale
    dot_y, dot_r = s / 2 + s * 0.22 * scale, s * 0.075 * scale
    hits = 0
    for sy in (0.25, 0.75):
        for sx in (0.25, 0.75):
            px, py = x + sx, y + sy
            inside = False
            # מוט עם קצוות מעוגלים
            if top <= py <= bot and abs(px - cx) <= w / 2:
                inside = True
            for ey in (top, bot):
                if (px - cx) ** 2 + (py - ey) ** 2 <= (w / 2) ** 2:
                    inside = True
            if (px - cx) ** 2 + (py - dot_y) ** 2 <= dot_r ** 2:
                inside = True
            hits += inside
    return hits / 4


def main(out):
    os.makedirs(out, exist_ok=True)
    S = 1024

    def icon(x, y):  # אייקון מלא: רקע אדום + סימן לבן
        a = mark_coverage(x, y, S, 1.0)
        return tuple(int(RED[i] * (1 - a) + 255 * a) for i in range(3)) + (255,)

    def fg(x, y):  # שכבה קדמית לאייקון אדפטיבי: רק הסימן, קטן יותר (אזור בטוח)
        a = mark_coverage(x, y, S, 0.7)
        return (255, 255, 255, int(255 * a))

    png(os.path.join(out, 'icon.png'), S, S, icon)
    png(os.path.join(out, 'adaptive-icon.png'), S, S, fg)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'assets')
