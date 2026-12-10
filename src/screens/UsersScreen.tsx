import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { getAuth } from '@react-native-firebase/auth';
import {
  collection, deleteDoc, doc, getFirestore, onSnapshot, serverTimestamp, updateDoc,
} from '@react-native-firebase/firestore';
import { Badge, Empty, Header, colors, s } from '../ui';
import { displayPhone, formatTime } from '../util';

type UserRow = { id: string; name: string; phone?: string; status?: string; createdAt?: any };

/**
 * ניהול משתמשים (למנהלים): אישור נרשמים חדשים, ומחיקה.
 * מחיקה מוחקת את הפרופיל, והשרת מבטל את הרישום להקפצות ומוחק את החשבון.
 */
export default function UsersScreen({ onBack }: { onBack: () => void }) {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [filter, setFilter] = useState('');
  const myUid = getAuth().currentUser?.uid;

  useEffect(() => {
    return onSnapshot(
      collection(getFirestore(), 'users'),
      (snap) => setUsers(snap?.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) ?? []),
      (e) => console.warn('users', e)
    );
  }, []);

  const pending = users.filter((u) => u.status !== 'approved');
  const approved = useMemo(() => {
    const f = filter.trim();
    return users
      .filter((u) => u.status === 'approved')
      .filter((u) => !f || u.name?.includes(f) || (u.phone ?? '').includes(f.replace(/^0/, '')))
      .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? '', 'he'));
  }, [users, filter]);

  function approve(u: UserRow) {
    updateDoc(doc(getFirestore(), 'users', u.id), {
      status: 'approved',
      approvedBy: myUid,
      approvedAt: serverTimestamp(),
    }).catch((e) => Alert.alert('האישור נכשל', e?.message ?? String(e)));
  }

  function remove(u: UserRow, isPending: boolean) {
    Alert.alert(
      isPending ? 'לדחות את הבקשה?' : 'למחוק משתמש?',
      isPending
        ? `${u.name} לא יאושר. אם ינסה שוב – תופיע בקשה חדשה.`
        : `${u.name} יימחק לגמרי ולא יקבל יותר הקפצות. אם ירצה לחזור – יצטרך להירשם מחדש ולחכות לאישור.`,
      [
        { text: 'ביטול', style: 'cancel' },
        {
          text: isPending ? 'דחה' : 'מחק',
          style: 'destructive',
          onPress: () =>
            deleteDoc(doc(getFirestore(), 'users', u.id)).catch((e) =>
              Alert.alert('המחיקה נכשלה', e?.message ?? String(e))
            ),
        },
      ]
    );
  }

  return (
    <View style={s.screen}>
      <Header title="משתמשים" onBack={onBack} />
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <View style={[s.row, { justifyContent: 'space-between', marginTop: 0 }]}>
          <Text style={[s.h2, { marginTop: 0 }]}>ממתינים לאישור</Text>
          {pending.length ? <Badge n={pending.length} /> : null}
        </View>
        {pending.length ? (
          <Text style={[s.muted, { marginBottom: 10 }]}>
            ההרשמה בלי קוד SMS, כך שהשם והמספר לא מאומתים. לפני שמאשרים – כדאי להתקשר (📞) ולוודא שזה האדם הנכון.
          </Text>
        ) : null}
        {pending.length === 0 ? <Empty icon="✅" text="אין בקשות חדשות" /> : null}
        {pending.map((u) => (
          <View key={u.id} style={[s.card, { borderColor: 'rgba(255,162,26,0.45)' }]}>
            <Text style={[s.p, { fontWeight: '800', fontSize: 18 }]}>{u.name}</Text>
            <Text style={s.muted}>
              {u.phone ? displayPhone(u.phone) : ''}{u.createdAt ? ` · ${formatTime(u.createdAt)}` : ''}
              {u.status ? '' : ' · משתמש מגרסה קודמת'}
            </Text>
            <View style={[s.row, { gap: 10, marginTop: 12 }]}>
              <SmallBtn title="✓ אשר" color={colors.green} solid onPress={() => approve(u)} />
              <SmallBtn title="✗ דחה" color={colors.red} onPress={() => remove(u, true)} />
              {u.phone ? <SmallBtn title="📞" color={colors.muted} onPress={() => Linking.openURL(`tel:${u.phone}`)} /> : null}
            </View>
          </View>
        ))}

        <Text style={s.h2}>משתמשים מאושרים ({users.filter((u) => u.status === 'approved').length})</Text>
        <TextInput
          style={[s.input, { marginBottom: 12 }]}
          value={filter}
          onChangeText={setFilter}
          placeholder="חיפוש לפי שם או טלפון"
          placeholderTextColor={colors.faint}
        />
        {approved.map((u) => (
          <View key={u.id} style={[s.card, s.row, { justifyContent: 'space-between', paddingVertical: 12 }]}>
            <View style={{ flex: 1 }}>
              <Text style={[s.p, { fontWeight: '700' }]}>{u.name}{u.id === myUid ? ' (אני)' : ''}</Text>
              <Text style={s.muted}>{u.phone ? displayPhone(u.phone) : ''}</Text>
            </View>
            {u.id !== myUid ? (
              <Pressable onPress={() => remove(u, false)} hitSlop={10}>
                <Text style={{ color: colors.red, fontSize: 15, fontWeight: '700' }}>מחק</Text>
              </Pressable>
            ) : null}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function SmallBtn({ title, color, solid, onPress }: { title: string; color: string; solid?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        paddingVertical: 9, paddingHorizontal: 18, borderRadius: 12, borderWidth: 1.5, borderColor: color,
        backgroundColor: solid ? color : 'transparent', opacity: pressed ? 0.75 : 1,
      })}
    >
      <Text style={{ color: solid ? colors.white : color, fontWeight: '800', fontSize: 15 }}>{title}</Text>
    </Pressable>
  );
}
