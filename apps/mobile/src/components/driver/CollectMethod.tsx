import { View } from 'react-native';
import type { PaymentChoice, PaymentMethod } from '@mebel/shared';
import { FieldLabel } from '@/components/form/FieldLabel';
import { Chip } from '@/components/ui';
import { useI18n } from '@/i18n';
import { space } from '@/theme';

/** Haydovchi qabul qiladigan usullar (bank o'tkazmasi — ofis orqali, bu yerda yo'q) */
export const COLLECT_METHODS = ['CASH', 'CARD_TRANSFER', 'CLICK', 'PAYME'] as const satisfies readonly PaymentMethod[];
export type CollectMethod = (typeof COLLECT_METHODS)[number];

/** Mijoz tanlovidan boshlang'ich usul: karta → karta o'tkazmasi, qolgani — naqd */
export const defaultCollectMethod = (c: PaymentChoice | null | undefined): CollectMethod => (c === 'CARD' ? 'CARD_TRANSFER' : 'CASH');

/** Qanday to'ladi: naqd, karta, Click, Payme — bitta tanlov */
export function CollectMethodPicker({ value, onChange }: { value: CollectMethod; onChange: (m: CollectMethod) => void }) {
  const { t, method } = useI18n();
  return (
    <View style={{ gap: 6 }}>
      <FieldLabel>{t('drvMethod')}</FieldLabel>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('drvMethod')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
        {COLLECT_METHODS.map((m) => (
          <Chip key={m} label={method(m)} active={value === m} onPress={() => onChange(m)} />
        ))}
      </View>
    </View>
  );
}
