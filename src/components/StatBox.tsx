import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme/AppThemeProvider';

type Props = {
  label: string;
  value: string;
  sublabel?: string;
  compact?: boolean;
};

export default function StatBox({ label, value, sublabel, compact = false }: Props) {
  const { colors } = useAppTheme();

  const styles = StyleSheet.create({
    box: {
      flex: 1,
      backgroundColor: colors.card,
      borderRadius: compact ? 18 : 20,
      padding: compact ? 14 : 16,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      gap: 6,
    },
    label: {
      color: colors.textMuted,
      fontSize: 13,
      fontWeight: '700',
    },
    value: {
      color: colors.text,
      fontSize: compact ? 22 : 26,
      fontWeight: '900',
    },
    sublabel: {
      color: colors.textSoft,
      fontSize: 12,
    },
  });

  return (
    <View style={styles.box}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
      {sublabel ? <Text style={styles.sublabel}>{sublabel}</Text> : null}
    </View>
  );
}