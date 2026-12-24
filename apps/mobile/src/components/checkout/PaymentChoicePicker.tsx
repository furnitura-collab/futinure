import { View } from 'react-native';
import { PAYMENT_CHOICES, type PaymentChoice } from '@mebel/shared';
import { OptionCard } from '@/components/form/OptionCard';
import { Card, Text } from '@/components/ui';
import { useI18n, type I18nKey } from '@/i18n';
import { space } from '@/theme';

const HINT: Record<PaymentChoice, I18nKey> = {
  CASH: 'choiceHintCASH',
  CARD: 'choiceHintCARD',
  PREPAID: 'choiceHintPREPAID',
};

/** Yetkazishda: naqd, karta (yetkazganda) yoki oldindan o'tkazma — oldindan tanlanmaydi */
export function PaymentChoicePicker({ value, onChange }: { value: PaymentChoice | null; onChange: (c: PaymentChoice) => void }) {
  const { choice, t } = useI18n();
  return (
    <View accessibilityRole="radiogroup" style={{ gap: space(2) }}>
      {PAYMENT_CHOICES.map((c) => (
        <OptionCard key={c} selected={value === c} onPress={() => onChange(c)} title={choice(c)} subtitle={t(HINT[c])} />
      ))}
    </View>
  );
}

/** Olib ketishda to'lov usuli so'ralmaydi — omborda xohlagancha to'lanadi */
export function PickupPayNote() {
  const { t } = useI18n();
  return (
    <Card tone="info">
      <Text v="small">{t('pickupPayNote')}</Text>
    </Card>
  );
}
