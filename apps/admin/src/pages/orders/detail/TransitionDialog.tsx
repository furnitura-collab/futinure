import { useState } from 'react';
import type { OrderStatus } from '@mebel/shared';
import { Callout } from '@/components/Callout';
import { FormDialog } from '@/components/FormDialog';
import { FormField } from '@/components/FormField';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useI18n } from '@/i18n';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApiMutation } from '@/lib/mutation';
import { useValidation } from '@/lib/validation';
import type { OrderDetail } from '@/lib/types';
import { hasItems } from '../request';
import { DispatchDriverField, useDispatchDriver } from './DispatchDriver';
import { HandoverPaymentFields, useHandoverPayment } from './HandoverPayment';
import { defaultTerms, requiredPrepayment, TermsForm, termsErrors, termsGrandTotal, termsPayload, type TermsValue } from './TermsForm';

type Blocked = { code: 'ADVANCE_NOT_PAID'; required: number; paid: number };

function num(details: unknown, key: string): number {
  const v = details && typeof details === 'object' ? (details as Record<string, unknown>)[key] : undefined;
  return typeof v === 'number' ? v : 0;
}

function toBlocked(e: unknown): Blocked | null {
  if (!(e instanceof ApiError)) return null;
  if (e.code === 'ADVANCE_NOT_PAID') return { code: e.code, required: num(e.details, 'required'), paid: num(e.details, 'paid') };
  return null;
}

const sameTerms = (a: TermsValue, b: TermsValue) => JSON.stringify(termsPayload(a)) === JSON.stringify(termsPayload(b));

/**
 * Status o'tishi. Har bir maqsadga kerakli maydonlar:
 *   qabul qilish (NEW → PREPARING) — to'lov shartlari; CANCELLED / qaytdi — sabab; olib ketishda DELIVERED — kim oldi.
 * Oldindan to'lovda (PREPAID/ADVANCE, hali to'lanmagan) — "Shartlarni saqlash": status NEW qoladi, mijoz to'laydi.
 * Avans tekshiruvidan o'tmasa — sabab ko'rsatiladi va (huquq bo'lsa) izoh bilan "baribir davom etish" mumkin.
 */
export function TransitionDialog({
  order,
  to,
  requiresComment,
  onClose,
}: {
  order: OrderDetail;
  to: OrderStatus;
  requiresComment: boolean;
  onClose: () => void;
}) {
  const i18n = useI18n();
  const { t, money, label } = i18n;
  const { can } = useAuth();
  const [comment, setComment] = useState('');
  const [receiverName, setReceiverName] = useState('');
  const [terms, setTerms] = useState<TermsValue>(() => defaultTerms(order));
  const [blocked, setBlocked] = useState<Blocked | null>(null);

  const accept = to === 'PREPARING' && order.status === 'NEW';
  const pickupHandover = to === 'DELIVERED' && order.status === 'READY';
  const canOverride = can('orders.override');
  // Yozma murojaat: tovar qo'shilmaguncha qabul qilib ham, shart saqlab ham bo'lmaydi
  const empty = accept && !hasItems(order);
  // Olib ketishda joyida olingan to'lov (server faqat PICKUP topshirishda qabul qiladi)
  const pickupPay = pickupHandover && order.deliveryType === 'PICKUP';
  const handover = useHandoverPayment(order, pickupPay);
  const dispatch = useDispatchDriver(order, to === 'OUT_FOR_DELIVERY' && order.status === 'READY');
  const actionLabel = accept ? t('order.accept') : t(`order.action.${to}`);
  // Shartlar oldin saqlangan va o'zgarmagan bo'lsa — qayta yuborilmaydi
  const termsChanged = !order.paymentTerms || !sameTerms(terms, defaultTerms(order));
  const required = requiredPrepayment(terms.paymentTerms, termsGrandTotal(order, terms), terms.advanceAmount);
  const prepayPending = accept && order.canSetTerms && required > order.paidTotal;
  // Saqlangan shartlar o'zgarmagan bo'lsa qayta saqlash (va mijozga qayta xabar) shart emas
  const offerSave = prepayPending && termsChanged;

  const mutation = useApiMutation(
    async () => {
      await dispatch.assign();
      return api(`/admin/orders/${order.id}/transition`, {
        body: {
          to,
          expectedVersion: order.version,
          comment: comment.trim() || undefined,
          ...(accept && termsChanged && { terms: termsPayload(terms) }),
          ...(pickupHandover && { receiverName: receiverName.trim(), ...handover.payload }),
          ...(blocked && { overrideAdvance: true }),
        },
      });
    },
    {
      invalidate: [['order', order.id], ['orders'], ['drivers']],
      success: t('transition.done', { number: order.number, status: label('orderStatus', to) }),
      onSuccess: onClose,
      silentCodes: ['ADVANCE_NOT_PAID'],
    },
  );

  const saveTerms = useApiMutation(
    () => api(`/admin/orders/${order.id}/terms`, { method: 'PUT', body: { terms: termsPayload(terms), expectedVersion: order.version } }),
    { invalidate: [['order', order.id], ['orders']], success: t('transition.termsSaved', { number: order.number }), onSuccess: onClose },
  );

  const submit = () => {
    setBlocked(null);
    mutation.mutate(undefined, { onError: (e) => setBlocked(toBlocked(e)) });
  };

  const changeTerms = (v: TermsValue) => {
    setTerms(v);
    setBlocked(null);
  };

  const needComment = requiresComment || !!blocked;
  const v = useValidation({
    ...(accept ? termsErrors(order, terms, i18n) : {}),
    receiverName: pickupHandover && receiverName.trim().length < 2 && t('common.errors.minLength', { n: 2 }),
    comment: needComment && comment.trim().length < 3 && t('common.errors.minLength', { n: 3 }),
    ...handover.errors,
    driver: dispatch.need && !dispatch.driverId && t('delivery.pickDriver'),
  });
  const busy = mutation.isPending || saveTerms.isPending;

  return (
    <FormDialog
      onClose={onClose}
      onSubmit={() => v.submit(submit)}
      size={accept ? 'lg' : 'md'}
      title={`${order.number}: ${actionLabel}`}
      description={accept ? t('transition.acceptHint') : undefined}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          {offerSave && (
            <Button loading={saveTerms.isPending} disabled={busy || empty} onClick={() => v.submit(() => saveTerms.mutate(undefined))}>
              {t('order.saveTerms')}
            </Button>
          )}
          <Button
            type="submit"
            variant={to === 'CANCELLED' ? 'destructive' : offerSave ? 'outline' : 'default'}
            loading={mutation.isPending}
            disabled={busy || empty || (!!blocked && !canOverride)}
          >
            {blocked && canOverride ? t('transition.override') : actionLabel}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        {empty && <Callout tone="warning">{t('request.addItemsFirst')}</Callout>}
        {accept && (
          <TermsForm
            value={terms}
            onChange={changeTerms}
            order={order}
            errors={{ advanceAmount: v.error('advanceAmount'), allowedMethods: v.error('allowedMethods'), discountTotal: v.error('discountTotal') }}
          />
        )}

        {offerSave && !blocked && <Callout tone="info">{t('transition.prepayHint')}</Callout>}

        {pickupHandover && (
          <FormField label={t('transition.receiver')} error={v.error('receiverName')} required>
            {(f) => <Input {...f} autoFocus value={receiverName} onChange={(e) => setReceiverName(e.target.value)} placeholder={t('transition.receiverPlaceholder')} />}
          </FormField>
        )}

        <DispatchDriverField state={dispatch} error={v.error('driver')} />

        {pickupPay && <HandoverPaymentFields state={handover} errors={{ amount: v.error('paymentAmount'), method: v.error('paymentMethod') }} />}

        {blocked && (
          <Callout tone="warning">
            {t('transition.advanceNotPaid', { required: money(blocked.required), paid: money(blocked.paid) })}{' '}
            {canOverride ? t('transition.canOverride') : t('transition.onlySuperAdmin')}
          </Callout>
        )}

        {(needComment || !accept) && (
          <FormField label={needComment ? t('transition.reason') : t('common.comment')} error={v.error('comment')} required={needComment}>
            {(f) => <Textarea {...f} rows={3} value={comment} onChange={(e) => setComment(e.target.value)} />}
          </FormField>
        )}

        {to === 'CANCELLED' && order.paidTotal > 0 && <Callout tone="warning">{t('transition.refundNote', { amount: money(order.paidTotal) })}</Callout>}
      </div>
    </FormDialog>
  );
}
