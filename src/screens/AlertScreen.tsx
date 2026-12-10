import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { getAuth } from '@react-native-firebase/auth';
import {
  addDoc, collection, doc, getFirestore, onSnapshot, orderBy, query, serverTimestamp, setDoc, updateDoc,
} from '@react-native-firebase/firestore';
import Alarm from '../../modules/alarm';
import { Btn, Header, PulseButton, colors, s } from '../ui';
import { displayPhone, docExists, formatTime } from '../util';
import { googleMapsUrl, wazeUrl } from '../location';
import LevelPicker, { Level } from '../components/LevelPicker';

type Props = { id: string; myName: string; isAdmin: boolean; ringing: boolean; onBack: () => void };

type Ack = { id: string; name: string; phone?: string; response?: 'coming' | 'not_coming'; seenAt?: any };
type Msg = { id: string; text: string; level: Level; createdAt?: any };

const LEVEL_ICON: Record<Level, string> = { alarm: '🚨', notify: '🔔', silent: '🔕' };

/**
 * דף האירוע: כל ההודעות שיצאו באירוע, תגובה (מגיע / לא יכול),
 * ולמנהל – מי הגיב, שליחת עדכון וחזרה לשגרה.
 */
export default function AlertScreen({ id, myName, isAdmin, ringing: initialRinging, onBack }: Props) {
  const [alert, setAlert] = useState<any>(undefined);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [acks, setAcks] = useState<Ack[]>([]);
  const [mine, setMine] = useState<Ack | null>(null);
  const [ringing, setRinging] = useState(initialRinging);
  const [draft, setDraft] = useState('');
  const [draftLevel, setDraftLevel] = useState<Level>('notify');
  const [posting, setPosting] = useState(false);
  const uid = getAuth().currentUser?.uid;
  const myPhone = getAuth().currentUser?.phoneNumber ?? null;
  const db = getFirestore();
  const ref = doc(db, 'alerts', id);

  useEffect(() => {
    const subs = [
      onSnapshot(
        ref,
        (snap) => setAlert(docExists(snap) ? snap.data() : null),
        () => setAlert(null)
      ),
      onSnapshot(
        query(collection(db, 'alerts', id, 'messages'), orderBy('createdAt', 'asc')),
        (snap) => setMsgs(snap?.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) ?? []),
        () => {}
      ),
    ];
    // חסוי: רק מנהל רואה את רשימת התגובות; משתמש רגיל רואה רק את התגובה שלו
    if (isAdmin) {
      subs.push(
        onSnapshot(
          collection(db, 'alerts', id, 'acks'),
          (snap) => setAcks(snap?.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) ?? []),
          () => {}
        )
      );
    }
    if (uid) {
      subs.push(
        onSnapshot(
          doc(db, 'alerts', id, 'acks', uid),
          (snap) => setMine(docExists(snap) ? ({ id: uid, ...(snap.data() as any) }) : null),
          () => {}
        )
      );
    }
    return () => subs.forEach((u) => u());
  }, [id, isAdmin]);

  // פתיחת המסך = "ראיתי" (אלא אם ההקפצה הגיעה כשהאפליקציה כבר הייתה פתוחה)
  useEffect(() => {
    if (!initialRinging) markSeen();
  }, [id]);

  // האירוע הסתיים בזמן שהמסך פתוח – משתיקים
  useEffect(() => {
    if ((alert === null || alert?.status === 'ended') && ringing) {
      Alarm.stop();
      Alarm.consumePendingAlertId();
      setRinging(false);
    }
  }, [alert, ringing]);

  function ackRef() {
    return doc(db, 'alerts', id, 'acks', uid!);
  }

  function markSeen() {
    if (!uid) return;
    setDoc(ackRef(), { name: myName, phone: myPhone, seenAt: serverTimestamp() }, { merge: true }).catch(() => {});
  }

  function silence() {
    Alarm.stop();
    Alarm.consumePendingAlertId();
    setRinging(false);
    markSeen();
  }

  function respond(response: 'coming' | 'not_coming') {
    if (ringing) silence();
    if (!uid) return;
    setDoc(ackRef(), { name: myName, phone: myPhone, response, respondedAt: serverTimestamp() }, { merge: true }).catch(() => {});
  }

  async function postUpdate() {
    if (!draft.trim() || !uid) return;
    setPosting(true);
    try {
      await addDoc(collection(db, 'alerts', id, 'messages'), {
        text: draft.trim().slice(0, 1000),
        level: draftLevel,
        createdByUid: uid,
        createdAt: serverTimestamp(),
      });
      setDraft('');
    } catch (e: any) {
      Alert.alert('השליחה נכשלה', e?.message ?? String(e));
    } finally {
      setPosting(false);
    }
  }

  function backToRoutine() {
    Alert.alert(
      'חזרה לשגרה?',
      'כולם יקבלו הודעת "חזרה לשגרה", וכל המידע על האירוע – הודעות, תגובות ושמות – יימחק לצמיתות.',
      [
        { text: 'ביטול', style: 'cancel' },
        {
          text: 'חזרה לשגרה',
          style: 'destructive',
          onPress: () => updateDoc(ref, { status: 'ended', endedAt: serverTimestamp() }),
        },
      ]
    );
  }

  const leave = () => {
    if (ringing) silence();
    onBack();
  };

  if (alert === undefined) {
    return (
      <View style={s.screen}>
        <Header title="אירוע" onBack={leave} />
        <Text style={[s.muted, { padding: 16 }]}>טוען…</Text>
      </View>
    );
  }

  // האירוע נמחק / הסתיים
  if (alert === null || alert.status === 'ended') {
    return (
      <View style={s.screen}>
        <Header title="אירוע" onBack={onBack} />
        <View style={{ padding: 24, alignItems: 'center' }}>
          <Text style={{ fontSize: 48 }}>✅</Text>
          <Text style={[s.h1, { textAlign: 'center', marginTop: 12 }]}>חזרה לשגרה</Text>
          <Text style={[s.muted, { textAlign: 'center' }]}>האירוע הסתיים וכל המידע עליו נמחק.</Text>
          <Btn title="חזרה למסך הראשי" onPress={onBack} color={colors.surface2} style={{ alignSelf: 'stretch', marginTop: 24 }} />
        </View>
      </View>
    );
  }

  const loc = alert.location ?? {};
  const waze = wazeUrl(loc);
  const gmaps = googleMapsUrl(loc);
  const coming = acks.filter((a) => a.response === 'coming');
  const notComing = acks.filter((a) => a.response === 'not_coming');
  const seenOnly = acks.filter((a) => !a.response);

  return (
    <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title="אירוע" onBack={leave} />
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {ringing ? <PulseButton title="🔕 ראיתי – השתק" onPress={silence} color={colors.redDark} /> : null}

        <View
          style={{
            backgroundColor: colors.redGlow, borderRadius: 22, padding: 18, marginTop: 10,
            borderWidth: 1, borderColor: 'rgba(255,48,64,0.5)',
          }}
        >
          <Text style={{ color: colors.red, fontWeight: '900', fontSize: 12, letterSpacing: 2, textAlign: 'right' }}>
            ● אירוע פעיל
          </Text>
          <Text style={[s.h1, { marginTop: 6, marginBottom: 4 }]}>{alert.title}</Text>
          <Text style={s.muted}>נפתח {formatTime(alert.createdAt)}</Text>
          {loc.text ? <Text style={[s.p, { marginTop: 10, fontSize: 19, fontWeight: '700' }]}>📍 {loc.text}</Text> : null}
        </View>

        {waze || gmaps ? (
          <View style={[s.row, { gap: 10 }]}>
            {waze ? <Btn title="נווט ב-Waze" color={colors.blue} onPress={() => Linking.openURL(waze)} style={{ flex: 1 }} /> : null}
            {gmaps ? <Btn title="גוגל מפות" color="#1E9E50" onPress={() => Linking.openURL(gmaps)} style={{ flex: 1 }} /> : null}
          </View>
        ) : null}

        {/* כל ההודעות שיצאו באירוע */}
        <Text style={s.h2}>הודעות באירוע</Text>
        <View style={{ borderRightWidth: 2, borderRightColor: colors.red, paddingRight: 14 }}>
          <View style={{ marginBottom: 12 }}>
            <Text style={s.muted}>{formatTime(alert.createdAt)} · {LEVEL_ICON[(alert.level as Level) ?? 'alarm']} פתיחה</Text>
            <Text style={[s.p, { marginTop: 2 }]}>{alert.details || alert.title}</Text>
          </View>
          {msgs.map((m) => (
            <View key={m.id} style={{ marginBottom: 12 }}>
              <Text style={s.muted}>{formatTime(m.createdAt)} · {LEVEL_ICON[m.level] ?? ''} עדכון</Text>
              <Text style={[s.p, { marginTop: 2 }]}>{m.text}</Text>
            </View>
          ))}
        </View>

        <Text style={s.h2}>התגובה שלך</Text>
        <View style={[s.row, { gap: 10 }]}>
          <Btn title="✓ מגיע" color={colors.green} outline={mine?.response !== 'coming'} onPress={() => respond('coming')} style={{ flex: 1 }} />
          <Btn title="✗ לא יכול" color={colors.muted} outline={mine?.response !== 'not_coming'} onPress={() => respond('not_coming')} style={{ flex: 1 }} />
        </View>

        {isAdmin ? (
          <>
            {/* שליחת עדכון */}
            <Text style={s.h2}>שליחת עדכון</Text>
            <TextInput
              style={[s.input, { minHeight: 80, textAlignVertical: 'top' }]}
              value={draft}
              onChangeText={setDraft}
              placeholder="למשל: הכוח הגיע לשער, להתכנס בנשקייה"
              placeholderTextColor={colors.faint}
              multiline
              maxLength={1000}
            />
            <View style={{ marginTop: 8 }}>
              <LevelPicker value={draftLevel} onChange={setDraftLevel} />
            </View>
            <Btn title={posting ? 'שולח…' : 'שלח עדכון'} onPress={postUpdate} disabled={posting || !draft.trim()} color={colors.surface2} />

            {/* מי הגיב – גלוי רק למנהלים */}
            <Text style={s.h2}>
              מגיעים ({coming.length}) · לא יכולים ({notComing.length}) · ראו ({seenOnly.length})
            </Text>
            <Text style={[s.muted, { marginBottom: 6 }]}>🔒 הרשימה גלויה רק למנהלים</Text>
            {[...coming, ...notComing, ...seenOnly].map((a) => (
              <View
                key={a.id}
                style={[s.row, { justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border }]}
              >
                <Text style={s.p}>
                  {a.response === 'coming' ? '🟢 ' : a.response === 'not_coming' ? '⚪ ' : '👁 '}
                  {a.name}
                </Text>
                {a.phone ? (
                  <Text style={[s.muted, { color: colors.blue }]} onPress={() => Linking.openURL(`tel:${a.phone}`)}>
                    {displayPhone(a.phone)}
                  </Text>
                ) : null}
              </View>
            ))}

            <Btn title="✅ חזרה לשגרה" onPress={backToRoutine} color={colors.green} big style={{ marginTop: 28 }} />
          </>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
