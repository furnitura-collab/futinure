import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { formatDate } from '@mebel/shared';
import { AttachmentField } from '@/components/form/AttachmentField';
import { Button, Screen, SkeletonList, Text } from '@/components/ui';
import { useI18n } from '@/i18n';
import { api, fileToForm } from '@/lib/api';
import { useApiMutation } from '@/lib/mutation';
import type { Picked } from '@/lib/pick';
import type { OrderDetail } from '@/lib/types';

/**
 * Chekni keyin biriktirish: topshirishda olingan (Click, karta o'tkazmasi…) to'lovga mijoz chek yuklaydi.
 * Summa va holat o'zgarmaydi — menejer chekni to'lovlar sahifasida ko'radi.
 */
export default function Receipt() {
  const { orderId, paymentId } = useLocalSearchParams<{ orderId: string; paymentId: string }>();
  const { t, money, method } = useI18n();
  const order = useQuery({ queryKey: ['order', orderId], queryFn: () => api<OrderDetail>(`/orders/${orderId}`) });
  const p = order.data?.payments.find((x) => x.id === paymentId);
  const [file, setFile] = useState<Picked | null>(null);
  const [tried, setTried] = useState(false);

  const send = useApiMutation(
    async () => {
      if (!file) return;
      const { id } = await api<{ id: string }>('/uploads/receipts', { form: await fileToForm(file) });
      return api(`/orders/${orderId}/payments/${paymentId}/receipt`, { body: { receiptUploadId: id } });
    },
    { invalidate: [['order', orderId]], success: t('receiptSent'), onSuccess: () => router.back() },
  );
  const submit = () => {
    setTried(true);
    if (file) send.mutate(undefined);
  };

  return (
    <Screen
      modal
      title={t('attachReceiptTitle')}
      footer={p?.canAttachReceipt ? <Button title={t('send')} block loading={send.isPending} onPress={submit} /> : undefined}
    >
      {order.isPending ? (
        <SkeletonList count={2} />
      ) : !p?.canAttachReceipt ? (
        <Text muted center>{t('receiptAttached')}</Text>
      ) : (
        <>
          <View style={{ gap: 2 }}>
            <Text v="small" muted>{`${order.data?.number} · ${method(p.method)} · ${formatDate(p.createdAt)}`}</Text>
            <Text v="display" style={{ fontVariant: ['tabular-nums'] }}>{money(p.amount)}</Text>
            <Text v="small" muted>{t('attachReceiptHint')}</Text>
          </View>
          <AttachmentField label={t('receipt')} value={file} onChange={setFile} allowPdf required error={tried && !file ? t('errReceipt') : null} />
        </>
      )}
    </Screen>
  );
}
