import * as SQLite from 'expo-sqlite';
import { calculateRemainingTargets, calculateTargets, sumMacros } from '../services/calculator';

export const APP_STORAGE_NAMESPACE = 'kalori_asistanim_v1';
export const db = SQLite.openDatabaseSync(`${APP_STORAGE_NAMESPACE}.db`);

let initialized = false;
let dataRefreshVersion = 0;
const dataRefreshListeners = new Set<(version: number) => void>();

export const DEFAULT_DAY_START_HOUR = 4;

type PragmaTableInfoRow = {
  name: string;
};

type AppSettingsRow = {
  id: number;
  day_start_hour: number;
  updated_at: string;
};

type MealEntryMigrationRow = {
  id: number;
  date: string;
  created_at: string;
  eaten_at?: string | null;
  updated_at?: string | null;
  fitness_day?: string | null;
  day_id?: string | null;
};

type MeasurementMigrationRow = {
  id: number;
  date: string;
  created_at: string;
  measured_at?: string | null;
  updated_at?: string | null;
  fitness_day?: string | null;
};

type BodyMeasurementInput = {
  fitnessDay: string;
  measuredAtIso: string;
  note: string;
  weightKg: number;
  chestCm: number;
  waistCm: number;
  hipCm: number;
  shoulderCm: number;
  rightArmCm: number;
  leftArmCm: number;
  neckCm: number;
  rightLegCm: number;
  leftLegCm: number;
  bodyFatPercent: number;
  fatMassKg: number;
  leanMassKg: number;
  shoulderWaistRatio: number;
  waistHeightRatio: number;
  waistHipRatio: number;
  armDiffCm: number;
};

type BodyMeasurementUpdateInput = BodyMeasurementInput & {
  measurementId: number;
};

type SavedMealRow = {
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

type RecentMealRow = {
  meal_name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  created_at: string;
};

export type WaterLogSummary = {
  fitnessDay: string;
  totalMl: number;
  glassCount: number;
};

type SavedMealTemplateInput = {
  mealName: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  note: string;
  photoUri?: string;
};

// 📊 Günlük snapshot tipi
type DailySnapshot = {
  fitness_day: string;
  goal_mode: 'maintain' | 'lose' | 'cut' | 'gain' | 'bulk';
  calories_target: number;
  protein_target: number;
  carbs_target: number;
  fat_target: number;
  day_start_hour: number;
  day_end_hour?: number | null;
  total_calories: number;
  total_protein: number;
  total_carbs: number;
  total_fat: number;
  progress_percent: number;
  finalized_at?: string | null;
  created_at: string;
  updated_at: string;
};

type UserProfileRow = {
  gender: 'male' | 'female';
  age: number;
  height_cm: number;
  weight_kg: number;
  activity_level: 'low' | 'medium' | 'high' | 'very_high';
  goal_mode: 'maintain' | 'lose' | 'cut' | 'gain' | 'bulk';
};

export type HomeDailySummary = {
  fitnessDay: string;
  goalMode: UserProfileRow['goal_mode'];
  dayStartHour: number;
  caloriesTarget: number;
  proteinTarget: number;
  carbsTarget: number;
  fatTarget: number;
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
  remainingCalories: number;
  remainingProtein: number;
  remainingCarbs: number;
  remainingFat: number;
  progressPercent: number;
};

const DEFAULT_HOME_PROFILE_ROW: UserProfileRow = {
  gender: 'male',
  age: 25,
  height_cm: 178,
  weight_kg: 90,
  activity_level: 'medium',
  goal_mode: 'maintain',
};

const DEFAULT_USER_PROFILE_ROW: UserProfileRow = DEFAULT_HOME_PROFILE_ROW;

function tableExists(tableName: string): boolean {
  const row = db.getFirstSync<{ name: string }>(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = ? LIMIT 1;`,
    [tableName]
  );

  return Boolean(row);
}

function getExistingColumns(tableName: string): string[] {
  const rows = db.getAllSync<PragmaTableInfoRow>(`PRAGMA table_info(${tableName})`);
  return (rows ?? []).map((row) => row.name);
}

function ensureColumn(tableName: string, columnName: string, definition: string) {
  const existingColumns = getExistingColumns(tableName);

  if (!existingColumns.includes(columnName)) {
    db.execSync(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definition};`);
  }
}

function escapeSqlString(value: string): string {
  return value.replace(/'/g, "''");
}

function pad2(value: number): string {
  return value.toString().padStart(2, '0');
}

function toLocalDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

function getLocalMidnight(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

function safeDateFromInput(input?: string | number | Date | null): Date | null {
  if (!input) return null;

  const date = input instanceof Date ? new Date(input.getTime()) : new Date(input);
  if (Number.isNaN(date.getTime())) return null;

  return date;
}

function inferMiddayFromDateKey(dateKey?: string | null): Date | null {
  if (!dateKey) return null;

  const trimmed = dateKey.trim();
  if (!trimmed) return null;

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);

  if (!match) {
    return safeDateFromInput(trimmed);
  }

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);

  return new Date(year, month, day, 12, 0, 0, 0);
}

export function getNowIso() {
  return new Date().toISOString();
}

export function getFitnessDay(
  dateInput: string | number | Date,
  dayStartHour = DEFAULT_DAY_START_HOUR
): string {
  const date = safeDateFromInput(dateInput);

  if (!date) {
    return toLocalDateKey(new Date());
  }

  const shifted = new Date(date.getTime());

  if (shifted.getHours() < dayStartHour) {
    shifted.setDate(shifted.getDate() - 1);
  }

  return toLocalDateKey(shifted);
}

export function getActiveFitnessDay(dayStartHour = getDayStartHour()) {
  return getFitnessDay(new Date(), dayStartHour);
}

export function getTodayFitnessDay(dayStartHour = getDayStartHour()) {
  return getActiveFitnessDay(dayStartHour);
}

export function getActiveFitnessDayClosingTime(dayStartHour = getDayStartHour()) {
  const now = new Date();
  const activeDay = getActiveFitnessDay(dayStartHour);
  const activeDayDate = inferMiddayFromDateKey(activeDay) ?? now;

  return new Date(
    activeDayDate.getFullYear(),
    activeDayDate.getMonth(),
    activeDayDate.getDate() + 1,
    dayStartHour,
    0,
    0,
    0
  );
}

export function isActiveFitnessDay(fitnessDay: string, dayStartHour = getDayStartHour()) {
  return fitnessDay.trim() === getActiveFitnessDay(dayStartHour);
}

export function isClosedFitnessDay(fitnessDay: string, dayStartHour = getDayStartHour()) {
  return !isActiveFitnessDay(fitnessDay, dayStartHour);
}

export function getDayStartHour(): number {
  if (!tableExists('app_settings')) {
    return DEFAULT_DAY_START_HOUR;
  }

  const row = db.getFirstSync<AppSettingsRow>(
    `SELECT id, day_start_hour, updated_at FROM app_settings WHERE id = 1 LIMIT 1;`
  );

  if (!row) return DEFAULT_DAY_START_HOUR;

  const hour = Number(row.day_start_hour);
  if (Number.isNaN(hour)) return DEFAULT_DAY_START_HOUR;

  return Math.min(12, Math.max(0, hour));
}

function getProfileRow(): UserProfileRow | null {
  if (!tableExists('user_profile')) {
    return null;
  }

  return db.getFirstSync<UserProfileRow>('SELECT * FROM user_profile WHERE id = 1');
}

export function ensureDefaultProfile(): UserProfileRow {
  const existingProfile = getProfileRow();

  if (existingProfile) {
    return existingProfile;
  }

  const nowIso = getNowIso();
  updateUserProfileRow(DEFAULT_USER_PROFILE_ROW, nowIso);
  console.warn('User profile was missing. Default profile has been created.');

  return DEFAULT_USER_PROFILE_ROW;
}

export function subscribeDataRefresh(listener: (version: number) => void) {
  dataRefreshListeners.add(listener);

  return () => {
    dataRefreshListeners.delete(listener);
  };
}

function notifyDataRefresh() {
  dataRefreshVersion += 1;

  for (const listener of dataRefreshListeners) {
    try {
      listener(dataRefreshVersion);
    } catch (error) {
      console.warn('Data refresh listener failed', error);
    }
  }
}

export function triggerDataRefresh() {
  notifyDataRefresh();
}

function runInTransaction<T>(operation: () => T): T {
  db.execSync('BEGIN TRANSACTION;');

  try {
    const result = operation();
    db.execSync('COMMIT;');
    return result;
  } catch (error) {
    db.execSync('ROLLBACK;');
    throw error;
  }
}

function toSafeNumber(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toSafeString(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function getDayMacroTotals(fitnessDay: string) {
  const meals = db.getAllSync<{ calories: number; protein: number; carbs: number; fat: number }>(
    'SELECT calories, protein, carbs, fat FROM meal_entries WHERE fitness_day = ?',
    [fitnessDay]
  );

  return sumMacros(meals ?? []);
}

function assertActiveFitnessDayMutable(fitnessDay: string) {
  const normalizedDay = fitnessDay.trim();

  if (!normalizedDay || isClosedFitnessDay(normalizedDay)) {
    throw new Error('Only the active fitness day can be changed.');
  }

  return normalizedDay;
}

function updateUserProfileRow(input: UserProfileRow, updatedAt = getNowIso()) {
  db.runSync(
    `INSERT OR REPLACE INTO user_profile
     (id, gender, age, height_cm, weight_kg, activity_level, goal_mode, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      1,
      input.gender,
      input.age,
      input.height_cm,
      input.weight_kg,
      input.activity_level,
      input.goal_mode,
      updatedAt,
    ]
  );
}

function getLatestBodyMeasurementRow() {
  return db.getFirstSync<{
    id: number;
    weight_kg: number | null;
    fitness_day: string | null;
    date: string | null;
    measured_at: string | null;
    created_at: string | null;
  }>(
    `SELECT id, weight_kg, fitness_day, date, measured_at, created_at
     FROM body_measurements
     ORDER BY
       COALESCE(NULLIF(fitness_day, ''), date, '') DESC,
       COALESCE(NULLIF(measured_at, ''), created_at, '') DESC,
       id DESC
     LIMIT 1`
  );
}

function syncProfileWeightFromLatestMeasurement(updatedAt = getNowIso()) {
  const latestMeasurement = getLatestBodyMeasurementRow();

  if (!(latestMeasurement?.weight_kg && latestMeasurement.weight_kg > 0)) {
    return;
  }

  const profile = getProfileRow();

  if (!profile || profile.weight_kg === latestMeasurement.weight_kg) {
    return;
  }

  updateUserProfileRow(
    {
      ...profile,
      weight_kg: latestMeasurement.weight_kg,
    },
    updatedAt
  );

  syncActiveDayState();
}

function assertMeasurementDateAllowed(dateKey: string) {
  const normalizedDate = dateKey.trim();

  if (!normalizedDate) {
    throw new Error('Measurement date is required.');
  }

  if (normalizedDate > getTodayFitnessDay()) {
    throw new Error('Future measurement dates are not allowed.');
  }

  return normalizedDate;
}

function upsertActiveDaySnapshotFromCurrentProfile(fitnessDay: string): DailySnapshot {
  const normalizedDay = assertActiveFitnessDayMutable(fitnessDay);
  const profileRow = ensureDefaultProfile();

  const targets = calculateTargets(profileRow);
  const totals = getDayMacroTotals(normalizedDay);
  const progress = targets.calories > 0 ? (totals.calories / targets.calories) * 100 : 0;
  const dayStartHour = getDayStartHour();
  const nowIso = getNowIso();
  const existing = getDailySnapshot(normalizedDay);

  if (existing) {
    db.runSync(
      `UPDATE daily_snapshots
       SET
         goal_mode = ?,
         calories_target = ?,
         protein_target = ?,
         carbs_target = ?,
         fat_target = ?,
         day_start_hour = ?,
         total_calories = ?,
         total_protein = ?,
         total_carbs = ?,
         total_fat = ?,
         progress_percent = ?,
         updated_at = ?
       WHERE fitness_day = ?`,
      [
        profileRow.goal_mode,
        targets.calories,
        targets.protein,
        targets.carbs,
        targets.fat,
        dayStartHour,
        totals.calories,
        totals.protein,
        totals.carbs,
        totals.fat,
        progress,
        nowIso,
        normalizedDay,
      ]
    );
  } else {
    db.runSync(
      `INSERT INTO daily_snapshots (
        fitness_day,
        goal_mode,
        calories_target,
        protein_target,
        carbs_target,
        fat_target,
        day_start_hour,
        total_calories,
        total_protein,
        total_carbs,
        total_fat,
        progress_percent,
        created_at,
        updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        normalizedDay,
        profileRow.goal_mode,
        targets.calories,
        targets.protein,
        targets.carbs,
        targets.fat,
        dayStartHour,
        totals.calories,
        totals.protein,
        totals.carbs,
        totals.fat,
        progress,
        nowIso,
        nowIso,
      ]
    );
  }

  upsertDailyCalorieProgress(normalizedDay, totals.calories, targets.calories);

  const snapshot = getDailySnapshot(normalizedDay);

  if (!snapshot) {
    throw new Error(`Snapshot could not be loaded for active day ${normalizedDay}.`);
  }

  return snapshot;
}

export function syncActiveDayState() {
  try {
    return upsertActiveDaySnapshotFromCurrentProfile(getActiveFitnessDay());
  } catch (error) {
    console.warn('Active day state could not be synced.', error);
    return getDailySnapshot(getActiveFitnessDay()) ?? buildFallbackDailySnapshot(getActiveFitnessDay());
  }
}

export function setDayStartHour(dayStartHour: number) {
  const normalizedHour = Math.min(12, Math.max(0, Math.floor(dayStartHour)));
  const previousDayStartHour = getDayStartHour();

  if (previousDayStartHour === normalizedHour) {
    return;
  }

  const nowIso = getNowIso();

  runInTransaction(() => {
    db.execSync(`
      INSERT INTO app_settings (id, day_start_hour, updated_at)
      VALUES (1, ${normalizedHour}, '${escapeSqlString(nowIso)}')
      ON CONFLICT(id) DO UPDATE SET
        day_start_hour = excluded.day_start_hour,
        updated_at = excluded.updated_at;
    `);

    syncActiveDayState();
  });

  notifyDataRefresh();

  // Sonraki öğünler için yeni dayStartHour geçerli olsun.
  // Eski fitness_day değerleri aynı kalsın; böylece geçmiş verilerin
  // “geçişte kayması” önlenir.
}

export function updateUserProfile(input: UserProfileRow) {
  const nowIso = getNowIso();

  runInTransaction(() => {
    updateUserProfileRow(input, nowIso);
    syncActiveDayState();
  });

  notifyDataRefresh();
}

export function addWaterGlass(amountMl = 250): WaterLogSummary {
  const normalizedAmount = Math.max(0, Math.round(Number(amountMl) || 0));
  const fitnessDay = getActiveFitnessDay();
  const nowIso = getNowIso();

  if (normalizedAmount <= 0) {
    return getWaterLogSummary(fitnessDay);
  }

  db.runSync(
    `INSERT INTO water_logs (fitness_day, amount_ml, created_at)
     VALUES (?, ?, ?)`,
    [fitnessDay, normalizedAmount, nowIso]
  );

  notifyDataRefresh();
  return getWaterLogSummary(fitnessDay);
}

export function getWaterLogSummary(fitnessDay = getActiveFitnessDay()): WaterLogSummary {
  const normalizedDay = fitnessDay.trim() || getActiveFitnessDay();
  const row = db.getFirstSync<{ total_ml: number }>(
    `SELECT COALESCE(SUM(amount_ml), 0) AS total_ml
     FROM water_logs
     WHERE fitness_day = ?`,
    [normalizedDay]
  );
  const totalMl = Number(row?.total_ml ?? 0);

  return {
    fitnessDay: normalizedDay,
    totalMl,
    glassCount: Math.round(totalMl / 250),
  };
}

export function getDailyCalorieProgress(fitnessDay: string) {
  const row = db.getFirstSync<{
    total_calories: number;
    target_calories: number;
    progress_percent: number;
  }>(
    `SELECT total_calories, target_calories, progress_percent
     FROM daily_progress
     WHERE fitness_day = ?`,
    [fitnessDay]
  );

  if (!row) return null;

  return {
    total_calories: Number(row.total_calories ?? 0),
    target_calories: Number(row.target_calories ?? 0),
    progress_percent: Number(row.progress_percent ?? 0),
  };
}

export function upsertDailyCalorieProgress(
  fitnessDay: string,
  totalCalories: number,
  targetCalories: number
) {
  const normalizedTotal = Number(totalCalories ?? 0);
  const normalizedTarget = Number(targetCalories ?? 0);
  
  // Progress %'si SADECE kalori temel alır
  // (total_calories / target_calories) * 100
  // Makrolar hiçbir şekilde etkilemez
  const progressPercent =
    normalizedTarget > 0 ? (normalizedTotal / normalizedTarget) * 100 : 0;
  const nowIso = getNowIso();

  db.execSync(`
    INSERT INTO daily_progress
      (fitness_day, total_calories, target_calories, progress_percent, updated_at)
    VALUES
      ('${escapeSqlString(fitnessDay)}', ${normalizedTotal}, ${normalizedTarget}, ${progressPercent}, '${escapeSqlString(nowIso)}')
    ON CONFLICT(fitness_day)
    DO UPDATE SET
      total_calories = excluded.total_calories,
      target_calories = excluded.target_calories,
      progress_percent = excluded.progress_percent,
      updated_at = excluded.updated_at;
  `);

  return {
    fitness_day: fitnessDay,
    total_calories: normalizedTotal,
    target_calories: normalizedTarget,
    progress_percent: progressPercent,
    updated_at: nowIso,
  };
}

export function recalculateDay(fitnessDay: string) {
  const normalizedDay = fitnessDay.trim();

  if (!normalizedDay) {
    return null;
  }

  if (isClosedFitnessDay(normalizedDay)) {
    return getDailySnapshot(normalizedDay);
  }

  return syncActiveDayState();
}

function rebuildDailyProgress() {
  syncActiveDayState();
}

function ensureDefaultAppSettings() {
  const nowIso = getNowIso();

  db.execSync(`
    INSERT INTO app_settings (id, day_start_hour, updated_at)
    VALUES (1, ${DEFAULT_DAY_START_HOUR}, '${escapeSqlString(nowIso)}')
    ON CONFLICT(id) DO NOTHING;
  `);
}

function buildFallbackDailySnapshot(fitnessDay: string): DailySnapshot {
  const normalizedDay = fitnessDay.trim() || getActiveFitnessDay();
  const dayStartHour = getDayStartHour();
  const targets = calculateTargets(DEFAULT_USER_PROFILE_ROW);
  const totals = tableExists('meal_entries')
    ? getDayMacroTotals(normalizedDay)
    : { calories: 0, protein: 0, carbs: 0, fat: 0 };
  const progress = targets.calories > 0 ? (totals.calories / targets.calories) * 100 : 0;
  const nowIso = getNowIso();

  return {
    fitness_day: normalizedDay,
    goal_mode: DEFAULT_USER_PROFILE_ROW.goal_mode,
    calories_target: targets.calories,
    protein_target: targets.protein,
    carbs_target: targets.carbs,
    fat_target: targets.fat,
    day_start_hour: dayStartHour,
    day_end_hour: null,
    total_calories: totals.calories,
    total_protein: totals.protein,
    total_carbs: totals.carbs,
    total_fat: totals.fat,
    progress_percent: progress,
    finalized_at: null,
    created_at: nowIso,
    updated_at: nowIso,
  };
}

function backfillMealEntries() {
  const dayStartHour = getDayStartHour();

  const rows = db.getAllSync<MealEntryMigrationRow>(`
    SELECT id, date, created_at, eaten_at, updated_at, fitness_day
    FROM meal_entries
    ORDER BY id ASC;
  `);

  db.execSync('BEGIN TRANSACTION;');

  try {
    for (const row of rows ?? []) {
      const eatenAt =
        safeDateFromInput(row.eaten_at) ??
        safeDateFromInput(row.created_at) ??
        inferMiddayFromDateKey(row.date);

      const eatenAtIso = eatenAt?.toISOString() ?? row.eaten_at ?? '';
      const inferredFitnessDay =
        eatenAt != null ? getFitnessDay(eatenAt, dayStartHour) : normalizeDateString(row.date);
      const fitnessDay = row.fitness_day?.trim() || inferredFitnessDay;
      const updatedAt =
        safeDateFromInput(row.updated_at)?.toISOString() ??
        safeDateFromInput(row.created_at)?.toISOString() ??
        eatenAtIso;

      if (row.eaten_at && row.updated_at && row.fitness_day && row.day_id) {
        continue;
      }

      db.execSync(`
        UPDATE meal_entries
        SET
          eaten_at = '${escapeSqlString(row.eaten_at || eatenAtIso)}',
          updated_at = '${escapeSqlString(row.updated_at || updatedAt)}',
          fitness_day = '${escapeSqlString(fitnessDay)}',
          date = '${escapeSqlString(row.date || fitnessDay)}',
          day_id = '${escapeSqlString(row.day_id?.trim() || fitnessDay)}'
        WHERE id = ${row.id};
      `);
    }

    db.execSync('COMMIT;');
  } catch (error) {
    db.execSync('ROLLBACK;');
    throw error;
  }
}

// 📊 Tüm fitness_day'ler için snapshot'lar oluştur (migration)
function backfillDailySnapshots() {
  syncActiveDayState();
  

      // 📊 Snapshot zaten varsa atla

      // ✅ O gün için öğünleri al

      // 🔒 Snapshot'ı kaydet
}

function backfillBodyMeasurements() {
  const dayStartHour = getDayStartHour();

  const rows = db.getAllSync<MeasurementMigrationRow>(`
    SELECT id, date, created_at, measured_at, updated_at, fitness_day
    FROM body_measurements
    ORDER BY id ASC;
  `);

  db.execSync('BEGIN TRANSACTION;');

  try {
    for (const row of rows ?? []) {
      const measuredAt =
        safeDateFromInput(row.measured_at) ??
        safeDateFromInput(row.created_at) ??
        inferMiddayFromDateKey(row.date);

      const measuredAtIso = measuredAt?.toISOString() ?? row.measured_at ?? '';
      const inferredFitnessDay =
        measuredAt != null ? getFitnessDay(measuredAt, dayStartHour) : normalizeDateString(row.date);
      const fitnessDay = row.fitness_day?.trim() || inferredFitnessDay;
      const updatedAt =
        safeDateFromInput(row.updated_at)?.toISOString() ??
        safeDateFromInput(row.created_at)?.toISOString() ??
        measuredAtIso;

      if (row.measured_at && row.updated_at && row.fitness_day) {
        continue;
      }

      db.execSync(`
        UPDATE body_measurements
        SET
          measured_at = '${escapeSqlString(row.measured_at || measuredAtIso)}',
          updated_at = '${escapeSqlString(row.updated_at || updatedAt)}',
          fitness_day = '${escapeSqlString(fitnessDay)}',
          date = '${escapeSqlString(row.date || fitnessDay)}'
        WHERE id = ${row.id};
      `);
    }

    db.execSync('COMMIT;');
  } catch (error) {
    db.execSync('ROLLBACK;');
    throw error;
  }
}

export function rebuildMealEntryFitnessDays(dayStartHour = getDayStartHour()) {
  const rows = db.getAllSync<{ id: number; eaten_at: string; created_at: string }>(`
    SELECT id, eaten_at, created_at
    FROM meal_entries
    ORDER BY id ASC;
  `);

  db.execSync('BEGIN TRANSACTION;');

  try {
    for (const row of rows ?? []) {
      const baseDate =
        safeDateFromInput(row.eaten_at) ??
        safeDateFromInput(row.created_at) ??
        new Date();

      const fitnessDay = getFitnessDay(baseDate, dayStartHour);

      if (!isActiveFitnessDay(fitnessDay, dayStartHour)) {
        continue;
      }

      db.execSync(`
        UPDATE meal_entries
        SET
          fitness_day = '${escapeSqlString(fitnessDay)}',
          date = '${escapeSqlString(fitnessDay)}'
        WHERE id = ${row.id};
      `);
    }

    db.execSync('COMMIT;');
  } catch (error) {
    db.execSync('ROLLBACK;');
    throw error;
  }
}

export function rebuildMeasurementFitnessDays(dayStartHour = getDayStartHour()) {
  const rows = db.getAllSync<{ id: number; measured_at: string; created_at: string }>(`
    SELECT id, measured_at, created_at
    FROM body_measurements
    ORDER BY id ASC;
  `);

  db.execSync('BEGIN TRANSACTION;');

  try {
    for (const row of rows ?? []) {
      const baseDate =
        safeDateFromInput(row.measured_at) ??
        safeDateFromInput(row.created_at) ??
        new Date();

      const fitnessDay = getFitnessDay(baseDate, dayStartHour);

      if (!isActiveFitnessDay(fitnessDay, dayStartHour)) {
        continue;
      }

      db.execSync(`
        UPDATE body_measurements
        SET
          fitness_day = '${escapeSqlString(fitnessDay)}',
          date = '${escapeSqlString(fitnessDay)}'
        WHERE id = ${row.id};
      `);
    }

    db.execSync('COMMIT;');
  } catch (error) {
    db.execSync('ROLLBACK;');
    throw error;
  }
}

function normalizeDateString(dateString: string): string {
  return toLocalDateKey(new Date(dateString));
}

export function rebuildDailyProgressForDays(fitnessDays: string[]) {
  const uniqueDays = Array.from(new Set(fitnessDays.map((d) => d.trim()).filter(Boolean)));

  const profileRow = db.getFirstSync<{
    gender: 'male' | 'female';
    age: number;
    height_cm: number;
    weight_kg: number;
    activity_level: 'low' | 'medium' | 'high' | 'very_high';
    goal_mode: 'maintain' | 'lose' | 'cut' | 'gain' | 'bulk';
  }>('SELECT * FROM user_profile WHERE id = 1')!;

  if (!profileRow) {
    return;
  }

  const targetCalories = calculateTargets(profileRow).calories;

  for (const day of uniqueDays) {
    if (!isActiveFitnessDay(day)) {
      continue;
    }

    const rows = db.getAllSync<{ calories?: number | null }>(
      'SELECT calories FROM meal_entries WHERE fitness_day = ?',
      [day]
    );

    const totals = sumMacros(rows ?? []);
    upsertDailyCalorieProgress(day, totals.calories, targetCalories);
  }
}

export function rebuildMealEntryFitnessDaysFromDate(
  dayStartHour = getDayStartHour(),
  fromDate: Date
): string[] {
  const fromIso = fromDate.toISOString();

  const rows = db.getAllSync<{
    id: number;
    eaten_at: string;
    created_at: string;
    fitness_day: string;
  }>(
    `SELECT id, eaten_at, created_at, fitness_day
     FROM meal_entries
     WHERE eaten_at >= ? OR created_at >= ?
     ORDER BY id ASC`,
    [fromIso, fromIso]
  );

  const changedDays = new Set<string>();

  db.execSync('BEGIN TRANSACTION;');

  try {
    for (const row of rows ?? []) {
      const baseDate =
        safeDateFromInput(row.eaten_at) ??
        safeDateFromInput(row.created_at) ??
        new Date();

      const newFitnessDay = getFitnessDay(baseDate, dayStartHour);

      if (newFitnessDay !== row.fitness_day) {
        if (!isActiveFitnessDay(row.fitness_day || newFitnessDay, dayStartHour)) {
          continue;
        }

        changedDays.add(row.fitness_day || '');
        changedDays.add(newFitnessDay);

        db.execSync(`
          UPDATE meal_entries
          SET
            fitness_day = '${escapeSqlString(newFitnessDay)}',
            date = '${escapeSqlString(newFitnessDay)}'
          WHERE id = ${row.id};
        `);
      }
    }

    db.execSync('COMMIT;');
  } catch (error) {
    db.execSync('ROLLBACK;');
    throw error;
  }

  return Array.from(changedDays).filter(Boolean);
}

export function rebuildMeasurementFitnessDaysFromDate(
  dayStartHour = getDayStartHour(),
  fromDate: Date
): string[] {
  const fromIso = fromDate.toISOString();

  const rows = db.getAllSync<{
    id: number;
    measured_at: string;
    created_at: string;
    fitness_day: string;
  }>(
    `SELECT id, measured_at, created_at, fitness_day
     FROM body_measurements
     WHERE measured_at >= ? OR created_at >= ?
     ORDER BY id ASC`,
    [fromIso, fromIso]
  );

  const changedDays = new Set<string>();

  db.execSync('BEGIN TRANSACTION;');

  try {
    for (const row of rows ?? []) {
      const baseDate =
        safeDateFromInput(row.measured_at) ??
        safeDateFromInput(row.created_at) ??
        new Date();

      const newFitnessDay = getFitnessDay(baseDate, dayStartHour);

      if (newFitnessDay !== row.fitness_day) {
        if (!isActiveFitnessDay(row.fitness_day || newFitnessDay, dayStartHour)) {
          continue;
        }

        changedDays.add(row.fitness_day || '');
        changedDays.add(newFitnessDay);

        db.execSync(`
          UPDATE body_measurements
          SET
            fitness_day = '${escapeSqlString(newFitnessDay)}',
            date = '${escapeSqlString(newFitnessDay)}'
          WHERE id = ${row.id};
        `);
      }
    }

    db.execSync('COMMIT;');
  } catch (error) {
    db.execSync('ROLLBACK;');
    throw error;
  }

  return Array.from(changedDays).filter(Boolean);
}

export function initDatabase() {
  if (initialized) return;

  db.execSync(`
    CREATE TABLE IF NOT EXISTS user_profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      gender TEXT NOT NULL,
      age INTEGER NOT NULL,
      height_cm REAL NOT NULL,
      weight_kg REAL NOT NULL,
      activity_level TEXT NOT NULL,
      goal_mode TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  db.execSync(`
    CREATE TABLE IF NOT EXISTS app_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      day_start_hour INTEGER NOT NULL DEFAULT 4,
      updated_at TEXT NOT NULL
    );
  `);

  db.execSync(`
    CREATE TABLE IF NOT EXISTS meal_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      fitness_day TEXT NOT NULL DEFAULT '',
      note TEXT NOT NULL DEFAULT '',
      photo_uri TEXT NOT NULL DEFAULT '',
      meal_name TEXT NOT NULL DEFAULT '',
      calories REAL NOT NULL DEFAULT 0,
      protein REAL NOT NULL DEFAULT 0,
      carbs REAL NOT NULL DEFAULT 0,
      fat REAL NOT NULL DEFAULT 0,
      eaten_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT ''
    );
  `);

  db.execSync(`
    CREATE TABLE IF NOT EXISTS body_measurements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      fitness_day TEXT NOT NULL DEFAULT '',
      weight_kg REAL DEFAULT 0,
      chest_cm REAL DEFAULT 0,
      waist_cm REAL DEFAULT 0,
      hip_cm REAL DEFAULT 0,
      shoulder_cm REAL DEFAULT 0,
      right_arm_cm REAL DEFAULT 0,
      left_arm_cm REAL DEFAULT 0,
      neck_cm REAL DEFAULT 0,
      right_leg_cm REAL DEFAULT 0,
      left_leg_cm REAL DEFAULT 0,
      note TEXT NOT NULL DEFAULT '',
      measured_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT ''
    );
  `);

  db.execSync(`
    CREATE TABLE IF NOT EXISTS saved_meals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      meal_name TEXT NOT NULL,
      calories REAL NOT NULL DEFAULT 0,
      protein REAL NOT NULL DEFAULT 0,
      carbs REAL NOT NULL DEFAULT 0,
      fat REAL NOT NULL DEFAULT 0,
      note TEXT NOT NULL DEFAULT '',
      photo_uri TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
  `);

  db.execSync(`
    CREATE TABLE IF NOT EXISTS daily_progress (
      fitness_day TEXT PRIMARY KEY,
      total_calories REAL NOT NULL DEFAULT 0,
      target_calories REAL NOT NULL DEFAULT 0,
      progress_percent REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
  `);

  // 📊 Günlük snapshot tablosu - her gün için hedef ve ayarları kaydeder
  db.execSync(`
    CREATE TABLE IF NOT EXISTS water_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fitness_day TEXT NOT NULL,
      amount_ml INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  db.execSync(`
    CREATE TABLE IF NOT EXISTS daily_snapshots (
      fitness_day TEXT PRIMARY KEY,
      goal_mode TEXT NOT NULL,
      calories_target REAL NOT NULL,
      protein_target REAL NOT NULL,
      carbs_target REAL NOT NULL,
      fat_target REAL NOT NULL,
      day_start_hour INTEGER NOT NULL,
      day_end_hour INTEGER,
      total_calories REAL DEFAULT 0,
      total_protein REAL DEFAULT 0,
      total_carbs REAL DEFAULT 0,
      total_fat REAL DEFAULT 0,
      progress_percent REAL DEFAULT 0,
      finalized_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  ensureColumn('meal_entries', 'fitness_day', `TEXT NOT NULL DEFAULT ''`);
  ensureColumn('meal_entries', 'eaten_at', `TEXT NOT NULL DEFAULT ''`);
  ensureColumn('meal_entries', 'updated_at', `TEXT NOT NULL DEFAULT ''`);
  ensureColumn('meal_entries', 'day_id', `TEXT`); // Snapshot'a bağlantı

  ensureColumn('body_measurements', 'body_fat_percent', 'REAL DEFAULT 0');
  ensureColumn('body_measurements', 'fat_mass_kg', 'REAL DEFAULT 0');
  ensureColumn('body_measurements', 'lean_mass_kg', 'REAL DEFAULT 0');
  ensureColumn('body_measurements', 'shoulder_waist_ratio', 'REAL DEFAULT 0');
  ensureColumn('body_measurements', 'waist_height_ratio', 'REAL DEFAULT 0');
  ensureColumn('body_measurements', 'waist_hip_ratio', 'REAL DEFAULT 0');
  ensureColumn('body_measurements', 'arm_diff_cm', 'REAL DEFAULT 0');
  ensureColumn('body_measurements', 'fitness_day', `TEXT NOT NULL DEFAULT ''`);
  ensureColumn('body_measurements', 'measured_at', `TEXT NOT NULL DEFAULT ''`);
  ensureColumn('body_measurements', 'updated_at', `TEXT NOT NULL DEFAULT ''`);

  ensureDefaultAppSettings();
  ensureDefaultProfile();

  // 📚 Geçmiş öğünleri snapshot'lara bağla (migration)
  backfillMealEntries();
  backfillDailySnapshots();
  backfillBodyMeasurements();
  rebuildDailyProgress();

  db.execSync(`
    CREATE INDEX IF NOT EXISTS idx_meal_entries_fitness_day
    ON meal_entries(fitness_day);
  `);

  db.execSync(`
    CREATE INDEX IF NOT EXISTS idx_meal_entries_eaten_at
    ON meal_entries(eaten_at);
  `);

  db.execSync(`
    CREATE INDEX IF NOT EXISTS idx_body_measurements_fitness_day
    ON body_measurements(fitness_day);
  `);

  db.execSync(`
    CREATE INDEX IF NOT EXISTS idx_body_measurements_measured_at
    ON body_measurements(measured_at);
  `);

  db.execSync(`
    CREATE INDEX IF NOT EXISTS idx_water_logs_fitness_day
    ON water_logs(fitness_day);
  `);

  initialized = true;
}

// 📊 Belirli bir gün için snapshot al veya oluştur
export function repairLocalDatabase() {
  initialized = false;
  initDatabase();
  return syncActiveDayState();
}

export function resetLocalDatabase() {
  initialized = false;

  db.execSync(`
    DROP TABLE IF EXISTS daily_snapshots;
    DROP TABLE IF EXISTS daily_progress;
    DROP TABLE IF EXISTS water_logs;
    DROP TABLE IF EXISTS meal_entries;
    DROP TABLE IF EXISTS body_measurements;
    DROP TABLE IF EXISTS saved_meals;
    DROP TABLE IF EXISTS app_settings;
    DROP TABLE IF EXISTS user_profile;
  `);

  initDatabase();
}

export function getOrCreateDailySnapshot(fitnessDay: string): DailySnapshot {
  if (!isActiveFitnessDay(fitnessDay)) {
    const existingSnapshot = getDailySnapshot(fitnessDay);

    if (!existingSnapshot) {
      throw new Error('Closed fitness days cannot create new snapshots.');
    }

    return existingSnapshot;
  }
  // Mevcut snapshot'ı kontrol et
  const existing = db.getFirstSync<DailySnapshot>(
    'SELECT * FROM daily_snapshots WHERE fitness_day = ?',
    [fitnessDay]
  );

  if (existing) {
    return existing;
  }

  return upsertActiveDaySnapshotFromCurrentProfile(fitnessDay);

  // Yeni snapshot oluştur (mevcut profil ve ayarlarla)

}

export function createMealEntry(
  input: {
  fitnessDay: string;
  note: string;
  photoUri?: string;
  mealName: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  eatenAtIso: string;
},
  options?: { notifyListeners?: boolean }
) {
  assertActiveFitnessDayMutable(input.fitnessDay);
  const nowIso = getNowIso();
  const photoUri = toSafeString(input.photoUri);
  runInTransaction(() => {
    db.runSync(
      `INSERT INTO meal_entries
       (
         date,
         fitness_day,
         day_id,
         note,
         photo_uri,
         meal_name,
         calories,
         protein,
         carbs,
         fat,
         eaten_at,
         created_at,
         updated_at
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        input.fitnessDay,
        input.fitnessDay,
        input.fitnessDay,
        input.note,
        photoUri,
        input.mealName,
        input.calories,
        input.protein,
        input.carbs,
        input.fat,
        input.eatenAtIso,
        nowIso,
        nowIso,
      ]
    );

    recalculateDay(input.fitnessDay);
  });

  if (options?.notifyListeners !== false) {
    notifyDataRefresh();
  }
}

export function updateMealEntry(input: {
  mealId: number;
  mealName: string;
  note: string;
  photoUri?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  eatenAtIso: string;
}) {
  const meal = db.getFirstSync<{
    fitness_day: string;
    note: string;
    photo_uri: string;
    meal_name: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    eaten_at: string;
  }>(
    'SELECT fitness_day, note, photo_uri, meal_name, calories, protein, carbs, fat, eaten_at FROM meal_entries WHERE id = ?',
    [input.mealId]
  );

  if (!meal) {
    throw new Error(`Meal not found with id ${input.mealId}`);
  }

  assertActiveFitnessDayMutable(meal.fitness_day);

  const nextFitnessDay = getFitnessDay(input.eatenAtIso, getDayStartHour());
  const photoUri = toSafeString(input.photoUri);
  if (nextFitnessDay !== meal.fitness_day) {
    throw new Error('Meal time must stay within the active fitness day.');
  }
  assertActiveFitnessDayMutable(nextFitnessDay);
  const shouldUpdate =
    meal.fitness_day !== nextFitnessDay ||
    toSafeString(meal.note) !== input.note ||
    toSafeString(meal.photo_uri) !== photoUri ||
    toSafeString(meal.meal_name) !== input.mealName ||
    toSafeNumber(meal.calories) !== toSafeNumber(input.calories) ||
    toSafeNumber(meal.protein) !== toSafeNumber(input.protein) ||
    toSafeNumber(meal.carbs) !== toSafeNumber(input.carbs) ||
    toSafeNumber(meal.fat) !== toSafeNumber(input.fat) ||
    toSafeString(meal.eaten_at) !== input.eatenAtIso;

  if (!shouldUpdate) {
    return;
  }

  const nowIso = getNowIso();

  runInTransaction(() => {
    db.runSync(
      `UPDATE meal_entries
       SET
         date = ?,
         fitness_day = ?,
         day_id = ?,
         note = ?,
         photo_uri = ?,
         meal_name = ?,
         calories = ?,
         protein = ?,
         carbs = ?,
         fat = ?,
         eaten_at = ?,
         updated_at = ?
       WHERE id = ?`,
      [
        nextFitnessDay,
        nextFitnessDay,
        nextFitnessDay,
        input.note,
        photoUri,
        input.mealName,
        input.calories,
        input.protein,
        input.carbs,
        input.fat,
        input.eatenAtIso,
        nowIso,
        input.mealId,
      ]
    );

    recalculateDay(nextFitnessDay);
  });

  notifyDataRefresh();
}

// 🔒 Günü finalize et (kapakoyup immutable yap)
export function finalizeDailySnapshot(fitnessDay: string) {
  if (isClosedFitnessDay(fitnessDay)) {
    return getDailySnapshot(fitnessDay);
  }
  // Gün zaten finalize edildiyse başarısız ol
  const snapshot = db.getFirstSync<DailySnapshot>(
    'SELECT * FROM daily_snapshots WHERE fitness_day = ?',
    [fitnessDay]
  );

  if (!snapshot) {
    throw new Error(`Snapshot not found for day ${fitnessDay}`);
  }

  if (snapshot.finalized_at) {
    throw new Error(`Day ${fitnessDay} is already finalized`);
  }

  // O günün öğünleri topla
  const meals = db.getAllSync<{ calories: number; protein: number; carbs: number; fat: number }>(
    'SELECT calories, protein, carbs, fat FROM meal_entries WHERE fitness_day = ?',
    [fitnessDay]
  );

  const totals = sumMacros(meals ?? []);
  const progress = snapshot.calories_target > 0 ? (totals.calories / snapshot.calories_target) * 100 : 0;
  const nowIso = getNowIso();

  // Snapshot'ı güncelle (finalize)
  db.execSync(`
    UPDATE daily_snapshots
    SET
      total_calories = ${totals.calories},
      total_protein = ${totals.protein},
      total_carbs = ${totals.carbs},
      total_fat = ${totals.fat},
      progress_percent = ${progress},
      finalized_at = '${escapeSqlString(nowIso)}',
      updated_at = '${escapeSqlString(nowIso)}'
    WHERE fitness_day = '${escapeSqlString(fitnessDay)}';
  `);
}

// 📊 Snapshot verilerine göre progress hesapla
export function getSnapshotProgress(fitnessDay: string): number {
  const snapshot = db.getFirstSync<DailySnapshot>(
    'SELECT * FROM daily_snapshots WHERE fitness_day = ?',
    [fitnessDay]
  );

  if (!snapshot) return 0;

  return snapshot.progress_percent;
}

// 🔍 Gün finalized mi kontrol et
export function isDayFinalized(fitnessDay: string): boolean {
  if (isClosedFitnessDay(fitnessDay)) {
    return true;
  }
  const snapshot = db.getFirstSync<{ finalized_at: string | null }>(
    'SELECT finalized_at FROM daily_snapshots WHERE fitness_day = ?',
    [fitnessDay]
  );

  return !!snapshot?.finalized_at;
}

// 📊 Snapshot'ı al (oluşturmadan)
export function getDailySnapshot(fitnessDay: string): DailySnapshot | null {
  const snapshot = db.getFirstSync<DailySnapshot>(
    'SELECT * FROM daily_snapshots WHERE fitness_day = ?',
    [fitnessDay]
  );

  return snapshot || null;
}

function buildHomeDailySummary(
  fitnessDay: string,
  dayStartHour: number,
  goalMode: UserProfileRow['goal_mode'],
  targets: { calories: number; protein: number; carbs: number; fat: number },
  totals: { calories: number; protein: number; carbs: number; fat: number },
  progressPercent: number
): HomeDailySummary {
  const remaining = calculateRemainingTargets(targets, totals);

  return {
    fitnessDay,
    goalMode,
    dayStartHour,
    caloriesTarget: targets.calories,
    proteinTarget: targets.protein,
    carbsTarget: targets.carbs,
    fatTarget: targets.fat,
    totalCalories: totals.calories,
    totalProtein: totals.protein,
    totalCarbs: totals.carbs,
    totalFat: totals.fat,
    remainingCalories: remaining.calories,
    remainingProtein: remaining.protein,
    remainingCarbs: remaining.carbs,
    remainingFat: remaining.fat,
    progressPercent,
  };
}

export function getHomeDailySummary(fitnessDay = getActiveFitnessDay()): HomeDailySummary {
  const normalizedDay = fitnessDay.trim() || getActiveFitnessDay();
  const dayStartHour = getDayStartHour();
  const fallbackProfile = getProfileRow() ?? DEFAULT_HOME_PROFILE_ROW;
  const fallbackTargets = calculateTargets(fallbackProfile);
  const fallbackTotals = getDayMacroTotals(normalizedDay);

  if (isActiveFitnessDay(normalizedDay, dayStartHour)) {
    const snapshot = syncActiveDayState();

    return buildHomeDailySummary(
      snapshot.fitness_day,
      snapshot.day_start_hour,
      snapshot.goal_mode,
      {
        calories: Number(snapshot.calories_target ?? 0),
        protein: Number(snapshot.protein_target ?? 0),
        carbs: Number(snapshot.carbs_target ?? 0),
        fat: Number(snapshot.fat_target ?? 0),
      },
      {
        calories: Number(snapshot.total_calories ?? 0),
        protein: Number(snapshot.total_protein ?? 0),
        carbs: Number(snapshot.total_carbs ?? 0),
        fat: Number(snapshot.total_fat ?? 0),
      },
      Number(snapshot.progress_percent ?? 0)
    );
  }

  const snapshot = getDailySnapshot(normalizedDay);

  if (snapshot) {
    return buildHomeDailySummary(
      snapshot.fitness_day,
      Number(snapshot.day_start_hour ?? dayStartHour),
      snapshot.goal_mode,
      {
        calories: Number(snapshot.calories_target ?? 0),
        protein: Number(snapshot.protein_target ?? 0),
        carbs: Number(snapshot.carbs_target ?? 0),
        fat: Number(snapshot.fat_target ?? 0),
      },
      {
        calories: Number(snapshot.total_calories ?? 0),
        protein: Number(snapshot.total_protein ?? 0),
        carbs: Number(snapshot.total_carbs ?? 0),
        fat: Number(snapshot.total_fat ?? 0),
      },
      Number(snapshot.progress_percent ?? 0)
    );
  }

  const fallbackProgress =
    fallbackTargets.calories > 0 ? (fallbackTotals.calories / fallbackTargets.calories) * 100 : 0;

  return buildHomeDailySummary(
    normalizedDay,
    dayStartHour,
    fallbackProfile.goal_mode,
    fallbackTargets,
    fallbackTotals,
    fallbackProgress
  );
}

// 📊 Snapshot'ı güncelle (finalize etmeden) - bugün için
export function listSavedMeals() {
  const rows = db.getAllSync<SavedMealRow>(
    `SELECT id, meal_name, calories, protein, carbs, fat, note, photo_uri, created_at
     FROM saved_meals
     ORDER BY created_at DESC, id DESC`
  );

  return (rows ?? []).map((row) => ({
    id: toSafeNumber(row?.id),
    meal_name: toSafeString(row?.meal_name),
    calories: toSafeNumber(row?.calories),
    protein: toSafeNumber(row?.protein),
    carbs: toSafeNumber(row?.carbs),
    fat: toSafeNumber(row?.fat),
    note: toSafeString(row?.note),
    photo_uri: toSafeString(row?.photo_uri),
    created_at: toSafeString(row?.created_at),
  }));
}

export function createSavedMealTemplate(
  input: SavedMealTemplateInput,
  options?: { notifyListeners?: boolean }
) {
  const nowIso = getNowIso();
  const photoUri = toSafeString(input.photoUri);

  db.runSync(
    `INSERT INTO saved_meals
     (meal_name, calories, protein, carbs, fat, note, photo_uri, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      input.mealName,
      input.calories,
      input.protein,
      input.carbs,
      input.fat,
      input.note,
      photoUri,
      nowIso,
    ]
  );

  if (options?.notifyListeners !== false) {
    notifyDataRefresh();
  }
}

export function deleteSavedMealTemplate(savedMealId: number) {
  db.runSync('DELETE FROM saved_meals WHERE id = ?', [savedMealId]);
  notifyDataRefresh();
}

export function listRecentMeals() {
  const rows = db.getAllSync<RecentMealRow>(
    `SELECT meal_name, calories, protein, carbs, fat, COALESCE(eaten_at, created_at) AS created_at
     FROM meal_entries
     ORDER BY COALESCE(eaten_at, created_at) DESC, id DESC
     LIMIT 5`
  );

  return (rows ?? []).map((row) => ({
    meal_name: toSafeString(row?.meal_name),
    calories: toSafeNumber(row?.calories),
    protein: toSafeNumber(row?.protein),
    carbs: toSafeNumber(row?.carbs),
    fat: toSafeNumber(row?.fat),
    created_at: toSafeString(row?.created_at),
  }));
}

export function updateDailySnapshotTotals(fitnessDay: string): DailySnapshot | null {
  if (!isActiveFitnessDay(fitnessDay)) {
    return getDailySnapshot(fitnessDay);
  }
  // Snapshot varsa al
  const snapshot = db.getFirstSync<DailySnapshot>(
    'SELECT * FROM daily_snapshots WHERE fitness_day = ?',
    [fitnessDay]
  );

  if (!snapshot) {
    return null;
  }

  // O günün öğünleri topla
  const meals = db.getAllSync<{ calories: number; protein: number; carbs: number; fat: number }>(
    'SELECT calories, protein, carbs, fat FROM meal_entries WHERE fitness_day = ?',
    [fitnessDay]
  );

  const totals = sumMacros(meals ?? []);
  const progress = snapshot.calories_target > 0 ? (totals.calories / snapshot.calories_target) * 100 : 0;
  const nowIso = getNowIso();

  // Snapshot'ı güncelle (finalize etmeden)
  db.execSync(`
    UPDATE daily_snapshots
    SET
      total_calories = ${totals.calories},
      total_protein = ${totals.protein},
      total_carbs = ${totals.carbs},
      total_fat = ${totals.fat},
      progress_percent = ${progress},
      updated_at = '${escapeSqlString(nowIso)}'
    WHERE fitness_day = '${escapeSqlString(fitnessDay)}';
  `);

  // Güncellenmiş snapshot'ı döndür
  return getDailySnapshot(fitnessDay);
}

// 🗑️ Öğün sil (sadece aktif fitness day için)
export function deleteMealEntry(mealId: number): boolean {
  // Silinecek öğünü bul
  const meal = db.getFirstSync<{ fitness_day: string }>(
    'SELECT fitness_day FROM meal_entries WHERE id = ?',
    [mealId]
  );

  if (!meal) {
    throw new Error(`Meal not found with id ${mealId}`);
  }

  const fitnessDay = meal.fitness_day;
  assertActiveFitnessDayMutable(fitnessDay);

  runInTransaction(() => {
    db.runSync('DELETE FROM meal_entries WHERE id = ?', [mealId]);
    recalculateDay(fitnessDay);
  });

  notifyDataRefresh();

  return true;
}

export function createBodyMeasurement(input: BodyMeasurementInput) {
  const fitnessDay = assertMeasurementDateAllowed(input.fitnessDay);
  const nowIso = getNowIso();

  runInTransaction(() => {
    db.runSync(
      `INSERT INTO body_measurements
       (
         date,
         fitness_day,
         weight_kg,
         chest_cm,
         waist_cm,
         hip_cm,
         shoulder_cm,
         right_arm_cm,
         left_arm_cm,
         neck_cm,
         right_leg_cm,
         left_leg_cm,
         note,
         measured_at,
         created_at,
         updated_at,
         body_fat_percent,
         fat_mass_kg,
         lean_mass_kg,
         shoulder_waist_ratio,
         waist_height_ratio,
         waist_hip_ratio,
         arm_diff_cm
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        fitnessDay,
        fitnessDay,
        input.weightKg,
        input.chestCm,
        input.waistCm,
        input.hipCm,
        input.shoulderCm,
        input.rightArmCm,
        input.leftArmCm,
        input.neckCm,
        input.rightLegCm,
        input.leftLegCm,
        input.note,
        input.measuredAtIso,
        nowIso,
        nowIso,
        input.bodyFatPercent,
        input.fatMassKg,
        input.leanMassKg,
        input.shoulderWaistRatio,
        input.waistHeightRatio,
        input.waistHipRatio,
        input.armDiffCm,
      ]
    );

    syncProfileWeightFromLatestMeasurement(nowIso);
  });

  notifyDataRefresh();
}

export function updateBodyMeasurement(input: BodyMeasurementUpdateInput) {
  const measurement = db.getFirstSync<{ fitness_day: string | null; date: string | null }>(
    'SELECT fitness_day, date FROM body_measurements WHERE id = ?',
    [input.measurementId]
  );

  if (!measurement) {
    throw new Error(`Measurement not found with id ${input.measurementId}`);
  }

  const existingFitnessDay = (measurement.fitness_day || measurement.date || '').trim();
  const fitnessDay = assertMeasurementDateAllowed(input.fitnessDay.trim() || existingFitnessDay);
  const nowIso = getNowIso();

  runInTransaction(() => {
    db.runSync(
      `UPDATE body_measurements
       SET
         date = ?,
         fitness_day = ?,
         weight_kg = ?,
         chest_cm = ?,
         waist_cm = ?,
         hip_cm = ?,
         shoulder_cm = ?,
         right_arm_cm = ?,
         left_arm_cm = ?,
         neck_cm = ?,
         right_leg_cm = ?,
         left_leg_cm = ?,
         note = ?,
         measured_at = ?,
         updated_at = ?,
         body_fat_percent = ?,
         fat_mass_kg = ?,
         lean_mass_kg = ?,
         shoulder_waist_ratio = ?,
         waist_height_ratio = ?,
         waist_hip_ratio = ?,
         arm_diff_cm = ?
       WHERE id = ?`,
      [
        fitnessDay,
        fitnessDay,
        input.weightKg,
        input.chestCm,
        input.waistCm,
        input.hipCm,
        input.shoulderCm,
        input.rightArmCm,
        input.leftArmCm,
        input.neckCm,
        input.rightLegCm,
        input.leftLegCm,
        input.note,
        input.measuredAtIso,
        nowIso,
        input.bodyFatPercent,
        input.fatMassKg,
        input.leanMassKg,
        input.shoulderWaistRatio,
        input.waistHeightRatio,
        input.waistHipRatio,
        input.armDiffCm,
        input.measurementId,
      ]
    );

    syncProfileWeightFromLatestMeasurement(nowIso);
  });

  notifyDataRefresh();
}

export function deleteBodyMeasurement(measurementId: number): boolean {
  const measurement = db.getFirstSync<{ id: number }>(
    'SELECT id FROM body_measurements WHERE id = ?',
    [measurementId]
  );

  if (!measurement) {
    throw new Error(`Measurement not found with id ${measurementId}`);
  }

  runInTransaction(() => {
    db.runSync('DELETE FROM body_measurements WHERE id = ?', [measurementId]);
  });

  notifyDataRefresh();

  return true;
}
