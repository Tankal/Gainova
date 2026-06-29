import { Pressable, StyleSheet, Text } from 'react-native';
import { useAppTheme } from '../theme/AppThemeProvider';

type Props = {
  label: string;
  active: boolean;
  onPress: () => void;
};

export default function ChoiceChip({ label, active, onPress }: Props) {
  const { colors } = useAppTheme();

  const styles = StyleSheet.create({
    chip: {
      borderWidth: 1,
      borderColor: colors.inputBorder,
      borderRadius: 999,
      paddingHorizontal: 12,
      paddingVertical: 8,
      backgroundColor: colors.chipBg,
    },
    chipActive: {
      backgroundColor: colors.success,
      borderColor: colors.success,
    },
    chipText: {
      color: colors.chipText,
      fontWeight: '700',
    },
    chipTextActive: {
      color: colors.white,
    },
  });

  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}