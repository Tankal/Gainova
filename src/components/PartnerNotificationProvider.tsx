import { useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { PropsWithChildren, useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme/AppThemeProvider';

type PartnerNotificationData = {
  fromUid?: string;
  message?: string;
  emoji?: string;
  type?: string;
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function readPartnerData(data: Record<string, unknown>): PartnerNotificationData | null {
  if (data.type !== 'partner_message') {
    return null;
  }

  return {
    fromUid: typeof data.fromUid === 'string' ? data.fromUid : undefined,
    message: typeof data.message === 'string' ? data.message : '',
    emoji: typeof data.emoji === 'string' ? data.emoji : '🥕',
    type: 'partner_message',
  };
}

export default function PartnerNotificationProvider({ children }: PropsWithChildren) {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [message, setMessage] = useState<PartnerNotificationData | null>(null);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        overlay: {
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.45)',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        },
        card: {
          width: '100%',
          maxWidth: 360,
          borderRadius: 22,
          borderWidth: 1,
          borderColor: colors.cardBorder,
          backgroundColor: colors.card,
          padding: 18,
          gap: 12,
        },
        emoji: {
          fontSize: 44,
          textAlign: 'center',
        },
        title: {
          color: colors.text,
          fontSize: 20,
          fontWeight: '900',
          textAlign: 'center',
        },
        body: {
          color: colors.textMuted,
          fontSize: 16,
          lineHeight: 22,
          textAlign: 'center',
        },
        row: {
          flexDirection: 'row',
          gap: 10,
        },
        button: {
          flex: 1,
          minHeight: 46,
          borderRadius: 14,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 12,
        },
        okButton: {
          backgroundColor: colors.success,
        },
        noButton: {
          backgroundColor: colors.inputBg,
          borderWidth: 1,
          borderColor: colors.inputBorder,
        },
        okText: {
          color: colors.white,
          fontWeight: '900',
        },
        noText: {
          color: colors.text,
          fontWeight: '900',
        },
      }),
    [colors]
  );

  useEffect(() => {
    const receivedSubscription = Notifications.addNotificationReceivedListener((notification) => {
      const data = readPartnerData(notification.request.content.data ?? {});

      if (data) {
        setMessage(data);
      }
    });

    const responseSubscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = readPartnerData(response.notification.request.content.data ?? {});

      if (data) {
        router.push('/partner-notifications');
      }
    });

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
    };
  }, [router]);

  return (
    <>
      {children}
      <Modal transparent animationType="fade" visible={Boolean(message)}>
        <View style={styles.overlay}>
          <View style={styles.card}>
            <Text style={styles.emoji}>{message?.emoji ?? '🥕'}</Text>
            <Text style={styles.title}>Havuç dedi ki</Text>
            <Text style={styles.body}>{message?.message}</Text>

            <View style={styles.row}>
              <Pressable style={[styles.button, styles.okButton]} onPress={() => setMessage(null)}>
                <Text style={styles.okText}>Tamam ya</Text>
              </Pressable>
              <Pressable style={[styles.button, styles.noButton]} onPress={() => setMessage(null)}>
                <Text style={styles.noText}>Hayır 😤</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
