import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { TextInput } from 'react-native';
import { CollectMethodPicker, defaultCollectMethod, type CollectMethod } from '@/components/driver/CollectMethod';
import { AttachmentField } from '@/components/form/AttachmentField';
import { Button, Card, Input, Screen, Text, useConfirm } from '@/components/ui';
import { useI18n } from '@/i18n';
import { api, fileToForm } from '@/lib/api';
import { useDriverDelivery } from '@/lib/driver';
import { useApiMutation } from '@/lib/mutation';
import type { Picked } from '@/lib/pick';
import { font, space } from '@/theme';

/** Topshirish: kim qabul qildi, olingan summa va usuli, surat — bitta asosiy tugma */
export default function DriverDeliver() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, money } = useI18n();
  const q = useDriverDelivery(id);
  const [receiver, setReceiver] = useState('');
  // Summa oldindan to'ldirilmaydi — haydovchi olganini o'zi yozadi; usul — mijoz tanlovidan
  const [cash, setCash] = useState('');
  const [picked, setPicked] = useState<CollectMethod | null>(null);
  const collectedMethod = picked ?? defaultCollectMethod(q.data?.order.paymentChoice);
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [comment, setComment] = useState('');

  const toCollect = q.data?.order.toCollect ?? 0;
  const cashNum = Number(cash) || 0;
  const confirm = useConfirm();
  const cashRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [tried, setTried] = useState(false);
  const receiverError = tried && receiver.trim().length < 2 ? t('errMinChars', { n: 2 }) : null;
  const cashError = cashNum > toCollect ? t('drvCashTooMuch') : null;

  const send = useApiMutation(
    async () => {
      const proofUploadId = photo ? (await api<{ id: string }>('/driver/uploads/proof', { form: await fileToForm(photo) })).id : undefined;
      return api(`/driver/deliveries/${id}/deliver`, {
        body: {
          receiverName: receiver.trim(),
          proofUploadId,
          cashCollected: cashNum || undefined,
          collectedMethod: cashNum ? collectedMethod : undefined,
          comment: comment.trim() || undefined,
          expectedVersion: q.data?.order.version,
        },
      });
    },
    { invalidate: [['driver']], success: t('drvDelivered'), onSuccess: () => router.dismissTo('/driver') },
  );

  const submit = async () => {
    setTried(true);
    if (!q.data || receiver.trim().length < 2 || cashError) return;
    // Olingan pul olinishi kerak bo'lgandan farq qilsa — ataylab tasdiqlatamiz
    if (toCollect > 0 && cashNum !== toCollect) {
      const ok = await confirm({
        title: t('drvCashMismatchTitle'),
        message: t('drvCashMismatchText', { expected: money(toCollect), cash: money(cashNum) }),
      });
      if (!ok) return cashRef.current?.focus();
    }
    send.mutate(undefined);
  };

  return (
    <Screen
      width="form"
      title={q.data?.order.number}
      footer={
        <Button
          title={t('drvDeliver')}
          block
          disabled={!q.data}
          loading={send.isPending}
          onPress={() => void submit()}
        />
      }
    >
      {toCollect > 0 && (
        <Card tone="warning" style={{ gap: 2 }}>
          <Text v="small" muted>{t('drvToCollect')}</Text>
          <Text v="title">{money(toCollect)}</Text>
        </Card>
      )}
      <Card style={{ gap: space(4) }}>
        <Input
          label={t('drvReceiver')}
          value={receiver}
          onChangeText={setReceiver}
          autoCapitalize="words"
          autoComplete="name"
          autoFocus
          required
          error={receiverError}
          returnKeyType={toCollect > 0 ? 'next' : 'done'}
          submitBehavior={toCollect > 0 ? 'submit' : undefined}
          onSubmitEditing={() => (toCollect > 0 ? cashRef.current?.focus() : void submit())}
        />
        {toCollect > 0 && <CollectMethodPicker value={collectedMethod} onChange={setPicked} />}
        {toCollect > 0 && (
          <Input
            ref={cashRef}
            label={t('drvCollected')}
            value={cash}
            onChangeText={(v) => setCash(v.replace(/\D/g, ''))}
            keyboardType="number-pad"
            placeholder="0"
            hint={t(collectedMethod === 'CASH' ? 'drvCashHint' : 'drvCollectedHint')}
            error={cashError}
            returnKeyType="done"
            onSubmitEditing={() => void submit()}
            style={{ fontSize: font.xl, fontWeight: '600' }}
          />
        )}
      </Card>
      <AttachmentField label={t('drvPhoto')} value={photo} onChange={setPhoto} quality={0.6} />
      <Input label={t('comment')} value={comment} onChangeText={setComment} multiline />
    </Screen>
  );
}
