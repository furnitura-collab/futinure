import { View } from 'react-native';
import { formatSlot } from '@mebel/shared';
import { Chip, Text } from '@/components/ui';
import { useI18n } from '@/i18n';
import { space } from '@/theme';
import type { Destination } from './useDestination';

/**
 * Olib ketish vaqti: tanlangan kun uchun ombor ish vaqtidagi 2 soatlik oynalar (bugun o'tganlari o'chiq).
 * Ixtiyoriy — "Farqi yo'q" (menejer bilan kelishiladi). Kun tanlanmagan bo'lsa — faqat izoh.
 */
export function TimeSlotChoice({ d }: { d: Destination }) {
  const { t } = useI18n();
  if (!d.pickup) return null;
  if (!d.date) return <Text v="caption">{t('pickupTimeChooseDay')}</Text>;
  const noneLeft = d.slots.every((s) => !s.open);
  return (
    <View style={{ gap: space(2) }}>
      <Text v="small" muted>
        {d.warehouse?.workHours ? `${t('pickupTime')} · ${t('pickupTimeHint', { hours: d.warehouse.workHours })}` : t('pickupTime')}
      </Text>
      {noneLeft ? (
        <Text v="caption" tone="warning">{t('pickupTimeNoneToday')}</Text>
      ) : (
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
          <Chip label={t('pickupTimeAny')} active={!d.slot} onPress={() => d.setSlot(null)} />
          {d.slots.map((s) => (
            <Chip key={s.value} label={formatSlot(s.value)} active={d.slot === s.value} disabled={!s.open} onPress={() => d.setSlot(s.value)} />
          ))}
        </View>
      )}
    </View>
  );
}
