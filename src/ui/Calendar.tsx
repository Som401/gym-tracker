/* The streak, a month of workouts and what was done on each day. */
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { DAYS, fromKey, longDay, weekdayOf } from '../data/dates.ts';
import { many, thousands } from '../data/logic.ts';
import { activeRoutine } from '../data/routines.ts';
import { type Session, goals, monthCells, monthName, monthOf, shiftMonth, streak } from '../data/stats.ts';
import { useQuery } from '../data/store.ts';
import { I, Icon, T, Tap, s } from './kit';
import { C } from './theme';

const GREY = '#8E8E96';

export function Calendar({ list, today }: { list: Session[]; today: string }) {
  const plan = useQuery(goals, []);
  const routine = useQuery(activeRoutine, []);
  const [month, setMonth] = useState(monthOf(today));
  const [picked, setPicked] = useState<string | null>(null);

  const run = streak(list, plan, today);
  const most = Math.max(...run.weeks.map((w) => w.goal), 3);
  const now = monthOf(today);
  const first = list[0] ? monthOf(list[0].day) : now;
  const mine = list.filter((x) => monthOf(x.day) === month);
  const day = picked ?? mine[mine.length - 1]?.day ?? null;
  const shown = list.filter((x) => x.day === day);
  const turn = (by: number) => { setMonth(shiftMonth(month, by)); setPicked(null); };
  const arrow = (by: number, off: boolean) => (
    <Tap onPress={() => turn(by)} disabled={off} accessibilityLabel={by < 0 ? 'Month before' : 'Next month'} accessibilityState={{ disabled: off }} style={st.arrow}>
      <Icon d={by < 0 ? 'M9 2L4 7l5 5' : I.chevron} size={18} color={off ? C.thumb : C.white} />
    </Tap>
  );

  return (
    <>
      <View style={[s.card, st.streak]}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 7 }}><T size={50} weight="700" line={1.1}>{run.n}</T><T weight="700">week streak</T></View>
          <T size={15} color={C.mute} style={{ marginTop: 2 }}>{run.text}</T>
        </View>
        <View accessible accessibilityLabel={`Workouts per week over the last 12 weeks: ${run.weeks.map((w) => w.done).join(', ')}`}>
          <View style={{ flexDirection: 'row', gap: 3 }}>
            {run.weeks.map((w, i) => (
              <View key={w.week} style={{ gap: 3, justifyContent: 'flex-end' }}>
                {Array.from({ length: most }, (_, j) => {
                  const level = most - 1 - j;
                  return <View key={j} style={[st.dot, { backgroundColor: level < w.done ? (w.full || i === 11 ? C.yellow : GREY) : level < w.goal ? C.track : 'transparent' }]} />;
                })}
              </View>
            ))}
          </View>
          <T size={13} color={C.dim} style={{ marginTop: 6, textAlign: 'right' }}>Last 12 weeks</T>
        </View>
      </View>

      <View style={[s.card, st.month]}>
        <View style={st.head}>
          <T size={21} weight="700" style={{ flex: 1 }}>{monthName(month)}{month.slice(0, 4) === today.slice(0, 4) ? '' : ` ${month.slice(0, 4)}`}</T>
          {arrow(-1, month <= first)}{arrow(1, month >= now)}
        </View>
        <View style={{ flexDirection: 'row' }}>
          {DAYS.map((d) => <T key={d} size={13} weight="600" color={C.dim} maxFontSizeMultiplier={1} style={st.letter}>{d[0]}</T>)}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {monthCells(month).map((key, i) => {
            if (!key) return <View key={i} style={st.cell} />;
            const d = fromKey(key);
            const on = list.some((x) => x.day === key);
            const due = !on && key > today && !!routine?.days.some((x) => x.weekday === weekdayOf(d));
            const state = on ? 'trained' : key === today ? 'today' : due ? 'planned' : 'no workout';
            return (
              <Tap key={key} style={st.cell} scale={0.9} disabled={!on} onPress={() => setPicked(key)} accessibilityLabel={`${longDay(d)}, ${state}`} accessibilityState={{ selected: key === day }}>
                <View style={[st.ring, { borderColor: on && key === day ? C.white : 'transparent' }]}>
                  <View style={[st.day, on ? { backgroundColor: C.yellow } : key === today ? { borderWidth: 2, borderColor: C.yellow } : due ? { borderWidth: 1, borderColor: '#7C7C85', borderStyle: 'dashed' } : null]}>
                    <T size={15} weight={on ? '700' : '600'} maxFontSizeMultiplier={1} color={on ? C.black : key > today ? C.dim : C.white}>{d.getDate()}</T>
                  </View>
                </View>
              </Tap>
            );
          })}
        </View>
        {shown.map((x) => (
          <Tap key={x.id} style={st.panel} scale={0.99} onPress={() => router.push(`/result/${x.id}`)} accessibilityHint="Opens the full result">
            <T size={15} color={C.mute}>{longDay(fromKey(x.day))}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}><T size={19} weight="700" style={{ flex: 1 }}>{x.name}</T><Icon d={I.chevron} color={GREY} /></View>
            <T size={15}>{[`${x.minutes} min`, x.volume > 0 && `${thousands(x.volume)} kg lifted`, x.records > 0 && many(x.records, 'record')].filter(Boolean).join(', ')}</T>
            <View style={{ marginTop: 8, gap: 5 }}>
              {x.exercises.map((e) => <View key={e.exerciseId} style={{ flexDirection: 'row', gap: 10 }}><T size={15} style={{ flex: 1 }}>{e.name}</T><T size={15} color="#B4B4BC">{many(e.sets, 'set')}</T></View>)}
            </View>
          </Tap>
        ))}
        {!mine.length && <T size={15} color={C.mute} style={{ margin: 8 }}>{list.length ? `No workouts in ${monthName(month)}.` : 'Each day you train turns yellow here.'}</T>}
      </View>

      {mine.length > 0 && (
        <Tap style={{ ...s.card, ...st.recap }} onPress={() => router.push(`/recap/${month}`)}>
          <View style={{ flex: 1 }}>
            <T weight="600">{monthName(month)} recap</T>
            <T size={15} color="#B4B4BC">{many(mine.length, 'workout')}, {thousands(mine.reduce((a, x) => a + x.volume, 0))} kg{month === now ? ' so far' : ''}</T>
          </View>
          <Icon d={I.chevron} color={GREY} />
        </Tap>
      )}
    </>
  );
}

const st = StyleSheet.create({
  streak: { marginTop: 14, padding: 16, paddingLeft: 18, flexDirection: 'row', alignItems: 'center', gap: 14 },
  dot: { width: 9, height: 9, borderRadius: 3 },
  month: { marginTop: 12, paddingTop: 8, paddingHorizontal: 14, paddingBottom: 14 },
  head: { flexDirection: 'row', alignItems: 'center', paddingLeft: 4 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  letter: { width: `${100 / 7}%`, textAlign: 'center', marginBottom: 4 },
  cell: { width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 42, height: 42, borderRadius: 21, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  panel: { marginTop: 10, padding: 14, borderRadius: 18, backgroundColor: '#2A2A2F' },
  recap: { marginTop: 12, minHeight: 66, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center' },
});
