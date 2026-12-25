import { apiErrorText, type Locale, type Unit } from '@mebel/shared';
import type { I18n } from '@/i18n';
import { ApiError } from '@/lib/api';
import { attrsText } from '@/lib/catalog';
import type { OrderDetail } from '@/lib/types';
import type { CartLine, LineIssue, PosVariant } from './types';

const QTY = /^\d+([.,]\d{1,3})?$/;
/** Kasr miqdor odatda shu birliklarda (m, m², kg) — boshqalarida faqat qadam kasr bo'lsa */
const FRACTIONAL: Unit[] = ['METER', 'SQM', 'KG'];

/** Mingdan birlarda butun son — qadamga karralilikni suzuvchi nuqtasiz tekshirish uchun */
export const milli = (s: string) => Math.round(Number(s.trim().replace(',', '.')) * 1000);
const fromMilli = (m: number) => String(m / 1000);
export const qtyValue = (s: string) => s.trim().replace(',', '.');
const positive = (s?: string | null) => (s && Number(s) > 0 ? s : undefined);

export function lineName(l: Pick<CartLine, 'nameUz' | 'nameRu' | 'attributes'>, locale: Locale) {
  const name = locale === 'ru' ? l.nameRu || l.nameUz : l.nameUz;
  return Object.keys(l.attributes).length ? `${name} — ${attrsText(l.attributes)}` : name;
}

export const allowsFraction = (l: Pick<CartLine, 'unit' | 'qtyStep'>) =>
  FRACTIONAL.includes(l.unit) || (!!l.qtyStep && milli(l.qtyStep) % 1000 !== 0);

/** +/- qadami: sotuv qadami, bo'lmasa 1 */
const stepMilli = (l: CartLine) => milli(positive(l.qtyStep) ?? '1');
const minMilli = (l: CartLine) => Math.max(milli(positive(l.minQty) ?? '0'), stepMilli(l));

export function stepQty(l: CartLine, dir: 1 | -1): string {
  const q = QTY.test(l.qty.trim()) ? milli(l.qty) : 0;
  const step = stepMilli(l);
  const next = dir > 0 ? Math.max(q + step, minMilli(l)) : Math.max(q - step, minMilli(l));
  return fromMilli(next);
}

export const canDecrease = (l: CartLine) => QTY.test(l.qty.trim()) && milli(l.qty) > minMilli(l);

export function lineFromVariant(v: PosVariant): CartLine {
  return {
    variantId: v.variantId,
    sku: v.sku,
    nameUz: v.nameUz,
    nameRu: v.nameRu,
    attributes: v.attributes,
    unit: v.unit,
    qty: positive(v.minQty) ?? positive(v.qtyStep) ?? '1',
    minQty: v.minQty,
    qtyStep: v.qtyStep,
    unitPrice: v.unitPrice,
  };
}

/** Murojaatni qayta tahrirlash — mavjud faol tovarlardan */
export function linesFromOrder(order: OrderDetail): CartLine[] {
  return order.items
    .filter((i) => i.status === 'ACTIVE')
    .map((i) => ({
      variantId: i.variantId,
      sku: i.sku,
      nameUz: i.nameUz,
      nameRu: i.nameRu ?? i.nameUz,
      attributes: i.attributes,
      unit: i.unit,
      qty: String(Number(i.qty)),
      unitPrice: i.unitPrice,
    }));
}

/** Qator xatosi (mijoz tomonida): format, musbat, eng kam miqdor va sotuv qadami (ma'lum bo'lsa) */
export function rowError(l: CartLine, t: I18n['t']): string | false {
  const q = l.qty.trim();
  if (!QTY.test(q) || (!allowsFraction(l) && milli(q) % 1000 !== 0)) return t('request.qtyFormat');
  const m = milli(q);
  if (m <= 0) return t('common.errors.positive');
  if (l.minQty && m < milli(l.minQty)) return t('request.issue.min', { min: l.minQty });
  const step = positive(l.qtyStep) ? milli(l.qtyStep!) : 0;
  if (step > 0 && m % step !== 0) return t('request.issue.step', { step: l.qtyStep ?? '' });
  return false;
}

export function issueText(i: LineIssue, t: I18n['t'], locale: Locale): string {
  if (i.code === 'BELOW_MIN' && i.minQty) return t('request.issue.min', { min: i.minQty });
  if (i.code === 'NOT_MULTIPLE_OF_STEP' && i.qtyStep) return t('request.issue.step', { step: i.qtyStep });
  if (i.code === 'EXCEEDS_AVAILABLE') return t('pos.issue.exceeds', { available: i.available ?? '0' });
  if (i.code === 'OUT_OF_STOCK') return t('pos.issue.outOfStock');
  if (i.code === 'INACTIVE' || i.code === 'NOT_FOUND') return t('pos.issue.inactive');
  return apiErrorText(i.code, locale, t('request.issue.generic'));
}

/** INVALID_ITEMS → { variantId: matn } (server rad etgan qatorlar) */
export function rejectedLines(err: unknown, t: I18n['t'], locale: Locale): Record<string, string> {
  if (!(err instanceof ApiError) || err.code !== 'INVALID_ITEMS') return {};
  const lines = (err.details as { lines?: { variantId: string; issues: LineIssue[] }[] } | undefined)?.lines ?? [];
  return Object.fromEntries(lines.map((l) => [l.variantId, l.issues.map((i) => issueText(i, t, locale)).join('; ')]));
}

/** Idempotency-Key: crypto.randomUUID eski WebView'da bo'lmasligi mumkin */
export function newKey(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}
