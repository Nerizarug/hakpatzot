import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import {
  addDoc, collection, deleteDoc, doc, getFirestore, onSnapshot, serverTimestamp,
} from '@react-native-firebase/firestore';
import { Btn, Empty, Field, Header, colors, s } from '../ui';
import { displayPhone, normalizePhone } from '../util';

export type SmsContact = { id: string; name: string; phone: string };

/** אנשי קשר בלי סמארטפון, שמקבלים את פרטי ההקפצה ב-SMS. גלוי רק למנהלים. */
export function useSmsContacts(): SmsContact[] {
  const [list, setList] = useState<SmsContact[]>([]);
  useEffect(() => {
    return onSnapshot(
      collection(getFirestore(), 'smsContacts'),
      (snap) =>
        setList(
          (snap?.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) ?? []).sort((a: SmsContact, b: SmsContact) =>
            (a.name ?? '').localeCompare(b.name ?? '', 'he')
          )
        ),
      () => {}
    );
  }, []);
  return list;
}

export default function SmsContactsScreen({ onBack }: { onBack: () => void }) {
  const list = useSmsContacts();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  async function add() {
    const p = normalizePhone(phone);
    if (!p || name.trim().length < 2) {
      Alert.alert('חסרים פרטים', 'הכנס שם ומספר טלפון תקין.');
      return;
    }
    if (list.some((c) => c.phone === p)) {
      Alert.alert('כבר ברשימה', displayPhone(p));
      return;
    }
    try {
      await addDoc(collection(getFirestore(), 'smsContacts'), {
        name: name.trim().slice(0, 40),
        phone: p,
        createdAt: serverTimestamp(),
      });
      setName('');
      setPhone('');
    } catch (e: any) {
      Alert.alert('ההוספה נכשלה', e?.message ?? String(e));
    }
  }

  function remove(c: SmsContact) {
    Alert.alert('להסיר מהרשימה?', `${c.name} · ${displayPhone(c.phone)}`, [
      { text: 'ביטול', style: 'cancel' },
      { text: 'הסר', style: 'destructive', onPress: () => deleteDoc(doc(getFirestore(), 'smsContacts', c.id)) },
    ]);
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title="רשימת SMS" onBack={onBack} />
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.muted}>
          למי שאין סמארטפון. בכל הקפצה תוכל לבחור אם לשלוח להם SMS עם פרטי האירוע, ולמי. כשהאירוע מסתיים הם
          מקבלים גם הודעת חזרה לשגרה.
        </Text>

        <Text style={s.h2}>ברשימה ({list.length})</Text>
        {list.length === 0 ? <Empty icon="💬" text="הרשימה ריקה" /> : null}
        {list.map((c) => (
          <View key={c.id} style={[s.card, s.row, { justifyContent: 'space-between', paddingVertical: 12 }]}>
            <View style={{ flex: 1 }}>
              <Text style={[s.p, { fontWeight: '700' }]}>{c.name}</Text>
              <Text style={s.muted}>{displayPhone(c.phone)}</Text>
            </View>
            <Pressable onPress={() => remove(c)} hitSlop={10}>
              <Text style={{ color: colors.red, fontWeight: '700' }}>הסר</Text>
            </Pressable>
          </View>
        ))}

        <Text style={s.h2}>הוספה</Text>
        <Field label="שם" value={name} onChangeText={setName} maxLength={40} />
        <Field label="טלפון" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="050-1234567" />
        <Btn title="+ הוסף לרשימה" onPress={add} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
