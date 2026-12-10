# הקפצות חירום – מצב העבודה על גרסה 2 (10.12.2026)

הקוד בתיקייה הזו הוא קוד האפליקציה **אחרי** השינויים של גרסה 2. הוא עוד לא נבנה ולא עבר בדיקת טיפוסים (tsc) – זה הצעד הראשון.

## מה כבר נכתב (באפליקציה)

- **רכיב אזעקה חדש** – `modules/alarm/android/` (Kotlin). ב-APK של v1 הרכיב הזה לא נכלל בכלל, ולכן v1 לא מצלצל.
  - `AlarmService.kt` – שירות קדמי: התראה על כל המסך, צליל בלולאה בערוץ השעון המעורר, רטט, כפתור השתקה, עצירה אוטומטית אחרי 5 דקות.
  - `AlarmSounds.kt` – 5 צלילים מקוריים (`res/raw/alarm_*.wav`, נוצרו ב-`scripts/make_sounds.py`), רשימת צלילי מערכת, עוצמה באחוזים (מחזירה את העוצמה הקודמת), השמעה לדוגמה.
  - `AlarmNotifications.kt`, `AlarmPrefs.kt`, `AlarmModule.kt` (ממשק JS ב-`modules/alarm/index.ts`).
  - פתיחה מההתראה: `hakpatzot://alert/<id>` (נוסף `scheme` ב-app.json, וטיפול ב-Linking ב-App.tsx).
  - `plugins/withAlarmActivity.js` – showWhenLocked / turnScreenOn ל-MainActivity.
- **עיצוב כהה ודרמטי** – `src/ui.tsx` (צבעים, Btn, PulseButton, Chip, MenuRow, Badge, Empty), וכל המסכים עודכנו.
- **אישור מנהל** – `ProfileScreen` יוצר `users/{uid}` עם `status: 'pending'`. `PendingScreen` עד האישור. מנהל (`admins/{phone}`) מאושר אוטומטית.
  - הלקוח **לא** נרשם יותר לנושא `all`. הוא שומר `fcmToken` בפרופיל, והשרת צריך לרשום אותו לנושא רק אחרי אישור.
  - ביציאה: `fcmToken: null` ואז signOut.
- **ניהול משתמשים** – `UsersScreen`: אישור (`status: 'approved'`, `approvedBy`, `approvedAt`), דחייה/מחיקה = מחיקת `users/{uid}` (השרת אמור למחוק את חשבון ה-Auth ולבטל רישום).
- **מיקומים קבועים** – `PlacesScreen` (אוסף `places`: `name`, `location`), בחירה מהירה ב-`NewAlertScreen`.
- **רשימת SMS** – `SmsContactsScreen` (אוסף `smsContacts`: `name`, `phone` בפורמט +972), ובהקפצה מתג "שלח גם SMS" עם בחירת נמענים → נשמר בהקפצה `smsContactIds: [...]`.
- **הגדרות** – בחירת צליל, עוצמה, טווח.
- **מספרי בדיקה** – `LoginScreen`: `appVerificationDisabledForTesting` רק ל-+972555550001/2 (למחוק לפני הפצה).
- **אייקון** – הלוגו: `assets/icon.png`, `adaptive-icon.png` (רקע `#F9E202`), monochrome, splash.
- **app.json** – גרסה 2.0.0, versionCode 2, `runtimeVersion: {policy: appVersion}`, הרשאות חדשות. **חסר:** `expo-updates` (להתקין ב-`npx expo install expo-updates`), `updates.url` ו-`extra.eas.projectId` (להריץ `eas init` / `eas update:configure`).
- **eas.json** – ערוצים preview / production.

## מה נשאר

1. `npm install` + `npx expo install expo-updates` + `npx tsc --noEmit` ותיקון שגיאות.
2. **שרת** (`Downloads\hakpatzot-server` – לא ראיתי אותו עדיין):
   - כללי Firestore: `users` (יצירה רק עם `status: 'pending'`; המשתמש לא יכול לשנות `status`; מנהל מעדכן/מוחק), `alerts` קריאה רק למאושרים/מנהלים, `places` קריאה למאושרים וכתיבה למנהלים, `smsContacts` רק מנהלים.
   - פונקציה על כתיבה ל-`users/{uid}`: אם מאושר (או מנהל) ויש `fcmToken` → subscribe לנושא סודי (שם שמור רק בשרת, לא `all`); אם הטוקן השתנה/נמחק או לא מאושר → unsubscribe.
   - פונקציה על מחיקת `users/{uid}`: unsubscribe לטוקן הישן + `admin.auth().deleteUser(uid)`.
   - `onEventCreated` / `onEventMessage` / `onEventEnded`: לשלוח לנושא הסודי במקום `all`. SMS דרך 019 לפי `smsContactIds` בפתיחה ובסיום.
   - **019 SMS**: `POST https://019sms.co.il/api`, כותרת `Authorization: Bearer <token>`, גוף JSON `{"sms":{"user":{"username":"..."},"source":"<שולח עד 11 תווים>","destinations":{"phone":[{"_":"05xxxxxxxx"}]},"message":"..."}}`. בדיקה ב-`/api/test`. הטוקן כסוד: `firebase functions:secrets:set SMS019_TOKEN`. לטוקן יש תפוגה – להתריע למנהל כשהשליחה נכשלת.
3. משתמשים קיימים מ-v1 (בלי `status`) יופיעו כממתינים.
4. בנייה: מפתח חתימה קבוע של EAS (`eas build -p android --profile preview` יוצר אותו), ואז להוסיף את ה-SHA-1/SHA-256 שלו ל-Firebase.
5. מאגר GitHub פרטי `Nerizarug/hakpatzot`.
6. לפני הפצה: למחוק מספרי בדיקה (Firebase + `TEST_NUMBERS` בקוד), ולהסיר את טביעת ה-debug מ-Firebase.

## הערות

- בעיית "missing initial state" בכניסה נפתרה כש-Chrome הוגדר כדפדפן ברירת מחדל בטלפון.
- טביעות האצבע הרשומות כרגע ב-Firebase הן של מפתח ה-debug הסטנדרטי (5e:8f:16:…:f6:25) – תואם ל-v1.
- אב טיפוס עיצוב: https://claude.ai/artifact/5jKcNNRWwDFR3KnLgDKdnk
