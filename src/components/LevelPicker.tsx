import React from 'react';
import { View } from 'react-native';
import { Chip, colors, s } from '../ui';

export type Level = 'alarm' | 'notify' | 'silent';

const OPTIONS: { key: Level; title: string; sub: string; color: string }[] = [
  { key: 'alarm', title: '🚨 אזעקה', sub: 'מצלצל עד שפותחים', color: colors.red },
  { key: 'notify', title: '🔔 התראה', sub: 'צליל אחד', color: colors.amber },
  { key: 'silent', title: '🔕 שקט', sub: 'רק באפליקציה', color: colors.muted },
];

export default function LevelPicker({ value, onChange }: { value: Level; onChange: (l: Level) => void }) {
  return (
    <View style={[s.row, { gap: 8 }]}>
      {OPTIONS.map((o) => (
        <Chip
          key={o.key}
          title={o.title}
          sub={o.sub}
          on={o.key === value}
          color={o.color}
          onPress={() => onChange(o.key)}
          style={{ flex: 1 }}
        />
      ))}
    </View>
  );
}
