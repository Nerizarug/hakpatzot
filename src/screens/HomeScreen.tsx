import React, { useCallback, useEffect, useState } from 'react';
import { Alert, AppState, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { getAuth, signOut } from '@react-native-firebase/auth';
import {
  collection, doc, getFirestore, limit, onSnapshot, orderBy, query, updateDoc, where,
} from '@react-native-firebase/firestore';
import { deleteToken, getMessaging } from '@react-native-firebase/messaging';
import Alarm from '../../modules/alarm';
import { Btn, Empty, MenuRow, PulseButton, colors, s } from '../ui';
import { formatTime } from '../util';

type Nav = 'new' | 'admins' | 'users' | 'places' | 'sms' | 'settings';

type Props = {
  name: string;
  isAdmin: boolean;
  onOpenAlert: (id: string) => void;
  onNavigate: (to: Nav) => void;
};

type AlertRow = { id: string; title: string; location?: { text?: string }; createdAt?: any; status?: string; level?: string };

export default function HomeScreen({ name, isAdmin, onOpenAlert, onNavigate }: Props) {
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [fullScreenOk, setFullScreenOk] = useState(true);
  const [radius, setRadius] = useState(Alarm.getRadiusKm());

  useEffect(() => {
    return onSnapshot(
      query(collection(getFirestore(), 'alerts'), orderBy('createdAt', 'desc'), limit(30)),
      (snap) => setAlerts(snap?.docs.map((d) => ({ id: d.id, ...(d.data() as any) })) ?? []),
      (err) => console.warn('alerts listener', err)
    );
  }, []);

  // למנהל: כמה ממתינים לאישור
  useEffect(() => {
    if (!isAdmin) return;
    return onSnapshot(
      query(collection(getFirestore(), 'users'), where('status', '==', 'pending')),
      (snap) => setPendingCount(snap?.size ?? 0),
      () => {}
    );
  }, [isAdmin]);

  // בדיקה שההרשאה למסך מלא (מעל מסך נעול) פעילה – נבדק מחדש כשחוזרים מההגדרות
  const checkPermissions = useCallback(() => {
    setFullScreenOk(Alarm.canUseFullScreenIntent());
    setRadius(Alarm.getRadiusKm());
  }, []);
  useEffect(() => {
    checkPermissions();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && checkPermissions());
    return () => sub.remove();
  }, [checkPermissions]);

  function logout() {
    Alert.alert('התנתקות', 'אחרי התנתקות לא תקבל הקפצות, וכדי לחזור תצטרך להירשם מחדש ולחכות לאישור מנהל. להמשיך?', [
      { text: 'ביטול', style: 'cancel' },
      {
        text: 'התנתק',
        style: 'destructive',
        onPress: async () => {
          const uid = getAuth().currentUser?.uid;
          // השרת יבטל את הרישום להקפצות כשהמזהה נמחק
          if (uid) await updateDoc(doc(getFirestore(), 'users', uid), { fcmToken: null }).catch(() => {});
          await deleteToken(getMessaging()).catch(() => {});
          await signOut(getAuth());
        },
      },
    ]);
  }

  const active = alerts.filter((a) => a.status === 'active');

  return (
    <View style={s.screen}>
      <View style={[s.header, { paddingBottom: 6 }]}>
        <View>
          <Text style={{ fontSize: 13, color: colors.muted, textAlign: 'right' }}>
            שלום {name}{isAdmin ? ' · מנהל' : ''}
          </Text>
          <Text style={{ fontSize: 28, fontWeight: '900', color: colors.text, letterSpacing: -0.5 }}>הקפצות</Text>
        </View>
        <View style={[s.row, { gap: 8 }]}>
          <IconBtn icon="⚙️" onPress={() => onNavigate('settings')} />
          <IconBtn icon="⎋" onPress={logout} />
        </View>
      </View>

      <ScrollView contentContainerStyle={[s.content, { paddingTop: 6 }]}>
        {/* מצב */}
        <View
          style={[
            s.card,
            {
              borderColor: active.length ? 'rgba(255,48,64,0.5)' : 'rgba(47,209,90,0.35)',
              backgroundColor: active.length ? colors.redGlow : colors.greenGlow,
              paddingVertical: 18,
            },
          ]}
        >
          <View style={[s.row, { gap: 12 }]}>
            <View
              style={{
                width: 12, height: 12, borderRadius: 6,
                backgroundColor: active.length ? colors.red : colors.green,
                shadowColor: active.length ? colors.red : colors.green, shadowOpacity: 1, shadowRadius: 8, elevation: 6,
              }}
            />
            <Text style={{ fontSize: 22, fontWeight: '900', color: active.length ? colors.red : colors.green }}>
              {active.length ? `${active.length} אירוע${active.length > 1 ? 'ים' : ''} פעיל${active.length > 1 ? 'ים' : ''}` : 'שגרה'}
            </Text>
          </View>
          {Platform.OS === 'android' ? (
            <Text style={[s.muted, { marginTop: 6 }]} onPress={() => onNavigate('settings')}>
              טווח הקפצה: {radius > 0 ? `עד ${radius} ק"מ` : 'כל מרחק'}
            </Text>
          ) : null}
        </View>

        {Platform.OS === 'android' && !fullScreenOk ? (
          <View style={s.banner}>
            <Text style={[s.p, { fontWeight: '800', color: colors.amber }]}>⚠️ צריך לאשר הרשאה אחת</Text>
            <Text style={s.p}>כדי שההקפצה תקפוץ על כל המסך גם כשהטלפון נעול, אשר את "התראות במסך מלא".</Text>
            <Btn title="פתח הגדרות" color={colors.amber} onPress={() => Alarm.openFullScreenIntentSettings()} />
          </View>
        ) : null}

        {isAdmin ? <PulseButton title="🚨 הקפצה חדשה" sub="שליחה לכל הכוח" onPress={() => onNavigate('new')} /> : null}

        <Text style={s.h2}>אירועים פעילים</Text>
        {active.length === 0 ? <Empty icon="🛡️" text="אין אירועים פעילים" /> : null}
        {active.map((a) => (
          <Pressable
            key={a.id}
            onPress={() => onOpenAlert(a.id)}
            style={({ pressed }) => [
              s.card,
              {
                borderColor: 'rgba(255,48,64,0.55)', borderRightWidth: 5, borderRightColor: colors.red,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <Text style={{ fontSize: 19, fontWeight: '900', color: colors.text, flexShrink: 1, textAlign: 'right' }}>
                {a.title}
              </Text>
              <Text style={{ color: colors.red, fontWeight: '700', fontSize: 13 }}>{formatTime(a.createdAt)}</Text>
            </View>
            {a.location?.text ? <Text style={[s.muted, { marginTop: 6 }]}>📍 {a.location.text}</Text> : null}
          </Pressable>
        ))}

        {isAdmin ? (
          <>
            <Text style={s.h2}>ניהול</Text>
            <MenuRow
              icon="👤"
              title="משתמשים"
              sub={pendingCount ? `${pendingCount} ממתינים לאישור` : 'אישור, צפייה ומחיקה'}
              badge={pendingCount || undefined}
              onPress={() => onNavigate('users')}
            />
            <MenuRow icon="📍" title="מיקומים קבועים" sub="מקומות לבחירה מהירה בהקפצה" onPress={() => onNavigate('places')} />
            <MenuRow icon="💬" title="רשימת SMS" sub="מי שמקבל הקפצה בהודעה רגילה" onPress={() => onNavigate('sms')} />
            <MenuRow icon="🛡️" title="מנהלים" sub="מי יכול לשלוח הקפצות" onPress={() => onNavigate('admins')} />
          </>
        ) : null}

        {Platform.OS === 'android' ? (
          <Btn
            title="הגדרות סוללה (מומלץ: ללא הגבלה)"
            outline
            color={colors.muted}
            onPress={() => Alarm.openBatterySettings()}
            style={{ marginTop: 26 }}
          />
        ) : null}
      </ScrollView>
    </View>
  );
}

function IconBtn({ icon, onPress }: { icon: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => ({
        width: 42, height: 42, borderRadius: 21, backgroundColor: colors.surface2, alignItems: 'center',
        justifyContent: 'center', opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text style={{ fontSize: 18, color: colors.text }}>{icon}</Text>
    </Pressable>
  );
}
