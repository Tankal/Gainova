export type Gender = 'male' | 'female';
export type ActivityLevel = 'low' | 'medium' | 'high' | 'very_high';
export type GoalMode = 'lose' | 'gain' | 'bulk' | 'cut' | 'maintain';

export interface UserProfile {
  id?: number;
  gender: Gender;
  age: number;
  height_cm: number;
  weight_kg: number;
  activity_level: ActivityLevel;
  goal_mode: GoalMode;
}

export interface DailyTargets {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  low: 'Düşük',
  medium: 'Orta',
  high: 'Yüksek',
  very_high: 'Çok yüksek',
};

export const GOAL_LABELS: Record<GoalMode, string> = {
  lose: 'Kilo ver',
  gain: 'Kilo al',
  bulk: 'Bulk',
  cut: 'Definasyon',
  maintain: 'Koru',
};

export const GENDER_LABELS: Record<Gender, string> = {
  male: 'Erkek',
  female: 'Kadın',
};