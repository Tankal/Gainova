import { DailyTargets, UserProfile } from '../types/profile';

export function calculateTargets(profile: UserProfile): DailyTargets {
  const { gender, age, height_cm, weight_kg, activity_level, goal_mode } = profile;

  const bmr =
    gender === 'male'
      ? 10 * weight_kg + 6.25 * height_cm - 5 * age + 5
      : 10 * weight_kg + 6.25 * height_cm - 5 * age - 161;

  const activityMap = {
    low: 1.2,
    medium: 1.375,
    high: 1.55,
    very_high: 1.725,
  } as const;

  let calories = bmr * activityMap[activity_level];

  if (goal_mode === 'lose') calories -= 400;
  if (goal_mode === 'cut') calories -= 300;
  if (goal_mode === 'gain') calories += 250;
  if (goal_mode === 'bulk') calories += 350;

  const protein =
    goal_mode === 'lose' || goal_mode === 'cut' ? weight_kg * 2 : weight_kg * 1.8;

  const fat = Math.max(weight_kg * 0.8, 40);
  const remainingCalories = calories - protein * 4 - fat * 9;
  const carbs = Math.max(0, remainingCalories / 4);

  return {
    calories: Math.round(calories),
    protein: Math.round(protein),
    carbs: Math.round(carbs),
    fat: Math.round(fat),
  };
}

export type MacroTotals = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
};

export type MacroLikeRow = {
  calories?: number | null;
  protein?: number | null;
  carbs?: number | null;
  fat?: number | null;
};

export function sumMacros(items: MacroLikeRow[]): MacroTotals {
  return items.reduce<MacroTotals>(
    (acc, item) => ({
      calories: acc.calories + Number(item.calories ?? 0),
      protein: acc.protein + Number(item.protein ?? 0),
      carbs: acc.carbs + Number(item.carbs ?? 0),
      fat: acc.fat + Number(item.fat ?? 0),
    }),
    {
      calories: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
    }
  );
}

export function calculateRemainingTargets(
  targets: MacroTotals,
  totals: MacroTotals
): MacroTotals {
  return {
    calories: Math.round(Number(targets.calories ?? 0) - Number(totals.calories ?? 0)),
    protein: Math.round(Number(targets.protein ?? 0) - Number(totals.protein ?? 0)),
    carbs: Math.round(Number(targets.carbs ?? 0) - Number(totals.carbs ?? 0)),
    fat: Math.round(Number(targets.fat ?? 0) - Number(totals.fat ?? 0)),
  };
}

export function clampMacrosToZero(values: MacroTotals): MacroTotals {
  return {
    calories: Math.max(0, Math.round(values.calories)),
    protein: Math.max(0, Math.round(values.protein)),
    carbs: Math.max(0, Math.round(values.carbs)),
    fat: Math.max(0, Math.round(values.fat)),
  };
}