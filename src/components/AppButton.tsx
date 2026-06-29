import { Pressable, StyleSheet, Text } from 'react-native';
import { useAppTheme } from '../theme/AppThemeProvider';

type Props = {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'danger' | 'secondary' | 'accent';
  disabled?: boolean;
};

export default function AppButton({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
}: Props) {
  const { colors } = useAppTheme();

  const backgroundColor =
    variant === 'danger'
      ? colors.danger
      : variant === 'secondary'
      ? colors.card
      : variant === 'accent'
      ? colors.chipActiveBg
      : colors.success;

  const pressedColor =
    variant === 'danger'
      ? colors.dangerPressed
      : variant === 'secondary'
      ? colors.card
      : variant === 'accent'
      ? colors.chipActiveBg
      : colors.successPressed;

  const textColor = variant === 'secondary' ? colors.text : variant === 'accent' ? colors.chipActiveText : colors.white;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: pressed ? pressedColor : backgroundColor,
          borderColor: variant === 'secondary' ? colors.cardBorder : backgroundColor,
          opacity: disabled ? 0.6 : 1,
        },
      ]}
    >
      <Text style={[styles.text, { color: textColor }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderWidth: 1,
  },
  text: {
    fontSize: 15,
    fontWeight: '800',
  },
});