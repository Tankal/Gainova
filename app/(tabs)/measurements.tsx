import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import AppButton from '../../src/components/AppButton';
import MeasurementTrendChart from '../../src/components/MeasurementTrendChart';
import Screen from '../../src/components/Screen';
import SectionCard from '../../src/components/SectionCard';
import StatBox from '../../src/components/StatBox';
import {
  createBodyMeasurement,
  db,
  deleteBodyMeasurement,
  getTodayFitnessDay,
  initDatabase,
  subscribeDataRefresh,
  updateBodyMeasurement,
} from '../../src/db';
import {
  buildMeasurementCalculationItems,
  calculateMeasurementMetrics,
  formatNumber,
  formatTurkishDate,
  MEASUREMENT_METRIC_CONFIG,
  parseNullableNumber,
} from '../../src/services/measurementCalculator';
import { useAppTheme } from '../../src/theme/AppThemeProvider';
import { createCommonStyles } from '../../src/theme/commonStyles';
import { createMeasurementsStyles } from '../../src/theme/measurementsStyles';

type UserProfileHeightRow = {
  height_cm: number;
};

type MeasurementRow = {
  id: number;
  date: string;
  fitness_day: string;
  weight_kg: number | null;
  chest_cm: number | null;
  waist_cm: number | null;
  hip_cm: number | null;
  shoulder_cm: number | null;
  right_arm_cm: number | null;
  left_arm_cm: number | null;
  neck_cm: number | null;
  right_leg_cm: number | null;
  left_leg_cm: number | null;
  note: string | null;
  created_at: string | null;
  measured_at: string | null;
  updated_at: string | null;
  body_fat_percent: number | null;
  fat_mass_kg: number | null;
  lean_mass_kg: number | null;
  shoulder_waist_ratio: number | null;
  waist_height_ratio: number | null;
  waist_hip_ratio: number | null;
  arm_diff_cm: number | null;
};

type TrendMetricKey =
  | 'weight_kg'
  | 'shoulder_cm'
  | 'chest_cm'
  | 'waist_cm'
  | 'hip_cm'
  | 'arm_cm'
  | 'leg_cm'
  | 'neck_cm';

const TREND_METRICS: { key: TrendMetricKey; label: string }[] = [
  { key: 'weight_kg', label: 'Kilo' },
  { key: 'shoulder_cm', label: 'Omuz' },
  { key: 'chest_cm', label: 'Göğüs' },
  { key: 'waist_cm', label: 'Bel' },
  { key: 'hip_cm', label: 'Kalça' },
  { key: 'arm_cm', label: 'Kol' },
  { key: 'leg_cm', label: 'Bacak' },
  { key: 'neck_cm', label: 'Boyun' },
];

const TREND_METRIC_COLORS: Record<TrendMetricKey, string> = {
  weight_kg: '#2563eb',
  shoulder_cm: '#7c3aed',
  chest_cm: '#db2777',
  waist_cm: '#ea580c',
  hip_cm: '#0891b2',
  arm_cm: '#16a34a',
  leg_cm: '#dc2626',
  neck_cm: '#475569',
};

function createMeasuredAtFromDateKey(dateKey: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());

  if (!match) {
    return new Date().toISOString();
  }

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);

  return new Date(year, month, day, 12, 0, 0, 0).toISOString();
}

function formatTrendDateLabel(dateKey: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());

  if (!match) {
    return dateKey;
  }

  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const day = String(date.getDate()).padStart(2, '0');
  const month = date.toLocaleDateString('tr-TR', { month: 'short' }).replace('.', '');

  return `${day} ${month}`;
}

function hasMeasurementValue(value: number | null | undefined) {
  return value !== null && value !== undefined && Number.isFinite(value) && Number(value) > 0;
}

export default function MeasurementsScreen() {
  const scrollViewRef = useRef<ScrollView>(null);
  const { colors } = useAppTheme();
  const common = useMemo(() => createCommonStyles(colors), [colors]);
  const styles = useMemo(() => createMeasurementsStyles(colors), [colors]);

  const [date, setDate] = useState(getTodayFitnessDay());
  const [weight, setWeight] = useState('');
  const [chest, setChest] = useState('');
  const [waist, setWaist] = useState('');
  const [hip, setHip] = useState('');
  const [shoulder, setShoulder] = useState('');
  const [rightArm, setRightArm] = useState('');
  const [leftArm, setLeftArm] = useState('');
  const [neck, setNeck] = useState('');
  const [rightLeg, setRightLeg] = useState('');
  const [leftLeg, setLeftLeg] = useState('');
  const [note, setNote] = useState('');

  const [items, setItems] = useState<MeasurementRow[]>([]);
  const [openMeasurements, setOpenMeasurements] = useState<Record<number, boolean>>({});
  const [showForm, setShowForm] = useState(false);
  const [formTop, setFormTop] = useState(0);
  const [isSavingMeasurement, setIsSavingMeasurement] = useState(false);
  const [deletingMeasurementId, setDeletingMeasurementId] = useState<number | null>(null);
  const [editingMeasurementId, setEditingMeasurementId] = useState<number | null>(null);
  const [userHeightCm, setUserHeightCm] = useState<number | null>(null);
  const [selectedTrendMetric, setSelectedTrendMetric] = useState<TrendMetricKey>('weight_kg');
  const [showPastMeasurements, setShowPastMeasurements] = useState(false);

  useEffect(() => {
    initDatabase();
    loadAll();

    return subscribeDataRefresh(() => {
      loadAll();
    });
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAll();
    }, [])
  );

  const loadAll = () => {
    loadMeasurements();
    loadUserHeight();
  };

  const loadMeasurements = () => {
    const rows = db.getAllSync<MeasurementRow>(
      `SELECT *
       FROM body_measurements
       ORDER BY fitness_day DESC, measured_at DESC, id DESC`
    );
    setItems(rows ?? []);
  };

  const loadUserHeight = () => {
    const profile = db.getFirstSync<UserProfileHeightRow>('SELECT * FROM user_profile WHERE id = 1');
    setUserHeightCm(profile?.height_cm ?? null);
  };

  const toggleMeasurement = (id: number) => {
    setOpenMeasurements((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const clearForm = () => {
    setDate(getTodayFitnessDay());
    setWeight('');
    setChest('');
    setWaist('');
    setHip('');
    setShoulder('');
    setRightArm('');
    setLeftArm('');
    setNeck('');
    setRightLeg('');
    setLeftLeg('');
    setNote('');
    setEditingMeasurementId(null);
  };

  const openEditMeasurement = (item: MeasurementRow) => {
    setEditingMeasurementId(item.id);
    setDate(item.fitness_day || item.date || getTodayFitnessDay());
    setWeight(item.weight_kg ? String(item.weight_kg) : '');
    setChest(item.chest_cm ? String(item.chest_cm) : '');
    setWaist(item.waist_cm ? String(item.waist_cm) : '');
    setHip(item.hip_cm ? String(item.hip_cm) : '');
    setShoulder(item.shoulder_cm ? String(item.shoulder_cm) : '');
    setRightArm(item.right_arm_cm ? String(item.right_arm_cm) : '');
    setLeftArm(item.left_arm_cm ? String(item.left_arm_cm) : '');
    setNeck(item.neck_cm ? String(item.neck_cm) : '');
    setRightLeg(item.right_leg_cm ? String(item.right_leg_cm) : '');
    setLeftLeg(item.left_leg_cm ? String(item.left_leg_cm) : '');
    setNote(item.note ?? '');
    setShowForm(true);
  };

  const scrollToFormStart = (top?: number) => {
    setTimeout(() => {
      scrollViewRef.current?.scrollTo({
        y: Math.max(0, (top ?? formTop) - 12),
        animated: true,
      });
    }, 100);
  };

  useEffect(() => {
    if (showForm) {
      scrollToFormStart();
    }
  }, [showForm, formTop]);

  const saveMeasurement = () => {
    if (isSavingMeasurement) {
      return;
    }

    const parsedWeight = parseNullableNumber(weight);
    const parsedChest = parseNullableNumber(chest);
    const parsedWaist = parseNullableNumber(waist);
    const parsedHip = parseNullableNumber(hip);
    const parsedShoulder = parseNullableNumber(shoulder);
    const parsedRightArm = parseNullableNumber(rightArm);
    const parsedLeftArm = parseNullableNumber(leftArm);
    const parsedNeck = parseNullableNumber(neck);
    const parsedRightLeg = parseNullableNumber(rightLeg);
    const parsedLeftLeg = parseNullableNumber(leftLeg);

    const hasAtLeastOneMeasurement =
      parsedWeight !== null ||
      parsedChest !== null ||
      parsedWaist !== null ||
      parsedHip !== null ||
      parsedShoulder !== null ||
      parsedRightArm !== null ||
      parsedLeftArm !== null ||
      parsedNeck !== null ||
      parsedRightLeg !== null ||
      parsedLeftLeg !== null;

    if (!hasAtLeastOneMeasurement) {
      Alert.alert('Eksik Ölçüm', 'En az bir ölçü girmelisin.');
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      Alert.alert('Geçersiz tarih', 'Tarih formatı YYYY-MM-DD olmalı.');
      return;
    }

    const normalizedDate = date.trim();

    if (normalizedDate > getTodayFitnessDay()) {
      Alert.alert('İşlem yapılamıyor', 'Gelecek bir tarih için ölçüm kaydedemezsin.');
      return;
    }

    const measuredAtIso = createMeasuredAtFromDateKey(normalizedDate);
    const metrics = calculateMeasurementMetrics({
      heightCm: userHeightCm,
      weight: parsedWeight,
      waist: parsedWaist,
      neck: parsedNeck,
      hip: parsedHip,
      shoulder: parsedShoulder,
      rightArm: parsedRightArm,
      leftArm: parsedLeftArm,
    });

    try {
      setIsSavingMeasurement(true);

      const payload = {
        fitnessDay: normalizedDate,
        measuredAtIso,
        note: note.trim(),
        weightKg: parsedWeight ?? 0,
        chestCm: parsedChest ?? 0,
        waistCm: parsedWaist ?? 0,
        hipCm: parsedHip ?? 0,
        shoulderCm: parsedShoulder ?? 0,
        rightArmCm: parsedRightArm ?? 0,
        leftArmCm: parsedLeftArm ?? 0,
        neckCm: parsedNeck ?? 0,
        rightLegCm: parsedRightLeg ?? 0,
        leftLegCm: parsedLeftLeg ?? 0,
        bodyFatPercent: metrics.bodyFatPercent,
        fatMassKg: metrics.fatMassKg,
        leanMassKg: metrics.leanMassKg,
        shoulderWaistRatio: metrics.shoulderWaistRatio,
        waistHeightRatio: metrics.waistHeightRatio,
        waistHipRatio: metrics.waistHipRatio,
        armDiffCm: metrics.armDiffCm,
      };

      if (editingMeasurementId) {
        updateBodyMeasurement({
          measurementId: editingMeasurementId,
          ...payload,
        });
      } else {
        createBodyMeasurement(payload);
      }
    } catch {
      Alert.alert('Kaydedilemedi', 'Ölçüm kaydedilirken bir sorun oldu. Lütfen tekrar dene.');
      return;
    } finally {
      setIsSavingMeasurement(false);
    }

    const wasEditing = !!editingMeasurementId;
    clearForm();
    setShowForm(false);
    loadAll();
    Alert.alert('Kaydedildi', wasEditing ? 'Ölçüm Güncellendi.' : 'Yeni Ölçüm Eklendi.');
  };

  const deleteMeasurement = (id: number) => {
    if (deletingMeasurementId === id) {
      return;
    }

    try {
      setDeletingMeasurementId(id);
      deleteBodyMeasurement(id);
      loadMeasurements();
      Alert.alert('Silindi', 'Ölçüm silindi.');
    } catch {
      Alert.alert('Silinemedi', 'Ölçüm silinirken bir sorun oldu. Lütfen tekrar dene.');
    } finally {
      setDeletingMeasurementId(null);
    }
  };

  const latest = items[0] ?? null;
  const previous = items[1] ?? null;

  const comparisonItems = useMemo(() => {
    if (!latest || !previous) return [];

    return MEASUREMENT_METRIC_CONFIG.map((metric) => {
      const latestValue = Number(latest[metric.key] ?? 0);
      const previousValue = Number(previous[metric.key] ?? 0);

      if (latestValue <= 0 || previousValue <= 0) return null;

      return {
        ...metric,
        latestValue,
        previousValue,
        diff: latestValue - previousValue,
      };
    }).filter(Boolean) as {
      key: (typeof MEASUREMENT_METRIC_CONFIG)[number]['key'];
      label: string;
      unit: string;
      latestValue: number;
      previousValue: number;
      diff: number;
    }[];
  }, [latest, previous]);

  const calculationItems = useMemo(() => buildMeasurementCalculationItems(latest), [latest]);
  const latestSummaryFields = useMemo(
    () =>
      [
        { label: 'Kilo', value: latest?.weight_kg, unit: 'kg' },
        { label: 'Göğüs', value: latest?.chest_cm, unit: 'cm' },
        { label: 'Bel', value: latest?.waist_cm, unit: 'cm' },
        { label: 'Omuz', value: latest?.shoulder_cm, unit: 'cm' },
      ].filter((field) => hasMeasurementValue(field.value)),
    [latest]
  );
  const selectedTrendMetricConfig = useMemo(
    () => TREND_METRICS.find((metric) => metric.key === selectedTrendMetric) ?? TREND_METRICS[0],
    [selectedTrendMetric]
  );
  const trendChartData = useMemo(() => {
    const makeSeries = (
      key: string,
      label: string,
      color: string,
      values: Array<number | null>
    ) => ({
      key,
      label,
      color,
      values,
    });

    if (selectedTrendMetric === 'arm_cm' || selectedTrendMetric === 'leg_cm') {
      const rightKey =
        selectedTrendMetric === 'arm_cm' ? 'right_arm_cm' : 'right_leg_cm';
      const leftKey =
        selectedTrendMetric === 'arm_cm' ? 'left_arm_cm' : 'left_leg_cm';
      const rightLabel = selectedTrendMetric === 'arm_cm' ? 'Sağ kol' : 'Sağ bacak';
      const leftLabel = selectedTrendMetric === 'arm_cm' ? 'Sol kol' : 'Sol bacak';
      const baseColor = TREND_METRIC_COLORS[selectedTrendMetric];
      const relevantItems = items
        .filter((item) => hasMeasurementValue(item[rightKey]) || hasMeasurementValue(item[leftKey]))
        .slice(0, 5)
        .reverse();

      return {
        labels: relevantItems.map((item) => formatTrendDateLabel(item.fitness_day || item.date || '')),
        series: [
          makeSeries(
            rightKey,
            rightLabel,
            baseColor,
            relevantItems.map((item) =>
              hasMeasurementValue(item[rightKey]) ? Number(item[rightKey] ?? 0) : null
            )
          ),
          makeSeries(
            leftKey,
            leftLabel,
            `${baseColor}99`,
            relevantItems.map((item) =>
              hasMeasurementValue(item[leftKey]) ? Number(item[leftKey] ?? 0) : null
            )
          ),
        ].filter((series) => series.values.some((value) => hasMeasurementValue(value))),
      };
    }

    const relevantItems = items
      .filter((item) => hasMeasurementValue(item[selectedTrendMetric]))
      .slice(0, 5)
      .reverse();

    return {
      labels: relevantItems.map((item) => formatTrendDateLabel(item.fitness_day || item.date || '')),
      series: [
        makeSeries(
          selectedTrendMetric,
          selectedTrendMetricConfig.label,
          TREND_METRIC_COLORS[selectedTrendMetric],
          relevantItems.map((item) => Number(item[selectedTrendMetric] ?? 0))
        ),
      ],
    };
  }, [items, selectedTrendMetric]);

  return (
    <Screen ref={scrollViewRef}>
      <View style={styles.statsRow}>
        <StatBox label="Toplam Ölçüm" value={String(items.length)} compact />
        <StatBox
          label="Son Tarih"
          value={latest?.fitness_day ? formatTurkishDate(latest.fitness_day) : '-'}
          compact
        />
      </View>

      {latest && latestSummaryFields.length > 0 ? (
        <SectionCard title="Son Ölçüm Özeti">
          <View style={styles.summaryGrid}>
            {latestSummaryFields.map((field) => (
              <View key={field.label} style={styles.summaryBox}>
                <Text style={styles.summaryLabel}>{field.label}</Text>
                <Text style={styles.summaryValue}>{formatNumber(field.value, 1)} {field.unit}</Text>
              </View>
            ))}
          </View>
        </SectionCard>
      ) : null}

      <SectionCard
        title="Gelişim Grafiği"
        subtitle={`${selectedTrendMetricConfig.label} için son 5 geçerli ölçüm`}
      >
        <View style={styles.trendMetricWrap}>
          {TREND_METRICS.map((metric) => {
            const isActive = metric.key === selectedTrendMetric;

            return (
              <Pressable
                key={metric.key}
                onPress={() => setSelectedTrendMetric(metric.key)}
                style={[
                  styles.trendMetricChip,
                  isActive ? styles.trendMetricChipActive : null,
                ]}
              >
                <Text
                  style={[
                    styles.trendMetricChipText,
                    isActive ? styles.trendMetricChipTextActive : null,
                  ]}
                >
                  {metric.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {trendChartData.labels.length >= 2 && trendChartData.series.length > 0 ? (
          <MeasurementTrendChart
            labels={trendChartData.labels}
            series={trendChartData.series}
            axisColor={colors.cardBorder}
            textColor={colors.text}
            mutedTextColor={colors.textMuted}
          />
        ) : (
          <Text style={styles.trendEmptyText}>
            Grafik için yeterli {selectedTrendMetricConfig.label.toLowerCase()} ölçüsü yok.
          </Text>
        )}
      </SectionCard>

      {comparisonItems.length > 0 ? (
        <SectionCard
          title="Son 2 Ölçüm Karşılaştırması"
          subtitle="Yeni kayıt ile bir önceki kayıt arasındaki fark"
        >
          {comparisonItems.map((item) => (
            <View key={item.key} style={styles.compareRow}>
              <View style={styles.compareLeft}>
                <Text style={styles.compareLabel}>{item.label}</Text>
                <Text style={styles.compareValues}>
                  {formatNumber(item.previousValue, 1)} · {formatNumber(item.latestValue, 1)}{' '}
                  {item.unit}
                </Text>
              </View>

              <View
                style={[
                  styles.diffBadge,
                  item.diff > 0
                    ? styles.diffPositive
                    : item.diff < 0
                    ? styles.diffNegative
                    : styles.diffNeutral,
                ]}
              >
                <Text style={styles.diffBadgeText}>
                  {item.diff > 0 ? '+' : ''}
                  {formatNumber(item.diff, 1)}
                </Text>
              </View>
            </View>
          ))}
        </SectionCard>
      ) : null}

      {calculationItems.length > 0 ? (
        <SectionCard
          title="Hesaplamalar"
          subtitle="Son ölçüm kaydedilirken bir kez hesaplanan sonuçlar"
        >
          <View style={styles.calculationGrid}>
            {calculationItems.map((item) => (
              <View key={item.label} style={styles.calculationBox}>
                <Text style={styles.calculationLabel}>{item.label}</Text>
                <Text style={styles.calculationValue}>{item.value}</Text>
                <Text style={styles.calculationHint}>{item.hint}</Text>
              </View>
            ))}
          </View>
        </SectionCard>
      ) : null}

      <View onLayout={(event) => setFormTop(event.nativeEvent.layout.y)}>
      <SectionCard title={editingMeasurementId ? 'Ölçüm Düzenle' : 'Yeni Ölçüm'}>
        <Pressable
          style={styles.formToggleButton}
          onPress={() => {
            if (showForm) {
              clearForm();
            }
            setShowForm((v) => !v);
          }}
        >
          <Text style={styles.formToggleTitle}>
            {showForm
              ? editingMeasurementId
                ? 'Düzenleme Formunu Kapat'
                : 'Yeni Ölçüm Formunu Kapat'
              : editingMeasurementId
              ? 'Ölçüm Düzenle'
              : 'Yeni Ölçüm Formunu Aç'}
          </Text>
        </Pressable>

        {showForm ? (
          <ScrollView
            style={styles.formWrap}
            contentContainerStyle={styles.formContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={common.fieldBlock}>
              <Text style={common.label}>Tarih</Text>
              <TextInput
                value={date}
                onChangeText={setDate}
                placeholder="2026-03-18"
                placeholderTextColor={colors.textSoft}
                style={common.input}
              />
            </View>
            <Text style={common.helperText}>
              {editingMeasurementId
                ? 'Geçmiş ölçümleri düzenleyebilirsin. Profil kilosu en güncel ölçüme göre korunur.'
                : 'Bugün veya geçmiş bir tarih için ölçüm kaydedebilirsin.'}
            </Text>

            <View style={styles.formRow}>
              <View style={common.fieldBlock}>
                <Text style={common.label}>Kilo</Text>
                <TextInput
                  value={weight}
                  onChangeText={setWeight}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.textSoft}
                  style={common.input}
                />
              </View>

              <View style={common.fieldBlock}>
                <Text style={common.label}>Göğüs</Text>
                <TextInput
                  value={chest}
                  onChangeText={setChest}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.textSoft}
                  style={common.input}
                />
              </View>
            </View>

            <View style={styles.formRow}>
              <View style={common.fieldBlock}>
                <Text style={common.label}>Bel</Text>
                <TextInput
                  value={waist}
                  onChangeText={setWaist}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.textSoft}
                  style={common.input}
                />
              </View>

              <View style={common.fieldBlock}>
                <Text style={common.label}>Kalça</Text>
                <TextInput
                  value={hip}
                  onChangeText={setHip}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.textSoft}
                  style={common.input}
                />
              </View>
            </View>

            <View style={styles.formRow}>
              <View style={common.fieldBlock}>
                <Text style={common.label}>Omuz</Text>
                <TextInput
                  value={shoulder}
                  onChangeText={setShoulder}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.textSoft}
                  style={common.input}
                />
              </View>

              <View style={common.fieldBlock}>
                <Text style={common.label}>Boyun</Text>
                <TextInput
                  value={neck}
                  onChangeText={setNeck}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.textSoft}
                  style={common.input}
                />
              </View>
            </View>

            <View style={styles.formRow}>
              <View style={common.fieldBlock}>
                <Text style={common.label}>Sağ Kol</Text>
                <TextInput
                  value={rightArm}
                  onChangeText={setRightArm}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.textSoft}
                  style={common.input}
                />
              </View>

              <View style={common.fieldBlock}>
                <Text style={common.label}>Sol Kol</Text>
                <TextInput
                  value={leftArm}
                  onChangeText={setLeftArm}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.textSoft}
                  style={common.input}
                />
              </View>
            </View>

            <View style={styles.formRow}>
              <View style={common.fieldBlock}>
                <Text style={common.label}>Sağ Bacak</Text>
                <TextInput
                  value={rightLeg}
                  onChangeText={setRightLeg}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.textSoft}
                  style={common.input}
                />
              </View>

              <View style={common.fieldBlock}>
                <Text style={common.label}>Sol Bacak</Text>
                <TextInput
                  value={leftLeg}
                  onChangeText={setLeftLeg}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.textSoft}
                  style={common.input}
                />
              </View>
            </View>

            <View style={common.fieldBlock}>
              <Text style={common.label}>Not</Text>
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder="İstersen kısa not yaz"
                placeholderTextColor={colors.textSoft}
                style={[common.input, common.noteInput]}
                multiline
              />
            </View>

            <View style={common.buttonRow}>
              <View style={common.flexOne}>
                <AppButton
                  title={
                    isSavingMeasurement
                      ? 'Kaydediliyor...'
                      : editingMeasurementId
                      ? 'Kaydet'
                      : 'Ölçüm Kaydet'
                  }
                  onPress={saveMeasurement}
                  disabled={isSavingMeasurement}
                />
              </View>
              <View style={common.flexOne}>
                <AppButton
                  title="İptal"
                  onPress={() => {
                    clearForm();
                    setShowForm(false);
                  }}
                  variant="secondary"
                  disabled={isSavingMeasurement}
                />
              </View>
            </View>
          </ScrollView>
        ) : null}
      </SectionCard>
      </View>

      <SectionCard title="Geçmiş Ölçümler">
        {items.length === 0 ? (
          <Text style={common.emptyText}>Henüz ölçüm eklenmemiş.</Text>
        ) : (
          items.map((item) => {
            const isOpen = !!openMeasurements[item.id];
            const summaryFields = [
              { label: 'Kilo', value: item.weight_kg, unit: 'kg' },
              { label: 'Omuz', value: item.shoulder_cm, unit: 'cm' },
              { label: 'Bel', value: item.waist_cm, unit: 'cm' },
            ].filter((field) => hasMeasurementValue(field.value));
            const detailFields = [
              { label: 'Kalça', value: item.hip_cm, unit: 'cm' },
              { label: 'Göğüs', value: item.chest_cm, unit: 'cm' },
              { label: 'Boyun', value: item.neck_cm, unit: 'cm' },
              { label: 'Sağ Kol', value: item.right_arm_cm, unit: 'cm' },
              { label: 'Sol Kol', value: item.left_arm_cm, unit: 'cm' },
              { label: 'Sağ Bacak', value: item.right_leg_cm, unit: 'cm' },
              { label: 'Sol Bacak', value: item.left_leg_cm, unit: 'cm' },
            ].filter((field) => hasMeasurementValue(field.value));

            return (
              <View key={item.id} style={styles.itemCard}>
                <Pressable
                  onPress={() => toggleMeasurement(item.id)}
                  style={common.collapsibleHeader}
                >
                  <View style={styles.itemHeaderContent}>
                    <View style={styles.itemHeaderTopRow}>
                      <Text style={common.collapsibleTitle}>
                        {formatTurkishDate(item.fitness_day || item.date)}
                      </Text>
                      <Ionicons
                        name={isOpen ? 'chevron-up-outline' : 'chevron-down-outline'}
                        size={22}
                        color={colors.text}
                      />
                    </View>
                    <View style={styles.itemMetricGrid}>
                      {summaryFields.map((field) => (
                        <View key={field.label} style={styles.itemMetricCard}>
                          <Text style={styles.itemMetricLabel}>{field.label}</Text>
                          <Text style={styles.itemMetricValue}>{formatNumber(field.value, 1)} {field.unit}</Text>
                        </View>
                      ))}
                    </View>
                    <Text style={[styles.itemText, { display: 'none' }]} numberOfLines={1}>
                      Kilo {formatNumber(item.weight_kg, 1)}  · Omuz {formatNumber(item.shoulder_cm, 1)}  ·
                      Bel {formatNumber(item.waist_cm, 1)}
                    </Text>
                  </View>
                </Pressable>

                {isOpen ? (
                  <View style={[common.collapsibleContent, styles.itemExpandedContent]}>
                    <View style={styles.itemDetailsSection}>
                      <View style={styles.itemMetricGrid}>
                        {detailFields.map((field) => (
                          <View key={field.label} style={styles.itemMetricCard}>
                            <Text style={styles.itemMetricLabel}>{field.label}</Text>
                            <Text style={styles.itemMetricValue}>{formatNumber(field.value, 1)} {field.unit}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                    <Text style={[styles.itemText, { display: 'none' }]}>
                      Kalça {formatNumber(item.hip_cm, 1)} · Göğüs {formatNumber(item.chest_cm, 1)} ·
                      Boyun {formatNumber(item.neck_cm, 1)}
                    </Text>

                    <Text style={[styles.itemText, { display: 'none' }]}>
                      Sağ Kol {formatNumber(item.right_arm_cm, 1)} · Sol Kol{' '}
                      {formatNumber(item.left_arm_cm, 1)}
                    </Text>

                    <Text style={[styles.itemText, { display: 'none' }]}>
                      Sağ Bacak {formatNumber(item.right_leg_cm, 1)} · Sol Bacak{' '}
                      {formatNumber(item.left_leg_cm, 1)}
                    </Text>

                    {(item.body_fat_percent ?? 0) > 0 ? (
                      <Text style={styles.itemMetricText}>
                        Yağ Oranı %{formatNumber(item.body_fat_percent, 1)} · Yağsız Kütle {' '}
                        {formatNumber(item.lean_mass_kg, 1)} kg
                      </Text>
                    ) : null}

                    {(item.note ?? '').trim() ? (
                      <View style={styles.itemNoteCard}>
                        <Text style={styles.itemNote}>{item.note}</Text>
                      </View>
                    ) : null}

                    <View style={common.buttonRow}>
                      <View style={common.flexOne}>
                        <AppButton
                          title="Düzenle"
                          onPress={() => openEditMeasurement(item)}
                          variant="secondary"
                        />
                      </View>
                      <View style={common.flexOne}>
                        <AppButton
                          title={deletingMeasurementId === item.id ? 'Siliniyor...' : 'Sil'}
                          onPress={() =>
                            Alert.alert('Onayla', 'Ölçüm silmek istediğine emin misin?', [
                              { text: 'İptal', style: 'cancel' },
                              {
                                text: 'Sil',
                                style: 'destructive',
                                onPress: () => deleteMeasurement(item.id),
                              },
                            ])
                          }
                          variant="danger"
                          disabled={deletingMeasurementId === item.id}
                        />
                      </View>
                    </View>
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </SectionCard>
    </Screen>
  );
}

