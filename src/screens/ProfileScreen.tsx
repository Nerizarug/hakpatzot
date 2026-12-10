import React, { useState } from 'react';
import { Alert, Platform, ScrollView, Text, View } from 'react-native';
import { getAuth } from '@react-native-firebase/auth';
import { doc, getFirestore, serverTimestamp, setDoc } from '@react-native-firebase/firestore';
import { Btn, Field, colors, s } from '../ui';

/** בכניסה הראשונה – בקשת שם. אחר כך המשתמש ממתין לאישור מנהל. */
export default function ProfileScreen() {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    const user = getAuth().currentUser;
    if (!user || name.trim().length < 2) return;
    setBusy(true);
    try {
      await setDoc(doc(getFirestore(), 'users', user.uid), {
        name: name.trim().slice(0, 40),
        phone: user.phoneNumber,
        platform: Platform.OS,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
    } catch (e: any) {
      Alert.alert('שמירה נכשלה', e?.message ?? String(e));
      setBusy(false);
    }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.content, { paddingTop: 70 }]} keyboardShouldPersistTaps="handled">
      <View style={{ width: 56, height: 6, borderRadius: 3, backgroundColor: colors.red, alignSelf: 'flex-end', marginBottom: 18 }} />
      <Text style={s.h1}>ברוך הבא</Text>
      <Text style={[s.p, { color: colors.muted }]}>
        איך קוראים לך? השם יופיע למנהלים כשתבקש להצטרף וכשתגיב להקפצה.
      </Text>
      <Field label="שם מלא" value={name} onChangeText={setName} placeholder="ישראל ישראלי" autoFocus maxLength={40} />
      <Btn title={busy ? 'שולח…' : 'שלח בקשת הצטרפות'} onPress={save} disabled={busy || name.trim().length < 2} big />
    </ScrollView>
  );
}
