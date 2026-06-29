import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import AppButton from '../../src/components/AppButton';
import SafeMealImage from '../../src/components/SafeMealImage';
import Screen from '../../src/components/Screen';
import SectionCard from '../../src/components/SectionCard';
import StatBox from '../../src/components/StatBox';
import {
  createMealEntry,
  createSavedMealTemplate,
  db,
  deleteSavedMealTemplate,
  getDayStartHour,
  getFitnessDay,
  getTodayFitnessDay,
  initDatabase,
  isActiveFitnessDay,
  listRecentMeals,
  listSavedMeals,
  subscribeDataRefresh,
  triggerDataRefresh,
} from '../../src/db';
import { analyzeMealWithGemini } from '../../src/services/ai';
import {
  calculateRemainingTargets,
  calculateTargets,
  MacroLikeRow,
  sumMacros,
} from '../../src/services/calculator';
import { STORAGE_KEYS } from '../../src/storage/keys';
import { useAppTheme } from '../../src/theme/AppThemeProvider';
import { createAddMealStyles } from '../../src/theme/addMealStyles';
import { createCommonStyles } from '../../src/theme/commonStyles';
import { ActivityLevel, Gender, GoalMode, UserProfile } from '../../src/types/profile';
type SavedMeal = {
  id: number;
  meal_name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  note: string;
  photo_uri: string;
  created_at: string;
};
type MealInfo = {
  meal_name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  created_at: string;
};

type DraftMode = 'new' | 'reuse';

// ğŸ”¢ SayÄ±yÄ± iki haneye doldur (Ã¶rn: 5 -> "05")
function pad2(value: number) {
  return String(value).padStart(2, '0');
}

// â° Åu anki zaman deÄŸerini HH:MM formatÄ±nda getir
function getCurrentTimeValue() {
  const now = new Date();
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

// âœ… Saat formatÄ±nÄ± kontrol et (HH:MM)
function isValidTimeValue(value: string) {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(value.trim());
}

// ğŸ“… BugÃ¼nÃ¼n tarihini YYYY-MM-DD formatÄ±nda getir
function getActiveMealDateKey() {
  return getTodayFitnessDay();
}

// ğŸ“… DÃ¼nÃ¼n tarihini YYYY-MM-DD formatÄ±nda getir
// âœ… Tarih seÃ§imini valide et - sadece bugÃ¼n ve dÃ¼n seÃ§ilebilir
function isValidActiveMealDate(dateKey: string): boolean {
  return dateKey === getTodayFitnessDay();
}

// ğŸ• Tarih ve saat bilgisini birleÅŸtirip Date nesnesi oluÅŸtur
function buildMealDateTime(dateKey: string, timeValue: string) {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeValue.trim());

  if (!dateMatch || !timeMatch) {
    return new Date();
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]) - 1;
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  return new Date(year, month, day, hour, minute, 0, 0);
}

export default function AddMealScreen() {
  const router = useRouter();
  // ğŸ“œ ScrollView referansÄ± (form bÃ¶lÃ¼mÃ¼ne oto-scroll iÃ§in)
  const scrollViewRef = useRef<ScrollView>(null);
  const [mealFormY, setMealFormY] = useState(0);
  
  // ğŸ¨ Tema renglerini al
  const { colors } = useAppTheme();
  
  // ğŸ“¦ Stil paketlerini merkezi dosyalardan Ã§ek
  const common = useMemo(() => createCommonStyles(colors), [colors]);
  const styles = useMemo(() => createAddMealStyles(colors), [colors]);

  // ğŸ¤– AI Gemini API anahtarÄ± ve analiz durumu
  const [apiKey, setApiKey] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [aiExplanation, setAiExplanation] = useState('');
  const [aiConfidence, setAiConfidence] = useState<number | null>(null);

  // ğŸ½ï¸ Ã–ÄŸÃ¼n bilgisi (form alanlarÄ±)
  const [mealName, setMealName] = useState('');
  const [mealCalories, setMealCalories] = useState('');
  const [mealProtein, setMealProtein] = useState('');
  const [mealCarbs, setMealCarbs] = useState('');
  const [mealFat, setMealFat] = useState('');

  // ğŸ“ Ã–ÄŸÃ¼n notu ve fotoÄŸrafÄ±
  const [note, setNote] = useState('');
  const [analysisImageUri, setAnalysisImageUri] = useState<string | null>(null);
  const [analysisImageBase64, setAnalysisImageBase64] = useState<string | null>(null);
  const [analysisImageMimeType, setAnalysisImageMimeType] = useState('image/jpeg');
  const [draftMode, setDraftMode] = useState<DraftMode>('new');
  const [hasSuccessfulAnalysis, setHasSuccessfulAnalysis] = useState(false);

  // ğŸ“… Ã–ÄŸÃ¼n tarihi ve saati
  const [mealDate, setMealDate] = useState(getActiveMealDateKey());
  const [mealTime, setMealTime] = useState(getCurrentTimeValue());

  // ğŸ“… Tarih seÃ§ici modal
  const [showDatePicker, setShowDatePicker] = useState(false);

  // ğŸ‘¤ KullanÄ±cÄ± profili (calorie target hesabÄ± iÃ§in)
  const [profile, setProfile] = useState<UserProfile>({
    gender: 'male',
    age: 25,
    height_cm: 178,
    weight_kg: 90,
    activity_level: 'medium',
    goal_mode: 'maintain',
  });

  // ğŸ½ï¸ BugÃ¼nÃ¼n Ã¶ÄŸÃ¼nleri listesi
  const [todayMeals, setTodayMeals] = useState<MacroLikeRow[]>([]);

  // ğŸ’¾ KaydedilmiÅŸ Ã¶ÄŸÃ¼n ÅŸablonlarÄ± ve son eklenen Ã¶ÄŸÃ¼nler
  const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);
  const [recentMeals, setRecentMeals] = useState<MealInfo[]>([]);
  
  // âœ… Ã–ÄŸÃ¼n kaydetme seÃ§eneÄŸi ve geniÅŸletilmiÅŸ bÃ¶lÃ¼mler
  const [saveWithMeal, setSaveWithMeal] = useState(false);
  const [savedMealsExpanded, setSavedMealsExpanded] = useState(false);
  const [todayMealsExpanded, setTodayMealsExpanded] = useState(false);

  // ğŸ”„ Component mount olunca verileri yÃ¼kle
  useEffect(() => {
    initDatabase();
    loadApiKey();
    loadProfile();
    loadTodayMeals();
    loadSavedMeals();
    loadRecentMeals();
    
    return subscribeDataRefresh(() => {
      loadProfile();
      loadTodayMeals();
      loadSavedMeals();
      loadRecentMeals();
      setMealDate(getActiveMealDateKey());
      setMealTime(getCurrentTimeValue());
    });
  }, []);

  // ğŸ”„ Tab odaklandÄ±ÄŸÄ±nda verileri tazeĞ»Ğµ
  useFocusEffect(
    useCallback(() => {
    setMealDate(getActiveMealDateKey());
      setMealTime(getCurrentTimeValue());
      loadTodayMeals();
      loadSavedMeals();
      loadRecentMeals();
    }, [])
  );

  // ğŸ“œ Form bÃ¶lÃ¼mÃ¼ne otomatik kaydÄ±r
  const scrollToForm = (top?: number) => {
    setTimeout(() => {
      scrollViewRef.current?.scrollTo({
        y: Math.max(0, (top ?? mealFormY) - 12),
        animated: true,
      });
    }, 100);
  };

  // ğŸ”‘ Gemini API anahtarÄ±nÄ± gÃ¼venli depodan yÃ¼kle
  const loadApiKey = async () => {
    const savedKey = await SecureStore.getItemAsync(STORAGE_KEYS.geminiApiKey);
    if (savedKey) setApiKey(savedKey);
  };

  // ğŸ‘¤ KullanÄ±cÄ± profili bilgilerini DB'den yÃ¼kle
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
      setProfile({
        gender: row.gender,
        age: Number(row.age ?? 25),
        height_cm: Number(row.height_cm ?? 178),
        weight_kg: Number(row.weight_kg ?? 90),
        activity_level: row.activity_level,
        goal_mode: row.goal_mode,
      });
    }
  };

  // ğŸ½ï¸ BugÃ¼nÃ¼n tÃ¼m Ã¶ÄŸÃ¼nlerini DB'den yÃ¼kle
  const loadTodayMeals = () => {
    const todayFitnessDay = getTodayFitnessDay();

    const rows = db.getAllSync<MacroLikeRow>(
      `SELECT calories, protein, carbs, fat
       FROM meal_entries
       WHERE fitness_day = ?`,
      [todayFitnessDay]
    );

    setTodayMeals(rows ?? []);
  };

  // ğŸ’¾ KaydedilmiÅŸ Ã¶ÄŸÃ¼n ÅŸablonlarÄ±nÄ± yÃ¼kle
  const loadSavedMeals = () => {
    setSavedMeals(listSavedMeals() ?? []);
  };

  // ğŸ• Son eklenen 5 Ã¶ÄŸÃ¼nÃ¼ yÃ¼kle (grup halinde)
  const loadRecentMeals = () => {
    setRecentMeals(listRecentMeals() ?? []);
  };

  // ğŸ¯ Hedef makro deÄŸerlerini profile bazÄ±nda hesapla
  const targets = useMemo(() => calculateTargets(profile), [profile]);
  
  // âˆ‘ BugÃ¼nÃ¼n Ã¶ÄŸÃ¼nlerinin toplam makrolarÄ±
  const totals = useMemo(() => sumMacros(todayMeals), [todayMeals]);
  
  // ğŸ“Š Kalan hedef makro deÄŸerleri (hedef - alÄ±nan)
  const remaining = useMemo(() => calculateRemainingTargets(targets, totals), [targets, totals]);

  // ğŸ“¸ FotoÄŸraf seÃ§im seÃ§eneklerini gÃ¶ster
  const openImageChoice = () => {
    Alert.alert('Analiz için foto seç', 'Nasıl eklemek istiyorsun?', [
      { text: 'Kamera', onPress: openCamera },
      { text: 'Galeri', onPress: openGallery },
      { text: 'İptal', style: 'cancel' },
    ]);
  };

  // ğŸ“· Kameradan fotoÄŸraf Ã§ek
  const openCamera = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();

    if (!permission.granted) {
      Alert.alert('İzin Gerekli', 'Kamera izni vermen gerekiyor.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled) {
      const asset = result.assets[0];
      setDraftMode('new');
      setAnalysisImageUri(asset.uri);
      setAnalysisImageBase64(asset.base64 ?? null);
      setAnalysisImageMimeType(asset.mimeType ?? 'image/jpeg');
      setHasSuccessfulAnalysis(false);

      // Ã–ÄŸÃ¼n alanlarÄ±nÄ± temizle (yeniden analiz iÃ§in hazÄ±rla)
      setMealName('');
      setMealCalories('');
      setMealProtein('');
      setMealCarbs('');
      setMealFat('');
      setAiExplanation('');
      setAiConfidence(null);
    }
  };

  // ğŸ–¼ï¸ Galeriden fotoÄŸraf seÃ§
  const openGallery = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!permission.granted) {
      Alert.alert('İzin Gerekli', 'Galeri izni vermen gerekiyor.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled) {
      const asset = result.assets[0];
      setDraftMode('new');
      setAnalysisImageUri(asset.uri);
      setAnalysisImageBase64(asset.base64 ?? null);
      setAnalysisImageMimeType(asset.mimeType ?? 'image/jpeg');
      setHasSuccessfulAnalysis(false);

      // Ã–ÄŸÃ¼n alanlarÄ±nÄ± temizle (yeniden analiz iÃ§in hazÄ±rla)
      setMealName('');
      setMealCalories('');
      setMealProtein('');
      setMealCarbs('');
      setMealFat('');
      setAiExplanation('');
      setAiConfidence(null);
    }
  };

  // ğŸ”„ Form alanlarÄ±nÄ± temizle
  const resetFlow = () => {
    setDraftMode('new');
    setMealName('');
    setMealCalories('');
    setMealProtein('');
    setMealCarbs('');
    setMealFat('');
    setNote('');
    setAnalysisImageUri(null);
    setAnalysisImageBase64(null);
    setAnalysisImageMimeType('image/jpeg');
    setAiExplanation('');
    setAiConfidence(null);
    setHasSuccessfulAnalysis(false);
    setMealDate(getActiveMealDateKey());
    setMealTime(getCurrentTimeValue());
    setSaveWithMeal(false);
    setTodayMealsExpanded(false);
  };

  // ğŸ¤– Gemini AI ile fotoÄŸrafÄ± analiz et ve makro tahmini yap
  const analyzeMeal = async () => {
    try {
      if (!apiKey.trim()) {
        Alert.alert('Uyarı', 'Önce profilden Gemini API key kaydet.');
        return;
      }

      if (!analysisImageBase64) {
        Alert.alert('Uyarı', 'Önce analiz için foto seç.');
        return;
      }

      setIsAnalyzing(true);

      const result = await analyzeMealWithGemini({
        apiKey: apiKey.trim(),
        imageBase64: analysisImageBase64,
        mimeType: analysisImageMimeType,
        note: note.trim(),
      });

      // AI sonuÃ§larÄ±nÄ± form alanlarÄ±na yerleÅŸtir
      setMealName(result.meal_name || '');
      setMealCalories(String(Math.round(result.calories || 0)));
      setMealProtein(String(Math.round(result.protein || 0)));
      setMealCarbs(String(Math.round(result.carbs || 0)));
      setMealFat(String(Math.round(result.fat || 0)));
      setAiExplanation(result.explanation || '');
      setAiConfidence(result.confidence ?? null);
      setHasSuccessfulAnalysis(true);

      Alert.alert('Tamam', 'AI tahmini hazır.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Bilinmeyen hata oluştu.';
      Alert.alert('AI Hatası', message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // ğŸ’¾ KaydedilmiÅŸ ÅŸablondan Ã¶ÄŸÃ¼n yÃ¼kle
  const loadSavedMeal = (savedMeal: SavedMeal) => {
    setDraftMode('reuse');
    setMealName(savedMeal.meal_name);
    setMealCalories(String(Math.round(savedMeal.calories)));
    setMealProtein(String(Math.round(savedMeal.protein)));
    setMealCarbs(String(Math.round(savedMeal.carbs)));
    setMealFat(String(Math.round(savedMeal.fat)));
    setNote(savedMeal.note);
    setAnalysisImageUri(null);
    setAnalysisImageBase64(null);
    setAnalysisImageMimeType('image/jpeg');
    setAiExplanation('');
    setAiConfidence(null);
    setHasSuccessfulAnalysis(false);
    setSaveWithMeal(false);
    setMealDate(getActiveMealDateKey());
    setMealTime(getCurrentTimeValue());
  };

  // ğŸ—‘ï¸ KaydedilmiÅŸ ÅŸablonu sil
  const deleteSavedMeal = (mealId: number) => {
    Alert.alert('Onayla', 'Şablonu silmek istediğine eminmisin?', [
      { text: 'İptal', style: 'cancel' },
      {
        text: 'Sil',
        onPress: () => {
          deleteSavedMealTemplate(mealId);
          Alert.alert('Silindi', 'Şablon silindi.');
        },
        style: 'destructive',
      },
    ]);
  };

  // ğŸ’¾ Ã–ÄŸÃ¼nÃ¼ veritabanÄ±na kaydet
  const saveMeal = () => {
    if (isSaving) {
      return;
    }

    // âœ… Ã–ÄŸÃ¼n adÄ± validasyon
    if (!mealName.trim()) {
      Alert.alert('Uyarı', 'Öğün adı gir.');
      return;
    }

    // ğŸ“Š Makro deÄŸerlerini sayÄ±ya dÃ¶nÃ¼ÅŸtÃ¼r
    if (draftMode === 'new' && !hasAnalysisImage) {
      Alert.alert('Uyarı', 'Yeni öğün için foto gerekli.');
      return;
    }

    if (draftMode === 'new' && !hasSuccessfulAnalysis) {
      Alert.alert('Uyarı', 'Yeni öğün kaydetmeden önce AI analizini tamamla.');
      return;
    }

    const calories = Number(mealCalories || 0);
    const protein = Number(mealProtein || 0);
    const carbs = Number(mealCarbs || 0);
    const fat = Number(mealFat || 0);

    // âœ… Kalori pozitif validasyon
    if (calories <= 0) {
      Alert.alert('Uyarı', 'Kalori 0’dan büyük olmalı.');
      return;
    }

    // âœ… Tarih formatÄ± validasyon (YYYY-MM-DD)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(mealDate.trim())) {
      Alert.alert('Uyarı', 'Tarih formatı YYYY-MM-DD olmalı.');
      return;
    }

    if (!isValidActiveMealDate(mealDate.trim())) {
      Alert.alert('Uyarı', 'Sadece bugün için öğün ekleyebilirsin.');
      return;
    }

    // âœ… Saat formatÄ± validasyon (HH:MM) - boÅŸ ise gÃ¼ncel saati kullan
    let timeToUse = mealTime;
    if (!mealTime.trim()) {
      timeToUse = getCurrentTimeValue();
    } else if (!isValidTimeValue(mealTime)) {
      Alert.alert('Uyarı', 'Saat formatı HH:MM olmalı (örn: 14:30).');
      return;
    }

    // ğŸ• Ã–ÄŸÃ¼nÃ¼n eaten_at timestamp'Ä±nÄ± ISO formatÄ±nda oluÅŸtur
    const eatenAtDate = buildMealDateTime(mealDate, timeToUse);
    const eatenAtIso = eatenAtDate.toISOString();
    
    // ğŸ“… Fitness gÃ¼n hesapla (day_start_hour'a gÃ¶re) 
    const fitnessDay = getFitnessDay(eatenAtDate, getDayStartHour());
    if (!isActiveFitnessDay(fitnessDay)) {
      Alert.alert('Uyarı', 'Sadece bugün için öğün ekleyebilirsin.');
      return;
    }
    try {
      setIsSaving(true);
      createMealEntry(
        {
          fitnessDay,
          note: note.trim(),
          photoUri: draftMode === 'new' ? analysisImageUri ?? '' : '',
          mealName: mealName.trim(),
          calories,
          protein,
          carbs,
          fat,
          eatenAtIso,
        },
        { notifyListeners: !saveWithMeal }
      );
    } catch {
      Alert.alert('Kaydedilemedi', 'Öğün kaydedilirken bir sorun oluştu. Lütfen tekrar dene.');
      return;
    } finally {
      setIsSaving(false);
    }

    // ğŸ’¾ EÄŸer "Åablon olarak kaydet" seÃ§ildiyse, saved_meals tablosuna da ekle
    if (saveWithMeal) {
      createSavedMealTemplate(
        {
          mealName: mealName.trim(),
          calories,
          protein,
          carbs,
          fat,
          note: note.trim(),
          photoUri: '',
        },
        { notifyListeners: false }
      );
      triggerDataRefresh();
    }

    // ğŸ”„ Form alanlarÄ±nÄ± temizle ve baÅŸarÄ± bildirimi gÃ¶ster
    resetFlow();
    loadTodayMeals();
    loadRecentMeals();
    Alert.alert('Kaydedildi', 'Öğün kaydedildi.');
  };

  // ğŸ“¸ FotoÄŸraf yÃ¼kleme durumu
  const hasAnalysisImage = !!analysisImageUri;
  
  // ğŸ“Š Analiz sonrasÄ± durum (en az bir makro deÄŸeri doldurulmuÅŸ)
  const hasAnalysis = !!mealName || !!mealCalories || !!mealProtein || !!mealCarbs || !!mealFat;
  const showAnalyzeSection = draftMode === 'reuse' || hasAnalysisImage;
  const showMealForm = draftMode === 'reuse' ? hasAnalysis : hasSuccessfulAnalysis;

  useEffect(() => {
    if (showMealForm) {
      scrollToForm();
    }
  }, [showMealForm, mealFormY]);

  return (
    <Screen ref={scrollViewRef}>
      <View style={styles.summaryRow}>
        <StatBox label="Kalan Kalori" value={String(Math.round(remaining.calories))} />
        <StatBox label="Kalan Protein" value={`${Math.round(remaining.protein)}g`} />
      </View>

      {savedMeals.length > 0 && (
        <View style={common.collapsibleCard}>
          <Pressable onPress={() => setSavedMealsExpanded(!savedMealsExpanded)} style={common.collapsibleHeader}>
            <Text style={common.collapsibleTitle}>Kaydedilen Öğünler</Text>
            <Ionicons
              name={savedMealsExpanded ? 'chevron-up-outline' : 'chevron-down-outline'}
              size={22}
              color={colors.text}
            />
          </Pressable>
          {savedMealsExpanded ? (
            <View style={common.collapsibleContent}>
              {savedMeals.map((savedMeal) => (
                <View key={savedMeal.id} style={styles.savedMealCardItem}>
                  <View>
                    <Text style={styles.savedMealCardTitle}>{savedMeal.meal_name}</Text>
                    <Text style={styles.savedMealCardMeta}>
                      {Math.round(savedMeal.calories)} kcal • {Math.round(savedMeal.protein)}g P • {Math.round(savedMeal.carbs)}g K • {Math.round(savedMeal.fat)}g Y
                    </Text>
                  </View>
                  <View style={common.row}>
                    <View style={common.flexOne}>
                      <AppButton 
                        title="Ekle"
                        onPress={() => {
                          loadSavedMeal(savedMeal);
                          scrollToForm();
                        }}
                        variant="accent"
                      />
                    </View>
                    <View style={common.flexOne}>
                      <AppButton 
                        title="Sil"
                        onPress={() => deleteSavedMeal(savedMeal.id)}
                        variant="danger"
                      />
                    </View>
                  </View>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      )}

      {recentMeals.length > 0 && (
        <View style={common.collapsibleCard}>
          <Pressable onPress={() => setTodayMealsExpanded(!todayMealsExpanded)} style={common.collapsibleHeader}>
            <Text style={common.collapsibleTitle}>Son Eklenen Yemekler</Text>
            <Ionicons
              name={todayMealsExpanded ? 'chevron-up-outline' : 'chevron-down-outline'}
              size={22}
              color={colors.text}
            />
          </Pressable>
          {todayMealsExpanded ? (
            <View style={common.collapsibleContent}>
              {recentMeals.map((meal, index) => (
                <View key={`${meal.meal_name}-${meal.created_at}-${index}`} style={styles.recentMealCardItem}>
                  <View>
                    <Text style={styles.recentMealCardTitle}>{meal.meal_name}</Text>
                    <Text style={styles.recentMealCardMeta}>
                      {Math.round(meal.calories ?? 0)} kcal • {Math.round(meal.protein ?? 0)}g P • {Math.round(meal.carbs ?? 0)}g K • {Math.round(meal.fat ?? 0)}g Y
                    </Text>
                  </View>
                  <AppButton 
                    title="Ekle"
                    onPress={() => {
                      setDraftMode('reuse');
                      setMealName(meal.meal_name);
                      setMealCalories(String(Math.round(meal.calories ?? 0)));
                      setMealProtein(String(Math.round(meal.protein ?? 0)));
                      setMealCarbs(String(Math.round(meal.carbs ?? 0)));
                      setMealFat(String(Math.round(meal.fat ?? 0)));
                      setNote('');
                      setAnalysisImageUri(null);
                      setAnalysisImageBase64(null);
                      setAnalysisImageMimeType('image/jpeg');
                      setAiExplanation('');
                      setAiConfidence(null);
                      setHasSuccessfulAnalysis(false);
                      setSaveWithMeal(false);
                      setMealDate(getActiveMealDateKey());
                      setMealTime(getCurrentTimeValue());
                      scrollToForm();
                    }}
                    variant="accent"
                  />
                </View>
              ))}
            </View>
          ) : null}
        </View>
      )}

      <SectionCard
        title="Analiz için foto seç"
        subtitle="İstersen foto seçip AI analizi al, istersen foto olmadan devam et."
      >
        {hasAnalysisImage ? (
          <>
            <SafeMealImage uri={analysisImageUri} style={styles.image} />

            <View style={common.buttonRow}>
              <View style={common.flexOne}>
                <AppButton title="Değiştir" onPress={openImageChoice} />
              </View>
              <View style={common.flexOne}>
                <AppButton
                  title="Kaldır"
                  onPress={() => {
                    setAnalysisImageUri(null);
                    setAnalysisImageBase64(null);
                    setAnalysisImageMimeType('image/jpeg');
                    setHasSuccessfulAnalysis(false);
                  }}
                  variant="secondary"
                />
              </View>
            </View>
          </>
        ) : (
          <View style={common.buttonWrap}>
            <AppButton title="Analiz için foto seç" onPress={openImageChoice} />
          </View>
        )}
      </SectionCard>

      {showAnalyzeSection ? (
        <SectionCard
          title="Not Ekle"
          subtitle="Örneğin: Porsiyon bilgisi, yağ durumu, içerik bilgisi gibi"
        >
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Porsiyon, yağ durumu veya içerik yaz"
            placeholderTextColor={colors.textSoft}
            style={[common.input, common.noteInput]}
            multiline
          />

          <View style={common.buttonWrap}>
            <AppButton
              title={isAnalyzing ? 'Analiz ediliyor...' : 'Analiz et'}
              onPress={analyzeMeal}
              disabled={isAnalyzing || !hasAnalysisImage}
            />
          </View>
        </SectionCard>
      ) : null}

      {hasAnalysisImage && (aiConfidence !== null || aiExplanation) ? (
        <SectionCard title="AI Yorumu">
          {aiConfidence !== null ? (
            <Text style={styles.cardText}>
              Güven: %{Math.round(Number(aiConfidence ?? 0) * 100)}
            </Text>
          ) : null}
          {aiExplanation ? <Text style={styles.cardText}>{aiExplanation}</Text> : null}
        </SectionCard>
      ) : null}

      {showMealForm ? (
        <View onLayout={(event) => setMealFormY(event.nativeEvent.layout.y)}>
        <SectionCard
          title="Öğün Formu"
          subtitle="AI doldurdu, istersen düzenle sonra kaydet."
        >
          <View style={styles.formStack}>
          <Text style={common.label}>Öğün adı</Text>
          <TextInput
            value={mealName}
            onChangeText={setMealName}
            placeholder="Örn: Tavuk pilav"
            placeholderTextColor={colors.textSoft}
            style={common.input}
          />

          <View style={styles.formRow}>
            <View style={common.fieldBlock}>
              <Text style={common.label}>Gün</Text>
              <View style={common.infoField}>
                <Text style={{ color: colors.text }}>
                  {mealDate}
                </Text>
              </View>
            </View>

            <View style={common.fieldBlock}>
              <Text style={common.label}>Saat</Text>
              <TextInput
                value={mealTime}
                onChangeText={setMealTime}
                placeholder="21:30"
                placeholderTextColor={colors.textSoft}
                style={common.input}
              />
            </View>
          </View>


          <View style={styles.formRow}>
            <View style={common.fieldBlock}>
              <Text style={common.label}>Kalori</Text>
              <TextInput
            value={mealCalories}
            onChangeText={setMealCalories}
            placeholder="650"
            placeholderTextColor={colors.textSoft}
            keyboardType="numeric"
                style={common.input}
              />
            </View>
            <View style={common.fieldBlock}>
              <Text style={common.label}>Protein</Text>
              <TextInput
                value={mealProtein}
                onChangeText={setMealProtein}
                placeholder="35"
                placeholderTextColor={colors.textSoft}
                keyboardType="numeric"
                style={common.input}
              />
            </View>
          </View>

          <View style={styles.formRow}>
            <View style={common.fieldBlock}>
              <Text style={common.label}>Karbonhidrat</Text>
              <TextInput
                value={mealCarbs}
                onChangeText={setMealCarbs}
                placeholder="55"
                placeholderTextColor={colors.textSoft}
                keyboardType="numeric"
                style={common.input}
              />
            </View>
            <View style={common.fieldBlock}>
              <Text style={common.label}>Yağ</Text>
              <TextInput
                value={mealFat}
                onChangeText={setMealFat}
                placeholder="25"
                placeholderTextColor={colors.textSoft}
                keyboardType="numeric"
                style={common.input}
              />
            </View>
          </View>

          <View style={common.inlineOptionRow}>
            <Text style={common.label}>Şablona Kaydet</Text>
            <View style={styles.checkboxContainer}>
              <AppButton
                title={saveWithMeal ? '✓' : ''}
                onPress={() => setSaveWithMeal(!saveWithMeal)}
                variant="secondary"
              />
            </View>
          </View>

          <View style={styles.buttonRow}>
            <View style={common.flexOne}>
              <AppButton
                title={isSaving ? 'Kaydediliyor...' : 'Öğün Ekle'}
                onPress={saveMeal}
                variant="accent"
                disabled={isSaving}
              />
            </View>
            <View style={common.flexOne}>
              <AppButton title="İptal" onPress={resetFlow} variant="secondary" />
            </View>
          </View>
          </View>
        </SectionCard>
        </View>
      ) : null}

      {/* ğŸ“… Tarih seÃ§ici Modal */}
      <SectionCard
        title="Öğün geçmişi"
        subtitle="Geçmiş öğünlerini görüntüle ve aktif gün kayıtlarını düzenle."
      >
        <AppButton
          title="Öğün geçmişi"
          onPress={() => router.push('/(tabs)/meals')}
          variant="secondary"
        />
      </SectionCard>

      <Modal
        visible={showDatePicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDatePicker(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.5)',
            justifyContent: 'center',
            alignItems: 'center',
            padding: 20,
          }}
        >
          <View
            style={{
              backgroundColor: colors.background,
              borderRadius: 12,
              padding: 24,
              width: '100%',
              maxWidth: 400,
            }}
          >
            <Text style={[common.label, { marginBottom: 20 }]}>
              Tarih seÃ§in
            </Text>

            {/* ğŸ“… BugÃ¼n butonu */}
            <Pressable
              style={({ pressed }) => [
                {
                  backgroundColor: mealDate === getActiveMealDateKey() ? colors.success : colors.card,
                  padding: 16,
                  borderRadius: 8,
                  marginBottom: 12,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
              onPress={() => {
                setMealDate(getActiveMealDateKey());
                setShowDatePicker(false);
              }}
            >
              <Text
                style={{
                  color: mealDate === getActiveMealDateKey() ? colors.white : colors.text,
                  fontSize: 16,
                  fontWeight: '600',
                  textAlign: 'center',
                }}
              >
                Aktif gÃ¼n ({getActiveMealDateKey()})
              </Text>
            </Pressable>

            {/* ğŸ“… DÃ¼n butonu */}
            <Text style={{ color: colors.textSoft, marginBottom: 20 }}>
              GeÃ§miÅŸ fitness day kayÄ±tlarÄ± freeze olduÄŸu iÃ§in eski gÃ¼ne Ã¶ÄŸÃ¼n eklenemez.
            </Text>

            {/* âŒ Ä°ptal butonu */}
            <Pressable
              style={({ pressed }) => [
                {
                  backgroundColor: colors.card,
                  padding: 12,
                  borderRadius: 8,
                  opacity: pressed ? 0.8 : 1,
                  borderWidth: 1,
                  borderColor: colors.textSoft,
                },
              ]}
              onPress={() => setShowDatePicker(false)}
            >
              <Text
                style={{
                  color: colors.textSoft,
                  fontSize: 16,
                  fontWeight: '500',
                  textAlign: 'center',
                }}
              >
                Ä°ptal
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}
