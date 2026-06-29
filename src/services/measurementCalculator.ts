export type MeasurementMetricKey =
  | 'weight_kg'
  | 'chest_cm'
  | 'waist_cm'
  | 'hip_cm'
  | 'shoulder_cm'
  | 'right_arm_cm'
  | 'left_arm_cm';

export type MeasurementCalculationItem = {
  label: string;
  value: string;
  hint: string;
};

export type MeasurementMetrics = {
  bodyFatPercent: number;
  fatMassKg: number;
  leanMassKg: number;
  shoulderWaistRatio: number;
  waistHeightRatio: number;
  waistHipRatio: number;
  armDiffCm: number;
};

export type MeasurementLikeRow = {
  body_fat_percent?: number | null;
  fat_mass_kg?: number | null;
  lean_mass_kg?: number | null;
  shoulder_waist_ratio?: number | null;
  waist_height_ratio?: number | null;
  waist_hip_ratio?: number | null;
  arm_diff_cm?: number | null;
  right_arm_cm?: number | null;
  left_arm_cm?: number | null;
};

export const MEASUREMENT_METRIC_CONFIG: {
  key: MeasurementMetricKey;
  label: string;
  unit: string;
}[] = [
  { key: 'weight_kg', label: 'Kilo', unit: 'kg' },
  { key: 'chest_cm', label: 'Göğüs', unit: 'cm' },
  { key: 'waist_cm', label: 'Bel', unit: 'cm' },
  { key: 'hip_cm', label: 'Kalça', unit: 'cm' },
  { key: 'shoulder_cm', label: 'Omuz', unit: 'cm' },
  { key: 'right_arm_cm', label: 'Sağ Kol', unit: 'cm' },
  { key: 'left_arm_cm', label: 'Sol Kol', unit: 'cm' },
];

export function parseNullableNumber(value: string): number | null {
  const normalized = value.replace(',', '.').trim();

  if (!normalized) return null;

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function formatNumber(value: number | null | undefined, digits = 1) {
  if (value === null || value === undefined || !Number.isFinite(value)) return '-';
  return Number(value).toFixed(digits);
}

export function formatMetricValue(
  value: number | null | undefined,
  unit: string,
  digits = 1
) {
  if (value === null || value === undefined || !Number.isFinite(value) || Number(value) <= 0) {
    return '-';
  }

  return `${Number(value).toFixed(digits)} ${unit}`;
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

export function getBodyFatCategory(bodyFat: number) {
  if (bodyFat < 10) return 'Çok düşük';
  if (bodyFat < 15) return 'Fit';
  if (bodyFat < 20) return 'İyi';
  if (bodyFat < 25) return 'Orta';
  return 'Yüksek';
}

export function getWaistHeightHint(ratio: number) {
  if (ratio < 0.43) return 'Çok düşük';
  if (ratio <= 0.47) return 'İyi aralık';
  if (ratio <= 0.53) return 'Takip edilmeli';
  return 'Yüksek';
}

export function getShoulderWaistHint(ratio: number) {
  if (ratio >= 1.6) return 'Güçlü V taper';
  if (ratio >= 1.45) return 'İyi';
  if (ratio >= 1.3) return 'Orta';
  return 'Geliştirilebilir';
}

export function getWaistHipHint(ratio: number) {
  if (ratio < 0.85) return 'İyi';
  if (ratio < 0.9) return 'Orta';
  return 'Yüksek';
}

export function formatTurkishDate(dateKey: string) {
  if (!dateKey) return '-';

  const [year, month, day] = dateKey.split('-').map(Number);
  if (!year || !month || !day) return dateKey;

  const date = new Date(year, month - 1, day);
  const currentYear = new Date().getFullYear();
  const includeYear = year !== currentYear;

  return date.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    weekday: 'long',
    ...(includeYear && { year: 'numeric' }),
  });
}

export function calculateMeasurementMetrics(params: {
  heightCm: number | null;
  weight: number | null;
  waist: number | null;
  neck: number | null;
  hip: number | null;
  shoulder: number | null;
  rightArm: number | null;
  leftArm: number | null;
}): MeasurementMetrics {
  const { heightCm, weight, waist, neck, hip, shoulder, rightArm, leftArm } = params;

  let bodyFatPercent = 0;
  let fatMassKg = 0;
  let leanMassKg = 0;
  let shoulderWaistRatio = 0;
  let waistHeightRatio = 0;
  let waistHipRatio = 0;
  let armDiffCm = 0;

  if (
    heightCm !== null &&
    heightCm > 0 &&
    weight !== null &&
    weight > 0 &&
    waist !== null &&
    waist > 0 &&
    neck !== null &&
    neck > 0 &&
    waist > neck
  ) {
    const waistIn = waist / 2.54;
    const neckIn = neck / 2.54;
    const heightIn = heightCm / 2.54;

    const rawBodyFat =
      86.01 * Math.log10(waistIn - neckIn) -
      70.041 * Math.log10(heightIn) +
      36.76;

    bodyFatPercent = clamp(rawBodyFat, 3, 60);
    fatMassKg = (weight * bodyFatPercent) / 100;
    leanMassKg = weight - fatMassKg;
  }

  if (shoulder !== null && shoulder > 0 && waist !== null && waist > 0) {
    shoulderWaistRatio = shoulder / waist;
  }

  if (waist !== null && waist > 0 && heightCm !== null && heightCm > 0) {
    waistHeightRatio = waist / heightCm;
  }

  if (waist !== null && waist > 0 && hip !== null && hip > 0) {
    waistHipRatio = waist / hip;
  }

  if (rightArm !== null && rightArm > 0 && leftArm !== null && leftArm > 0) {
    armDiffCm = Math.abs(rightArm - leftArm);
  }

  return {
    bodyFatPercent,
    fatMassKg,
    leanMassKg,
    shoulderWaistRatio,
    waistHeightRatio,
    waistHipRatio,
    armDiffCm,
  };
}

export function buildMeasurementCalculationItems(
  latest: MeasurementLikeRow | null
): MeasurementCalculationItem[] {
  if (!latest) return [];

  const items: MeasurementCalculationItem[] = [];

  if ((latest.body_fat_percent ?? 0) > 0) {
    items.push({
      label: 'Tahmini Yağ Oranı',
      value: `%${formatNumber(latest.body_fat_percent, 1)}`,
      hint: getBodyFatCategory(Number(latest.body_fat_percent)),
    });
  }

  if ((latest.fat_mass_kg ?? 0) > 0) {
    items.push({
      label: 'Yağ Kütlesi',
      value: `${formatNumber(latest.fat_mass_kg, 1)} kg`,
      hint: 'Toplam yağ tahmini',
    });
  }

  if ((latest.lean_mass_kg ?? 0) > 0) {
    items.push({
      label: 'Yağsız Kütle',
      value: `${formatNumber(latest.lean_mass_kg, 1)} kg`,
      hint: 'Kas + su + organlar',
    });
  }

  if ((latest.shoulder_waist_ratio ?? 0) > 0) {
    items.push({
      label: 'Omuz / Bel Oranı',
      value: formatNumber(latest.shoulder_waist_ratio, 2),
      hint: getShoulderWaistHint(Number(latest.shoulder_waist_ratio)),
    });
  }

  if ((latest.waist_height_ratio ?? 0) > 0) {
    items.push({
      label: 'Bel / Boy Oranı',
      value: formatNumber(latest.waist_height_ratio, 2),
      hint: getWaistHeightHint(Number(latest.waist_height_ratio)),
    });
  }

  if ((latest.waist_hip_ratio ?? 0) > 0) {
    items.push({
      label: 'Bel / Kalça Oranı',
      value: formatNumber(latest.waist_hip_ratio, 2),
      hint: getWaistHipHint(Number(latest.waist_hip_ratio)),
    });
  }

  if ((latest.arm_diff_cm ?? 0) >= 0.1) {
    const diff = Number(latest.arm_diff_cm);

    items.push({
      label: 'Kol Denge Farkı',
      value: `${formatNumber(diff, 1)} cm`,
      hint: diff <= 0.5 ? 'Dengeli' : 'Ufak fark var',
    });
  } else if ((latest.right_arm_cm ?? 0) > 0 && (latest.left_arm_cm ?? 0) > 0) {
    items.push({
      label: 'Kol Denge Farkı',
      value: `${formatNumber(latest.arm_diff_cm ?? 0, 1)} cm`,
      hint: 'Dengeli',
    });
  }

  return items;
}