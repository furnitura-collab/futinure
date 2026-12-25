import { router } from 'expo-router';

export type NotificationData = {
  type?: string;
  orderId?: string | null;
  paymentId?: string | null;
  feedbackId?: string | null;
  notificationId?: string;
};

/**
 * Bildirishnoma (ro'yxatda yoki push) bosilganda — tegishli ekran:
 * chat xabari → chat, buyurtma → buyurtma (haydovchida — yetkazish), buyurtmasiz to'lov → to'lov tarixi.
 * Qaytaradi: ekran ochildimi
 */
export function openNotificationTarget(data: NotificationData, driver = false): boolean {
  const id = data.orderId;
  if (driver) {
    if (id) router.push({ pathname: '/driver/[id]', params: { id } });
    return !!id;
  }
  // Murojaatga javob — murojaatlar ekrani (buyurtmaga bog'langan bo'lsa ham)
  if (data.feedbackId) router.push('/feedback');
  else if (id && data.type === 'chat.message') router.push({ pathname: '/order/[id]/chat', params: { id } });
  else if (id) router.push({ pathname: '/order/[id]', params: { id } });
  else if (data.paymentId) router.push('/balance');
  else return false;
  return true;
}
