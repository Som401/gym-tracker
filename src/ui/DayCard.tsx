import { StyleSheet, View } from 'react-native';
import { DAYS } from '../data/dates.ts';
import { T } from './kit';
import { C } from './theme';

/* One day of a routine: its exercises with sets and reps. */
export function DayCard({ weekday, name, items }: { weekday: number; name: string; items: { exerciseId: string; name: string; sets: number; reps: number }[] }) {
  return (
    <View style={st.day}>
      <View style={st.line}>
        <T size={19} weight="700" style={{ flex: 1 }}>{name}</T><T size={15} color={C.mute}>{DAYS[weekday]}</T>
      </View>
      {items.map((x) => (
        <View key={x.exerciseId} style={[st.line, { marginTop: 5 }]}>
          <T style={{ flex: 1 }}>{x.name}</T><T color={C.mute}>{x.sets} × {x.reps}</T>
        </View>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  day: { paddingVertical: 15, paddingHorizontal: 16, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.07)' },
  line: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
});
