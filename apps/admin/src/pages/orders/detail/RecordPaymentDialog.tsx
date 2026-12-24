import { useState } from 'react';
import { PAYMENT_METHODS, type PaymentMethod } from '@mebel/shared';
import { FormDialog } from '@/components/FormDialog';
import { FormField } from '@/components/FormField';
import { MoneyInput } from '@/components/MoneyInput';
import { OptionSelect } from '@/components/OptionSelect';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useApiMutation } from '@/lib/mutation';
import { useValidation } from '@/lib/validation';
import type { OrderDetail } from '@/lib/types';

const isMethod = (v: string): v is PaymentMethod => (PAYMENT_METHODS as readonly string[]).includes(v);

/** Menejer qo'lida olgan pul (naqd, bank) — darhol tasdiqlangan bo'ladi */
export function RecordPaymentDialog({ order, onClose }: { order: OrderDetail; onClose: () => void }) {
  const { t, money, label } = useI18n();
  // Tekshiruvdagi cheklar ham qoldiqdan ayriladi — server buyurtmaga qarzdan ortiq yozmaydi
  const pending = order.payments.reduce((s, p) => (p.status === 'PENDING' ? s + p.amount : s), 0);
  const due = Math.max(0, order.balanceDue - pending);
  const [amount, setAmount] = useState(due);
  const [method, setMethod] = useState<PaymentMethod>(order.allowedMethods.includes('CASH') ? 'CASH' : (order.allowedMethods[0] ?? 'CASH'));
  const [comment, setComment] = useState('');
  const record = useApiMutation(
    () => api('/admin/payments', { body: { customerId: order.customerId, orderId: order.id, amount, method, comment: comment.trim() || undefined } }),
    { invalidate: [['order', order.id], ['orders'], ['payments']], success: t('recordPayment.done', { amount: money(amount) }), onSuccess: onClose },
  );
  const v = useValidation({
    amount: (amount <= 0 && t('common.errors.positive')) || (amount > due && t('common.errors.max', { max: money(due) })),
  });
  return (
    <FormDialog
      onClose={onClose}
      onSubmit={() => v.submit(() => record.mutate(undefined))}
      title={t('recordPayment.title', { number: order.number })}
      description={[t('recordPayment.hint', { amount: money(due) }), pending > 0 && t('recordPayment.pending', { amount: money(pending) })].filter(Boolean).join(' ')}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" loading={record.isPending}>
            {t('recordPayment.submit')}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={t('common.amount')} error={v.error('amount')} required>
            {(f) => <MoneyInput {...f} autoFocus value={amount} onChange={setAmount} />}
          </FormField>
          <FormField label={t('common.method')} required>
            {(f) => (
              <OptionSelect
                {...f}
                value={method}
                onValueChange={(v) => isMethod(v) && setMethod(v)}
                options={PAYMENT_METHODS.map((m) => ({ value: m, label: label('paymentMethod', m) }))}
              />
            )}
          </FormField>
        </div>
        <FormField label={t('common.comment')}>{(f) => <Input {...f} value={comment} onChange={(e) => setComment(e.target.value)} />}</FormField>
      </div>
    </FormDialog>
  );
}
