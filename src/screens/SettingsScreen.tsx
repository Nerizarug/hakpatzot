import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, Linking, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import * as Location from 'expo-location';
import Alarm, { type AlarmSound } from '../../modules/alarm';
import { Btn, Chip, Header, colors, s } from '../ui';

const PRESETS = [0, 1, 3, 5, 10, 25, 50];
const label = (km: number) => (km === 0 ? 'כל מרחק' : `${km} ק"מ`);
const VOLUME_STEPS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

/** הגדרות אישיות: צליל האזעקה, עוצמה וטווח הקפצה לפי מרחק. */
export default function SettingsScreen({ onBack }: { onBack: () => void }) {
  const [radius, setRadius] = useState(Alarm.getRadiusKm());
  const [custom, setCustom] = useState('');
  const [bgOk, setBgOk] = useState<boolean | null>(null);

  const [sounds] = useState<AlarmSound[]>(() => Alarm.listSounds());
  const [sound, setSound] = useState(Alarm.getSound());
  const [volume, setVolume] = useState(Alarm.getVolume());
  const [showMore, setShowMore] = useState<'alarm' | 'ringtone' | null>(null);

  const builtin = useMemo(() => sounds.filter((x) => x.group === 'builtin'), [sounds]);
  const systemAlarms = useMemo(() => sounds.filter((x) => x.group === 'alarm'), [sounds]);
  const ringtones = useMemo(() => sounds.filter((x) => x.group === 'ringtone'), [sounds]);
  const current = sounds.find((x) => x.id === sound);

  const checkPerm = useCallback(async () => {
    try {
      const fg = await Location.getForegroundPermissionsAsync();
      const bg = await Location.getBackgroundPermissionsAsync();
      setBgOk(fg.granted && bg.granted);
    } catch {
      setBgOk(false);
    }
  }, []);

  useEffect(() => {
    checkPerm();
    const sub = AppState.addEventListener('change', (st) => st === 'active' && checkPerm());
    return () => {
      sub.remove();
      Alarm.stopPreview();
    };
  }, [checkPerm]);

  function chooseSound(id: string) {
    Alarm.setSound(id);
    setSound(id);
    Alarm.preview(id, volume);
  }

  function chooseVolume(v: number) {
    Alarm.setVolume(v);
    setVolume(v);
    Alarm.preview(sound, v);
  }

  function choose(km: number) {
    const v = Math.max(0, Math.round(km * 10) / 10);
    Alarm.setRadiusKm(v);
    setRadius(v);
    if (v > 0 && !bgOk) askPermission();
  }

  async function askPermission() {
    const fg = await Location.requestForegroundPermissionsAsync();
    if (!fg.granted) {
      Linking.openSettings();
      return;
    }
    const bg = await Location.requestBackgroundPermissionsAsync();
    if (!bg.granted) Linking.openSettings();
    checkPerm();
  }

  const SoundRow = ({ x }: { x: AlarmSound }) => {
    const on = x.id === sound;
    return (
      <Pressable
        onPress={() => chooseSound(x.id)}
        style={({ pressed }) => [
          s.row,
          {
            gap: 12, paddingVertical: 12, paddingHorizontal: 12, borderRadius: 12, marginBottom: 6,
            backgroundColor: on ? colors.redGlow : pressed ? colors.surface2 : 'transparent',
            borderWidth: 1, borderColor: on ? 'rgba(255,48,64,0.5)' : 'transparent',
          },
        ]}
      >
        <View
          style={{
            width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: on ? colors.red : colors.faint,
            alignItems: 'center', justifyContent: 'center',
          }}
        >
          {on ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.red }} /> : null}
        </View>
        <Text style={[s.p, { flex: 1, fontWeight: on ? '800' : '400' }]} numberOfLines={1}>{x.name}</Text>
        {on ? <Text style={{ color: colors.red, fontSize: 13 }}>▶︎ מושמע</Text> : null}
      </Pressable>
    );
  };

  return (
    <View style={s.screen}>
      <Header title="הגדרות" onBack={onBack} />
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {Platform.OS === 'android' ? (
          <>
            {/* צליל */}
            <Text style={[s.h2, { marginTop: 4 }]}>צליל האזעקה</Text>
            <View style={s.card}>
              {builtin.map((x) => <SoundRow key={x.id} x={x} />)}

              {systemAlarms.length ? (
                <Pressable onPress={() => setShowMore(showMore === 'alarm' ? null : 'alarm')} style={{ paddingVertical: 10 }}>
                  <Text style={[s.p, { color: colors.blue }]}>
                    {showMore === 'alarm' ? '▾' : '◂'} צלילי שעון מעורר של הטלפון ({systemAlarms.length})
                  </Text>
                </Pressable>
              ) : null}
              {showMore === 'alarm' ? systemAlarms.map((x) => <SoundRow key={x.id} x={x} />) : null}

              {ringtones.length ? (
                <Pressable onPress={() => setShowMore(showMore === 'ringtone' ? null : 'ringtone')} style={{ paddingVertical: 10 }}>
                  <Text style={[s.p, { color: colors.blue }]}>
                    {showMore === 'ringtone' ? '▾' : '◂'} רינגטונים של הטלפון ({ringtones.length})
                  </Text>
                </Pressable>
              ) : null}
              {showMore === 'ringtone' ? ringtones.map((x) => <SoundRow key={x.id} x={x} />) : null}

              {current && current.group !== 'builtin' && showMore === null ? (
                <Text style={[s.muted, { marginTop: 4 }]}>נבחר: {current.name}</Text>
              ) : null}
            </View>

            {/* עוצמה */}
            <Text style={s.h2}>עוצמת האזעקה · {volume}%</Text>
            <View style={s.card}>
              <View style={[s.row, { gap: 4, alignItems: 'flex-end', height: 64 }]}>
                {VOLUME_STEPS.map((v, i) => {
                  const on = v <= volume;
                  return (
                    <Pressable
                      key={v}
                      onPress={() => chooseVolume(v)}
                      hitSlop={{ top: 20, bottom: 10 }}
                      style={{
                        flex: 1,
                        height: 14 + i * 5.5,
                        borderRadius: 5,
                        backgroundColor: on ? (v >= 80 ? colors.red : v >= 50 ? colors.amber : colors.green) : colors.surface2,
                      }}
                    />
                  );
                })}
              </View>
              <View style={[s.row, { gap: 10, marginTop: 6 }]}>
                <Btn title="▶︎ השמע" outline color={colors.text} onPress={() => Alarm.preview(sound, volume)} style={{ flex: 1 }} />
                <Btn title="■ עצור" outline color={colors.muted} onPress={() => Alarm.stopPreview()} style={{ flex: 1 }} />
              </View>
              <Text style={[s.muted, { marginTop: 10 }]}>
                האזעקה מושמעת בעוצמה הזו גם כשהטלפון על שקט או רטט, ואחריה העוצמה חוזרת למה שהייתה.
              </Text>
            </View>
          </>
        ) : null}

        {/* טווח */}
        <Text style={s.h2}>טווח הקפצה</Text>
        <Text style={s.muted}>
          תוקפץ רק אם אתה נמצא עד המרחק הזה ממקום האירוע. אירועים רחוקים יותר יופיעו באפליקציה בלי אזעקה.
        </Text>

        <View style={[s.row, { flexWrap: 'wrap', marginTop: 12, gap: 8 }]}>
          {PRESETS.map((km) => (
            <Chip key={km} title={label(km)} on={radius === km} onPress={() => choose(km)} />
          ))}
        </View>

        <View style={[s.row, { gap: 8, marginTop: 4 }]}>
          <TextInput
            style={[s.input, { flex: 1, marginTop: 10 }]}
            value={custom}
            onChangeText={setCustom}
            keyboardType="decimal-pad"
            placeholder='מרחק אחר בק"מ'
            placeholderTextColor={colors.faint}
          />
          <Btn
            title="קבע"
            color={colors.surface2}
            onPress={() => {
              const v = parseFloat(custom.replace(',', '.'));
              if (!isNaN(v) && v > 0 && v <= 500) {
                choose(v);
                setCustom('');
              }
            }}
            style={{ paddingHorizontal: 22 }}
          />
        </View>

        <View style={[s.card, { marginTop: 16 }]}>
          <Text style={[s.p, { fontWeight: '800' }]}>כרגע: {label(radius)}</Text>
          {radius > 0 ? (
            <Text style={[s.muted, { marginTop: 4 }]}>
              אם אין לאירוע נקודה על המפה, או שהטלפון לא מצליח לדעת איפה אתה – תוקפץ בכל מקרה, כדי לא לפספס.
            </Text>
          ) : null}
        </View>

        {Platform.OS === 'android' && radius > 0 && bgOk === false ? (
          <View style={[s.banner, { marginTop: 4 }]}>
            <Text style={[s.p, { fontWeight: '800', color: colors.amber }]}>⚠️ צריך הרשאת מיקום "כל הזמן"</Text>
            <Text style={s.p}>כדי לבדוק את המרחק גם כשהאפליקציה סגורה. בלי ההרשאה תוקפץ על כל אירוע.</Text>
            <Btn title="אפשר מיקום" color={colors.amber} onPress={askPermission} />
          </View>
        ) : null}

        {Platform.OS === 'ios' ? (
          <Text style={[s.muted, { marginTop: 12 }]}>באייפון הסינון לפי מרחק עוד לא נתמך, ותקבל את כל ההתראות.</Text>
        ) : null}

        <Text style={s.h2}>🔒 פרטיות</Text>
        <Text style={s.muted}>
          המיקום שלך לא נשלח לאף אחד, גם לא למנהלים. כל הקפצה מגיעה לכל הטלפונים, והטלפון שלך הוא שבודק אם אתה בטווח.
        </Text>
      </ScrollView>
    </View>
  );
}
