import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { getAuth } from '@react-native-firebase/auth';
import {
  collection, deleteDoc, doc, getFirestore, onSnapshot, query, serverTimestamp, setDoc, where,
} from '@react-native-firebase/firestore';
import { Empty, Header, colors, s } from '../ui';
import { displayPhone } from '../util';

type AdminRow = { id: string; name: string; phone?: string; addedByName?: string };
type UserRow = { id: string; name: string; phone?: string };

/**
 * רשימת המנהלים. מזהה מסמך המנהל = מזהה המשתמש (uid).
 * מוסיפים מנהל מתוך המשתמשים המאושרים; כל מנהל יכול להסיר מנהלים (חוץ מעצמו).
 */
export default function AdminsScreen({ myName, onBack }: { myName: string; onBack: () => void }) {
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [users, setUsers] = useState<UserRow[]>([]);
  const myUid = getAuth().currentUser?.uid;

  useEffect(() => {
    const db = getFirestore();
    const u1 = onSnapshot(collection(db, 'admins'), (snap) =>
      setAdmins(snap?.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) ?? [])
    );
    const u2 = onSnapshot(query(collection(db, 'users'), where('status', '==', 'approved')), (snap) =>
      setUsers(snap?.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) ?? [])
    );
    return () => { u1(); u2(); };
  }, []);

  const candidates = useMemo(() => {
    const ids = new Set(admins.map((a) => a.id));
    return users
      .filter((u) => !ids.has(u.id))
      .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'he'));
  }, [admins, users]);

  function makeAdmin(u: UserRow) {
    Alert.alert('להפוך למנהל?', `${u.name} יוכל לשלוח הקפצות, לאשר משתמשים ולהוסיף מנהלים.`, [
      { text: 'ביטול', style: 'cancel' },
      {
        text: 'הפוך למנהל',
        onPress: () =>
          setDoc(doc(getFirestore(), 'admins', u.id), {
            name: u.name,
            phone: u.phone ?? null,
            addedBy: myUid,
            addedByName: myName,
            addedAt: serverTimestamp(),
          }).catch((e) => Alert.alert('ההוספה נכשלה', e?.message ?? String(e))),
      },
    ]);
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
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.muted}>מנהלים יכולים לשלוח הקפצות, לאשר ולמחוק משתמשים, ולהוסיף מנהלים אחרים. מנהל מאושר אוטומטית.</Text>

        <Text style={s.h2}>מנהלים ({admins.length})</Text>
        {admins.map((a) => (
          <View key={a.id} style={[s.card, s.row, { justifyContent: 'space-between' }]}>
            <View style={{ flex: 1 }}>
              <Text style={[s.p, { fontWeight: '700' }]}>{a.name || 'ללא שם'}{a.id === myUid ? ' (אני)' : ''}</Text>
              <Text style={s.muted}>{a.phone ? displayPhone(a.phone) : ''}</Text>
            </View>
            {a.id !== myUid ? (
              <Pressable onPress={() => remove(a)} hitSlop={10}>
                <Text style={{ color: colors.red, fontSize: 15, fontWeight: '700' }}>הסר</Text>
              </Pressable>
            ) : null}
          </View>
        ))}

        <Text style={s.h2}>הוספת מנהל</Text>
        <Text style={s.muted}>בחר מתוך המשתמשים המאושרים:</Text>
        {candidates.length === 0 ? <Empty icon="👥" text="אין משתמשים מאושרים שאינם מנהלים" /> : null}
        {candidates.map((u) => (
          <View key={u.id} style={[s.card, s.row, { justifyContent: 'space-between', paddingVertical: 12 }]}>
            <View style={{ flex: 1 }}>
              <Text style={[s.p, { fontWeight: '700' }]}>{u.name}</Text>
              <Text style={s.muted}>{u.phone ? displayPhone(u.phone) : ''}</Text>
            </View>
            <Pressable onPress={() => makeAdmin(u)} hitSlop={10}>
              <Text style={{ color: colors.green, fontSize: 15, fontWeight: '700' }}>הפוך למנהל</Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
