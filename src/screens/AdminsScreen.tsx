import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { getAuth } from '@react-native-firebase/auth';
import { collection, deleteDoc, doc, getFirestore, onSnapshot, serverTimestamp, setDoc } from '@react-native-firebase/firestore';
import { Btn, Field, Header, colors, s } from '../ui';
import { displayPhone, normalizePhone } from '../util';

type AdminRow = { id: string; name: string; addedByName?: string };

/** רשימת המנהלים: כל מנהל יכול להוסיף ולהסיר מנהלים (חוץ מעצמו). */
export default function AdminsScreen({ myName, onBack }: { myName: string; onBack: () => void }) {
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const myPhone = getAuth().currentUser?.phoneNumber;

  useEffect(() => {
    return onSnapshot(collection(getFirestore(), 'admins'), (snap) =>
      setAdmins(snap?.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) ?? [])
    );
  }, []);

  async function add() {
    const p = normalizePhone(phone);
    if (!p || name.trim().length < 2) {
      Alert.alert('חסרים פרטים', 'הכנס שם ומספר טלפון תקין.');
      return;
    }
    try {
      await setDoc(doc(getFirestore(), 'admins', p), {
        name: name.trim(),
        addedBy: myPhone,
        addedByName: myName,
        addedAt: serverTimestamp(),
      });
      setName('');
      setPhone('');
    } catch (e: any) {
      Alert.alert('ההוספה נכשלה', e?.message ?? String(e));
    }
  }

  function remove(a: AdminRow) {
    Alert.alert('להסיר מנהל?', `${a.name} לא יוכל יותר לשלוח הקפצות.`, [
      { text: 'ביטול', style: 'cancel' },
      { text: 'הסר', style: 'destructive', onPress: () => deleteDoc(doc(getFirestore(), 'admins', a.id)) },
    ]);
  }

  return (
    <View style={s.screen}>
      <Header title="ניהול מנהלים" onBack={onBack} />
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.muted}>מנהלים יכולים לשלוח הקפצות, לאשר ולמחוק משתמשים, ולהוסיף מנהלים אחרים. מנהל מאושר אוטומטית.</Text>

        <Text style={s.h2}>מנהלים ({admins.length})</Text>
        {admins.map((a) => (
          <View key={a.id} style={[s.card, s.row, { justifyContent: 'space-between' }]}>
            <View>
              <Text style={[s.p, { fontWeight: '700' }]}>{a.name}{a.id === myPhone ? ' (אני)' : ''}</Text>
              <Text style={s.muted}>{displayPhone(a.id)}</Text>
            </View>
            {a.id !== myPhone ? (
              <Pressable onPress={() => remove(a)} hitSlop={10}>
                <Text style={{ color: colors.red, fontSize: 15, fontWeight: '700' }}>הסר</Text>
              </Pressable>
            ) : null}
          </View>
        ))}

        <Text style={s.h2}>הוספת מנהל</Text>
        <Field label="שם" value={name} onChangeText={setName} />
        <Field label="טלפון" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="050-1234567" />
        <Btn title="הוסף מנהל" onPress={add} />
      </ScrollView>
    </View>
  );
}
