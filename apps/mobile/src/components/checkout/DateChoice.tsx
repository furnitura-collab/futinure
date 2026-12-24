import { useState } from 'react';
import { View } from 'react-native';
import { addDays, formatDate, isValidIsoDate, MAX_DELIVERY_DAYS_AHEAD } from '@mebel/shared';
import { Chip, Text } from '@/components/ui';
import { useI18n } from '@/i18n';
import { space } from '@/theme';
import { tashkentToday } from './dayNames';
import { DayPicker } from './DayPicker';

/** Server qoidasi bilan bir xil: bugundan MAX_DELIVERY_DAYS_AHEAD kungacha (Toshkent sanasi); bo'sh — ixtiyoriy */
export const isValidChoice = (d: string) => {
  const today = tashkentToday();
  return !d || (isValidIsoDate(d) && d >= today && d <= addDays(today, MAX_DELIVERY_DAYS_AHEAD));
};

/** Sana: tez tanlov (ertaga, indinga, 3 kundan keyin) yoki kunlar qatoridan; bo'sh — "menejer bilan kelishamiz" */
export function DateChoice({ value, onChange }: { value: string; onChange: (d: string) => void }) {
  const { t } = useI18n();
  const today = tashkentToday();
  const quick = [
    { label: t('dateAny'), value: '' },
    { label: t('dateTomorrow'), value: addDays(today, 1) },
    { label: t('dateAfterTomorrow'), value: addDays(today, 2) },
    { label: formatDate(addDays(today, 3)), value: addDays(today, 3) },
  ];
  const [custom, setCustom] = useState(false);
  const isQuick = quick.some((q) => q.value === value);
  const showPicker = custom || !isQuick;

  return (
    <View style={{ gap: space(3) }}>
      {/* Qisqa tanlovlar — aylantirmasdan, sig'masa keyingi qatorga */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
        {quick.map((q) => (
          <Chip
            key={q.label}
            label={q.label}
            active={!showPicker && q.value === value}
            onPress={() => {
              setCustom(false);
              onChange(q.value);
            }}
          />
        ))}
        <Chip label={t('dateOther')} active={showPicker} onPress={() => setCustom(true)} />
      </View>
      {showPicker && (
        <>
          <DayPicker from={today} days={MAX_DELIVERY_DAYS_AHEAD} value={value} onChange={onChange} />
          {/* Eski (masalan, tun yarmidan o'tib qolgan) qiymat — server baribir rad etadi */}
          {isValidChoice(value) ? null : (
            <Text v="caption" tone="destructive">
              {t('dateInvalid', { days: MAX_DELIVERY_DAYS_AHEAD })}
            </Text>
          )}
        </>
      )}
    </View>
  );
}
