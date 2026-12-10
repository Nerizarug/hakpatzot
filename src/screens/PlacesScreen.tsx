import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import {
  addDoc, collection, deleteDoc, doc, getFirestore, onSnapshot, serverTimestamp,
} from '@react-native-firebase/firestore';
import { Btn, Empty, Field, Header, colors, s } from '../ui';
import { EventLocation } from '../location';
import LocationPicker from '../components/LocationPicker';

export type Place = { id: string; name: string; location: EventLocation };

/** מיקומים קבועים שהמנהל מגדיר מראש – לבחירה מהירה בהקפצה. */
export function usePlaces(): Place[] {
  const [places, setPlaces] = useState<Place[]>([]);
  useEffect(() => {
    return onSnapshot(
      collection(getFirestore(), 'places'),
      (snap) =>
        setPlaces(
          (snap?.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) ?? []).sort((a: Place, b: Place) =>
            (a.name ?? '').localeCompare(b.name ?? '', 'he')
          )
        ),
      () => {}
    );
  }, []);
  return places;
}

export default function PlacesScreen({ onBack }: { onBack: () => void }) {
  const places = usePlaces();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [location, setLocation] = useState<EventLocation>({ text: '' });
  const [busy, setBusy] = useState(false);

  async function save() {
    if (name.trim().length < 2) {
      Alert.alert('חסר שם', 'תן למקום שם קצר, למשל "שער צפוני".');
      return;
    }
    setBusy(true);
    try {
      const clean: EventLocation = { text: location.text.trim() || name.trim() };
      if (location.lat != null && location.lng != null) {
        clean.lat = location.lat;
        clean.lng = location.lng;
      }
      if (location.url) clean.url = location.url;
      await addDoc(collection(getFirestore(), 'places'), {
        name: name.trim().slice(0, 40),
        location: clean,
        createdAt: serverTimestamp(),
      });
      setName('');
      setLocation({ text: '' });
      setAdding(false);
    } catch (e: any) {
      Alert.alert('השמירה נכשלה', e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  function remove(p: Place) {
    Alert.alert('למחוק מיקום?', p.name, [
      { text: 'ביטול', style: 'cancel' },
      { text: 'מחק', style: 'destructive', onPress: () => deleteDoc(doc(getFirestore(), 'places', p.id)) },
    ]);
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title="מיקומים קבועים" onBack={onBack} />
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.muted}>המקומות האלה יופיעו לבחירה מהירה כשפותחים הקפצה.</Text>

        {places.length === 0 && !adding ? <Empty icon="📍" text="עוד אין מיקומים קבועים" /> : null}
        <View style={{ marginTop: 14 }}>
          {places.map((p) => (
            <View key={p.id} style={[s.card, s.row, { justifyContent: 'space-between' }]}>
              <View style={{ flex: 1 }}>
                <Text style={[s.p, { fontWeight: '800' }]}>📍 {p.name}</Text>
                {p.location?.text && p.location.text !== p.name ? <Text style={s.muted}>{p.location.text}</Text> : null}
                <Text style={[s.muted, { fontSize: 12, color: p.location?.lat != null || p.location?.url ? colors.green : colors.faint }]}>
                  {p.location?.lat != null || p.location?.url ? '✓ עם נקודה על המפה' : 'בלי נקודה על המפה'}
                </Text>
              </View>
              <Pressable onPress={() => remove(p)} hitSlop={10}>
                <Text style={{ color: colors.red, fontWeight: '700' }}>מחק</Text>
              </Pressable>
            </View>
          ))}
        </View>

        {adding ? (
          <View style={[s.card, { marginTop: 10 }]}>
            <Field label="שם המקום" value={name} onChangeText={setName} placeholder="למשל: שער צפוני" maxLength={40} autoFocus />
            <LocationPicker value={location} onChange={setLocation} />
            <View style={[s.row, { gap: 10 }]}>
              <Btn title={busy ? 'שומר…' : 'שמור'} onPress={save} disabled={busy} style={{ flex: 1 }} />
              <Btn title="ביטול" outline color={colors.muted} onPress={() => setAdding(false)} style={{ flex: 1 }} />
            </View>
          </View>
        ) : (
          <Btn title="+ הוסף מיקום" onPress={() => setAdding(true)} />
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
