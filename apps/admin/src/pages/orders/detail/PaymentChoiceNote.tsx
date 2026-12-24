import { useI18n } from '@/i18n';
import type { OrderDetail } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Mijoz rasmiylashtirishda nima tanlagan: yetkazishda — usul, olib ketishda — joyida to'laydi */
export function PaymentChoiceNote({ order, className }: { order: Pick<OrderDetail, 'deliveryType' | 'paymentChoice'>; className?: string }) {
  const { t, label } = useI18n();
  const text =
    order.deliveryType === 'PICKUP'
      ? t('request.pickupPays')
      : order.paymentChoice
        ? t('request.choice', {
            choice: label('paymentChoice', order.paymentChoice),
          })
        : null;
  if (!text) return null;
  return <p className={cn('text-xs text-muted-foreground', className)}>{text}</p>;
}
