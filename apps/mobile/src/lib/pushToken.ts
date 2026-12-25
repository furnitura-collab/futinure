import { Platform } from 'react-native';
import { api } from './api';

/**
 * Shu qurilmaning serverga yuborilgan Expo push tokeni.
 * Chiqishda (logout) serverdan o'chiriladi — aks holda push keyingi foydalanuvchiga emas, eskisiga boraveradi.
 * Alohida modul: auth.tsx ↔ push.ts aylanma importisiz.
 */
let current: string | null = null;

export async function savePushToken(token: string): Promise<void> {
  await api('/me/devices', { body: { token, platform: Platform.OS } });
  current = token;
}

/** Kirish tokeni hali amal qilayotganda chaqiriladi (/auth/logout dan oldin) */
export async function forgetPushToken(): Promise<void> {
  const token = current;
  current = null;
  if (!token) return;
  await api(`/me/devices/${encodeURIComponent(token)}`, { method: 'DELETE' }).catch(() => undefined);
}
