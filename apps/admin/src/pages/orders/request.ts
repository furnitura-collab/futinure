import { PAYMENT_METHODS, type PaymentChoice, type PaymentMethod, type PaymentTerms } from '@mebel/shared';
import type { OrderCard, OrderDetail } from '@/lib/types';

/** Yozma murojaat, sotuvchi hali tovar qo'shmagan */
export function isPendingRequest(o: Pick<OrderCard, 'requestText' | 'itemsCount'>): boolean {
  return !!o.requestText && o.itemsCount === 0;
}

/** Buyurtmada faol tovar bormi (qabul qilish va shartlar uchun shart) */
export function hasItems(order: OrderDetail): boolean {
  return order.items.some((i) => i.status === 'ACTIVE');
}

const CHOICE_TERMS: Record<PaymentChoice, { paymentTerms: PaymentTerms; allowedMethods: PaymentMethod[] }> = {
  CASH: { paymentTerms: 'ON_DELIVERY', allowedMethods: ['CASH'] },
  CARD: {
    paymentTerms: 'ON_DELIVERY',
    allowedMethods: ['CARD_TRANSFER', 'CLICK', 'PAYME'],
  },
  PREPAID: {
    paymentTerms: 'PREPAID',
    allowedMethods: ['CARD_TRANSFER', 'BANK_TRANSFER'],
  },
};

/**
 * Saqlangan shartlar yo'q bo'lsa — mijoz tanlovidan boshlang'ich shartlar.
 * Olib ketish: joyida to'laydi, istalgan usul. Tanlov yo'q (eski buyurtma) — null.
 */
export function choiceTerms(order: Pick<OrderDetail, 'deliveryType' | 'paymentChoice'>) {
  if (order.deliveryType === 'PICKUP')
    return {
      paymentTerms: 'ON_DELIVERY' as PaymentTerms,
      allowedMethods: [...PAYMENT_METHODS],
    };
  return order.paymentChoice
    ? {
        ...CHOICE_TERMS[order.paymentChoice],
        allowedMethods: [...CHOICE_TERMS[order.paymentChoice].allowedMethods],
      }
    : null;
}
