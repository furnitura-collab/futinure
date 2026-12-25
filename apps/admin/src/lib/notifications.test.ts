import { describe, expect, it } from 'vitest';
import { notificationTarget, type StaffNotification } from './notifications';

const base: StaffNotification = { id: '1', type: 'staff.order_created', title: '', body: '', payload: {}, readAt: null, createdAt: '' };

describe('notificationTarget', () => {
  it('buyurtma va chat — buyurtma sahifasi', () => {
    expect(notificationTarget({ ...base, payload: { orderId: 'o1' } })).toBe('/orders/o1');
    expect(notificationTarget({ ...base, type: 'staff.chat_message', payload: { orderId: 'o2' } })).toBe('/orders/o2');
  });
  it("to'lov — tasdiq kutayotganlar", () => {
    expect(notificationTarget({ ...base, type: 'staff.payment_created', payload: { orderId: 'o1', paymentId: 'p1' } })).toBe('/payments?status=PENDING');
  });
  it("manzilsiz — hech qayerga", () => {
    expect(notificationTarget(base)).toBeNull();
  });
});
