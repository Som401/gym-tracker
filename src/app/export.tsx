import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { MONTHS, fromKey } from '../data/dates.ts';
import { backup, exportRows, readBackup, restore, savedCount, toCsv, workoutCount } from '../data/export.ts';
import { pickTextFile, saveFile } from '../data/files';
import { many } from '../data/logic.ts';
import { skipRest } from '../data/rest.ts';
import { sampling, useQuery, useStore, useToday, write } from '../data/store.ts';
import { Big, Link, Segmented, Sheet, T, Tap, useFoot } from '../ui/kit';
import { C } from '../ui/theme';

type Kind = 'sheet' | 'backup';
const KINDS: [Kind, title: string, sub: string][] = [
  ['sheet', 'Spreadsheet', 'Opens in Excel, Numbers or Google Sheets'],
  ['backup', 'Full backup', 'Brings everything back on a new phone'],
];

/* Messages from the app's own checks are fit to show; anything else gets plain words. */
const plain = (e: unknown, otherwise: string) => (e instanceof Error && /^This (file|backup|phone) /.test(e.message) ? e.message : otherwise);

export default function Export() {
  const today = useToday();
  const [kind, setKind] = useState<Kind>('sheet');
  const [period, setPeriod] = useState<'all' | 'month'>('all');
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const [chosen, setChosen] = useState<{ text: string; workouts: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const sample = useStore(sampling);
  const foot = useFoot();

  const month = kind === 'sheet' && period === 'month' ? today.slice(0, 7) : undefined;
  const monthName = MONTHS[fromKey(today).getMonth()];
  const count = useQuery((db) => (kind === 'backup' ? savedCount(db) : workoutCount(db, month)), [kind, month]);
  const latest = useQuery((db) => exportRows(db, month).slice(-5), [month]);
  /* Made only when asked for, from what is in the database at that moment. */
  const make = useQuery((db) => () => (kind === 'backup' ? backup(db) : toCsv(exportRows(db, month))), [kind, month]);
  const empty = kind === 'sheet' && count === 0;

  const forget = () => { setMessage(null); setChosen(null); };

  const create = async () => {
    forget();
    setBusy(true);
    const name = `gym-${sample ? 'sample-' : ''}${kind === 'backup' ? `backup-${today}.json` : `workouts-${month ?? today}.csv`}`;
    try {
      await saveFile(name, make(), kind === 'backup' ? 'application/json' : 'text/csv');
      setMessage({ text: count ? `${name} is ready, with ${many(count, 'workout')}.` : `${name} is ready.` });
    } catch (e) {
      setMessage({ text: plain(e, 'The file could not be made. Check that there is free space, then try again.'), bad: true });
    }
    setBusy(false);
  };

  const pick = async () => {
    forget();
    try {
      const text = await pickTextFile();
      if (text !== null) setChosen({ text, workouts: readBackup(text).workouts });
    } catch (e) {
      setMessage({ text: plain(e, 'That file could not be read.'), bad: true });
    }
  };

  const replace = () => {
    if (!chosen) return;
    forget();
    try {
      const got = write((db) => restore(db, chosen.text));
      skipRest();
      setMessage({ text: `Brought back ${many(got.workouts, 'workout')} and ${many(got.routines, 'routine')}.` });
    } catch (e) {
      setMessage({ text: plain(e, 'The backup could not be brought back. Nothing was changed.'), bad: true });
    }
  };

  return (
    <Sheet title="Export workouts" sub={sample ? 'This is the sample data, not your own workouts' : 'A file you can keep or send to yourself'} onClose={() => router.back()}>
      <ScrollView style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: 12 }} showsVerticalScrollIndicator={false}>
        {/* A backup is always everything. The switch stays in place, so the cards below don't jump. */}
        <View style={kind === 'backup' && { opacity: 0.4 }} pointerEvents={kind === 'backup' ? 'none' : 'auto'}>
          <Segmented options={[['all', 'Everything'], ['month', monthName]]} value={kind === 'backup' ? 'all' : period}
            onChange={(p) => { if (kind === 'sheet') { forget(); setPeriod(p); } }} />
        </View>
        <View style={{ gap: 10, marginTop: 14 }}>
          {KINDS.map(([k, title, sub]) => (
            <Tap key={k} onPress={() => { forget(); setKind(k); }} accessibilityState={{ selected: kind === k }} style={{ ...st.card, borderColor: kind === k ? C.yellow : 'transparent' }}>
              <T weight="600">{title}</T>
              <T size={15} color={C.mute}>{sub}</T>
            </Tap>
          ))}
        </View>

        {kind === 'sheet' && !empty && (
          <>
            <T size={19} weight="700" accessibilityRole="header" style={st.heading}>What it looks like</T>
            <View style={st.table}>
              <Line cells={['Date', 'Exercise', 'kg', 'Reps']} head />
              {latest.map((r, i) => {
                const d = fromKey(r.date);
                return <Line key={i} cells={[`${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`, r.exercise, String(r.kg), String(r.reps)]} />;
              })}
            </View>
          </>
        )}
        {empty && <T color={C.mute} style={{ marginTop: 16 }}>{month ? `No workouts saved in ${monthName} yet.` : 'No workouts saved yet, so there is nothing to put in a spreadsheet.'}</T>}

        {kind === 'backup' && (
          <>
            <T size={15} color={C.mute} style={{ marginTop: 16 }}>Your workouts, routines, own exercises, notes, body weight, weekly goal and profile. What you share with friends is not in it.</T>
            <View style={{ alignItems: 'center', marginTop: 8 }}>
              <Link label="Bring back a backup" onPress={pick} />
              {chosen && (
                <>
                  <T size={15} style={{ textAlign: 'center' }}>This backup holds {many(chosen.workouts, 'workout')}.</T>
                  {/* Not a Link: this one is long enough to wrap, and has to stay centred. */}
                  <Tap onPress={replace} style={st.confirm}><T weight="600" color={C.below} style={{ textAlign: 'center' }}>{sample ? 'Replace the sample data with it, not your own workouts' : 'Replace everything on this phone with it'}</T></Tap>
                </>
              )}
            </View>
          </>
        )}
      </ScrollView>
      <View style={{ paddingTop: 10, paddingBottom: foot }}>
        <View accessibilityLiveRegion="polite">
          {message ? <T size={15} color={message.bad ? C.below : C.white} style={st.foot}>{message.text}</T>
            : !empty && <T size={15} color={C.mute} style={st.foot}>{count ? `${many(count, 'workout')} will go in the file.` : 'No workouts yet. Your routines and settings will go in the file.'}</T>}
        </View>
        <Big label="Create the file" onPress={create} disabled={empty || busy} />
      </View>
    </Sheet>
  );
}

function Line({ cells, head }: { cells: string[]; head?: boolean }) {
  return (
    <View style={[st.line, head && st.headLine]} accessible accessibilityLabel={cells.join(', ')}>
      {cells.map((c, i) => (
        <T key={i} size={15} weight={head ? '600' : '400'} numberOfLines={1} style={[st.cell, COLUMNS[i]]}>{c}</T>
      ))}
    </View>
  );
}

const st = StyleSheet.create({
  card: { minHeight: 72, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 18, backgroundColor: C.wash, borderWidth: 2, justifyContent: 'center' },
  heading: { marginTop: 20, marginBottom: 8, marginHorizontal: 4 },
  table: { borderRadius: 18, backgroundColor: C.wash, overflow: 'hidden' },
  line: { flexDirection: 'row', gap: 8, paddingVertical: 8, paddingHorizontal: 14 },
  headLine: { backgroundColor: C.wash },
  cell: { flexShrink: 0 },
  confirm: { minHeight: 44, justifyContent: 'center' },
  foot: { textAlign: 'center', marginBottom: 10 },
});
const COLUMNS = [{ width: 56 }, { flex: 1, flexShrink: 1 }, { width: 48, textAlign: 'right' as const }, { width: 40, textAlign: 'right' as const }];
