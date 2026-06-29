import * as SecureStore from 'expo-secure-store';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getFirestoreDb, isFirebaseConfigured } from '../lib/firebase';
import { STORAGE_KEYS } from '../storage/keys';

export type PartnerProfileId = 'sefo' | 'elo';

export type PartnerProfile = {
  id: PartnerProfileId;
  displayName: string;
  partnerId: PartnerProfileId;
};

export type PartnerUserDoc = PartnerProfile & {
  expoPushToken?: string;
};

export const PARTNER_PROFILES: Record<PartnerProfileId, PartnerProfile> = {
  sefo: {
    id: 'sefo',
    displayName: 'Sefo',
    partnerId: 'elo',
  },
  elo: {
    id: 'elo',
    displayName: 'Elo',
    partnerId: 'sefo',
  },
};

export function getPartnerProfile(profileId: PartnerProfileId) {
  return PARTNER_PROFILES[profileId];
}

export function getProfileIdFromValue(value: string | null): PartnerProfileId | null {
  return value === 'sefo' || value === 'elo' ? value : null;
}

export async function getStoredPartnerProfileId() {
  const saved = await SecureStore.getItemAsync(STORAGE_KEYS.partnerProfileId);
  return getProfileIdFromValue(saved);
}

export async function setStoredPartnerProfileId(profileId: PartnerProfileId) {
  await SecureStore.setItemAsync(STORAGE_KEYS.partnerProfileId, profileId);
}

export async function savePartnerPushToken(profileId: PartnerProfileId, expoPushToken: string) {
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase env değişkenleri eksik.');
  }

  const profile = getPartnerProfile(profileId);

  await setDoc(
    doc(getFirestoreDb(), 'users', profile.id),
    {
      id: profile.id,
      displayName: profile.displayName,
      partnerId: profile.partnerId,
      expoPushToken,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function getPartnerUser(profileId: PartnerProfileId): Promise<PartnerUserDoc | null> {
  if (!isFirebaseConfigured()) {
    throw new Error('Firebase env değişkenleri eksik.');
  }

  const profile = getPartnerProfile(profileId);
  const snapshot = await getDoc(doc(getFirestoreDb(), 'users', profile.partnerId));

  if (!snapshot.exists()) {
    return null;
  }

  return snapshot.data() as PartnerUserDoc;
}

export async function hasPartnerPushToken(profileId: PartnerProfileId) {
  const partner = await getPartnerUser(profileId);
  return Boolean(partner?.expoPushToken);
}
