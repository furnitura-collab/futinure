// Enum qiymatlari bazadagi enumlar bilan bir xil bo'lishi shart.
// Backend (apps/api-py/app/models.py) va baza bilan ham — tests/test_unit.py tekshiradi.

const values = <const T extends readonly string[]>(...v: T) => v;

export const ROLES = values('CUSTOMER', 'MANAGER', 'SUPER_ADMIN', 'WAREHOUSE', 'DRIVER');
export type Role = (typeof ROLES)[number];
export const STAFF_ROLES: readonly Role[] = ['MANAGER', 'SUPER_ADMIN', 'WAREHOUSE', 'DRIVER'];

/** Ilova (kirish so'rovidagi `app`) → unga kira oladigan rollar. Server ham shu ro'yxat bilan tekshiradi (app/auth/apps.py) */
export type ClientApp = 'customer' | 'admin';
export const APP_ROLES: Record<ClientApp, readonly Role[]> = {
  // Haydovchi ham mobil ilovadan ishlaydi
  customer: ['CUSTOMER', 'DRIVER'],
  admin: ['MANAGER', 'SUPER_ADMIN', 'WAREHOUSE'],
};

export const LOCALES = values('uz', 'ru', 'en');
export type Locale = (typeof LOCALES)[number];

export const CUSTOMER_TYPES = values('INDIVIDUAL', 'MASTER', 'COMPANY');
export type CustomerType = (typeof CUSTOMER_TYPES)[number];

export const UNITS = values('PIECE', 'SHEET', 'METER', 'SQM', 'KG', 'SET', 'PACK');
export type Unit = (typeof UNITS)[number];

export const PRODUCT_KINDS = values('GOODS', 'BOARD', 'EDGE');
export type ProductKind = (typeof PRODUCT_KINDS)[number];

export const AVAILABILITIES = values('IN_STOCK', 'ON_ORDER', 'OUT_OF_STOCK');
export type Availability = (typeof AVAILABILITIES)[number];

export const ORDER_STATUSES = values(
  'NEW',
  'PREPARING',
  'READY',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'COMPLETED',
  'CANCELLED',
);
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const DELIVERY_TYPES = values('DELIVERY', 'PICKUP');
export type DeliveryType = (typeof DELIVERY_TYPES)[number];

export const PAYMENT_TERMS = values('PREPAID', 'ADVANCE', 'ON_DELIVERY', 'CREDIT');
export type PaymentTerms = (typeof PAYMENT_TERMS)[number];
/** Yangi buyurtmaga tanlanadigan shartlar — nasiya (CREDIT) olib tashlangan, faqat eski buyurtmalarda qoladi */
export const ORDER_PAYMENT_TERMS = ['PREPAID', 'ADVANCE', 'ON_DELIVERY'] as const satisfies readonly PaymentTerms[];

export const PAYMENT_METHODS = values('CASH', 'CARD_TRANSFER', 'CLICK', 'PAYME', 'BANK_TRANSFER');
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/**
 * Yetkazishda mijoz tanlovi: CASH — naqd yetkazganda, CARD — karta/Click/Payme yetkazganda,
 * PREPAID — oldindan o'tkazma (chek yuklanadi, menejer hisobni tekshirgach jo'natiladi).
 * Olib ketishda tanlanmaydi — mijoz joyida to'laydi, menejer olgan usulni yozadi.
 */
export const PAYMENT_CHOICES = values('CASH', 'CARD', 'PREPAID');
export type PaymentChoice = (typeof PAYMENT_CHOICES)[number];

export const PAYMENT_STATUSES = values('PENDING', 'CONFIRMED', 'REJECTED');
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const LEDGER_TYPES = values('DEBIT', 'CREDIT', 'ADJUSTMENT', 'REFUND');
export type LedgerType = (typeof LEDGER_TYPES)[number];

export const STOCK_MOVEMENT_TYPES = values('IN', 'OUT', 'ADJUST', 'RESERVE', 'RELEASE');
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export const ORDER_ITEM_STATUSES = values('ACTIVE', 'REMOVED');
export type OrderItemStatus = (typeof ORDER_ITEM_STATUSES)[number];

export const PRICE_CHANGE_SOURCES = values('MANUAL', 'BULK', 'IMPORT');
export type PriceChangeSource = (typeof PRICE_CHANGE_SOURCES)[number];

export const DELIVERY_STATUSES = values('ASSIGNED', 'IN_TRANSIT', 'DELIVERED', 'FAILED');
export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

/** Mijoz murojaati: taklif, shikoyat, savol. Xodim: NEW → IN_PROGRESS → RESOLVED (baza: text + CHECK) */
export const FEEDBACK_TYPES = values('SUGGESTION', 'COMPLAINT', 'QUESTION');
export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

export const FEEDBACK_STATUSES = values('NEW', 'IN_PROGRESS', 'RESOLVED');
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];
