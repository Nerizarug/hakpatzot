import React from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { getAuth, signOut } from '@react-native-firebase/auth';
import { colors, s } from '../ui';

/** משתמש חדש ממתין לאישור מנהל. עד האישור הוא לא מקבל הקפצות ולא רואה אירועים. */
export default function PendingScreen({ name, phone }: { name: string; phone?: string }) {
  function logout() {
    Alert.alert('התנתקות', 'תוכל להיכנס שוב עם האימייל והסיסמה שלך. להמשיך?', [
      { text: 'ביטול', style: 'cancel' },
      { text: 'התנתק', style: 'destructive', onPress: () => signOut(getAuth()) },
    ]);
  }

  return (
    <View style={[s.screen, { justifyContent: 'center', padding: 28 }]}>
      <View
        style={{
          alignSelf: 'center', width: 110, height: 110, borderRadius: 55, backgroundColor: colors.amberGlow,
          borderWidth: 1, borderColor: 'rgba(255,162,26,0.4)', alignItems: 'center', justifyContent: 'center',
        }}
      >
        <Text style={{ fontSize: 50 }}>⏳</Text>
      </View>
      <Text style={[s.h1, { textAlign: 'center', marginTop: 24 }]}>ממתין לאישור</Text>
      <Text style={[s.p, { textAlign: 'center', color: colors.muted }]}>
        שלום {name}, הבקשה שלך נשלחה למנהלים.{'\n'}
        ברגע שמנהל יאשר אותך תתחיל לקבל הקפצות, והמסך הזה יתחלף לבד.
      </Text>
      <View style={[s.card, { marginTop: 28 }]}>
        <Text style={[s.muted, { textAlign: 'center' }]}>
          טלפון: {phone?.replace('+972', '0') ?? ''}
        </Text>
        <Text selectable style={[s.muted, { textAlign: 'center', fontSize: 11, marginTop: 6, color: colors.faint }]}>
          {getAuth().currentUser?.email ?? ''}{'\n'}קוד משתמש: {getAuth().currentUser?.uid}
        </Text>
      </View>
      <Pressable onPress={logout} hitSlop={12} style={{ alignSelf: 'center', marginTop: 20 }}>
        <Text style={{ color: colors.faint, fontSize: 14 }}>התנתק</Text>
      </Pressable>
    </View>
  );
}
