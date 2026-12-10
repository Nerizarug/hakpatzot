import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, AppState, Linking, PermissionsAndroid, Platform, SafeAreaView, StatusBar, View,
} from 'react-native';
import { getAuth, onAuthStateChanged, type User } from '@react-native-firebase/auth';
import { doc, getFirestore, onSnapshot, updateDoc } from '@react-native-firebase/firestore';
import {
  getInitialNotification, getMessaging, getToken, onMessage, onNotificationOpenedApp, onTokenRefresh,
  requestPermission,
} from '@react-native-firebase/messaging';
import Alarm from './modules/alarm';
import { handleRemoteMessage } from './src/messaging';
import { docExists } from './src/util';
import { colors } from './src/ui';
import LoginScreen from './src/screens/LoginScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import PendingScreen from './src/screens/PendingScreen';
import HomeScreen from './src/screens/HomeScreen';
import NewAlertScreen from './src/screens/NewAlertScreen';
import AlertScreen from './src/screens/AlertScreen';
import AdminsScreen from './src/screens/AdminsScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import UsersScreen from './src/screens/UsersScreen';
import PlacesScreen from './src/screens/PlacesScreen';
import SmsContactsScreen from './src/screens/SmsContactsScreen';

type Route =
  | { name: 'home' }
  | { name: 'new' }
  | { name: 'admins' }
  | { name: 'users' }
  | { name: 'places' }
  | { name: 'sms' }
  | { name: 'settings' }
  | { name: 'alert'; id: string; ringing?: boolean };

export type Profile = { name: string; phone?: string; status?: 'pending' | 'approved'; fcmToken?: string | null };

/** hakpatzot://alert/<id> – מגיע מההתראה / מסך האזעקה */
function alertIdFromUrl(url: string | null): string | null {
  const m = url?.match(/^hakpatzot:\/\/alert\/([^/?#]+)/);
  return m ? decodeURIComponent(m[1]) : null;
}

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | undefined>(undefined);
  const [route, setRoute] = useState<Route>({ name: 'home' });

  // מצב התחברות
  useEffect(() => onAuthStateChanged(getAuth(), (u) => setUser(u)), []);

  // פרופיל המשתמש + האם הוא מנהל
  useEffect(() => {
    if (!user) {
      setProfile(user === null ? null : undefined);
      setIsAdmin(user === null ? false : undefined);
      return;
    }
    const db = getFirestore();
    const u1 = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => setProfile(docExists(snap) ? (snap.data() as Profile) : null),
      () => setProfile(null)
    );
    const u2 = user.phoneNumber
      ? onSnapshot(
          doc(db, 'admins', user.phoneNumber),
          (snap) => setIsAdmin(docExists(snap)),
          () => setIsAdmin(false)
        )
      : (setIsAdmin(false), () => {});
    return () => { u1(); u2(); };
  }, [user]);

  // מנהל מאושר אוטומטית
  const approved = !!profile && (profile.status === 'approved' || isAdmin === true);

  // רישום הטלפון לקבלת הקפצות: שומרים את מזהה הטלפון בפרופיל,
  // והשרת רושם אותו להקפצות רק אחרי שמנהל אישר את המשתמש.
  useEffect(() => {
    if (!user || !profile) return;
    const ref = doc(getFirestore(), 'users', user.uid);
    const save = (token: string) => {
      if (token && token !== profile.fcmToken) updateDoc(ref, { fcmToken: token }).catch((e) => console.warn('token', e));
    };
    (async () => {
      if (Platform.OS === 'android' && Platform.Version >= 33) {
        await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS' as any);
      }
      if (Platform.OS === 'ios') await requestPermission(getMessaging());
      save(await getToken(getMessaging()));
    })().catch((e) => console.warn('register', e));
    return onTokenRefresh(getMessaging(), save);
  }, [user?.uid, !!profile, profile?.fcmToken]);

  // אם יש הקפצה שממתינה (המשתמש פתח את האפליקציה מההתראה) – משתיקים ופותחים אותה
  const openPending = useCallback(() => {
    const id = Alarm.consumePendingAlertId();
    if (id) {
      Alarm.stop();
      setRoute({ name: 'alert', id });
    }
  }, []);

  useEffect(() => {
    if (!approved) return;
    openPending();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && openPending());

    // פתיחה מתוך התראה / מסך אזעקה
    const openUrl = (url: string | null) => {
      const id = alertIdFromUrl(url);
      if (id) {
        Alarm.stop();
        Alarm.consumePendingAlertId();
        setRoute({ name: 'alert', id });
      }
    };
    Linking.getInitialURL().then(openUrl);
    const linkSub = Linking.addEventListener('url', (e) => openUrl(e.url));

    // הקפצה שמגיעה כשהאפליקציה פתוחה: מצפצפים ומציגים מיד, עם כפתור השתקה
    const unsubMsg = onMessage(getMessaging(), async (msg) => {
      const id = await handleRemoteMessage(msg, true);
      if (id) setRoute({ name: 'alert', id, ringing: Platform.OS === 'android' });
    });

    // אייפון: פתיחה מתוך התראה
    const unsubOpen = onNotificationOpenedApp(getMessaging(), (msg) => {
      const id = (msg.data as any)?.alertId;
      if (id) setRoute({ name: 'alert', id });
    });
    getInitialNotification(getMessaging()).then((msg) => {
      const id = (msg?.data as any)?.alertId;
      if (id) setRoute({ name: 'alert', id });
    });

    return () => { sub.remove(); linkSub.remove(); unsubMsg(); unsubOpen(); };
  }, [approved, openPending]);

  const home = () => setRoute({ name: 'home' });

  let screen: React.ReactNode;
  if (user === undefined || (user && (profile === undefined || isAdmin === undefined))) {
    screen = (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.red} />
      </View>
    );
  } else if (!user) {
    screen = <LoginScreen />;
  } else if (!profile) {
    screen = <ProfileScreen />;
  } else if (!approved) {
    screen = <PendingScreen name={profile.name} />;
  } else if (route.name === 'new' && isAdmin) {
    screen = <NewAlertScreen onBack={home} onSent={(id) => setRoute({ name: 'alert', id })} />;
  } else if (route.name === 'settings') {
    screen = <SettingsScreen onBack={home} />;
  } else if (route.name === 'admins' && isAdmin) {
    screen = <AdminsScreen myName={profile.name} onBack={home} />;
  } else if (route.name === 'users' && isAdmin) {
    screen = <UsersScreen onBack={home} />;
  } else if (route.name === 'places' && isAdmin) {
    screen = <PlacesScreen onBack={home} />;
  } else if (route.name === 'sms' && isAdmin) {
    screen = <SmsContactsScreen onBack={home} />;
  } else if (route.name === 'alert') {
    screen = (
      <AlertScreen
        key={route.id}
        id={route.id}
        myName={profile.name}
        isAdmin={!!isAdmin}
        ringing={!!route.ringing}
        onBack={home}
      />
    );
  } else {
    screen = (
      <HomeScreen
        name={profile.name}
        isAdmin={!!isAdmin}
        onOpenAlert={(id) => setRoute({ name: 'alert', id })}
        onNavigate={(name) => setRoute({ name } as Route)}
      />
    );
  }

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.bg, paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 }}
    >
      <StatusBar barStyle="light-content" backgroundColor={colors.bg} />
      {screen}
    </SafeAreaView>
  );
}
