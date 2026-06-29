import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { getFirestoreDb, isFirebaseConfigured } from '../lib/firebase';
import {
  getPartnerProfile,
  getPartnerUser,
  PartnerProfileId,
  savePartnerPushToken,
} from './partnerService';

export type PartnerMessage = {
  message: string;
  emoji: string;
  type?: string;
};

type NotificationLogInput = PartnerMessage & {
  fromUid: PartnerProfileId;
  toUid: PartnerProfileId;
  status: 'sent' | 'failed';
};

export const PARTNER_PRESET_MESSAGES: PartnerMessage[] = [
  { emoji: '💧', message: 'Su iç aşko' },
  { emoji: '🥕', message: 'Naber aşko' },
  { emoji: '🍽️', message: 'Ara öğün zamanı' },
  { emoji: '❤️', message: 'Seni seviyorum' },
  { emoji: '😤', message: 'Kalorini tamamla' },
  { emoji: '🥺', message: 'Öğününü girdin mi?' },
];

function getProjectId() {
  return (
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId ??
    Constants.expoConfig?.extra?.projectId
  );
}

async function logPartnerNotification(input: NotificationLogInput) {
  if (!isFirebaseConfigured()) {
    return;
  }

  await addDoc(collection(getFirestoreDb(), 'partnerNotifications'), {
    fromUid: input.fromUid,
    toUid: input.toUid,
    title: '🥕 Havuç dedi ki',
    message: input.message,
    emoji: input.emoji,
    type: input.type ?? 'partner_message',
    status: input.status,
    createdAt: serverTimestamp(),
  });
}

export async function getExpoPushToken() {
  const existingPermissions = (await Notifications.getPermissionsAsync()) as {
    status?: string;
    granted?: boolean;
    ios?: { status?: Notifications.IosAuthorizationStatus };
  };
  let hasPermission =
    existingPermissions.granted === true ||
    existingPermissions.status === 'granted' ||
    existingPermissions.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;

  if (!hasPermission) {
    const requested = (await Notifications.requestPermissionsAsync()) as {
      status?: string;
      granted?: boolean;
      ios?: { status?: Notifications.IosAuthorizationStatus };
    };
    hasPermission =
      requested.granted === true ||
      requested.status === 'granted' ||
      requested.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
  }

  if (!hasPermission) {
    throw new Error('Bildirim izni verilmedi.');
  }

  const projectId = getProjectId();

  if (!projectId) {
    throw new Error('Expo projectId bulunamadı.');
  }

  const token = await Notifications.getExpoPushTokenAsync({ projectId });
  return token.data;
}

export async function refreshAndSavePushToken(profileId: PartnerProfileId) {
  const token = await getExpoPushToken();
  await savePartnerPushToken(profileId, token);
  return token;
}

export async function sendExpoPushNotification(params: {
  to: string;
  fromUid: PartnerProfileId;
  message: string;
  emoji: string;
}) {
  const profile = getPartnerProfile(params.fromUid);
  const body = `${profile.displayName}: ${params.message}`;
  const response = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Accept-encoding': 'gzip, deflate',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      to: params.to,
      title: '🥕 Havuç dedi ki',
      body,
      data: {
        type: 'partner_message',
        fromUid: params.fromUid,
        message: params.message,
        emoji: params.emoji,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Expo Push API hata verdi: ${response.status}`);
  }

  return response.json();
}

export async function sendPartnerNotification(
  fromUid: PartnerProfileId,
  input: PartnerMessage
) {
  const profile = getPartnerProfile(fromUid);

  try {
    const partner = await getPartnerUser(fromUid);

    if (!partner?.expoPushToken) {
      throw new Error('Partner push token bulunamadı.');
    }

    await sendExpoPushNotification({
      to: partner.expoPushToken,
      fromUid,
      message: input.message,
      emoji: input.emoji,
    });

    await logPartnerNotification({
      fromUid,
      toUid: profile.partnerId,
      message: input.message,
      emoji: input.emoji,
      type: 'partner_message',
      status: 'sent',
    });

    return { ok: true };
  } catch (error) {
    await logPartnerNotification({
      fromUid,
      toUid: profile.partnerId,
      message: input.message,
      emoji: input.emoji,
      type: 'partner_message',
      status: 'failed',
    });

    throw error;
  }
}
