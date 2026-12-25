import { View } from 'react-native';
import { Card, Text } from '@/components/ui';
import { useI18n, type I18nKey } from '@/i18n';
import type { OrderDetail } from '@/lib/types';
import { space } from '@/theme';
import { OrderPayments } from './OrderPayments';
import { SumRow } from './SumRow';

const TERMS_HINT: Record<NonNullable<OrderDetail['paymentTerms']>, I18nKey> = {
  PREPAID: 'termsHintPREPAID',
  ADVANCE: 'termsHintADVANCE',
  ON_DELIVERY: 'termsHintON_DELIVERY',
  CREDIT: 'termsHintCREDIT', // eski nasiya buyurtmalari
};

/** To'lov: jami, to'langan, qolgan — oddiy so'zlar bilan; shart va yuborilgan cheklar */
export function PaymentSummary({ o }: { o: OrderDetail }) {
  const { t, money, terms, method } = useI18n();
  const open = o.status !== 'CANCELLED';
  return (
    <Card style={{ gap: space(2) }}>
      <Text v="small" muted>{t('paymentTitle')}</Text>
      <SumRow label={t('itemsSum')} value={money(o.itemsTotal)} />
      {o.deliveryFee > 0 && <SumRow label={t('deliveryFee')} value={money(o.deliveryFee)} />}
      {o.discountTotal > 0 && <SumRow label={t('discount')} value={`−${money(o.discountTotal)}`} tone="success" />}
      <SumRow label={t('total')} value={money(o.grandTotal)} bold />
      {o.paidTotal > 0 && <SumRow label={t('paid')} value={money(o.paidTotal)} tone="success" />}
      {open && o.balanceDue > 0 && <SumRow label={t('leftToPay')} value={money(o.balanceDue)} tone="warning" />}

      {o.paymentTerms && (
        <View style={{ gap: 2, marginTop: space(1) }}>
          <Text v="small" bold>
            {`${t('terms')}: ${terms(o.paymentTerms)}${o.paymentTerms === 'ADVANCE' ? ` — ${money(o.advanceAmount)}` : ''}`}
          </Text>
          <Text v="caption">{t(TERMS_HINT[o.paymentTerms])}</Text>
          {o.allowedMethods.length > 0 && <Text v="caption">{t('methodsList', { list: o.allowedMethods.map(method).join(', ') })}</Text>}
        </View>
      )}

      <OrderPayments o={o} />
    </Card>
  );
}
