import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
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
import {
  db,
  deleteMealEntry,
  getDayStartHour,
  getFitnessDay,
  getTodayFitnessDay,
  initDatabase,
  isActiveFitnessDay,
  subscribeDataRefresh,
  updateMealEntry,
} from '../../src/db';
import { sumMacros } from '../../src/services/calculator';
import { useAppTheme } from '../../src/theme/AppThemeProvider';
import { createCommonStyles } from '../../src/theme/commonStyles';
import { createMealsStyles } from '../../src/theme/mealsStyles';

type MealRow = {
  id: number;
  date: string;
  fitness_day: string;
  note: string | null;
  photo_uri: string | null;
  meal_name: string | null;
  calories?: number | null;
  protein?: number | null;
  carbs?: number | null;
  fat?: number | null;
  created_at: string | null;
  eaten_at: string | null;
};

type DayGroup = {
  date: string;
  meals: MealRow[];
  totals: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  };
};

// 📅 Günü "Bugün", "Dün" veya tam tarih formatında göster
function formatDayTitle(date: string) {
  const [year, month, day] = date.split('-').map(Number);
  const localDate = new Date(year, month - 1, day);

  const todayStr = getTodayFitnessDay();

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(yesterday.getDate()).padStart(2, '0')}`;

  const formatted = new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'long',
    weekday: 'long',
  }).format(localDate);

  if (date === todayStr) return `Bugün · ${formatted}`;
  if (date === yesterdayStr) return `Dün · ${formatted}`;
  return formatted;
}

// ⏰ ISO timestamp'tan saat formatını çıkar (HH:MM)
function formatMealTime(iso: string | null | undefined) {
  if (!iso) return '-';

  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';

  return date.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function isValidTimeValue(value: string) {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(value.trim());
}

function buildMealDateTime(dateKey: string, timeValue: string) {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeValue.trim());

  if (!dateMatch || !timeMatch) {
    return new Date(Number.NaN);
  }

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]) - 1;
  const day = Number(dateMatch[3]);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);

  return new Date(year, month, day, hour, minute, 0, 0);
}

function toDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`;
}

function isValidDateKey(value: string) {
  const trimmed = value.trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return false;
  }

  const [year, month, day] = trimmed.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  return (
    !Number.isNaN(date.getTime()) &&
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

function shiftDateKey(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return toDateKey(date);
}

function getWeekDateKeys(baseDateKey: string) {
  const [year, month, day] = baseDateKey.split('-').map(Number);
  const baseDate = new Date(year, month - 1, day);
  const currentDay = baseDate.getDay();
  const diffToMonday = currentDay === 0 ? 6 : currentDay - 1;
  const monday = new Date(baseDate);

  monday.setDate(baseDate.getDate() - diffToMonday);

  return new Set(
    Array.from({ length: 7 }, (_, index) => {
      const nextDate = new Date(monday);
      nextDate.setDate(monday.getDate() + index);
      return toDateKey(nextDate);
    })
  );
}

export default function MealsScreen() {
  // 🎨 Tema renglerini al
  const { colors } = useAppTheme();
  
  // 📦 Stil paketlerini merkezi dosyalardan çek
  const common = useMemo(() => createCommonStyles(colors), [colors]);
  const styles = useMemo(() => createMealsStyles(colors), [colors]);

  // 🍽️ Tüm öğünlerin listesi
  const [meals, setMeals] = useState<MealRow[]>([]);
  
  // 📋 Hangi günlerin açılı olduğu (tarihe göre)
  const [openDays, setOpenDays] = useState<Record<string, boolean>>({});
  
  // 📌 Hangi öğünlerin detaylarının açılı olduğu (öğün ID'sine göre)
  const [openMeals, setOpenMeals] = useState<Record<number, boolean>>({});
  const [deletingMealId, setDeletingMealId] = useState<number | null>(null);
  const [editingMeal, setEditingMeal] = useState<MealRow | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [editMealName, setEditMealName] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editPhotoUri, setEditPhotoUri] = useState('');
  const [editCalories, setEditCalories] = useState('');
  const [editProtein, setEditProtein] = useState('');
  const [editCarbs, setEditCarbs] = useState('');
  const [editFat, setEditFat] = useState('');
  const [editTime, setEditTime] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterDateInput, setFilterDateInput] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'today' | 'yesterday' | 'week' | 'custom'>(
    'week'
  );
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const activeFitnessDay = getTodayFitnessDay();
  const yesterdayFitnessDay = useMemo(() => shiftDateKey(activeFitnessDay, -1), [activeFitnessDay]);
  const currentWeekDateKeys = useMemo(() => getWeekDateKeys(activeFitnessDay), [activeFitnessDay]);

  // 🔄 Component mount olunca verileri yükle
  useEffect(() => {
    initDatabase();
    loadMeals();
    
    return subscribeDataRefresh(() => {
      loadMeals();
    });
  }, []);

  // 🔄 Tab odaklandığında verileri tazeле
  useFocusEffect(
    useCallback(() => {
      loadMeals();
    }, [])
  );

  // 🍽️ Tüm öğünleri DB'den yükle (fitness_day'e göre sıralı)
  const loadMeals = () => {
    const rows = db.getAllSync<MealRow>(
      `SELECT *
       FROM meal_entries
       ORDER BY fitness_day DESC, eaten_at DESC, id DESC`
    );

    const allMeals = rows ?? [];
    setMeals(allMeals);

    // Bugünü default olarak aç
    const today = getTodayFitnessDay();
    setOpenDays((prev) => ({
      ...prev,
      [today]: true,
    }));
  };

  // 🗑️ Öğünü sil ve günlük progress'i güncelle
  const deleteMeal = (id: number) => {
    if (deletingMealId === id) {
      return;
    }

    try {
      setDeletingMealId(id);
      deleteMealEntry(id);
    } catch {
      Alert.alert('Silinemedi', 'Öğün silinirken bir sorun oluştu. Lütfen tekrar dene.');
      return;
    } finally {
      setDeletingMealId(null);
    }

    // Veri listesini tazele
    loadMeals();
    Alert.alert('Silindi', 'Öğün silindi.');
  };

  // 📅 Öğünleri fitness_day'e göre grupla (performance için memoize)
  const openEditMeal = (meal: MealRow) => {
    setEditingMeal(meal);
    setEditMealName(meal.meal_name ?? '');
    setEditNote(meal.note ?? '');
    setEditPhotoUri(meal.photo_uri ?? '');
    setEditCalories(String(Number(meal.calories ?? 0) || 0));
    setEditProtein(String(Number(meal.protein ?? 0) || 0));
    setEditCarbs(String(Number(meal.carbs ?? 0) || 0));
    setEditFat(String(Number(meal.fat ?? 0) || 0));
    setEditTime(formatMealTime(meal.eaten_at));
  };

  const closeEditMeal = () => {
    if (isSavingEdit) {
      return;
    }

    setEditingMeal(null);
    setEditMealName('');
    setEditNote('');
    setEditPhotoUri('');
    setEditCalories('');
    setEditProtein('');
    setEditCarbs('');
    setEditFat('');
    setEditTime('');
  };

  const saveMealEdit = () => {
    if (!editingMeal || isSavingEdit) {
      return;
    }

    if (!editMealName.trim()) {
      Alert.alert('Uyarı', 'Öğün adı gir.');
      return;
    }

    const calories = Number(editCalories || 0);
    const protein = Number(editProtein || 0);
    const carbs = Number(editCarbs || 0);
    const fat = Number(editFat || 0);

    if (calories <= 0) {
      Alert.alert('Uyarı', 'Kalori 0’dan büyük olmalı.');
      return;
    }

    if (!isValidTimeValue(editTime)) {
      Alert.alert('Uyarı', 'Saat formatı HH:MM olmalı (örn: 14:30).');
      return;
    }

    const eatenAtDate = buildMealDateTime(editingMeal.fitness_day, editTime);
    if (Number.isNaN(eatenAtDate.getTime())) {
      Alert.alert('Uyarı', 'Saat bilgisi geçerli değil.');
      return;
    }

    const nextFitnessDay = getFitnessDay(eatenAtDate, getDayStartHour());
    if (nextFitnessDay !== editingMeal.fitness_day || !isActiveFitnessDay(nextFitnessDay)) {
      Alert.alert('Kaydedilemedi', 'Öğün saati aktif fitness day dışına taşınamaz.');
      return;
    }

    try {
      setIsSavingEdit(true);
      updateMealEntry({
        mealId: editingMeal.id,
        mealName: editMealName.trim(),
        note: editNote.trim(),
        photoUri: editPhotoUri.trim(),
        calories,
        protein,
        carbs,
        fat,
        eatenAtIso: eatenAtDate.toISOString(),
      });
      closeEditMeal();
      Alert.alert('Kaydedildi', 'Öğün güncellendi.');
    } catch (error) {
      const message =
        error instanceof Error && error.message === 'Meal time must stay within the active fitness day.'
          ? 'Öğün saati aktif fitness day dışına taşınamaz.'
          : 'Öğün güncellenirken bir sorun oluştu. Lütfen tekrar dene.';
      Alert.alert('Kaydedilemedi', message);
    } finally {
      setIsSavingEdit(false);
    }
  };

  const applyCustomDateFilter = () => {
    const normalizedInput = filterDateInput.trim();

    if (!normalizedInput) {
      setFilterDate('');
      setFilterMode('all');
      return;
    }

    if (!isValidDateKey(normalizedInput)) {
      Alert.alert('Geçersiz tarih', 'Tarih formatı YYYY-MM-DD olmalı.');
      return;
    }

    setFilterDate(normalizedInput);
    setFilterDateInput(normalizedInput);
    setFilterMode('custom');
    setOpenDays((prev) => ({
      ...prev,
      [normalizedInput]: true,
    }));
  };

  const applyQuickFilter = (mode: 'all' | 'today' | 'yesterday' | 'week') => {
    setFilterMode(mode);

    if (mode === 'all') {
      setFilterDate('');
      setFilterDateInput('');
      return;
    }

    if (mode === 'today') {
      setFilterDate(activeFitnessDay);
      setFilterDateInput(activeFitnessDay);
      setOpenDays((prev) => ({
        ...prev,
        [activeFitnessDay]: true,
      }));
      return;
    }

    if (mode === 'yesterday') {
      setFilterDate(yesterdayFitnessDay);
      setFilterDateInput(yesterdayFitnessDay);
      setOpenDays((prev) => ({
        ...prev,
        [yesterdayFitnessDay]: true,
      }));
      return;
    }

    setFilterDate('');
    setFilterDateInput('');
  };

  const clearFilter = () => {
    setFilterDate('');
    setFilterDateInput('');
    setFilterMode('all');
  };

  const filteredMeals = useMemo(() => {
    const normalizedFilter = filterDate.trim();
    const nextMeals = meals.filter((meal) => {
      const mealDate = meal.fitness_day || meal.date;

      if (filterMode === 'today') {
        return mealDate === activeFitnessDay;
      }

      if (filterMode === 'yesterday') {
        return mealDate === yesterdayFitnessDay;
      }

      if (filterMode === 'week') {
        return currentWeekDateKeys.has(mealDate);
      }

      if (filterMode === 'custom' && normalizedFilter) {
        return mealDate === normalizedFilter;
      }

      return true;
    });

    nextMeals.sort((a, b) => {
      const left = new Date(a.eaten_at || a.created_at || a.date).getTime();
      const right = new Date(b.eaten_at || b.created_at || b.date).getTime();
      const safeLeft = Number.isFinite(left) ? left : 0;
      const safeRight = Number.isFinite(right) ? right : 0;

      return sortOrder === 'desc' ? safeRight - safeLeft : safeLeft - safeRight;
    });

    return nextMeals;
  }, [activeFitnessDay, currentWeekDateKeys, filterDate, filterMode, meals, sortOrder, yesterdayFitnessDay]);

  const hasActiveFilter = filterMode !== 'all';
  const filterLabel =
    filterMode === 'today'
      ? 'Bugün'
      : filterMode === 'yesterday'
      ? 'Dün'
      : filterMode === 'week'
      ? 'Bu hafta'
      : filterMode === 'custom' && filterDate
      ? filterDate
      : 'Tümü';

  const groupedDays = useMemo<DayGroup[]>(() => {
    const map = new Map<string, MealRow[]>();

    for (const meal of filteredMeals) {
      const key = meal.fitness_day || meal.date;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(meal);
    }

    return Array.from(map.entries()).map(([date, dayMeals]) => ({
      date,
      meals: dayMeals,
      totals: sumMacros(dayMeals),
    }));
  }, [filteredMeals]);

  // 📋 Gün başlığına tıklanınca açıldığı veya kapandığı toggle et
  const toggleDay = (date: string) => {
    setOpenDays((prev) => ({
      ...prev,
      [date]: !prev[date],
    }));
  };

  // 📌 Öğün detaylarına tıklanınca açıldığı veya kapandığı toggle et
  const toggleMeal = (id: number) => {
    setOpenMeals((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <Screen>
      <View style={common.collapsibleCard}>
        <Pressable
          onPress={() => setIsFilterPanelOpen((prev) => !prev)}
          style={common.collapsibleHeader}
        >
          <View style={styles.dayHeaderText}>
            <Text style={common.collapsibleTitle}>Öğün geçmişi</Text>
            <Text style={styles.dayMeta}>
              {filterLabel} • {sortOrder === 'desc' ? 'Yeni → Eski' : 'Eski → Yeni'}
            </Text>
          </View>
          <Ionicons
            name={isFilterPanelOpen ? 'chevron-up-outline' : 'chevron-down-outline'}
            size={22}
            color={colors.text}
          />
        </Pressable>

        {isFilterPanelOpen ? (
          <View style={common.collapsibleContent}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {[
            { key: 'today', label: 'Bugün' },
            { key: 'yesterday', label: 'Dün' },
            { key: 'week', label: 'Bu hafta' },
            { key: 'all', label: 'Tümü' },
          ].map((item) => {
            const selected = filterMode === item.key;

            return (
              <Pressable
                key={item.key}
                onPress={() => applyQuickFilter(item.key as 'all' | 'today' | 'yesterday' | 'week')}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: selected ? colors.chipActiveBg : colors.cardBorder,
                  backgroundColor: selected ? colors.chipActiveBg : colors.card,
                }}
              >
                <Text
                  style={{
                    color: selected ? colors.chipActiveText : colors.text,
                    fontWeight: '600',
                  }}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
            </View>

            <View style={common.fieldBlock}>
              <Text style={common.label}>Tarih</Text>
              <TextInput
                value={filterDateInput}
                onChangeText={setFilterDateInput}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textMuted}
                style={common.input}
              />
            </View>

            <View style={common.buttonRow}>
              <View style={common.flexOne}>
                <AppButton title="Tarihi uygula" onPress={applyCustomDateFilter} variant="secondary" />
              </View>
              <View style={common.flexOne}>
                <AppButton
                  title={hasActiveFilter ? 'Filtreyi temizle' : 'Aktif güne dön'}
                  onPress={hasActiveFilter ? clearFilter : () => applyQuickFilter('today')}
                  variant="secondary"
                />
              </View>
            </View>

            <View style={common.buttonRow}>
              <View style={common.flexOne}>
                <AppButton
                  title="Yeni → Eski"
                  onPress={() => setSortOrder('desc')}
                  variant={sortOrder === 'desc' ? 'accent' : 'secondary'}
                />
              </View>
              <View style={common.flexOne}>
                <AppButton
                  title="Eski → Yeni"
                  onPress={() => setSortOrder('asc')}
                  variant={sortOrder === 'asc' ? 'accent' : 'secondary'}
                />
              </View>
            </View>
          </View>
        ) : null}
      </View>

      {groupedDays.length === 0 ? (
        <SectionCard title="Öğünlerim">
          <Text style={common.emptyText}>
            {hasActiveFilter ? 'Seçili filtreyle eşleşen öğün bulunamadı.' : 'Henüz kayıtlı öğün yok.'}
          </Text>
          {hasActiveFilter ? (
            <View style={{ marginTop: 12 }}>
              <AppButton title="Filtreyi temizle" onPress={clearFilter} variant="secondary" />
            </View>
          ) : null}
        </SectionCard>
      ) : (
        groupedDays.map((day) => {
          const isOpen = !!openDays[day.date];

          return (
          <View key={day.date} style={common.collapsibleCard}>
              <Pressable onPress={() => toggleDay(day.date)} style={common.collapsibleHeader}>
                <View style={styles.dayHeaderText}>
                  <Text style={common.collapsibleTitle}>{formatDayTitle(day.date)}</Text>
                  <Text style={styles.daySub}>
                    {day.meals.length} öğün · {Math.round(day.totals.calories)} kcal
                  </Text>
                  <Text style={styles.dayMeta}>
                    P {Math.round(day.totals.protein)} · K {Math.round(day.totals.carbs)} · Y{' '}
                    {Math.round(day.totals.fat)}
                  </Text>
                </View>

                <Ionicons
                  name={isOpen ? 'chevron-up-outline' : 'chevron-down-outline'}
                  size={22}
                  color={colors.text}
                />
              </Pressable>

              {isOpen ? (
                <View style={common.collapsibleContent}>
                  {day.meals.map((meal) => {
                    const mealOpen = !!openMeals[meal.id];
                    const canEdit = isActiveFitnessDay(day.date);
                    const canDelete = canEdit;

                    return (
                      <View key={meal.id} style={styles.mealCard}>
                        <Pressable
                          onPress={() => toggleMeal(meal.id)}
                          style={styles.mealHeader}
                        >
                          <View style={styles.dayHeaderText}>
                            <Text style={styles.mealTitle}>
                              {meal.meal_name || 'İsimsiz öğün'}
                            </Text>
                            <Text style={styles.mealMeta}>
                              {formatMealTime(meal.eaten_at)} ·{' '}
                              {Math.round(Number(meal.calories ?? 0))} kcal · P{' '}
                              {Math.round(Number(meal.protein ?? 0))} · K{' '}
                              {Math.round(Number(meal.carbs ?? 0))} · Y{' '}
                              {Math.round(Number(meal.fat ?? 0))}
                            </Text>
                          </View>

                          <Ionicons
                            name={mealOpen ? 'chevron-up-outline' : 'chevron-down-outline'}
                            size={20}
                            color={colors.text}
                          />
                        </Pressable>

                        {mealOpen ? (
                          <View style={styles.mealDetails}>
                            <View style={styles.detailRow}>
                              <Text style={styles.detailLabel}>Saat</Text>
                              <Text style={styles.detailValue}>{formatMealTime(meal.eaten_at)}</Text>
                            </View>

                            <View style={styles.detailRow}>
                              <Text style={styles.detailLabel}>Kalori</Text>
                              <Text style={styles.detailValue}>
                                {Math.round(Number(meal.calories ?? 0))} kcal
                              </Text>
                            </View>

                            <View style={styles.detailRow}>
                              <Text style={styles.detailLabel}>Makrolar</Text>
                              <Text style={styles.detailValue}>
                                P {Math.round(Number(meal.protein ?? 0))} · K{' '}
                                {Math.round(Number(meal.carbs ?? 0))} · Y{' '}
                                {Math.round(Number(meal.fat ?? 0))}
                              </Text>
                            </View>

                            {(meal.note ?? '').trim() ? (
                              <Text style={styles.mealNote}>{meal.note}</Text>
                            ) : null}

                            <SafeMealImage uri={meal.photo_uri} style={styles.mealImage} />
                       
                            {canEdit ? (
                              <View style={common.buttonRow}>
                                <View style={common.flexOne}>
                                  <AppButton
                                    title="Düzenle"
                                    onPress={() => openEditMeal(meal)}
                                    variant="secondary"
                                  />
                                </View>
                                <View style={common.flexOne}>
                                  <AppButton
                                    title={deletingMealId === meal.id ? 'Siliniyor...' : 'Sil'}
                                    onPress={() => deleteMeal(meal.id)}
                                    variant="danger"
                                    disabled={deletingMealId === meal.id}
                                  />
                                </View>
                              </View>
                            ) : null}
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </View>
          );
        })
      )}

      <Modal
        visible={!!editingMeal}
        transparent
        animationType="fade"
        onRequestClose={closeEditMeal}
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
              padding: 20,
              width: '100%',
              maxWidth: 460,
              maxHeight: '85%',
            }}
          >
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={[common.label, { marginBottom: 16 }]}>Öğünü Düzenle</Text>

              <Text style={common.label}>Öğün Adı</Text>
              <TextInput
                value={editMealName}
                onChangeText={setEditMealName}
                placeholder="Öğün adı"
                placeholderTextColor={colors.textSoft}
                style={common.input}
              />

              <Text style={common.label}>Saat</Text>
              <TextInput
                value={editTime}
                onChangeText={setEditTime}
                placeholder="14:30"
                placeholderTextColor={colors.textSoft}
                style={common.input}
              />

              <Text style={[styles.dayMeta, { marginBottom: 12 }]}>
                Öğün sadece aktif fitness day içinde kalacak şekilde güncellenebilir.
              </Text>

              <View style={common.row}>
                <View style={common.flexOne}>
                  <Text style={common.label}>Kalori</Text>
                  <TextInput
                value={editCalories}
                onChangeText={setEditCalories}
                placeholder="650"
                placeholderTextColor={colors.textSoft}
                keyboardType="numeric"
                    style={common.input}
                  />
                </View>
                <View style={common.flexOne}>
                  <Text style={common.label}>Protein</Text>
                  <TextInput
                    value={editProtein}
                    onChangeText={setEditProtein}
                    placeholder="35"
                    placeholderTextColor={colors.textSoft}
                    keyboardType="numeric"
                    style={common.input}
                  />
                </View>
              </View>

              <View style={common.row}>
                <View style={common.flexOne}>
                  <Text style={common.label}>Karbonhidrat</Text>
                  <TextInput
                    value={editCarbs}
                    onChangeText={setEditCarbs}
                    placeholder="55"
                    placeholderTextColor={colors.textSoft}
                    keyboardType="numeric"
                    style={common.input}
                  />
                </View>
                <View style={common.flexOne}>
                  <Text style={common.label}>Yağ</Text>
                  <TextInput
                    value={editFat}
                    onChangeText={setEditFat}
                    placeholder="25"
                    placeholderTextColor={colors.textSoft}
                    keyboardType="numeric"
                    style={common.input}
                  />
                </View>
              </View>

              <Text style={common.label}>Not</Text>
              <TextInput
                value={editNote}
                onChangeText={setEditNote}
                placeholder="Not"
                placeholderTextColor={colors.textSoft}
                multiline
                style={[common.input, { minHeight: 90, textAlignVertical: 'top' }]}
              />

              <Text style={common.label}>Foto URI</Text>
              <TextInput
                value={editPhotoUri}
                onChangeText={setEditPhotoUri}
                placeholder="https://..."
                placeholderTextColor={colors.textSoft}
                style={common.input}
              />

              <SafeMealImage uri={editPhotoUri.trim()} style={styles.mealImage} />

              <View style={common.row}>
                <View style={common.flexOne}>
                  <AppButton
                    title={isSavingEdit ? 'Kaydediliyor...' : 'Kaydet'}
                    onPress={saveMealEdit}
                    variant="accent"
                    disabled={isSavingEdit}
                  />
                </View>
                <View style={common.flexOne}>
                  <AppButton
                    title="İptal"
                    onPress={closeEditMeal}
                    variant="secondary"
                    disabled={isSavingEdit}
                  />
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}
