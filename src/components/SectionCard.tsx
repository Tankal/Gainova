import { PropsWithChildren, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme/AppThemeProvider';
import { createCommonStyles } from '../theme/commonStyles';

type Props = PropsWithChildren<{
  title?: string;
  subtitle?: string;
}>;

export default function SectionCard({ title, subtitle, children }: Props) {
  const { colors } = useAppTheme();
  const common = useMemo(() => createCommonStyles(colors), [colors]);
  const styles = useMemo(
    () =>
      StyleSheet.create({
        subtitle: {
          color: colors.textMuted,
          fontSize: 13,
          lineHeight: 18,
        },
      }),
    [colors]
  );

  return (
    <View style={common.card}>
      {title ? <Text style={common.cardTitle}>{title}</Text> : null}
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {children}
    </View>
  );
}