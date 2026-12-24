import { ORDER_PAYMENT_TERMS, PAYMENT_METHODS, type PaymentMethod, type PaymentTerms } from '@mebel/shared';
import { ChipGroup } from '@/components/ChipGroup';
import { FormField, RequiredMark } from '@/components/FormField';
import { MoneyInput } from '@/components/MoneyInput';
import { OptionSelect } from '@/components/OptionSelect';
import { TotalsList } from '@/components/TotalsList';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useI18n, type I18n } from '@/i18n';
import type { OrderDetail } from '@/lib/types';
import { choiceTerms } from '../request';
import { PaymentChoiceNote } from './PaymentChoiceNote';

export interface TermsValue {
  paymentTerms: PaymentTerms;
  advanceAmount: number;
  allowedMethods: PaymentMethod[];
  deliveryFee: number;
  discountTotal: number;
  deliveryDate: string;
}

const isTerms = (v: string): v is PaymentTerms => (ORDER_PAYMENT_TERMS as readonly string[]).includes(v);

export type TermsErrors = Partial<Record<'advanceAmount' | 'allowedMethods' | 'discountTotal', string | false>>;

/** Shartlar tekshiruvi: avans 0 < avans ≤ jami, kamida bitta usul, chegirma jamidan oshmaydi */
export function termsErrors(order: OrderDetail, v: TermsValue, { t, money }: Pick<I18n, 't' | 'money'>): TermsErrors {
  const grand = termsGrandTotal(order, v);
  const advance = v.paymentTerms === 'ADVANCE';
  return {
    advanceAmount: advance && ((v.advanceAmount <= 0 && t('common.errors.positive')) || (v.advanceAmount > grand && t('common.errors.max', { max: money(grand) }))),
    allowedMethods: v.allowedMethods.length === 0 && t('common.errors.required'),
    discountTotal: grand < 0 && t('terms.discountTooBig'),
  };
}

/** Saqlangan shartlar bo'lsa — ular; aks holda mijoz tanlovi (olib ketishda — istalgan usul) */
export function defaultTerms(order: OrderDetail): TermsValue {
  const profile = order.customer.customerProfile;
  const choice = order.paymentTerms ? null : choiceTerms(order);
  return {
    paymentTerms: order.paymentTerms ?? choice?.paymentTerms ?? 'ON_DELIVERY',
    advanceAmount: order.advanceAmount,
    allowedMethods: order.allowedMethods.length ? order.allowedMethods : (choice?.allowedMethods ?? profile?.allowedPaymentMethods ?? ['CASH']),
    deliveryFee: order.deliveryFee,
    discountTotal: order.discountTotal,
    deliveryDate: order.deliveryDate?.slice(0, 10) ?? '',
  };
}

export function termsPayload(v: TermsValue) {
  return {
    paymentTerms: v.paymentTerms,
    advanceAmount: v.paymentTerms === 'ADVANCE' ? v.advanceAmount : 0,
    allowedMethods: v.allowedMethods,
    deliveryFee: v.deliveryFee,
    discountTotal: v.discountTotal,
    deliveryDate: v.deliveryDate || undefined,
  };
}

/** Faol tovarlar summasi (olib tashlanganlarsiz) */
export function activeItemsTotal(order: OrderDetail): number {
  return order.items.filter((i) => i.status === 'ACTIVE').reduce((s, i) => s + i.lineTotal, 0);
}

/** Shartlar bo'yicha yakuniy summa */
export function termsGrandTotal(order: OrderDetail, v: TermsValue): number {
  return activeItemsTotal(order) + order.servicesTotal + v.deliveryFee - v.discountTotal;
}

/** Yig'ishga berishdan oldin to'lanishi kerak bo'lgan summa: PREPAID — hammasi, ADVANCE — avans */
export function requiredPrepayment(terms: PaymentTerms | null, grandTotal: number, advanceAmount: number): number {
  return terms === 'PREPAID' ? grandTotal : terms === 'ADVANCE' ? advanceAmount : 0;
}

export function TermsForm({
  value,
  onChange,
  order,
  errors = {},
}: {
  value: TermsValue;
  onChange: (v: TermsValue) => void;
  order: OrderDetail;
  errors?: Record<string, string | null>;
}) {
  const { t, money, label } = useI18n();
  const set = <K extends keyof TermsValue>(k: K, v: TermsValue[K]) => onChange({ ...value, [k]: v });
  const itemsTotal = activeItemsTotal(order);
  const grand = termsGrandTotal(order, value);
  const pickup = order.deliveryType === 'PICKUP';
  // Eski (nasiya davridagi) buyurtma sharti ro'yxatda yo'q bo'lsa ham ko'rinsin — bo'sh tanlov chiqmasin
  const termOptions = (ORDER_PAYMENT_TERMS as readonly PaymentTerms[]).includes(value.paymentTerms)
    ? ORDER_PAYMENT_TERMS
    : [value.paymentTerms, ...ORDER_PAYMENT_TERMS];

  return (
    <div className="grid gap-4">
      <PaymentChoiceNote order={order} className="-mb-2" />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={t('terms.paymentTerms')} required>
          {(f) => (
            <OptionSelect
              {...f}
              value={value.paymentTerms}
              onValueChange={(v) => isTerms(v) && set('paymentTerms', v)}
              options={termOptions.map((pt) => ({ value: pt, label: label('paymentTerms', pt) }))}
            />
          )}
        </FormField>
        {value.paymentTerms === 'ADVANCE' && (
          <FormField label={t('terms.advanceAmount')} error={errors.advanceAmount} required>
            {(f) => <MoneyInput {...f} value={value.advanceAmount} onChange={(v) => set('advanceAmount', v)} />}
          </FormField>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label className="gap-0.5">
          {t('terms.methods')}
          <RequiredMark title={t('common.required')} />
        </Label>
        <ChipGroup
          label={t('terms.methods')}
          value={value.allowedMethods}
          onChange={(v) => set('allowedMethods', v)}
          options={PAYMENT_METHODS.map((m) => ({ value: m, label: label('paymentMethod', m) }))}
        />
        {errors.allowedMethods && <p className="text-xs text-destructive">{errors.allowedMethods}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {/* Olib ketishda yetkazish narxi yo'q */}
        {!pickup && (
          <FormField label={t('terms.deliveryFee')}>{(f) => <MoneyInput {...f} value={value.deliveryFee} onChange={(v) => set('deliveryFee', v)} />}</FormField>
        )}
        <FormField label={t('terms.discount')} error={errors.discountTotal}>{(f) => <MoneyInput {...f} value={value.discountTotal} onChange={(v) => set('discountTotal', v)} />}</FormField>
        <FormField label={pickup ? t('terms.readyDate') : t('terms.deliveryDate')}>
          {(f) => <Input {...f} type="date" min={order.today} value={value.deliveryDate} onChange={(e) => set('deliveryDate', e.target.value)} />}
        </FormField>
      </div>

      <TotalsList
        className="rounded-lg bg-muted/50 p-4"
        rows={[
          { label: t('order.itemsTotal'), value: money(itemsTotal) },
          order.servicesTotal > 0 && { label: t('order.services'), value: money(order.servicesTotal) },
          !pickup && { label: t('order.delivery'), value: money(value.deliveryFee) },
          value.discountTotal > 0 && { label: t('order.discount'), value: `−${money(value.discountTotal)}` },
          { label: t('order.grandTotal'), value: money(grand), strong: true, className: grand < 0 ? 'text-destructive' : undefined },
        ]}
      />
    </div>
  );
}
