import { fromMilli, toMilli, type ProductKind, type Unit } from '@mebel/shared';
import type { AdminProduct } from '@/lib/types';

export interface ProductForm {
  nameUz: string;
  nameRu: string;
  code: string;
  categoryId: string;
  brandId: string;
  unit: Unit;
  kind: ProductKind;
  minQty: string;
  qtyStep: string;
  weightKg: string;
  volumeM3: string;
  boardLengthMm: string;
  boardWidthMm: string;
  thicknessMm: string;
  descriptionUz: string;
  descriptionRu: string;
  isActive: boolean;
}

export type SetField = <K extends keyof ProductForm>(k: K, v: ProductForm[K]) => void;

export function toForm(p?: AdminProduct): ProductForm {
  return {
    nameUz: p?.nameUz ?? '',
    nameRu: p?.nameRu ?? '',
    code: p?.code ?? '',
    categoryId: p?.categoryId ?? '',
    brandId: p?.brandId ?? '',
    unit: p?.unit ?? 'PIECE',
    kind: p?.kind ?? 'GOODS',
    minQty: p?.minQty ?? '1',
    qtyStep: p?.qtyStep ?? '1',
    weightKg: p?.weightKg ?? '',
    volumeM3: p?.volumeM3 ?? '',
    boardLengthMm: p?.boardLengthMm?.toString() ?? '',
    boardWidthMm: p?.boardWidthMm?.toString() ?? '',
    thicknessMm: p?.thicknessMm ?? '',
    descriptionUz: p?.descriptionUz ?? '',
    descriptionRu: p?.descriptionRu ?? '',
    isActive: p?.isActive ?? true,
  };
}

const decimal = (s: string) => s.replace(',', '.');
const numOrNull = (s: string) => (s.trim() === '' ? null : Number(decimal(s)));

export function toPayload(f: ProductForm) {
  return {
    nameUz: f.nameUz.trim(),
    nameRu: f.nameRu.trim(),
    code: f.code.trim() || null,
    categoryId: f.categoryId,
    brandId: f.brandId || null,
    unit: f.unit,
    kind: f.kind,
    minQty: decimal(f.minQty),
    qtyStep: decimal(f.qtyStep),
    weightKg: f.weightKg.trim() ? decimal(f.weightKg) : null,
    volumeM3: numOrNull(f.volumeM3),
    boardLengthMm: hasBoardSize(f.kind) ? numOrNull(f.boardLengthMm) : null,
    boardWidthMm: hasBoardSize(f.kind) ? numOrNull(f.boardWidthMm) : null,
    thicknessMm: hasThickness(f.kind) ? numOrNull(f.thicknessMm) : null,
    descriptionUz: f.descriptionUz.trim() || null,
    descriptionRu: f.descriptionRu.trim() || null,
    isActive: f.isActive,
  };
}

/** Forma xatolari — i18n kalitlari (product.errors.*). Bo'sh obyekt — forma to'g'ri */
export type FormErrors = Partial<Record<keyof ProductForm, { key: ErrorKey; params?: Record<string, string> }>>;
export type ErrorKey = 'required' | 'positive' | 'minNotMultiple';

const milli = (s: string) => toMilli(decimal(s.trim()));
const isPositive = (s: string) => (milli(s) ?? 0) > 0;
const optionalNumber = (s: string) => s.trim() === '' || milli(s) !== null;

/** Mahsulot turiga mos o'lchamlar: uzunlik/en — plita, qalinlik — plita va kromka */
export const hasBoardSize = (k: ProductKind) => k === 'BOARD';
export const hasThickness = (k: ProductKind) => k === 'BOARD' || k === 'EDGE';

export function validate(f: ProductForm): FormErrors {
  const e: FormErrors = {};
  if (!f.nameUz.trim()) e.nameUz = { key: 'required' };
  if (!f.nameRu.trim()) e.nameRu = { key: 'required' };
  if (!f.categoryId) e.categoryId = { key: 'required' };
  if (!isPositive(f.minQty)) e.minQty = { key: 'positive' };
  if (!isPositive(f.qtyStep)) e.qtyStep = { key: 'positive' };
  const min = milli(f.minQty);
  const step = milli(f.qtyStep);
  // Qadam 0'dan hisoblanadi (shared/quantity.ts): min qadamga karrali bo'lmasa mijoz min'ni ololmaydi
  if (!e.minQty && !e.qtyStep && min && step && min % step !== 0) {
    e.minQty = { key: 'minNotMultiple', params: { fix: fromMilli(Math.ceil(min / step) * step) } };
  }
  for (const k of ['weightKg', 'volumeM3'] as const) if (!optionalNumber(f[k])) e[k] = { key: 'positive' };
  if (hasThickness(f.kind) && !optionalNumber(f.thicknessMm)) e.thicknessMm = { key: 'positive' };
  if (hasBoardSize(f.kind)) {
    if (!isPositive(f.boardLengthMm)) e.boardLengthMm = { key: 'required' };
    if (!isPositive(f.boardWidthMm)) e.boardWidthMm = { key: 'required' };
  }
  return e;
}

/** Mijoz oladigan birinchi miqdorlar ("1, 2, 3") — qadam izohi uchun. Qoida noto'g'ri bo'lsa null */
export function allowedQtys(f: Pick<ProductForm, 'minQty' | 'qtyStep'>, n = 3): string[] | null {
  const min = milli(f.minQty);
  const step = milli(f.qtyStep);
  if (!min || !step) return null;
  const first = Math.ceil(min / step) * step;
  return Array.from({ length: n }, (_, i) => fromMilli(first + i * step).replace('.', ','));
}
