import { apiErrorText, type Locale, type Unit } from '@mebel/shared';
import type { I18n } from '@/i18n';
import { ApiError } from '@/lib/api';
import { attrsText } from '@/lib/catalog';
import type { OrderDetail } from '@/lib/types';
import type { PickedVariant } from '@/components/VariantPicker';

/** Murojaatga qo'shilayotgan bitta qator (miqdor — foydalanuvchi yozgan matn, vergul ham mumkin) */
export interface DraftRow {
  variantId: string;
  sku: string;
  name: string;
  unit: Unit;
  qty: string;
  minQty?: string;
  qtyStep?: string;
}

/** Qayta tahrirlashda — mavjud faol tovarlardan */
export function draftFromOrder(order: OrderDetail): DraftRow[] {
  return order.items
    .filter((i) => i.status === 'ACTIVE')
    .map((i) => ({
      variantId: i.variantId,
      sku: i.sku,
      name: Object.keys(i.attributes).length ? `${i.nameUz} — ${attrsText(i.attributes)}` : i.nameUz,
      unit: i.unit,
      qty: i.qty,
    }));
}

export function draftFromPicked(v: PickedVariant): DraftRow {
  const min = Number(v.minQty) > 0 ? v.minQty : '';
  return {
    variantId: v.variantId,
    sku: v.sku,
    name: v.name,
    unit: v.unit,
    qty: min || '1',
    minQty: v.minQty,
    qtyStep: v.qtyStep,
  };
}

const QTY = /^\d+([.,]\d{1,3})?$/;
/** Mingdan birlarda butun son — qadamga karralilikni suzuvchi nuqtasiz tekshirish uchun */
const milli = (s: string) => Math.round(Number(s.replace(',', '.')) * 1000);

export const qtyValue = (s: string) => s.trim().replace(',', '.');

/** Qator xatosi: format, musbat, eng kam miqdor va sotuv qadami (ma'lum bo'lsa) */
export function rowError(r: DraftRow, t: I18n['t']): string | false {
  const q = r.qty.trim();
  if (!QTY.test(q)) return t('request.qtyFormat');
  const m = milli(q);
  if (m <= 0) return t('common.errors.positive');
  if (r.minQty && m < milli(r.minQty)) return t('request.issue.min', { min: r.minQty });
  const step = r.qtyStep ? milli(r.qtyStep) : 0;
  if (step > 0 && m % step !== 0) return t('request.issue.step', { step: r.qtyStep ?? '' });
  return false;
}

interface LineIssue {
  code: string;
  minQty?: string;
  qtyStep?: string;
}

/** INVALID_ITEMS → { variantId: matn } (server qaytargan qator muammolari) */
export function lineIssues(err: unknown, t: I18n['t'], locale: Locale): Record<string, string> {
  if (!(err instanceof ApiError) || err.code !== 'INVALID_ITEMS') return {};
  const lines = (err.details as { lines?: { variantId: string; issues: LineIssue[] }[] } | undefined)?.lines ?? [];
  const text = (i: LineIssue) =>
    i.code === 'BELOW_MIN' && i.minQty
      ? t('request.issue.min', { min: i.minQty })
      : i.code === 'NOT_MULTIPLE_OF_STEP' && i.qtyStep
        ? t('request.issue.step', { step: i.qtyStep })
        : apiErrorText(i.code, locale, t('request.issue.generic'));
  return Object.fromEntries(lines.map((l) => [l.variantId, l.issues.map(text).join('; ')]));
}
