import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Text, TextInput, View } from 'react-native';
import AppButton from '../../src/components/AppButton';
import ChoiceChip from '../../src/components/ChoiceChip';
import OptionButton from '../../src/components/OptionButton';
import Screen from '../../src/components/Screen';
import SectionCard from '../../src/components/SectionCard';
import {
  db,
  getDayStartHour,
  initDatabase,
  setDayStartHour,
  subscribeDataRefresh,
  updateUserProfile,
} from '../../src/db';
import { refreshAndSavePushToken, sendPartnerNotification } from '../../src/services/notificationService';
import {
  getPartnerProfile,
  getStoredPartnerProfileId,
  hasPartnerPushToken,
  PartnerProfileId,
  setStoredPartnerProfileId,
} from '../../src/services/partnerService';
import { STORAGE_KEYS } from '../../src/storage/keys';
import { useAppTheme } from '../../src/theme/AppThemeProvider';
import { createCommonStyles } from '../../src/theme/commonStyles';
import {
  ACTIVITY_LABELS,
  ActivityLevel,
  Gender,
  GENDER_LABELS,
  GOAL_LABELS,
  GoalMode,
} from '../../src/types/profile';

const ACTIVITY_OPTIONS: ActivityLevel[] = ['low', 'medium', 'high', 'very_high'];
const GOAL_OPTIONS: GoalMode[] = ['lose', 'gain', 'bulk', 'cut', 'maintain'];
const DAY_START_OPTIONS = [0, 2, 4, 5, 6];

export default function ProfileScreen() {
  const router = useRouter();
  // 🎨 Tema renglerini ve dark mode toggle'ını al
  const { colors, mode, setMode } = useAppTheme();
  
  // 📦 Stil paketlerini merkezi dosyalardan çek
  const common = useMemo(() => createCommonStyles(colors), [colors]);
  const styles = common;

  // 👤 Profil bilgileri state
  const [gender, setGender] = useState<Gender>('male');
  const [weight, setWeight] = useState('90');
  const [height, setHeight] = useState('178');
  const [age, setAge] = useState('25');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('medium');
  const [goalMode, setGoalMode] = useState<GoalMode>('maintain');

  // 🔑 Gemini API anahtarı
  const [apiKey, setApiKey] = useState('');
  
  // ⏰ Günün başlama saati (gündüz saat 0 ile 5 arasında seçilebilir)
  const [dayStartHour, setDayStartHourState] = useState(4);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingDayStart, setIsSavingDayStart] = useState(false);
  const [partnerProfileId, setPartnerProfileId] = useState<PartnerProfileId | null>(null);
  const [tokenStatus, setTokenStatus] = useState('Henüz kayıt yapılmadı.');
  const [partnerTokenStatus, setPartnerTokenStatus] = useState('Kontrol edilmedi.');
  const [isPartnerActionLoading, setIsPartnerActionLoading] = useState(false);

  // 🔄 Component mount olunca profil ve ayarları yükle
  useEffect(() => {
    initDatabase();
    loadProfile();
    loadApiKey();
    loadSettings();
    loadPartnerSettings();
    
    return subscribeDataRefresh(() => {
      loadProfile();
      loadSettings();
      loadPartnerSettings();
    });
  }, []);

  // 🔑 Gemini API anahtarını güvenli depodan yükle
  const loadApiKey = async () => {
    const savedKey = await SecureStore.getItemAsync(STORAGE_KEYS.geminiApiKey);
    if (savedKey) setApiKey(savedKey);
  };

  // 💾 Gemini API anahtarını güvenli depolama sistemine kaydet
  const saveApiKey = async () => {
    if (!apiKey.trim()) {
      Alert.alert('Uyarı', 'API key gir.');
      return;
    }

    await SecureStore.setItemAsync(STORAGE_KEYS.geminiApiKey, apiKey.trim());
    Alert.alert('Kaydedildi', 'API key cihazda saklandı.');
  };

  // ⏰ Uygulama ayarlarından gün başlama saatini yükle
  const loadSettings = () => {
    setDayStartHourState(getDayStartHour());
  };

  // 👤 Profil bilgilerini DB'den yükle
  const loadPartnerSettings = async () => {
    const savedProfileId = await getStoredPartnerProfileId();
    setPartnerProfileId(savedProfileId);

    if (!savedProfileId) {
      setPartnerTokenStatus('Profil seçilmedi.');
      return;
    }

    try {
      const exists = await hasPartnerPushToken(savedProfileId);
      setPartnerTokenStatus(exists ? 'Partner token var.' : 'Partner token yok.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Partner token kontrol edilemedi.';
      setPartnerTokenStatus(message);
    }
  };

  const selectPartnerProfile = async (profileId: PartnerProfileId) => {
    await setStoredPartnerProfileId(profileId);
    setPartnerProfileId(profileId);
    setTokenStatus('Profil seçildi. Bildirim izni isteyip token yenileyebilirsin.');
    loadPartnerSettings();
  };

  const refreshPushToken = async () => {
    if (!partnerProfileId) {
      Alert.alert('Profil gerekli', 'Önce Sefo veya Elo profilini seç.');
      return;
    }

    try {
      setIsPartnerActionLoading(true);
      setTokenStatus('Token alınıyor...');
      await refreshAndSavePushToken(partnerProfileId);
      setTokenStatus('Token Firestore kaydedildi.');
      await loadPartnerSettings();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Push token kaydedilemedi.';
      setTokenStatus(message);
      Alert.alert('Bildirim ayarı yapılamadı', message);
    } finally {
      setIsPartnerActionLoading(false);
    }
  };

  const sendTestPartnerNotification = async () => {
    if (!partnerProfileId) {
      Alert.alert('Profil gerekli', 'Önce Sefo veya Elo profilini seç.');
      return;
    }

    try {
      setIsPartnerActionLoading(true);
      await sendPartnerNotification(partnerProfileId, {
        emoji: '🥕',
        message: 'Naber aşko',
      });
      Alert.alert('Gönderildi', 'Test bildirimi partnera gönderildi.');
      await loadPartnerSettings();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Test bildirimi gönderilemedi.';
      Alert.alert('Gönderilemedi', message);
    } finally {
      setIsPartnerActionLoading(false);
    }
  };

  const loadProfile = () => {
    const row = db.getFirstSync<{
      gender: Gender;
      age: number;
      height_cm: number;
      weight_kg: number;
      activity_level: ActivityLevel;
      goal_mode: GoalMode;
    }>('SELECT * FROM user_profile WHERE id = 1');

    if (row) {
      setGender(row.gender);
      setAge(String(row.age));
      setHeight(String(row.height_cm));
      setWeight(String(row.weight_kg));
      setActivityLevel(row.activity_level);
      setGoalMode(row.goal_mode);
    }
  };

  // 👤 Profil verilerini DB'ye kaydet
  const saveProfile = () => {
    if (isSavingProfile) {
      return;
    }

    // ✅ Yaş validasyon
    const parsedAge = Number(age);
    const parsedHeight = Number(height);
    const parsedWeight = Number(weight);

    if (!Number.isFinite(parsedAge) || parsedAge <= 0) {
      Alert.alert('Uyarı', 'Geçerli bir yaş gir.');
      return;
    }

    // ✅ Boy validasyon
    if (!Number.isFinite(parsedHeight) || parsedHeight <= 0) {
      Alert.alert('Uyarı', 'Geçerli bir boy gir.');
      return;
    }

    // ✅ Kilo validasyon
    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0) {
      Alert.alert('Uyarı', 'Geçerli bir kilo gir.');
      return;
    }

    // 💾 user_profile tablosuna ekle/güncelle
    try {
      setIsSavingProfile(true);
      updateUserProfile({
        gender,
        age: parsedAge,
        height_cm: parsedHeight,
        weight_kg: parsedWeight,
        activity_level: activityLevel,
        goal_mode: goalMode,
      });
    } catch {
      Alert.alert('Kaydedilemedi', 'Profil bilgileri kaydedilirken bir sorun oluştu. Lütfen tekrar dene.');
      return;
    } finally {
      setIsSavingProfile(false);
    }

    Alert.alert('Kaydedildi', 'Profil bilgileri kaydedildi.');
  };

  // ⏰ Gün başlama saatini ayarla
  // Note: setDayStartHour() artık sadece app_settings tablosunu update ediyor
  // Eski öğünleri yeniden hesaplamıyor (geçmiş veri korunur)
  const saveDayStartSetting = () => {
    if (isSavingDayStart) {
      return;
    }

    try {
      setIsSavingDayStart(true);
      setDayStartHour(dayStartHour);
      Alert.alert(
        'Kaydedildi',
        `Gün başlangıcı ${String(dayStartHour).padStart(2, '0')}:00 olarak ayarlandı.`
      );
    } catch {
      Alert.alert('Kaydedilemedi', 'Gün ayarı kaydedilirken bir sorun oluştu. Lütfen tekrar dene.');
    } finally {
      setIsSavingDayStart(false);
    }
  };

  return (
    <Screen>
      <SectionCard title="Görünüm">
        <Text style={common.label}>Tema</Text>
        <View style={common.row}>
          <OptionButton label="Açık" active={mode === 'light'} onPress={() => setMode('light')} />
          <OptionButton label="Koyu" active={mode === 'dark'} onPress={() => setMode('dark')} />
        </View>
      </SectionCard>

      <SectionCard
        title="Gün Ayarı"
        subtitle="Gece geç yiyorsan yeni günün ne zaman başlayacağını buradan seç."
      >
        <Text style={common.label}>Gün başlangıcı</Text>
        <View style={common.wrapRow}>
          {DAY_START_OPTIONS.map((hour) => (
            <ChoiceChip
              key={hour}
              label={`${String(hour).padStart(2, '0')}:00`}
              active={dayStartHour === hour}
              onPress={() => setDayStartHourState(hour)}
            />
          ))}
        </View>

        <View style={common.buttonWrap}>
          <AppButton
            title={isSavingDayStart ? 'Kaydediliyor...' : 'Gün ayarını kaydet'}
            onPress={saveDayStartSetting}
            disabled={isSavingDayStart}
          />
        </View>
      </SectionCard>

      <SectionCard title="Partner Bildirim Ayarları">
        <Text style={common.label}>Ben kimim?</Text>
        <View style={common.row}>
          {(['sefo', 'elo'] as PartnerProfileId[]).map((profileId) => (
            <OptionButton
              key={profileId}
              label={getPartnerProfile(profileId).displayName}
              active={partnerProfileId === profileId}
              onPress={() => selectPartnerProfile(profileId)}
            />
          ))}
        </View>

        <Text style={common.helperText}>Token kayıt durumu: {tokenStatus}</Text>
        <Text style={common.helperText}>Partner token durumu: {partnerTokenStatus}</Text>

        <View style={common.buttonWrap}>
          <AppButton
            title={isPartnerActionLoading ? 'İşleniyor...' : 'Bildirim izni iste'}
            onPress={refreshPushToken}
            disabled={isPartnerActionLoading}
          />
        </View>

        <View style={common.buttonWrap}>
          <AppButton
            title="Push token yenile"
            onPress={refreshPushToken}
            variant="secondary"
            disabled={isPartnerActionLoading}
          />
        </View>

        <View style={common.buttonWrap}>
          <AppButton
            title="Test bildirimi gönder"
            onPress={sendTestPartnerNotification}
            variant="accent"
            disabled={isPartnerActionLoading}
          />
        </View>

        <View style={common.buttonWrap}>
          <AppButton
            title="Partner Bildirimleri"
            onPress={() => router.push('/partner-notifications')}
            variant="secondary"
          />
        </View>
      </SectionCard>

      <SectionCard title="Vücut Bilgileri">
        <Text style={{ color: colors.textSoft, marginBottom: 12 }}>
          Profil değişiklikleri yalnızca aktif fitness day ve sonrasını etkiler.
        </Text>
        <Text style={common.label}>Cinsiyet</Text>
        <View style={common.row}>
          {(['male', 'female'] as Gender[]).map((item) => (
            <OptionButton
              key={item}
              label={GENDER_LABELS[item]}
              active={gender === item}
              onPress={() => setGender(item)}
            />
          ))}
        </View>

        <Text style={common.label}>Kilo</Text>
        <TextInput
          value={weight}
          onChangeText={setWeight}
          keyboardType="numeric"
          style={common.input}
          placeholder="80"
          placeholderTextColor={colors.textSoft}
        />

        <Text style={common.label}>Boy</Text>
        <TextInput
          value={height}
          onChangeText={setHeight}
          keyboardType="numeric"
          style={common.input}
          placeholder="180"
          placeholderTextColor={colors.textSoft}
        />

        <Text style={common.label}>Yaş</Text>
        <TextInput
          value={age}
          onChangeText={setAge}
          keyboardType="numeric"
          style={common.input}
          placeholder="25"
          placeholderTextColor={colors.textSoft}
        />

        <Text style={common.label}>Aktivite</Text>
        <View style={common.wrapRow}>
          {ACTIVITY_OPTIONS.map((item) => (
            <ChoiceChip
              key={item}
              label={ACTIVITY_LABELS[item]}
              active={activityLevel === item}
              onPress={() => setActivityLevel(item)}
            />
          ))}
        </View>

        <Text style={common.label}>Hedef</Text>
        <View style={common.wrapRow}>
          {GOAL_OPTIONS.map((item) => (
            <ChoiceChip
              key={item}
              label={GOAL_LABELS[item]}
              active={goalMode === item}
              onPress={() => setGoalMode(item)}
            />
          ))}
        </View>

        <View style={common.buttonWrap}>
          <AppButton
            title={isSavingProfile ? 'Kaydediliyor...' : 'Profili kaydet'}
            onPress={saveProfile}
            disabled={isSavingProfile}
          />
        </View>
      </SectionCard>

      <SectionCard title="AI Ayarları">
        <Text style={common.label}>Gemini API Key</Text>
        <TextInput
          value={apiKey}
          onChangeText={setApiKey}
          placeholder="AIza..."
          placeholderTextColor={colors.textSoft}
          style={common.input}
          autoCapitalize="none"
          autoCorrect={false}
        />

        <View style={common.buttonWrap}>
          <AppButton title="API key kaydet" onPress={saveApiKey} />
        </View>
      </SectionCard>
    </Screen>
  );
}
