import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View, Image } from 'react-native';
import { getAuth, signInWithPhoneNumber, type ConfirmationResult } from '@react-native-firebase/auth';
import { Btn, Field, colors, s } from '../ui';
import { normalizePhone } from '../util';

/** מספרי הבדיקה של Firebase. למחוק לפני הפצה (יחד עם המספרים ב-Firebase). */
const TEST_NUMBERS = ['+972555550001', '+972555550002'];

/** כניסה עם מספר טלפון וקוד SMS. */
export default function LoginScreen() {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [confirm, setConfirm] = useState<ConfirmationResult | null>(null);
  const [busy, setBusy] = useState(false);

  async function sendCode() {
    const p = normalizePhone(phone);
    if (!p) {
      Alert.alert('מספר לא תקין', 'הכנס מספר נייד, למשל 050-1234567');
      return;
    }
    setBusy(true);
    try {
      // מספרי בדיקה (מוגדרים ב-Firebase) – מדלגים על בדיקת reCAPTCHA/Play Integrity.
      // השרת של Firebase מקבל את הדילוג רק למספרי בדיקה, כך שזה לא פותח פרצה למספרים אמיתיים.
      const auth = getAuth();
      auth.settings.appVerificationDisabledForTesting = TEST_NUMBERS.includes(p);
      setConfirm(await signInWithPhoneNumber(auth, p));
    } catch (e: any) {
      Alert.alert('שליחת הקוד נכשלה', e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    if (!confirm) return;
    setBusy(true);
    try {
      await confirm.confirm(code.trim());
    } catch (e: any) {
      Alert.alert('קוד שגוי', 'נסה שוב');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[s.content, { paddingTop: 70 }]} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', marginBottom: 30 }}>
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
            {confirm ? 'הכנס את הקוד שנשלח אליך' : 'התחבר עם מספר הטלפון שלך'}
          </Text>
        </View>

        {!confirm ? (
          <>
            <Field
              label="מספר טלפון"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="050-1234567"
            />
            <Btn title={busy ? 'שולח…' : 'שלח קוד ב-SMS'} onPress={sendCode} disabled={busy} big />
          </>
        ) : (
          <>
            <Field
              label="הקוד שקיבלת ב-SMS"
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              maxLength={6}
              autoFocus
            />
            <Btn title={busy ? 'בודק…' : 'אישור'} onPress={verify} disabled={busy || code.length < 6} big />
            <Btn title="שנה מספר" outline color={colors.muted} onPress={() => { setConfirm(null); setCode(''); }} />
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
