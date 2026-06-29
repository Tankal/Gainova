import * as SecureStore from 'expo-secure-store';

export const APP_STORAGE_NAMESPACE = 'kalori_asistanim_v1';

export const makeStorageKey = (key: string) =>
  `${APP_STORAGE_NAMESPACE}.${key.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

export const STORAGE_KEYS = {
  geminiApiKey: makeStorageKey('gemini_api_key'),
  appThemeMode: makeStorageKey('app_theme_mode'),
  partnerProfileId: makeStorageKey('partner_profile_id'),
} as const;

export async function resetProfileStorage() {
  await SecureStore.deleteItemAsync(STORAGE_KEYS.partnerProfileId);
}
