/** Xodim bildirishnomalari: tur va bosilganda ochiladigan sahifa */

export interface StaffNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  payload: { orderId?: string | null; paymentId?: string | null };
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPage {
  items: StaffNotification[];
  unread: number;
}

/** Bosilganda qayerga: tasdiq kutayotgan to'lov → to'lovlar, qolgani → buyurtma */
export function notificationTarget(n: StaffNotification): string | null {
  if (n.type === 'staff.payment_created') return '/payments?status=PENDING';
  if (n.payload.orderId) return `/orders/${n.payload.orderId}`;
  if (n.payload.paymentId) return '/payments?status=PENDING';
  return null;
}
