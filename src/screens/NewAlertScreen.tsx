import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { getAuth } from '@react-native-firebase/auth';
import { addDoc, collection, getFirestore, serverTimestamp } from '@react-native-firebase/firestore';
import { Btn, Chip, Field, Header, colors, s } from '../ui';
import { EventLocation } from '../location';
import LocationPicker from '../components/LocationPicker';
import LevelPicker, { Level } from '../components/LevelPicker';
import { usePlaces } from './PlacesScreen';
import { useSmsContacts } from './SmsContactsScreen';

type Props = { onBack: () => void; onSent: (id: string) => void };

/** פתיחת אירוע: מה קרה, מיקום, פרטים, רמת ההתראה ו-SMS. */
export default function NewAlertScreen({ onBack, onSent }: Props) {
  const places = usePlaces();
  const contacts = useSmsContacts();
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState<EventLocation>({ text: '' });
  const [placeId, setPlaceId] = useState<string | null>(null);
  const [details, setDetails] = useState('');
  const [level, setLevel] = useState<Level>('alarm');
  // מי יקבל: לפי הטווח של כל אחד / עד מרחק שהמנהל קובע / כולם
  const [reach, setReach] = useState<'personal' | 'radius' | 'everyone'>('personal');
  const [maxKm, setMaxKm] = useState(15);
  const everyone = reach === 'everyone';
  const [sms, setSms] = useState(false);
  const [smsExcluded, setSmsExcluded] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState(false);

  const hasPoint = location.lat != null && location.lng != null;
  const smsTo = contacts.filter((c) => !smsExcluded.has(c.id));

  function pickPlace(id: string) {
    if (placeId === id) {
      setPlaceId(null);
      setLocation({ text: '' });
      return;
    }
    const p = places.find((x) => x.id === id);
    if (!p) return;
    setPlaceId(id);
    setLocation({ ...p.location, text: p.location?.text || p.name });
  }

  function toggleContact(id: string) {
    const next = new Set(smsExcluded);
    next.has(id) ? next.delete(id) : next.add(id);
    setSmsExcluded(next);
  }

  function confirmSend() {
    if (title.trim().length < 2) {
      Alert.alert('חסר תיאור', 'כתוב בקצרה מה האירוע.');
      return;
    }
    if (!location.text.trim() && location.lat == null && !location.url) {
      Alert.alert('חסר מיקום', 'בחר מיקום קבוע, כתוב מיקום או בחר נקודה.');
      return;
    }
    const how =
      level === 'alarm' ? 'כולם יקבלו אזעקה' : level === 'notify' ? 'כולם יקבלו התראה רגילה' : 'בלי התראה – יופיע רק באפליקציה';
    const who =
      everyone || !hasPoint
        ? 'כל המשתמשים'
        : reach === 'radius'
          ? `רק מי שנמצא עד ${maxKm} ק"מ מהאירוע`
          : 'רק מי שבטווח שהגדיר';
    const smsLine = sms && smsTo.length ? `\nSMS ל-${smsTo.length} אנשים` : '';
    Alert.alert('לפתוח אירוע?', `${title.trim()}\n${how}\n${who}${smsLine}`, [
      { text: 'ביטול', style: 'cancel' },
      { text: 'שלח', style: 'destructive', onPress: send },
    ]);
  }

  async function send() {
    const user = getAuth().currentUser;
    if (!user) return;
    setSending(true);
    try {
      // שימו לב: אין כאן שם או טלפון של השולח – זה חסוי
      const clean: EventLocation = { text: location.text.trim() };
      if (location.lat != null && location.lng != null) {
        clean.lat = location.lat;
        clean.lng = location.lng;
      }
      if (location.url) clean.url = location.url;

      const ref = await addDoc(collection(getFirestore(), 'alerts'), {
        title: title.trim().slice(0, 60),
        location: clean,
        details: details.trim(),
        level,
        ignoreRadius: everyone,
        // טווח שהמנהל קבע – טלפונים רחוקים יותר לא יצלצלו (גם אם בחרו "כל מרחק")
        ...(reach === 'radius' && hasPoint ? { maxRadiusKm: maxKm } : {}),
        // רק מזהים – המספרים עצמם נשארים ברשימה שגלויה למנהלים בלבד
        smsContactIds: sms ? smsTo.map((c) => c.id) : [],
        status: 'active',
        createdByUid: user.uid,
        createdAt: serverTimestamp(),
      });
      onSent(ref.id);
    } catch (e: any) {
      Alert.alert('השליחה נכשלה', e?.message ?? String(e));
      setSending(false);
    }
  }

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title="הקפצה חדשה" onBack={onBack} />
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Field
          label="מה האירוע?"
          value={title}
          onChangeText={setTitle}
          placeholder="למשל: חשד לחדירה, נעדר ילד, שריפה בחורש"
          maxLength={60}
          autoFocus
          style={{ fontSize: 19, fontWeight: '700' }}
        />

        {places.length ? (
          <>
            <Text style={s.label}>מיקום קבוע</Text>
            <View style={[s.row, { flexWrap: 'wrap', gap: 8 }]}>
              {places.map((p) => (
                <Chip key={p.id} title={`📍 ${p.name}`} on={placeId === p.id} onPress={() => pickPlace(p.id)} />
              ))}
            </View>
          </>
        ) : null}

        <LocationPicker
          value={location}
          onChange={(l) => {
            setPlaceId(null);
            setLocation(l);
          }}
        />

        <Field
          label="פרטים"
          value={details}
          onChangeText={setDetails}
          placeholder="מה קרה, נקודת התכנסות, ציוד להביא…"
          multiline
          style={{ minHeight: 110, textAlignVertical: 'top' }}
        />

        <Text style={s.label}>איך להתריע?</Text>
        <LevelPicker value={level} onChange={setLevel} />

        <Text style={s.label}>מי יקבל?</Text>
        <View style={[s.row, { gap: 8, flexWrap: 'wrap' }]}>
          <Chip title="📏 לפי טווח אישי" sub="כל אחד לפי המרחק שהגדיר" on={reach === 'personal'} onPress={() => setReach('personal')} style={{ flexGrow: 1 }} />
          <Chip title="🎯 עד מרחק" sub="אתה קובע כמה ק״מ" on={reach === 'radius'} onPress={() => setReach('radius')} style={{ flexGrow: 1 }} />
          <Chip title="👥 כולם" sub="בלי קשר למרחק" on={everyone} onPress={() => setReach('everyone')} style={{ flexGrow: 1 }} />
        </View>
        {reach === 'radius' ? (
          <>
            <View style={[s.row, { gap: 8, flexWrap: 'wrap', marginTop: 10 }]}>
              {[5, 10, 15, 30, 50].map((km) => (
                <Chip key={km} title={`${km} ק"מ`} on={maxKm === km} onPress={() => setMaxKm(km)} />
              ))}
            </View>
            <Text style={[s.muted, { marginTop: 8 }]}>
              רק מי שנמצא עד {maxKm} ק"מ מהאירוע יקבל התראה. מי שהגדיר לעצמו טווח קטן יותר – לפי הטווח שלו. כולם עדיין יראו את האירוע באפליקציה.
            </Text>
          </>
        ) : null}
        {!everyone && !hasPoint ? (
          <Text style={[s.muted, { marginTop: 8 }]}>
            בלי נקודה על המפה אי אפשר לחשב מרחק – כולם יקבלו.
          </Text>
        ) : null}

        {/* SMS למי שאין סמארטפון */}
        {contacts.length ? (
          <View style={[s.card, { marginTop: 18 }]}>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <View style={{ flex: 1 }}>
                <Text style={[s.p, { fontWeight: '800' }]}>💬 שלח גם SMS</Text>
                <Text style={s.muted}>לרשימת מי שאין לו סמארטפון</Text>
              </View>
              <Switch
                value={sms}
                onValueChange={setSms}
                trackColor={{ true: colors.red, false: colors.border }}
                thumbColor={colors.white}
              />
            </View>
            {sms ? (
              <View style={{ marginTop: 10 }}>
                {contacts.map((c) => {
                  const on = !smsExcluded.has(c.id);
                  return (
                    <Pressable
                      key={c.id}
                      onPress={() => toggleContact(c.id)}
                      style={[s.row, { gap: 10, paddingVertical: 9, borderTopWidth: 1, borderTopColor: colors.border }]}
                    >
                      <View
                        style={{
                          width: 22, height: 22, borderRadius: 6, borderWidth: 2,
                          borderColor: on ? colors.red : colors.faint, backgroundColor: on ? colors.red : 'transparent',
                          alignItems: 'center', justifyContent: 'center',
                        }}
                      >
                        {on ? <Text style={{ color: colors.white, fontSize: 13, fontWeight: '900' }}>✓</Text> : null}
                      </View>
                      <Text style={[s.p, { flex: 1, color: on ? colors.text : colors.muted }]}>{c.name}</Text>
                    </Pressable>
                  );
                })}
                <Text style={[s.muted, { marginTop: 6 }]}>נבחרו {smsTo.length} מתוך {contacts.length}</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        <Btn
          title={sending ? 'שולח…' : level === 'alarm' ? '🚨 שלח הקפצה' : 'פתח אירוע'}
          onPress={confirmSend}
          disabled={sending}
          big
          style={{ marginTop: 26 }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
