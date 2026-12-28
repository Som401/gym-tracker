import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import { type Sex, person, savePerson, saveWeight } from '../data/body.ts';
import { dayKey } from '../data/dates.ts';
import { useQuery, write } from '../data/store.ts';
import { AboveKeyboard, Big, Segmented, Sheet, T, useFoot } from '../ui/kit';
import { C } from '../ui/theme';

/* Accepts 72,5 as well as 72.5. */
const num = (v: string) => Number(v.trim().replace(',', '.'));

export default function About() {
  const me = useQuery(person, []);
  const born = me.birthDate?.split('-').map(Number);
  const [name, setName] = useState(me.name);
  const [sex, setSex] = useState<Sex | null>(me.sex);
  const [date, setDate] = useState(born ? [String(born[2]), String(born[1]), String(born[0])] : ['', '', '']);
  const [height, setHeight] = useState(me.height ? String(me.height) : '');
  const [weight, setWeight] = useState(me.weight ? String(me.weight) : '');
  const [problem, setProblem] = useState('');
  const foot = useFoot();

  const save = () => {
    let birthDate: string | null = null;
    if (date.some((x) => x.trim())) {
      const [d, m, y] = date.map(num);
      const real = Number.isInteger(d + m + y) && y > 1900 ? new Date(y, m - 1, d) : null;
      /* 31 February turns into another day, so compare what came back. */
      if (!real || real.getDate() !== d || real.getMonth() !== m - 1 || real > new Date()) { setProblem('This birth date does not exist. Use day, month and the full year.'); return; }
      birthDate = dayKey(real);
    }
    if (height.trim() && !(num(height) >= 100 && num(height) <= 250)) { setProblem('Height goes from 100 to 250 cm.'); return; }
    if (weight.trim() && !(num(weight) >= 30 && num(weight) <= 250)) { setProblem('Bodyweight goes from 30 to 250 kg.'); return; }
    write((db) => {
      savePerson(db, { name, sex, birthDate, height: height.trim() ? num(height) : null });
      if (weight.trim() && num(weight) !== me.weight) saveWeight(db, num(weight));
    });
    router.back();
  };
  const part = (i: number, label: string, flex: number, max: number) => (
    <Field style={{ flex }} value={date[i]} onChangeText={(v) => setDate(date.map((x, j) => (j === i ? v : x)))} placeholder={label} accessibilityLabel={`Birth ${label.toLowerCase()}`} keyboardType="number-pad" maxLength={max} />
  );

  return (
    <Sheet title="About you" sub="Kept on this phone only" onClose={() => router.back()}>
      <AboveKeyboard>
        <ScrollView style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Label text="Name" />
          <Field value={name} onChangeText={setName} placeholder="Your name" accessibilityLabel="Name" maxLength={30} autoCapitalize="words" />
          <Label text="Birth date" />
          <View style={{ flexDirection: 'row', gap: 8 }}>{part(0, 'Day', 1, 2)}{part(1, 'Month', 1, 2)}{part(2, 'Year', 1.4, 4)}</View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Label text="Height, cm" /><Field value={height} onChangeText={setHeight} placeholder="cm" accessibilityLabel="Height in centimetres" keyboardType="decimal-pad" maxLength={5} /></View>
            <View style={{ flex: 1 }}><Label text="Bodyweight, kg" /><Field value={weight} onChangeText={setWeight} placeholder="kg" accessibilityLabel="Bodyweight in kilograms" keyboardType="decimal-pad" maxLength={5} /></View>
          </View>
          <Label text="Strength ranks for" />
          <Segmented<Sex | ''> options={[['male', 'Men'], ['female', 'Women']]} value={sex ?? ''} onChange={(v) => setSex(v || null)} />
          <T size={15} color={C.mute} style={{ marginTop: 8 }}>Ranks compare your lifts with your bodyweight, and the levels differ for men and women.</T>
          {!!problem && <T size={15} weight="600" color={C.below} accessibilityLiveRegion="polite" style={{ marginTop: 14 }}>{problem}</T>}
        </ScrollView>
        <View style={{ paddingTop: 10, paddingBottom: foot }}><Big label="Save" onPress={save} /></View>
      </AboveKeyboard>
    </Sheet>
  );
}

const Label = ({ text }: { text: string }) => <T size={15} weight="600" color={C.mute} style={{ marginTop: 14, marginBottom: 6 }}>{text}</T>;
const Field = ({ style, ...p }: TextInputProps) => <TextInput {...p} placeholderTextColor={C.dim} returnKeyType="done" style={[st.input, style]} />;

const st = StyleSheet.create({
  input: { height: 50, minWidth: 0, paddingHorizontal: 16, borderWidth: 1, borderColor: '#7C7C85', borderRadius: 16, backgroundColor: C.wash, color: C.white, fontSize: 17 },
});
