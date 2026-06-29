import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import MetricRow from '../../src/components/MetricRow';
import Screen from '../../src/components/Screen';
import SectionCard from '../../src/components/SectionCard';
import {
  addWaterGlass,
  getDailySnapshot,
  getDayStartHour,
  getFitnessDay,
  getHomeDailySummary,
  getWaterLogSummary,
  HomeDailySummary,
  initDatabase,
  subscribeDataRefresh,
  WaterLogSummary,
} from '../../src/db';
import { useAppTheme } from '../../src/theme/AppThemeProvider';
import { createHomeStyles } from '../../src/theme/homeStyles';
import { GoalMode } from '../../src/types/profile';

type WeeklyProgressItem = {
  date: string;
  progress: number;
  total: number;
  target: number;
};

type NutrientKey = 'calories' | 'protein' | 'carbs' | 'fat';
type StatusLevel = 'good' | 'warning' | 'danger';
type StatusResult = {
  text: string;
  level: StatusLevel;
};

type GoalRule = {
  criticalLow: number;
  warningLow: number;
  idealLow: number;
  idealHigh: number;
  warningHigh: number;
  dangerHigh: number;
  progressOrangeLimit: number;
};

type NutrientRule = {
  unit: string;
  absTolerance: number;
  pctTolerance: number;
};

const GOAL_RULES: Record<GoalMode, GoalRule> = {
  gain: {
    criticalLow: 75,
    warningLow: 85,
    idealLow: 95,
    idealHigh: 110,
    warningHigh: 120,
    dangerHigh: 130,
    progressOrangeLimit: 20,
  },
  bulk: {
    criticalLow: 75,
    warningLow: 85,
    idealLow: 95,
    idealHigh: 110,
    warningHigh: 120,
    dangerHigh: 130,
    progressOrangeLimit: 20,
  },
  lose: {
    criticalLow: 70,
    warningLow: 80,
    idealLow: 90,
    idealHigh: 105,
    warningHigh: 110,
    dangerHigh: 120,
    progressOrangeLimit: 10,
  },
  cut: {
    criticalLow: 70,
    warningLow: 80,
    idealLow: 90,
    idealHigh: 105,
    warningHigh: 110,
    dangerHigh: 120,
    progressOrangeLimit: 10,
  },
  maintain: {
    criticalLow: 75,
    warningLow: 85,
    idealLow: 90,
    idealHigh: 110,
    warningHigh: 115,
    dangerHigh: 125,
    progressOrangeLimit: 15,
  },
};

const NUTRIENT_RULES: Record<NutrientKey, NutrientRule> = {
  calories: {
    unit: 'kcal',
    absTolerance: 80,
    pctTolerance: 0.04,
  },
  protein: {
    unit: 'g',
    absTolerance: 15,
    pctTolerance: 0.08,
  },
  carbs: {
    unit: 'g',
    absTolerance: 15,
    pctTolerance: 0.08,
  },
  fat: {
    unit: 'g',
    absTolerance: 8,
    pctTolerance: 0.1,
  },
};

function getHoursRemainingInDay(dayStartHour: number): number {
  const now = new Date();
  const currentHour = now.getHours();

  let hoursFromStart = currentHour - dayStartHour;
  if (hoursFromStart < 0) {
    hoursFromStart += 24;
  }

  return 24 - hoursFromStart;
}

function getWeeklyFitnessDays(dayStartHour: number): { label: string; fitnessDay: string }[] {
  const today = new Date();
  const currentDay = today.getDay();
  const diffToMonday = currentDay === 0 ? 6 : currentDay - 1;

  const monday = new Date(today);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(today.getDate() - diffToMonday);

  return Array.from({ length: 7 }, (_, index) => {
    const displayDate = new Date(monday);
    displayDate.setDate(monday.getDate() + index);

    const fitnessDate = new Date(displayDate);
    fitnessDate.setHours((dayStartHour + 1) % 24, 0, 0, 0);

    return {
      label: displayDate.toLocaleDateString('tr-TR', { weekday: 'short' }),
      fitnessDay: getFitnessDay(fitnessDate, dayStartHour),
    };
  });
}

function getTolerance(key: NutrientKey, target: number, goalMode: GoalMode): number {
  const rule = NUTRIENT_RULES[key];
  const baseTolerance = Math.max(rule.absTolerance, target * rule.pctTolerance);

  if (key === 'calories' && (goalMode === 'gain' || goalMode === 'bulk')) {
    return Math.max(baseTolerance, target * 0.1);
  }

  return baseTolerance;
}

function getStatusColor(level: StatusLevel, colors: any): string {
  if (level === 'danger') return colors.danger ?? '#d32f2f';
  if (level === 'warning') return colors.warning;
  return colors.success;
}

function getNutrientStatus(
  key: NutrientKey,
  value: number,
  target: number,
  goalMode: GoalMode,
  isCriticalTime: boolean
): StatusResult {
  if (!target || target <= 0) {
    return { text: 'Tam', level: 'good' };
  }

  const goalRule = GOAL_RULES[goalMode];
  const unit = NUTRIENT_RULES[key].unit;
  const tolerance = getTolerance(key, target, goalMode);
  const diff = value - target;
  const percentage = (value / target) * 100;

  if (Math.abs(diff) <= tolerance) {
    return { text: 'Tam', level: 'good' };
  }

  if (diff < 0) {
    const missing = Math.round(Math.abs(diff));

    if (percentage < goalRule.criticalLow && isCriticalTime) {
      return { text: `${missing} ${unit} eksik`, level: 'danger' };
    }

    return { text: `${missing} ${unit} eksik`, level: 'warning' };
  }

  const excess = Math.round(diff);

  if (percentage > goalRule.dangerHigh) {
    return { text: `${excess} ${unit} fazla`, level: 'danger' };
  }

  return { text: `${excess} ${unit} fazla`, level: 'warning' };
}

function getProgressStatus(
  progressPercent: number,
  goalMode: GoalMode,
  isCriticalTime: boolean
): {
  status: 'insufficient' | 'warning' | 'ideal' | 'good' | 'excess';
  colorLevel: StatusLevel;
  emoji: string;
  label: string;
} {
  const rule = GOAL_RULES[goalMode];

  if (progressPercent < rule.criticalLow) {
    if (isCriticalTime) {
      return {
        status: 'insufficient',
        colorLevel: 'danger',
        emoji: '❌',
        label: 'Kritik eksik',
      };
    }

    return {
      status: 'warning',
      colorLevel: 'warning',
      emoji: '⚠️',
      label: 'Eksik',
    };
  }

  if (progressPercent < rule.warningLow) {
    return {
      status: 'warning',
      colorLevel: 'warning',
      emoji: '⚠️',
      label: 'Eksik',
    };
  }

  if (progressPercent < rule.idealLow) {
    return {
      status: 'warning',
      colorLevel: 'warning',
      emoji: '⚠️',
      label: 'Sınırda',
    };
  }

  if (progressPercent <= rule.idealHigh) {
    return {
      status: 'ideal',
      colorLevel: 'good',
      emoji: '✅',
      label: 'İdeal',
    };
  }

  if (progressPercent <= rule.warningHigh) {
    return {
      status: 'good',
      colorLevel: 'warning',
      emoji: '⚠️',
      label: 'Biraz fazla',
    };
  }

  if (progressPercent <= rule.dangerHigh) {
    return {
      status: 'warning',
      colorLevel: 'warning',
      emoji: '⚠️',
      label: 'Fazla',
    };
  }

  return {
    status: 'excess',
    colorLevel: 'danger',
    emoji: '❌',
    label: 'Çok fazla',
  };
}

function getProgressSegments(progressPercent: number, goalMode: GoalMode) {
  const safeProgress = Math.max(0, progressPercent);
  const rule = GOAL_RULES[goalMode];

  if (safeProgress <= 100) {
    return {
      green: Math.min(safeProgress, 100),
      orange: 0,
      red: 0,
      empty: Math.max(0, 100 - safeProgress),
    };
  }

  const over = safeProgress - 100;
  const orange = Math.min(over, rule.progressOrangeLimit);
  const red = Math.max(0, over - rule.progressOrangeLimit);
  const green = Math.max(0, 100 - orange - red);

  return {
    green,
    orange,
    red,
    empty: 0,
  };
}

function getWeeklyComment(avg: number, goalMode: GoalMode) {
  const rule = GOAL_RULES[goalMode];

  if (avg >= rule.idealLow && avg <= rule.idealHigh) {
    return {
      text: `🔥 Bu hafta çok iyi gidiyorsun · Ortalama %${Math.round(avg)}`,
      level: 'good' as StatusLevel,
    };
  }

  if (avg < rule.idealLow) {
    if (avg < rule.warningLow) {
      return {
        text: `⚠️ Bu hafta hedefin biraz altında kaldın · Ortalama %${Math.round(avg)}`,
        level: 'warning' as StatusLevel,
      };
    }

    return {
      text: `👍 Bu hafta hedefe yakın gidiyorsun · Ortalama %${Math.round(avg)}`,
      level: 'warning' as StatusLevel,
    };
  }

  if (avg <= rule.warningHigh) {
    return {
      text: `👍 Bu hafta ortalama hedefe yakın · %${Math.round(avg)}`,
      level: 'warning' as StatusLevel,
    };
  }

  return {
    text: `⚠️ Bu hafta biraz fazla gitmişsin · Ortalama %${Math.round(avg)}`,
    level: avg > rule.dangerHigh ? ('danger' as StatusLevel) : ('warning' as StatusLevel),
  };
}

function createEmptyDailySummary(): HomeDailySummary {
  return {
    fitnessDay: '',
    goalMode: 'maintain',
    dayStartHour: 4,
    caloriesTarget: 0,
    proteinTarget: 0,
    carbsTarget: 0,
    fatTarget: 0,
    totalCalories: 0,
    totalProtein: 0,
    totalCarbs: 0,
    totalFat: 0,
    remainingCalories: 0,
    remainingProtein: 0,
    remainingCarbs: 0,
    remainingFat: 0,
    progressPercent: 0,
  };
}

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const styles = useMemo(() => createHomeStyles(colors), [colors]);

  const [dailySummary, setDailySummary] = useState<HomeDailySummary>(createEmptyDailySummary);
  const [weeklyProgress, setWeeklyProgress] = useState<WeeklyProgressItem[]>([]);
  const [dayStartHour, setDayStartHourState] = useState<number>(4);
  const [waterSummary, setWaterSummary] = useState<WaterLogSummary>({
    fitnessDay: '',
    totalMl: 0,
    glassCount: 0,
  });

  const loadDailySummary = useCallback(() => {
    const nextSummary = getHomeDailySummary();

    setDailySummary((prev) => {
      const isSame =
        prev.fitnessDay === nextSummary.fitnessDay &&
        prev.goalMode === nextSummary.goalMode &&
        prev.dayStartHour === nextSummary.dayStartHour &&
        prev.caloriesTarget === nextSummary.caloriesTarget &&
        prev.proteinTarget === nextSummary.proteinTarget &&
        prev.carbsTarget === nextSummary.carbsTarget &&
        prev.fatTarget === nextSummary.fatTarget &&
        prev.totalCalories === nextSummary.totalCalories &&
        prev.totalProtein === nextSummary.totalProtein &&
        prev.totalCarbs === nextSummary.totalCarbs &&
        prev.totalFat === nextSummary.totalFat &&
        prev.remainingCalories === nextSummary.remainingCalories &&
        prev.remainingProtein === nextSummary.remainingProtein &&
        prev.remainingCarbs === nextSummary.remainingCarbs &&
        prev.remainingFat === nextSummary.remainingFat &&
        prev.progressPercent === nextSummary.progressPercent;

      return isSame ? prev : nextSummary;
    });

    setDayStartHourState(nextSummary.dayStartHour);
  }, []);

  const loadWaterSummary = useCallback(() => {
    setWaterSummary(getWaterLogSummary());
  }, []);


const loadWeeklyProgress = useCallback(() => {
  const currentDayStartHour = getDayStartHour();
  const weeklyData = getWeeklyFitnessDays(currentDayStartHour).map(({ label, fitnessDay }) => {
    const snapshot = getDailySnapshot(fitnessDay);

    return {
      date: label,
      progress: snapshot?.progress_percent ?? 0,
      total: snapshot?.total_calories ?? 0,
      target: snapshot?.calories_target ?? 0,
    };
  });

  // Haftayı Pazartesi başlangıçlı hesapla


    // 📊 Fitness day hesapla

    // 📊 Snapshot'dan doğrudan al (yeniden hesaplama yapma!)

  setWeeklyProgress(weeklyData);
}, []);

  useEffect(() => {
    initDatabase();
    loadDailySummary();
    loadWeeklyProgress();
    loadWaterSummary();

    return subscribeDataRefresh(() => {
      loadDailySummary();
      loadWeeklyProgress();
      loadWaterSummary();
    });
  }, [loadDailySummary, loadWeeklyProgress, loadWaterSummary]);

  useFocusEffect(
    useCallback(() => {
      loadDailySummary();
      loadWeeklyProgress();
      loadWaterSummary();
    }, [loadDailySummary, loadWeeklyProgress, loadWaterSummary])
  );

  const hoursRemaining = useMemo(() => {
    return getHoursRemainingInDay(dayStartHour);
  }, [dayStartHour]);

  const isCriticalTime = hoursRemaining <= 6;
  const targets = useMemo(
    () => ({
      calories: dailySummary.caloriesTarget,
      protein: dailySummary.proteinTarget,
      carbs: dailySummary.carbsTarget,
      fat: dailySummary.fatTarget,
    }),
    [dailySummary]
  );
  const totals = useMemo(
    () => ({
      calories: dailySummary.totalCalories,
      protein: dailySummary.totalProtein,
      carbs: dailySummary.totalCarbs,
      fat: dailySummary.totalFat,
    }),
    [dailySummary]
  );
  const remaining = useMemo(
    () => ({
      calories: dailySummary.remainingCalories,
      protein: dailySummary.remainingProtein,
      carbs: dailySummary.remainingCarbs,
      fat: dailySummary.remainingFat,
    }),
    [dailySummary]
  );
  const progressPercent = Math.max(0, dailySummary.progressPercent);
  const extraCalories = Math.max(0, totals.calories - targets.calories);
  const currentGoalMode = dailySummary.goalMode;

  const isWeightLoss = currentGoalMode === 'lose' || currentGoalMode === 'cut';
  const isWeightGain = currentGoalMode === 'bulk' || currentGoalMode === 'gain';

  const progressStatus = getProgressStatus(progressPercent, currentGoalMode, isCriticalTime);
  const progressStatusColor = getStatusColor(progressStatus.colorLevel, colors);

  const calorieStatus = getNutrientStatus(
    'calories',
    totals.calories,
    targets.calories,
    currentGoalMode,
    isCriticalTime
  );

  const proteinStatus = getNutrientStatus(
    'protein',
    totals.protein,
    targets.protein,
    currentGoalMode,
    isCriticalTime
  );

  const carbsStatus = getNutrientStatus(
    'carbs',
    totals.carbs,
    targets.carbs,
    currentGoalMode,
    isCriticalTime
  );

  const fatStatus = getNutrientStatus(
    'fat',
    totals.fat,
    targets.fat,
    currentGoalMode,
    isCriticalTime
  );

  const progressSegments = getProgressSegments(progressPercent, currentGoalMode);
  const validWeeklyDays = useMemo(() => weeklyProgress.filter((day) => day.total > 0), [weeklyProgress]);

  const weeklyAvg = useMemo(() => {
    if (!validWeeklyDays.length) return 0;

    return validWeeklyDays.reduce((acc, day) => acc + day.progress, 0) / validWeeklyDays.length;
  }, [validWeeklyDays]);

  const weeklyComment = useMemo(() => {
    if (!validWeeklyDays.length) {
      return {
        text: 'Bu hafta henüz veri yok',
        level: 'warning' as StatusLevel,
      };
    }

    return getWeeklyComment(weeklyAvg, currentGoalMode);
  }, [weeklyAvg, validWeeklyDays, currentGoalMode]);

  const isGoalCompleted = progressStatus.status === 'ideal' || progressStatus.status === 'good';

  const showWarningCard =
    progressStatus.status === 'excess' ||
    (progressStatus.status === 'insufficient' && isCriticalTime) ||
    (progressStatus.status === 'warning' &&
      (progressPercent > GOAL_RULES[currentGoalMode].warningHigh ||
        (progressPercent < GOAL_RULES[currentGoalMode].criticalLow && isCriticalTime)));

  const goMealComplete = () => {
    router.push({
      pathname: '/meal-complete',
      params: {
        calories: String(Math.max(0, remaining.calories)),
        protein: String(Math.max(0, remaining.protein)),
        carbs: String(Math.max(0, remaining.carbs)),
        fat: String(Math.max(0, remaining.fat)),
      },
    });
  };

  const addWater = () => {
    setWaterSummary(addWaterGlass(250));
  };

  return (
    <Screen>
      <View style={styles.hero}>
        <Text style={styles.heroEyebrow}>Kalori Asistanım</Text>
        <Text style={styles.heroTitle}>Bugün nasılız?</Text>
        <Text style={styles.heroSubtitle}>
          Günlük hedeflerini, aldıklarını ve kalan makroları tek ekrandan takip et.
        </Text>
      </View>

      <SectionCard title="Günlük Hedef">
        <MetricRow label="Kalori" value={`${Math.round(targets.calories)} kcal`} />
        <MetricRow label="Protein" value={`${Math.round(targets.protein)} g`} />
        <MetricRow label="Karbonhidrat" value={`${Math.round(targets.carbs)} g`} />
        <MetricRow label="Yağ" value={`${Math.round(targets.fat)} g`} />
      </SectionCard>

      <SectionCard title="Günlük Alınan">
        <View style={styles.summarySimpleTable}>
          <View style={styles.summarySimpleRow}>
            <Text style={[styles.summarySimpleLabel, styles.summarySimpleLabelCol]}>Kalori</Text>
            <Text style={[styles.summarySimpleValue, styles.summarySimpleValueCol]}>
              {Math.round(totals.calories)} kcal
            </Text>
            <Text
              style={[
                styles.summarySimpleStatus,
                styles.summarySimpleStatusCol,
                { color: getStatusColor(calorieStatus.level, colors) },
              ]}
            >
              {calorieStatus.text}
            </Text>
          </View>

          <View style={styles.summarySimpleRow}>
            <Text style={[styles.summarySimpleLabel, styles.summarySimpleLabelCol]}>Protein</Text>
            <Text style={[styles.summarySimpleValue, styles.summarySimpleValueCol]}>
              {Math.round(totals.protein)} g
            </Text>
            <Text
              style={[
                styles.summarySimpleStatus,
                styles.summarySimpleStatusCol,
                { color: getStatusColor(proteinStatus.level, colors) },
              ]}
            >
              {proteinStatus.text}
            </Text>
          </View>

          <View style={styles.summarySimpleRow}>
            <Text style={[styles.summarySimpleLabel, styles.summarySimpleLabelCol]}>
              Karbonhidrat
            </Text>
            <Text style={[styles.summarySimpleValue, styles.summarySimpleValueCol]}>
              {Math.round(totals.carbs)} g
            </Text>
            <Text
              style={[
                styles.summarySimpleStatus,
                styles.summarySimpleStatusCol,
                { color: getStatusColor(carbsStatus.level, colors) },
              ]}
            >
              {carbsStatus.text}
            </Text>
          </View>

          <View style={styles.summarySimpleRow}>
            <Text style={[styles.summarySimpleLabel, styles.summarySimpleLabelCol]}>Yağ</Text>
            <Text style={[styles.summarySimpleValue, styles.summarySimpleValueCol]}>
              {Math.round(totals.fat)} g
            </Text>
            <Text
              style={[
                styles.summarySimpleStatus,
                styles.summarySimpleStatusCol,
                { color: getStatusColor(fatStatus.level, colors) },
              ]}
            >
              {fatStatus.text}
            </Text>
          </View>
        </View>
      </SectionCard>

      <SectionCard title="Su Takibi">
        <View style={{ gap: 10 }}>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: '900' }}>
            {waterSummary.glassCount} bardak · {waterSummary.totalMl} ml
          </Text>
          <Pressable
            onPress={addWater}
            style={({ pressed }) => [
              {
                minHeight: 48,
                borderRadius: 14,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: pressed ? colors.successPressed : colors.success,
                paddingHorizontal: 16,
              },
            ]}
          >
            <Text style={{ color: colors.white, fontSize: 15, fontWeight: '900' }}>
              +1 bardak su içtim
            </Text>
          </Pressable>
        </View>
      </SectionCard>

      {isGoalCompleted ? (
        <View style={[styles.successCard, { backgroundColor: progressStatusColor }]}>
          <Text style={styles.successTitle}>
            {progressStatus.emoji} {progressStatus.label}
          </Text>
          <Text style={styles.successSubtitle}>
            {isWeightLoss
              ? 'Diyetine uygun kaldın. Böyle devam.'
              : isWeightGain
                ? 'Kalori alımın hedefe yakın. Güzel gidiyorsun.'
                : 'Günlük hedefi iyi yakaladın.'}
          </Text>

          {proteinStatus.level !== 'good' ||
          carbsStatus.level !== 'good' ||
          fatStatus.level !== 'good' ? (
            <Text style={styles.successWarning}>
              Yarın protein, karbonhidrat ve yağ dengesine biraz daha dikkat et.
            </Text>
          ) : (
            <Text style={styles.successText}>Makro dağılımın gayet dengeli görünüyor.</Text>
          )}
        </View>
      ) : null}

      {showWarningCard ? (
        <View
          style={[
            styles.warningCard,
            {
              borderColor: progressStatusColor,
              backgroundColor: `${progressStatusColor}15`,
            },
          ]}
        >
          <Text style={[styles.warningTitle, { color: progressStatusColor }]}>
            {progressStatus.emoji} {progressStatus.label}
          </Text>

          <Text style={[styles.warningSubtitle, { color: progressStatusColor }]}>
                  {progressPercent > GOAL_RULES[currentGoalMode].dangerHigh
              ? isWeightLoss
                ? 'Kilo verme hedefin için kalori fazla kaçmış görünüyor.'
                : 'Hedefin üstüne biraz fazla çıkmışsın.'
                    : progressPercent < GOAL_RULES[currentGoalMode].criticalLow && isCriticalTime
                ? 'Günün sonuna yaklaşırken hedefin oldukça altında kaldın.'
                : 'Hedefini biraz daha dengeli tutmaya çalış.'}
          </Text>

          {progressPercent > 100 ? (
            <Text style={[styles.warningText, { color: progressStatusColor }]}>
              {`${Math.round(extraCalories)} kcal fazla.`}
            </Text>
          ) : null}
        </View>
      ) : null}

      <SectionCard title="Kalori İlerlemesi">
        <View style={styles.progressContainer}>
          <View style={styles.progressBarContainer}>
            {progressSegments.orange > 0 && (
              <View
                style={[
                  styles.progressBarFill,
                  {
                    flex: progressSegments.orange,
                    backgroundColor: colors.warning,
                  },
                ]}
              />
            )}

            {progressSegments.red > 0 && (
              <View
                style={[
                  styles.progressBarFill,
                  {
                    flex: progressSegments.red,
                    backgroundColor: colors.danger ?? '#d32f2f',
                  },
                ]}
              />
            )}

            {progressSegments.green > 0 && (
              <View
                style={[
                  styles.progressBarFill,
                  {
                    flex: progressSegments.green,
                    backgroundColor: colors.success,
                  },
                ]}
              />
            )}

            {progressSegments.empty > 0 && (
              <View
                style={[
                  styles.progressBarFill,
                  {
                    flex: progressSegments.empty,
                    backgroundColor: colors.textSoft,
                  },
                ]}
              />
            )}

            {Array.from({ length: 9 }, (_, i) => (
              <View
                key={i}
                style={[
                  styles.progressMarker,
                  { left: `${(i + 1) * 10}%` },
                ]}
              />
            ))}
          </View>

          <Text style={[styles.progressText, { color: progressStatusColor }]}>
            {progressPercent <= 100
              ? `${Math.round(progressPercent)}% tamamlandı`
              : `${Math.round(progressPercent)}% (${Math.round(extraCalories)} kcal fazla)`}
          </Text>
        </View>
      </SectionCard>

      <SectionCard title="Haftalık İlerleme">
        <View style={styles.weeklyContainer}>
          {weeklyProgress.map((day, index) => {
                  const segments = getProgressSegments(day.progress, currentGoalMode);

            return (
              <View key={index} style={styles.weeklyDay}>
                <View style={styles.weeklyBarContainer}>
                  {segments.green > 0 && (
                    <View
                      style={[
                        styles.weeklyBarFill,
                        styles.weeklyBarGreen,
                        { height: `${segments.green}%` },
                      ]}
                    />
                  )}

                  {segments.red > 0 && (
                    <View
                      style={[
                        styles.weeklyBarFill,
                        styles.weeklyBarRed,
                        { height: `${Math.min(segments.red, 100)}%` },
                      ]}
                    />
                  )}

                  {segments.orange > 0 && (
                    <View
                      style={[
                        styles.weeklyBarFill,
                        styles.weeklyBarOrange,
                        { height: `${segments.orange}%` },
                      ]}
                    />
                  )}
                </View>

                <Text style={styles.weeklyDayLabel}>{day.date}</Text>
                <Text style={styles.weeklyDayValue}>{Math.round(day.progress)}%</Text>
              </View>
            );
          })}
        </View>

        <Text
          style={[
            styles.weeklySummaryText,
            { color: getStatusColor(weeklyComment.level, colors) },
          ]}
        >
          {weeklyComment.text}
        </Text>
      </SectionCard>

      <Pressable style={styles.completeCard} onPress={goMealComplete}>
        <View style={styles.completeHeader}>
          <Text style={styles.completeEyebrow}>AI DESTEKLİ</Text>
          <Text style={styles.completeTitle}>Öğünü Tamamla</Text>
          <Text style={styles.completeSubtitle}>
            Kalan hedeflerine göre Gemini’den yakın öğün önerileri al.
          </Text>
        </View>

        <View style={styles.completeStatsRow}>
          <View style={styles.completeStatBox}>
            <Text style={styles.completeStatValue}>
              {Math.round(Math.max(0, remaining.calories))}
            </Text>
            <Text style={styles.completeStatLabel}>kcal kalan</Text>
          </View>

          <View style={styles.completeStatBox}>
            <Text style={styles.completeStatValue}>
              {Math.round(Math.max(0, remaining.protein))} g
            </Text>
            <Text style={styles.completeStatLabel}>protein kalan</Text>
          </View>
        </View>

        <View style={styles.completeButton}>
          <Text style={styles.completeButtonText}>Öneri Al</Text>
        </View>
      </Pressable>
    </Screen>
  );
}
