import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { T, s } from '../../ui/kit';
import { C } from '../../ui/theme';

/* The board itself is not built yet. */
export default function Friends() {
  const { top } = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, paddingTop: top + 8, paddingHorizontal: 16 }}>
      <T size={36} weight="700" accessibilityRole="header" style={{ paddingHorizontal: 4 }}>Friends</T>
      <View style={[s.card, { marginTop: 14, padding: 18 }]}>
        <T size={21} weight="700">The friends board comes next</T>
        <T color={C.mute} style={{ marginTop: 6 }}>You will be able to compare your weeks and your strength with friends. Until then, everything you log stays on this phone.</T>
      </View>
    </View>
  );
}
