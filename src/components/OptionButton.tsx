import { Pressable, StyleSheet, Text } from 'react-native';
import { useAppTheme } from '../theme/AppThemeProvider';

type Props = {
  label: string;
  active: boolean;
  onPress: () => void;
  flex?: boolean;
};

export default function OptionButton({
  label,
  active,
  onPress,
  flex = true,
}: Props) {
  const { colors } = useAppTheme();

  const styles = StyleSheet.create({
    button: {
      flex: flex ? 1 : undefined,
      borderWidth: 1,
      borderColor: colors.inputBorder,
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderRadius: 14,
      alignItems: 'center',
      backgroundColor: colors.card,
    },
    buttonActive: {
      backgroundColor: colors.success,
      borderColor: colors.success,
    },
    text: {
      color: colors.text,
      fontWeight: '800',
    },
    textActive: {
      color: colors.white,
    },
  });

  return (
    <Pressable onPress={onPress} style={[styles.button, active && styles.buttonActive]}>
      <Text style={[styles.text, active && styles.textActive]}>{label}</Text>
    </Pressable>
  );
}