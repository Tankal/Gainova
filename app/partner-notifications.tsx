import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Alert, Text, TextInput, View } from 'react-native';
import AppButton from '../src/components/AppButton';
import ChoiceChip from '../src/components/ChoiceChip';
import Screen from '../src/components/Screen';
import SectionCard from '../src/components/SectionCard';
import {
  PARTNER_PRESET_MESSAGES,
  PartnerMessage,
  sendPartnerNotification,
} from '../src/services/notificationService';
import {
  getPartnerProfile,
  getStoredPartnerProfileId,
  PartnerProfileId,
} from '../src/services/partnerService';
import { useAppTheme } from '../src/theme/AppThemeProvider';
import { createCommonStyles } from '../src/theme/commonStyles';

export default function PartnerNotificationsScreen() {
  const { colors } = useAppTheme();
  const common = useMemo(() => createCommonStyles(colors), [colors]);
  const [profileId, setProfileId] = useState<PartnerProfileId | null>(null);
  const [selectedPreset, setSelectedPreset] = useState<PartnerMessage>(PARTNER_PRESET_MESSAGES[0]);
  const [customMessage, setCustomMessage] = useState('');
  const [status, setStatus] = useState('Henüz gönderim yok.');
  const [isSending, setIsSending] = useState(false);

  const loadProfile = useCallback(async () => {
    const savedProfileId = await getStoredPartnerProfileId();
    setProfileId(savedProfileId);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadProfile();
    }, [loadProfile])
  );

  const activeProfile = profileId ? getPartnerProfile(profileId) : null;
  const partnerProfile = activeProfile ? getPartnerProfile(activeProfile.partnerId) : null;
  const outgoingMessage = customMessage.trim() || selectedPreset.message;
  const outgoingEmoji = customMessage.trim() ? '🥕' : selectedPreset.emoji;

  const sendMessage = async () => {
    if (!profileId) {
      Alert.alert('Profil gerekli', "Önce Ayarlar'dan Sefo veya Elo profilini seç.");
      return;
    }

    if (!outgoingMessage.trim()) {
      Alert.alert('Mesaj gerekli', 'Göndermek için bir mesaj seç veya yaz.');
      return;
    }

    try {
      setIsSending(true);
      setStatus('Gönderiliyor...');
      await sendPartnerNotification(profileId, {
        message: outgoingMessage.trim(),
        emoji: outgoingEmoji,
      });
      setStatus('Gönderildi.');
      setCustomMessage('');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Bildirim gönderilemedi.';
      setStatus(message);
      Alert.alert('Gönderilemedi', message);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <Screen>
      <SectionCard title="Partner Bildirimleri">
        {activeProfile && partnerProfile ? (
          <>
            <Text style={common.label}>Aktif profil</Text>
            <Text style={common.helperText}>{activeProfile.displayName}</Text>

            <Text style={common.label}>Partner</Text>
            <Text style={common.helperText}>{partnerProfile.displayName}</Text>
          </>
        ) : (
          <Text style={common.helperText}>{"Önce Ayarlar'dan Sefo veya Elo profilini seç."}</Text>
        )}
      </SectionCard>

      <SectionCard title="Hazır Bildirimler">
        <View style={common.wrapRow}>
          {PARTNER_PRESET_MESSAGES.map((preset) => (
            <ChoiceChip
              key={`${preset.emoji}-${preset.message}`}
              label={`${preset.emoji} ${preset.message}`}
              active={selectedPreset.message === preset.message && !customMessage.trim()}
              onPress={() => {
                setSelectedPreset(preset);
                setCustomMessage('');
              }}
            />
          ))}
        </View>
      </SectionCard>

      <SectionCard title="Özel Mesaj">
        <TextInput
          value={customMessage}
          onChangeText={setCustomMessage}
          placeholder="Kendi mesajını yaz"
          placeholderTextColor={colors.textSoft}
          style={[common.input, common.noteInput]}
          multiline
        />

        <Text style={common.helperText}>Son durum: {status}</Text>

        <View style={common.buttonWrap}>
          <AppButton
            title={isSending ? 'Gönderiliyor...' : 'Gönder'}
            onPress={sendMessage}
            disabled={isSending || !profileId}
          />
        </View>
      </SectionCard>
    </Screen>
  );
}
