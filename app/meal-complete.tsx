import { useLocalSearchParams, useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import ChoiceChip from '../src/components/ChoiceChip';
import Screen from '../src/components/Screen';
import SectionCard from '../src/components/SectionCard';
import { getGeminiMealSuggestions, MealSuggestion, PriorityMode } from '../src/services/geminiMealCompletion';
import { STORAGE_KEYS } from '../src/storage/keys';
import { useAppTheme } from '../src/theme/AppThemeProvider';

export default function MealCompleteScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    calories?: string;
    protein?: string;
    carbs?: string;
    fat?: string;
  }>();

  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const remainingCalories = Number(params.calories ?? 0);
  const remainingProtein = Number(params.protein ?? 0);
  const remainingCarbs = Number(params.carbs ?? 0);
  const remainingFat = Number(params.fat ?? 0);

  const [priority, setPriority] = useState<PriorityMode>('protein');
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState('');
  const [suggestions, setSuggestions] = useState<MealSuggestion[]>([]);
  const [errorText, setErrorText] = useState('');
  const [fromCache, setFromCache] = useState(false);

  const onGenerate = async () => {
    try {
      setLoading(true);
      setErrorText('');
      setSummary('');
      setSuggestions([]);
      setFromCache(false);

      const apiKey = await SecureStore.getItemAsync(STORAGE_KEYS.geminiApiKey);

      if (!apiKey?.trim()) {
        Alert.alert('API key yok', 'Profil ekranından Gemini API key kaydetmen lazım.');
        return;
      }

      const result = await getGeminiMealSuggestions({
        apiKey: apiKey.trim(),
        calories: remainingCalories,
        protein: remainingProtein,
        carbs: remainingCarbs,
        fat: remainingFat,
        priority,
      });

      setSummary(result.summary);
      setSuggestions(result.suggestions);
      setFromCache(Boolean(result.fromCache));
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Öneriler alınırken bir hata oluştu.';
      setErrorText(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen disableBottomSpacing>
      <View style={styles.heroCard}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>← Geri</Text>
        </Pressable>

        <Text style={styles.eyebrow}>ÖĞÜN TAMAMLAMA</Text>
        <Text style={styles.title}>Kalan hedefi kapat</Text>
        <Text style={styles.subtitle}>
          Her kart, açığını tek başına kapatmaya yaklaşan ayrı bir alternatif üretir.
        </Text>
      </View>

      <SectionCard title="Kalan Makrolar">
        <View style={styles.summaryGrid}>
          <MacroStatBox label="Kalori" value={remainingCalories} unit="kcal" styles={styles} />
          <MacroStatBox label="Protein" value={remainingProtein} unit="g" styles={styles} />
          <MacroStatBox label="Karb" value={remainingCarbs} unit="g" styles={styles} />
          <MacroStatBox label="Yağ" value={remainingFat} unit="g" styles={styles} />
        </View>
      </SectionCard>

      <SectionCard title="Öncelik">
        <View style={styles.chipsRow}>
          <ChoiceChip
            label="Dengeli"
            active={priority === 'balanced'}
            onPress={() => setPriority('balanced')}
          />
          <ChoiceChip
            label="Protein Öncelikli"
            active={priority === 'protein'}
            onPress={() => setPriority('protein')}
          />
          <ChoiceChip
            label="Kalori Öncelikli"
            active={priority === 'calorie'}
            onPress={() => setPriority('calorie')}
          />
        </View>

        <Pressable
          style={[styles.generateButton, loading && styles.generateButtonDisabled]}
          onPress={onGenerate}
          disabled={loading}
        >
          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={colors.chipActiveText} />
              <Text style={styles.generateButtonText}>Gemini düşünüyor...</Text>
            </View>
          ) : (
            <Text style={styles.generateButtonText}>Öneri Oluştur</Text>
          )}
        </Pressable>
      </SectionCard>

      {summary ? (
        <SectionCard title="Özet">
          <View style={styles.summaryHeaderRow}>
            {fromCache ? (
              <View style={styles.cacheBadge}>
                <Text style={styles.cacheBadgeText}>Kayıtlı</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.summaryText}>{summary}</Text>
        </SectionCard>
      ) : null}

      {errorText ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>{errorText}</Text>
        </View>
      ) : null}

      <View style={styles.resultsWrap}>
        {suggestions.map((item, index) => (
          <View key={`${item.title}-${index}`} style={styles.resultCard}>
            <Text style={styles.resultTitle}>{item.title}</Text>

            {item.portion_text ? <Text style={styles.portionText}>{item.portion_text}</Text> : null}

            <Text style={styles.resultDesc}>{item.description}</Text>

            <View style={styles.resultMacros}>
              <MacroPill label="Kalori" value={item.total_calories} unit="kcal" styles={styles} />
              <MacroPill label="Protein" value={item.total_protein} unit="g" styles={styles} />
              <MacroPill label="Karb" value={item.total_carbs} unit="g" styles={styles} />
              <MacroPill label="Yağ" value={item.total_fat} unit="g" styles={styles} />
            </View>

            <View style={styles.tagsWrap}>
              {item.tags.map((tag, tagIndex) => (
                <View key={`${tag}-${tagIndex}`} style={styles.tag}>
                  <Text style={styles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
          </View>
        ))}
      </View>
    </Screen>
  );
}

function MacroStatBox({
  label,
  value,
  unit,
  styles,
}: {
  label: string;
  value: number;
  unit: string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.statBox}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>
        {Math.round(value)} <Text style={styles.statUnit}>{unit}</Text>
      </Text>
    </View>
  );
}

function MacroPill({
  label,
  value,
  unit,
  styles,
}: {
  label: string;
  value: number;
  unit: string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.macroPill}>
      <Text style={styles.macroPillLabel}>{label}</Text>
      <Text style={styles.macroPillValue}>
        {Math.round(value)}
        <Text style={styles.macroPillUnit}> {unit}</Text>
      </Text>
    </View>
  );
}

function createStyles(colors: ReturnType<typeof useAppTheme>['colors']) {
  return StyleSheet.create({
    heroCard: {
      backgroundColor: colors.card,
      borderRadius: 24,
      padding: 18,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      gap: 8,
    },
    backButton: {
      alignSelf: 'flex-start',
      paddingVertical: 6,
      paddingRight: 8,
    },
    backButtonText: {
      color: colors.textMuted,
      fontSize: 14,
      fontWeight: '800',
    },
    eyebrow: {
      color: colors.tabActive,
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 1,
    },
    title: {
      color: colors.text,
      fontSize: 28,
      fontWeight: '900',
    },
    subtitle: {
      color: colors.textMuted,
      fontSize: 14,
      lineHeight: 20,
    },
    summaryGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
    },
    statBox: {
      width: '48%',
      backgroundColor: colors.background,
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      gap: 4,
    },
    statLabel: {
      color: colors.textMuted,
      fontSize: 13,
      fontWeight: '700',
    },
    statValue: {
      color: colors.text,
      fontSize: 20,
      fontWeight: '900',
    },
    statUnit: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
    },
    chipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    generateButton: {
      backgroundColor: colors.chipActiveBg,
      borderRadius: 16,
      paddingVertical: 15,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 4,
    },
    generateButtonDisabled: {
      opacity: 0.8,
    },
    generateButtonText: {
      color: colors.chipActiveText,
      fontSize: 15,
      fontWeight: '900',
    },
    loadingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    summaryHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'center',
      gap: 10,
    },
    cacheBadge: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    cacheBadgeText: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '800',
    },
    summaryText: {
      color: colors.textMuted,
      fontSize: 14,
      lineHeight: 20,
    },
    errorCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.danger,
    },
    errorText: {
      color: colors.danger,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: '700',
    },
    resultsWrap: {
      gap: 12,
      paddingBottom: 24,
    },
    resultCard: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      gap: 12,
    },
    resultTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '900',
    },
    portionText: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '800',
      lineHeight: 20,
    },
    resultDesc: {
      color: colors.textMuted,
      fontSize: 14,
      lineHeight: 20,
    },
    resultMacros: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    macroPill: {
      minWidth: 75,
      backgroundColor: colors.background,
      borderRadius: 14,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      gap: 2,
    },
    macroPillLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '700',
    },
    macroPillValue: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '900',
    },
    macroPillUnit: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '700',
    },
    tagsWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    tag: {
      backgroundColor: colors.inputBg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      borderRadius: 999,
      paddingHorizontal: 10,
      paddingVertical: 7,
    },
    tagText: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '700',
    },
  });
}
