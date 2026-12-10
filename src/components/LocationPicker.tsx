import React, { useState } from 'react';
import { Alert, Linking, Pressable, Text, TextInput, View } from 'react-native';
import * as Location from 'expo-location';
import { Btn, colors, s } from '../ui';
import { EventLocation, extractUrl, googleMapsUrl, resolveMapsLink } from '../location';

type Props = { value: EventLocation; onChange: (l: EventLocation) => void };
type Mode = null | 'search' | 'link';

/**
 * בחירת מיקום לאירוע – שלוש דרכים:
 *  1. המיקום שלי (GPS)
 *  2. חיפוש כתובת או מקום
 *  3. הדבקת קישור ששותף מגוגל מפות
 */
export default function LocationPicker({ value, onChange }: Props) {
  const [mode, setMode] = useState<Mode>(null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const hasPoint = value.lat != null || !!value.url;

  async function ensurePermission() {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('אין הרשאת מיקום', 'אפשר להדביק קישור מגוגל מפות או לכתוב מיקום בטקסט.');
      return false;
    }
    return true;
  }

  async function useMine() {
    setBusy(true);
    try {
      if (!(await ensurePermission())) return;
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      onChange({ ...value, lat: pos.coords.latitude, lng: pos.coords.longitude, url: undefined });
      setMode(null);
    } catch (e: any) {
      Alert.alert('לא הצלחתי לקבל מיקום', e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  async function search() {
    if (query.trim().length < 2) return;
    setBusy(true);
    try {
      if (!(await ensurePermission())) return;
      const results = await Location.geocodeAsync(query.trim());
      if (!results.length) {
        Alert.alert('לא נמצא', 'נסה לכתוב אחרת, או הדבק קישור מגוגל מפות.');
        return;
      }
      const r = results[0];
      onChange({ text: value.text || query.trim(), lat: r.latitude, lng: r.longitude, url: undefined });
      setMode(null);
      setQuery('');
    } catch (e: any) {
      Alert.alert('החיפוש נכשל', e?.message ?? String(e));
    } finally {
      setBusy(false);
    }
  }

  async function pasteLink(input: string) {
    setQuery(input);
    const url = extractUrl(input);
    if (!url) return;
    setBusy(true);
    const coords = await resolveMapsLink(url);
    setBusy(false);
    // גם אם לא הצלחנו לחלץ נקודה – שומרים את הקישור, והמקבלים יפתחו אותו בגוגל מפות
    onChange({ ...value, url, lat: coords?.lat, lng: coords?.lng });
    setMode(null);
    setQuery('');
  }

  const preview = googleMapsUrl(value);

  return (
    <View>
      <Text style={s.label}>מיקום</Text>
      <TextInput
        style={s.input}
        value={value.text}
        onChangeText={(text) => onChange({ ...value, text })}
        placeholder="תיאור, למשל: שער צפוני / רחוב הזית 12"
        placeholderTextColor={colors.faint}
      />

      {hasPoint ? (
        <View style={[s.row, { justifyContent: 'space-between', marginTop: 10 }]}>
          <Text style={[s.p, { color: colors.green }]}>
            ✓ {value.url ? 'קישור מגוגל מפות' : 'נקודה על המפה'} נוספה
          </Text>
          <View style={s.row}>
            {preview ? (
              <Text style={[s.muted, { color: '#2E8BFF', marginLeft: 16 }]} onPress={() => Linking.openURL(preview)}>
                בדוק במפה
              </Text>
            ) : null}
            <Pressable onPress={() => onChange({ text: value.text })} hitSlop={10}>
              <Text style={s.muted}>הסר</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={[s.row, { gap: 8 }]}>
          <Btn title="📍 המיקום שלי" outline color={colors.text} onPress={useMine} disabled={busy} style={{ flex: 1 }} />
          <Btn title="🔎 חיפוש" outline color={colors.text} onPress={() => setMode(mode === 'search' ? null : 'search')} style={{ flex: 1 }} />
          <Btn title="🗺 גוגל מפות" outline color={colors.text} onPress={() => setMode(mode === 'link' ? null : 'link')} style={{ flex: 1 }} />
        </View>
      )}

      {mode === 'search' && !hasPoint ? (
        <View style={{ marginTop: 10 }}>
          <TextInput
            style={s.input}
            value={query}
            onChangeText={setQuery}
            placeholder="כתובת או שם מקום"
            placeholderTextColor={colors.faint}
            onSubmitEditing={search}
            returnKeyType="search"
            autoFocus
          />
          <Btn title={busy ? 'מחפש…' : 'חפש'} onPress={search} disabled={busy} color={colors.surface2} />
        </View>
      ) : null}

      {mode === 'link' && !hasPoint ? (
        <View style={{ marginTop: 10 }}>
          <Text style={s.muted}>
            בגוגל מפות: לחיצה ארוכה על המקום ← שתף ← העתק קישור. חזור לכאן והדבק:
          </Text>
          <TextInput
            style={[s.input, { marginTop: 6 }]}
            value={query}
            onChangeText={pasteLink}
            placeholder="https://maps.app.goo.gl/…"
            placeholderTextColor={colors.faint}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Btn title="פתח את גוגל מפות" outline color="#2E8BFF" onPress={() => Linking.openURL('https://www.google.com/maps')} />
          {busy ? <Text style={[s.muted, { marginTop: 6 }]}>קורא את הקישור…</Text> : null}
        </View>
      ) : null}
    </View>
  );
}
