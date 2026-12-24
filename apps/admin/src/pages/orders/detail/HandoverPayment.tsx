import { useState } from 'react';
import { PAYMENT_METHODS, type PaymentMethod } from '@mebel/shared';
import { FormField } from '@/components/FormField';
import { MoneyInput } from '@/components/MoneyInput';
import { OptionSelect } from '@/components/OptionSelect';
import { useI18n } from '@/i18n';
import { useAuth } from '@/lib/auth';
import type { OrderDetail } from '@/lib/types';

const isMethod = (v: string): v is PaymentMethod => (PAYMENT_METHODS as readonly string[]).includes(v);

/** Qoldiq: jami − to'langan − tekshiruvdagi to'lovlar (server ham shunday hisoblaydi) */
export function handoverDue(order: OrderDetail): number {
  const pending = order.payments.reduce((s, p) => (p.status === 'PENDING' ? s + p.amount : s), 0);
  return Math.max(0, order.grandTotal - order.paidTotal - pending);
}

/** Olib ketishda mijoz joyida to'lagan pul: summa (0 — olinmadi) va usul (summa bo'lsa majburiy) */
export function useHandoverPayment(order: OrderDetail, enabled: boolean) {
  const { t, money } = useI18n();
  const due = handoverDue(order);
  const [amount, setAmount] = useState(due);
  const [method, setMethod] = useState<PaymentMethod | ''>(order.allowedMethods.length === 1 ? (order.allowedMethods[0] ?? '') : '');
  return {
    due,
    amount,
    setAmount,
    method,
    setMethod,
    errors: {
      paymentAmount: enabled && ((amount < 0 && t('common.errors.positive')) || (amount > due && t('common.errors.max', { max: money(due) }))),
      paymentMethod: enabled && amount > 0 && !method && t('common.errors.required'),
    },
    payload: enabled && amount > 0 && method ? { payment: { amount, method } } : {},
  };
}

export function HandoverPaymentFields({
  state,
  errors,
}: {
  state: ReturnType<typeof useHandoverPayment>;
  errors: { amount: string | null; method: string | null };
}) {
  const { t, label } = useI18n();
  const { can } = useAuth();
  const hint = state.amount > 0 ? (can('payments.manage') ? t('handover.confirmedNow') : t('handover.managerConfirms')) : t('handover.zeroHint');
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField label={t('handover.amount')} error={errors.amount} hint={hint}>
        {(f) => <MoneyInput {...f} value={state.amount} onChange={state.setAmount} />}
      </FormField>
      <FormField label={t('common.method')} error={errors.method} required={state.amount > 0}>
        {(f) => (
          <OptionSelect
            {...f}
            value={state.method}
            placeholder={t('handover.methodPlaceholder')}
            onValueChange={(v) => isMethod(v) && state.setMethod(v)}
            options={PAYMENT_METHODS.map((m) => ({
              value: m,
              label: label('paymentMethod', m),
            }))}
          />
        )}
      </FormField>
    </div>
  );
}
