import React, { useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import {
  createUserWithEmailAndPassword,
  getAuth,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from '@react-native-firebase/auth';
import { doc, getFirestore, serverTimestamp, setDoc } from '@react-native-firebase/firestore';
import { Btn, Field, colors, s } from '../ui';
import { normalizePhone } from '../util';

/**
 * כניסה עם אימייל וסיסמה.
 * הרשמה: שם + טלפון + אימייל + סיסמה → בקשת הצטרפות שמנהל מאשר ידנית.
 * כניסה: אימייל + סיסמה (אחרי התנתקות, או בטלפון חדש) – בלי אישור מחדש.
 * מחובר בלי פרופיל (למשל הבקשה נמחקה): ממלא רק שם וטלפון ושולח בקשה מחדש.
 */
export default function LoginScreen() {
  const signedIn = getAuth().currentUser;
  const [mode, setMode] = useState<'login' | 'register'>(signedIn ? 'register' : 'login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  async function register() {
    const p = normalizePhone(phone);
    if (name.trim().length < 2) return Alert.alert('חסר שם', 'הכנס שם מלא.');
    if (!p) return Alert.alert('מספר לא תקין', 'הכנס מספר נייד, למשל 050-1234567');
    setBusy(true);
    try {
      const auth = getAuth();
      const user =
        auth.currentUser ?? (await createUserWithEmailAndPassword(auth, email.trim(), password)).user;
      await setDoc(doc(getFirestore(), 'users', user.uid), {
        name: name.trim().slice(0, 40),
        phone: p,
        platform: Platform.OS,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
    } catch (e: any) {
      Alert.alert('ההרשמה נכשלה', authError(e));
      setBusy(false);
    }
  }

  async function login() {
    setBusy(true);
    try {
      await signInWithEmailAndPassword(getAuth(), email.trim(), password);
      // אם אין פרופיל (הבקשה נמחקה) המסך הזה נשאר – נעבור למילוי פרטים
      setMode('register');
      setBusy(false);
    } catch (e: any) {
      Alert.alert('הכניסה נכשלה', authError(e));
      setBusy(false);
    }
  }

  async function forgot() {
    if (!emailOk) return Alert.alert('איפוס סיסמה', 'הכנס קודם את כתובת האימייל שלך.');
    try {
      await sendPasswordResetEmail(getAuth(), email.trim());
      Alert.alert('נשלח', 'אם האימייל רשום, נשלח אליו קישור לאיפוס הסיסמה. בדוק גם בספאם.');
    } catch (e: any) {
      Alert.alert('שגיאה', authError(e));
    }
  }

  const canRegister =
    name.trim().length >= 2 && !!phone.trim() && (signedIn ? true : emailOk && password.length >= 6);

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[s.content, { paddingTop: 60 }]} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', marginBottom: 26 }}>
          <View
            style={{
              width: 120, height: 120, borderRadius: 60, backgroundColor: colors.redGlow, borderWidth: 1,
              borderColor: 'rgba(255,48,64,0.45)', alignItems: 'center', justifyContent: 'center',
              shadowColor: colors.red, shadowOpacity: 0.7, shadowRadius: 30, elevation: 12,
            }}
          >
            <Image source={require('../../assets/icon.png')} style={{ width: 112, height: 112, borderRadius: 56 }} />
          </View>
          <Text style={{ fontSize: 34, fontWeight: '900', color: colors.text, marginTop: 22, letterSpacing: -0.5 }}>
            הקפצות חירום
          </Text>
          <Text style={[s.muted, { textAlign: 'center', marginTop: 6 }]}>
            {mode === 'login' ? 'כניסה עם אימייל וסיסמה' : 'הרשמה – מנהל יאשר אותך לפני שתקבל הקפצות'}
          </Text>
        </View>

        {mode === 'register' ? (
          <>
            <Field label="שם מלא" value={name} onChangeText={setName} placeholder="ישראל ישראלי" maxLength={40} />
            <Field
              label="מספר טלפון"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="050-1234567"
            />
          </>
        ) : null}

        {signedIn ? (
          <Text style={[s.muted, { textAlign: 'center', marginBottom: 12 }]}>
            מחובר כ-{signedIn.email ?? 'משתמש'} – מלא שם וטלפון כדי לשלוח בקשה.
          </Text>
        ) : (
          <>
            <Field
              label="אימייל"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              placeholder="name@example.com"
              style={{ textAlign: 'left' }}
            />
            <Field
              label={mode === 'register' ? 'סיסמה (לפחות 6 תווים)' : 'סיסמה'}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              style={{ textAlign: 'left' }}
            />
          </>
        )}

        {mode === 'register' ? (
          <Btn title={busy ? 'שולח…' : 'שלח בקשת הצטרפות'} onPress={register} disabled={busy || !canRegister} big />
        ) : (
          <Btn title={busy ? 'נכנס…' : 'כניסה'} onPress={login} disabled={busy || !emailOk || !password} big />
        )}

        {signedIn ? (
          <Pressable onPress={() => signOut(getAuth())} hitSlop={12} style={{ alignSelf: 'center', marginTop: 20 }}>
            <Text style={{ color: colors.faint, fontSize: 14 }}>התנתק</Text>
          </Pressable>
        ) : (
          <>
            <Pressable
              onPress={() => setMode(mode === 'login' ? 'register' : 'login')}
              hitSlop={12}
              style={{ alignSelf: 'center', marginTop: 22 }}
            >
              <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>
                {mode === 'login' ? 'אין לך חשבון? להרשמה' : 'כבר רשום? לכניסה'}
              </Text>
            </Pressable>
            {mode === 'login' ? (
              <Pressable onPress={forgot} hitSlop={12} style={{ alignSelf: 'center', marginTop: 16 }}>
                <Text style={{ color: colors.faint, fontSize: 14 }}>שכחתי סיסמה</Text>
              </Pressable>
            ) : null}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function authError(e: any): string {
  switch (e?.code) {
    case 'auth/invalid-email': return 'כתובת האימייל לא תקינה.';
    case 'auth/email-already-in-use': return 'האימייל הזה כבר רשום. עבור ל"כניסה".';
    case 'auth/weak-password': return 'הסיסמה חלשה מדי – לפחות 6 תווים.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential': return 'אימייל או סיסמה שגויים.';
    case 'auth/too-many-requests': return 'יותר מדי ניסיונות. נסה שוב בעוד כמה דקות.';
    case 'auth/network-request-failed': return 'אין חיבור לאינטרנט.';
    case 'auth/operation-not-allowed': return 'כניסה עם אימייל לא הופעלה בשרת. פנה למנהל.';
    case 'firestore/permission-denied': return 'השרת דחה את הבקשה (כללי אבטחה). פנה למנהל.';
    default: return e?.message ?? String(e);
  }
}
