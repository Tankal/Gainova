import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme/AppThemeProvider';

type Props = {
  label: string;
  value: string;
  small?: boolean;
};

export default function MetricRow({ label, value, small }: Props) {
  const { colors } = useAppTheme();

  const styles = StyleSheet.create({
    row: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    label: {
      color: colors.textMuted,
      fontSize: small ? 12 : 14,
    },
    value: {
      color: colors.text,
      fontSize: small ? 13 : 15,
      fontWeight: '800',
    },
  });

  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}
