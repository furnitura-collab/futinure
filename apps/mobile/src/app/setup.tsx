import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState, type ComponentRef } from 'react';
import { TextInput, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import type { CustomerType } from '@mebel/shared';
import { FieldLabel } from '@/components/form/FieldLabel';
import { Button, Card, Input, Screen, Segmented, Text } from '@/components/ui';
import { AuthSplit, useAuthSplit } from '@/components/web/AuthSplit';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useApiMutation } from '@/lib/mutation';
import { space } from '@/theme';

const TYPES: CustomerType[] = ['MASTER', 'COMPANY', 'INDIVIDUAL'];

/** Birinchi kirishda: ism va mijoz turi (buyurtma uchun ism majburiy) */
export default function Setup() {
  const { t, customerType } = useI18n();
  const qc = useQueryClient();
  const split = useAuthSplit();
  const [fullName, setFullName] = useState('');
  const [type, setType] = useState<CustomerType>('MASTER');
  const [companyName, setCompanyName] = useState('');
  const [inn, setInn] = useState('');

  const save = useApiMutation(
    () =>
      api('/me', {
        method: 'PATCH',
        body: {
          fullName: fullName.trim(),
          customerType: type,
          companyName: type === 'COMPANY' ? companyName.trim() || null : null,
          inn: type === 'COMPANY' && inn ? inn : null,
        },
      }),
    { onSuccess: () => void qc.invalidateQueries({ queryKey: ['me'] }) },
  );
  const [tried, setTried] = useState(false);
  const innRef = useRef<ComponentRef<typeof TextInput>>(null);
  const nameError = tried && fullName.trim().length < 2 ? t('errMinChars', { n: 2 }) : null;
  const innError = tried && type === 'COMPANY' && inn !== '' && inn.length !== 9 ? t('errInn') : null;
  const valid = fullName.trim().length >= 2 && (type !== 'COMPANY' || inn === '' || inn.length === 9);
  const submit = () => {
    setTried(true);
    if (valid) save.mutate(undefined);
  };

  const content = (
    <>
      <Animated.View entering={FadeInDown.duration(250)} style={{ gap: space(1) }}>
        <Text v="title">{t('setupTitle')}</Text>
        <Text muted>{t('setupSubtitle')}</Text>
      </Animated.View>
      <Animated.View entering={FadeInDown.duration(250).delay(80)}>
        <Card style={{ gap: space(4), padding: space(5) }}>
          <Input
            label={t('fullName')}
            value={fullName}
            onChangeText={setFullName}
            autoFocus
            autoComplete="name"
            required
            error={nameError}
            returnKeyType="done"
            onSubmitEditing={submit}
          />
          <View style={{ gap: space(2) }}>
            <FieldLabel>{t('customerType')}</FieldLabel>
            <Segmented value={type} onChange={setType} options={TYPES.map((c) => ({ value: c, label: customerType(c) }))} />
          </View>
          {type === 'COMPANY' && (
            <Animated.View entering={FadeInDown.duration(200)} style={{ gap: space(4) }}>
              <Input
                label={t('companyName')}
                value={companyName}
                onChangeText={setCompanyName}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => innRef.current?.focus()}
              />
              <Input
                ref={innRef}
                label={t('inn')}
                value={inn}
                onChangeText={(v) => setInn(v.replace(/\D/g, '').slice(0, 9))}
                keyboardType="number-pad"
                error={innError}
                returnKeyType="done"
                onSubmitEditing={submit}
              />
            </Animated.View>
          )}
          <Button title={t('continue')} onPress={submit} loading={save.isPending} />
        </Card>
      </Animated.View>
    </>
  );

  // Kompyuterda kirish ekrani bilan bir xil: chapda brend, o'ngda forma
  if (split) return <AuthSplit title={t('setupTitle')}>{content}</AuthSplit>;

  return (
    <Screen width="form" title={t('setupTitle')} contentStyle={{ flexGrow: 1, justifyContent: 'center' }}>
      {content}
    </Screen>
  );
}
