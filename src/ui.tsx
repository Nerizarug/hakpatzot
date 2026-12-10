import React, { useEffect, useRef } from 'react';
import {
  Animated, Easing, Pressable, StyleSheet, Text, TextInput, TextInputProps, View, ViewStyle,
} from 'react-native';

/** עיצוב כהה ודרמטי: שחור עמוק, אדום בוהק, מגע של זוהר. */
export const colors = {
  bg: '#0A0A0D',
  surface: '#15151B',
  surface2: '#1E1E26',
  border: '#2B2B36',
  text: '#F4F4F6',
  muted: '#9A9AA8',
  faint: '#5E5E6B',
  red: '#FF3040',
  redDark: '#B0001E',
  redGlow: 'rgba(255,48,64,0.16)',
  green: '#2FD15A',
  greenGlow: 'rgba(47,209,90,0.14)',
  amber: '#FFA21A',
  amberGlow: 'rgba(255,162,26,0.14)',
  blue: '#2E8BFF',
  white: '#FFFFFF',
  // תאימות לשמות ישנים
  gray: '#8E8E99',
  light: '#1E1E26',
};

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 18, paddingBottom: 56 },
  h1: {
    fontSize: 30, fontWeight: '900', color: colors.text, textAlign: 'right', writingDirection: 'rtl',
    marginBottom: 10, letterSpacing: -0.5,
  },
  h2: {
    fontSize: 13, fontWeight: '800', color: colors.muted, textAlign: 'right', writingDirection: 'rtl',
    marginTop: 26, marginBottom: 10, letterSpacing: 1.5,
  },
  p: { fontSize: 16, color: colors.text, textAlign: 'right', writingDirection: 'rtl', lineHeight: 24 },
  muted: { fontSize: 14, color: colors.muted, textAlign: 'right', writingDirection: 'rtl', lineHeight: 20 },
  label: {
    fontSize: 13, fontWeight: '700', color: colors.muted, textAlign: 'right', marginTop: 16, marginBottom: 8,
    letterSpacing: 0.5,
  },
  input: {
    borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13,
    fontSize: 17, textAlign: 'right', writingDirection: 'rtl', color: colors.text, backgroundColor: colors.surface,
  },
  row: { flexDirection: 'row-reverse', alignItems: 'center' },
  card: {
    borderWidth: 1, borderColor: colors.border, borderRadius: 18, padding: 16, marginBottom: 10,
    backgroundColor: colors.surface,
  },
  header: {
    flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 18, paddingTop: 10, paddingBottom: 14, backgroundColor: colors.bg,
  },
  banner: {
    backgroundColor: colors.amberGlow, borderRadius: 16, padding: 14, marginBottom: 12,
    borderWidth: 1, borderColor: 'rgba(255,162,26,0.35)',
  },
});

type BtnProps = {
  title: string;
  onPress: () => void;
  color?: string;
  outline?: boolean;
  disabled?: boolean;
  big?: boolean;
  style?: ViewStyle;
};

export function Btn({ title, onPress, color = colors.red, outline, disabled, big, style }: BtnProps) {
  const glow = !outline && !disabled && color === colors.red;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        {
          backgroundColor: outline ? 'transparent' : color,
          borderColor: outline ? colors.border : color,
          borderWidth: 1.5,
          borderRadius: big ? 20 : 14,
          paddingVertical: big ? 20 : 13,
          paddingHorizontal: 16,
          alignItems: 'center',
          opacity: disabled ? 0.4 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
          marginTop: 10,
        },
        glow ? { shadowColor: colors.red, shadowOpacity: 0.6, shadowRadius: 16, elevation: 10 } : null,
        style,
      ]}
    >
      <Text
        style={{
          color: outline ? color : colors.white,
          fontSize: big ? 21 : 16,
          fontWeight: big ? '900' : '700',
          letterSpacing: big ? 0.3 : 0,
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}

/** כפתור ענק פועם – לפתיחת הקפצה ולהשתקה. */
export function PulseButton({ title, sub, onPress, color = colors.red }: { title: string; sub?: string; onPress: () => void; color?: string }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <View style={{ marginTop: 14, marginBottom: 6 }}>
      <Animated.View
        pointerEvents="none"
        style={{
          ...StyleSheet.absoluteFillObject,
          borderRadius: 26,
          backgroundColor: color,
          opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
          transform: [{ scaleX: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) },
            { scaleY: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.35] }) }],
        }}
      />
      <Pressable
        onPress={onPress}
        style={({ pressed }) => ({
          backgroundColor: color,
          borderRadius: 26,
          paddingVertical: 26,
          alignItems: 'center',
          transform: [{ scale: pressed ? 0.97 : 1 }],
          shadowColor: color,
          shadowOpacity: 0.8,
          shadowRadius: 24,
          elevation: 16,
        })}
      >
        <Text style={{ color: colors.white, fontSize: 26, fontWeight: '900', letterSpacing: 0.5 }}>{title}</Text>
        {sub ? <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 13, marginTop: 4 }}>{sub}</Text> : null}
      </Pressable>
    </View>
  );
}

export function Field(props: TextInputProps & { label: string }) {
  const { label, style, ...rest } = props;
  return (
    <View>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.faint} selectionColor={colors.red} style={[s.input, style]} {...rest} />
    </View>
  );
}

export function Header({ title, onBack, right }: { title: string; onBack?: () => void; right?: React.ReactNode }) {
  return (
    <View style={s.header}>
      <View style={[s.row, { flexShrink: 1 }]}>
        {onBack ? (
          <Pressable
            onPress={onBack}
            hitSlop={12}
            style={{
              marginLeft: 12, width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface2,
              alignItems: 'center', justifyContent: 'center',
            }}
          >
            <Text style={{ fontSize: 20, color: colors.text, marginTop: -2 }}>→</Text>
          </Pressable>
        ) : null}
        <Text style={{ fontSize: 24, fontWeight: '900', color: colors.text, letterSpacing: -0.3 }} numberOfLines={1}>
          {title}
        </Text>
      </View>
      {right}
    </View>
  );
}

/** כפתור בחירה (צ'יפ). */
export function Chip({
  title, sub, on, onPress, color = colors.red, style,
}: { title: string; sub?: string; on: boolean; onPress: () => void; color?: string; style?: ViewStyle }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        {
          borderWidth: 1.5,
          borderColor: on ? color : colors.border,
          backgroundColor: on ? hexGlow(color) : colors.surface,
          borderRadius: 14,
          paddingVertical: 10,
          paddingHorizontal: 14,
          alignItems: 'center',
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
        style,
      ]}
    >
      <Text style={{ fontSize: 15, fontWeight: on ? '800' : '500', color: on ? colors.text : colors.muted }}>{title}</Text>
      {sub ? <Text style={{ fontSize: 11, color: colors.muted, marginTop: 3, textAlign: 'center' }}>{sub}</Text> : null}
    </Pressable>
  );
}

/** שורה בתפריט (אייקון, כותרת, תיאור, תג). */
export function MenuRow({
  icon, title, sub, badge, onPress, danger,
}: { icon: string; title: string; sub?: string; badge?: number; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.card, s.row, { gap: 14, paddingVertical: 14, opacity: pressed ? 0.8 : 1 }]}
    >
      <View
        style={{
          width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
          backgroundColor: danger ? colors.redGlow : colors.surface2,
        }}
      >
        <Text style={{ fontSize: 20 }}>{icon}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[s.p, { fontWeight: '700', color: danger ? colors.red : colors.text }]}>{title}</Text>
        {sub ? <Text style={s.muted}>{sub}</Text> : null}
      </View>
      {badge ? <Badge n={badge} /> : null}
      <Text style={{ color: colors.faint, fontSize: 18 }}>‹</Text>
    </Pressable>
  );
}

export function Badge({ n, color = colors.red }: { n: number; color?: string }) {
  return (
    <View style={{ minWidth: 24, height: 24, borderRadius: 12, backgroundColor: color, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 }}>
      <Text style={{ color: colors.white, fontWeight: '800', fontSize: 13 }}>{n}</Text>
    </View>
  );
}

export function Empty({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 28 }}>
      <Text style={{ fontSize: 34, opacity: 0.8 }}>{icon}</Text>
      <Text style={[s.muted, { textAlign: 'center', marginTop: 8 }]}>{text}</Text>
    </View>
  );
}

/** הופך צבע hex לגרסה שקופה לרקע של בחירה. */
export function hexGlow(hex: string, alpha = 0.16): string {
  const m = hex.match(/^#([0-9a-f]{6})$/i);
  if (!m) return colors.redGlow;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
