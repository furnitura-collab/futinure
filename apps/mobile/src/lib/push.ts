import { useQueryClient } from '@tanstack/react-query';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { api } from './api';
import { useAuth } from './auth';
import { openNotificationTarget, type NotificationData } from './notificationTarget';
import { savePushToken } from './pushToken';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    // Ilova ochiq bo'lsa ham ko'rsatamiz (real-time toast bilan birga)
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const PROJECT_ID = (Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId) as string | undefined;

/**
 * Kirgandan keyin push token olib serverga yuboradi (har ochilishda — server last_seen_at yangilanadi).
 * Web va simulyatorda push yo'q — jim o'tkazib yuboriladi.
 * Android: kanal ruxsat so'rashdan OLDIN yaratiladi (Android 13+ so'rov oynasi shundan keyin chiqadi);
 * token olish uchun APK'da Firebase (google-services.json) bo'lishi shart — app.config.ts.
 */
async function register(): Promise<void> {
  if (Platform.OS === 'web' || !Device.isDevice) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Buyurtmalar',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  }
  const { status: existing } = await Notifications.getPermissionsAsync();
  const status = existing === 'granted' ? existing : (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return;

  const { data: token } = await Notifications.getExpoPushTokenAsync(PROJECT_ID ? { projectId: PROJECT_ID } : undefined);
  await savePushToken(token);
}

// Bir bosish bir marta ochiladi (sovuq ishga tushishdagi oxirgi javob + tinglovchi ikkalasi kelishi mumkin)
let handled: string | null = null;

/** ready — navigatsiya tayyor va foydalanuvchi kirgan (Stack chizilgan) */
export function usePushNotifications(ready: boolean) {
  const { me } = useAuth();
  const qc = useQueryClient();
  const driver = me?.role === 'DRIVER';

  useEffect(() => {
    if (!me) return;
    register().catch((e: unknown) => console.warn('Push ro\'yxatdan o\'tmadi:', e));
    if (Platform.OS === 'web') return;
    // Token almashsa (FCM yangiladi) — serverga yangisi
    const sub = Notifications.addPushTokenListener(() => {
      register().catch((e: unknown) => console.warn('Push tokeni yangilanmadi:', e));
    });
    return () => sub.remove();
  }, [me?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (Platform.OS === 'web' || !ready) return;
    const onResponse = (r: Notifications.NotificationResponse) => {
      const key = r.notification.request.identifier;
      if (handled === key || r.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
      handled = key;
      Notifications.clearLastNotificationResponse();
      const data = (r.notification.request.content.data ?? {}) as NotificationData;
      if (data.notificationId) {
        void api('/notifications/read', { body: { ids: [data.notificationId] } })
          .then(() => qc.invalidateQueries({ queryKey: ['notifications'] }))
          .catch(() => undefined);
      }
      if (!openNotificationTarget(data, driver) && !driver) router.push('/notifications');
    };
    // Ilova push bosilib ochilgan bo'lsa (yopiq holatdan) — tinglovchi uni ko'rmaydi
    const last = Notifications.getLastNotificationResponse();
    if (last) onResponse(last);
    const sub = Notifications.addNotificationResponseReceivedListener(onResponse);
    return () => sub.remove();
  }, [ready, driver, qc]);
}
