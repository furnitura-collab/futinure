import { View } from 'react-native';
import { formatDate, formatSlot } from '@mebel/shared';
import { Card, Text } from '@/components/ui';
import { useI18n } from '@/i18n';
import type { OrderDetail } from '@/lib/types';
import { space } from '@/theme';

/** Qayerga / qayerdan: manzil yoki ombor, to'lov usuli va mijoz izohi (reja sanasi — sarlavha kartasida) */
export function DeliveryInfo({ o }: { o: OrderDetail }) {
  const { t, choice } = useI18n();
  const w = o.pickupWarehouse;
  const open = !['CANCELLED', 'DELIVERED', 'COMPLETED'].includes(o.status);
  // Yetkazishda — mijoz tanlovi; olib ketishda — omborda xohlagan usulda (faqat buyurtma ochiq bo'lsa)
  const pay = w ? (open ? t('pickupPayNote') : null) : o.paymentChoice ? `${t('stepPayment')}: ${choice(o.paymentChoice)}` : null;
  return (
    <Card style={{ gap: space(2) }}>
      <Text v="small" muted>{w ? t('pickupFrom') : t('deliveryTo')}</Text>
      <View style={{ gap: 2 }}>
        <Text bold>{w?.name ?? o.addressSnapshot?.addressText}</Text>
        {w && <Text v="small" muted>{[w.addressText, w.workHours].filter(Boolean).join(' · ')}</Text>}
      </View>
      {/* Mijoz tanlagan olib ketish kuni va soat oynasi */}
      {w && o.deliverySlot && o.deliveryDate && open ? (
        <Text v="small" bold>{t('pickupAt', { when: `${formatDate(o.deliveryDate)}, ${formatSlot(o.deliverySlot)}` })}</Text>
      ) : null}
      {pay ? <Text v="small">{pay}</Text> : null}
      {o.customerComment ? <Text v="small" muted>{`${t('yourComment')}: ${o.customerComment}`}</Text> : null}
    </Card>
  );
}
