import React, { useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { getAuth, signInAnonymously } from '@react-native-firebase/auth';
import { doc, getFirestore, serverTimestamp, setDoc } from '@react-native-firebase/firestore';
import { Btn, Field, colors, s } from '../ui';
import { normalizePhone } from '../util';

/**
 * הרשמה בלי קוד SMS: שם + טלפון → בקשת הצטרפות שמנהל מאשר ידנית.
 * החשבון נשמר בטלפון (Firebase Anonymous Auth). התנתקות או מחיקת האפליקציה = הרשמה ואישור מחדש.
 * המספר לא מאומת – המנהל מוודא אותו (למשל בשיחה) לפני האישור.
 */
export default function LoginScreen() {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);

  async function register() {
    const p = normalizePhone(phone);
    if (name.trim().length < 2) {
      Alert.alert('חסר שם', 'הכנס שם מלא.');
      return;
    }
    if (!p) {
      Alert.alert('מספר לא תקין', 'הכנס מספר נייד, למשל 050-1234567');
      return;
    }
    setBusy(true);
    try {
      const auth = getAuth();
      const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
      await setDoc(doc(getFirestore(), 'users', user.uid), {
        name: name.trim().slice(0, 40),
        phone: p,
        platform: Platform.OS,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
    } catch (e: any) {
      Alert.alert('ההרשמה נכשלה', e?.message ?? String(e));
      setBusy(false);
    }
  }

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
            הרשמה – מנהל יאשר אותך לפני שתקבל הקפצות
          </Text>
        </View>

        <Field label="שם מלא" value={name} onChangeText={setName} placeholder="ישראל ישראלי" maxLength={40} />
        <Field
          label="מספר טלפון"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          placeholder="050-1234567"
        />
        <Btn
          title={busy ? 'שולח…' : 'שלח בקשת הצטרפות'}
          onPress={register}
          disabled={busy || name.trim().length < 2 || !phone.trim()}
          big
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
