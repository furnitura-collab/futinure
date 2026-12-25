import { router } from 'expo-router';
import { View } from 'react-native';
import { formatDate } from '@mebel/shared';
import { Badge, Button, Divider, Row, Text } from '@/components/ui';
import { useI18n } from '@/i18n';
import { PAYMENT_TONE } from '@/lib/catalog';
import { onlineMethods } from '@/lib/orders';
import type { OrderDetail } from '@/lib/types';
import { space } from '@/theme';

/**
 * To'lovlar ro'yxati: holat, chek bor-yo'qligi; topshirishda olingan (cheksiz) o'tkazmaga — "Chek biriktirish".
 * Qoldiq bo'lsa, lekin hozir to'lov so'ralmasa (sarlavhada tugma yo'q) — "Chek yuklash" (avvalroq yoki keyin to'lash).
 */
export function OrderPayments({ o }: { o: OrderDetail }) {
  const { t, money, method, paymentStatus } = useI18n();
  const pending = o.payments.reduce((s, p) => (p.status === 'PENDING' ? s + p.amount : s), 0);
  const canUpload =
    o.status !== 'CANCELLED' && !!o.paymentTerms && o.amountDue === 0 && o.balanceDue - pending > 0 && onlineMethods(o.allowedMethods).length > 0;
  const attach = (paymentId: string) => router.push({ pathname: '/receipt', params: { orderId: o.id, paymentId } });

  if (o.payments.length === 0 && !canUpload) return null;
  return (
    <>
      <Divider />
      {o.payments.length > 0 && <Text v="small" muted>{t('sentPayments')}</Text>}
      {o.payments.map((p) => (
        <View key={p.id} style={{ gap: 2 }}>
          <Row between gap={space(3)}>
            <Text v="small" bold style={{ flex: 1, fontVariant: ['tabular-nums'] }}>{money(p.amount)}</Text>
            <Badge label={paymentStatus(p.status)} tone={PAYMENT_TONE[p.status]} />
          </Row>
          <Text v="caption">{[method(p.method), formatDate(p.createdAt), p.hasReceipt && t('receiptAttached')].filter(Boolean).join(' · ')}</Text>
          {p.rejectReason ? <Text v="caption" tone="destructive">{p.rejectReason}</Text> : null}
          {p.canAttachReceipt && (
            <Button title={t('attachReceipt')} size="sm" variant="outline" style={{ alignSelf: 'flex-start', marginTop: space(1) }} onPress={() => attach(p.id)} />
          )}
        </View>
      ))}
      {canUpload && <Button title={t('uploadReceipt')} variant="secondary" block onPress={() => router.push({ pathname: '/pay', params: { orderId: o.id } })} />}
    </>
  );
}
