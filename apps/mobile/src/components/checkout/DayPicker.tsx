import { useMemo, useRef, type ComponentRef } from 'react';
import { ScrollView } from 'react-native';
import { addDays } from '@mebel/shared';
import { PressableScale, Text } from '@/components/ui';
import { useI18n } from '@/i18n';
import { radius, space, useTheme } from '@/theme';
import { dayParts } from './dayNames';

const CHIP_W = 56;
const GAP = space(2);

/**
 * Kun tanlash — sof JS (native kalendar kutubxonasisiz): `from`dan `days` kungacha gorizontal aylanadigan qator.
 * Har katakda: hafta kuni, kun raqami, oy. Qiymat — YYYY-MM-DD (API formati).
 */
export function DayPicker({ from, days, value, onChange }: { from: string; days: number; value: string; onChange: (d: string) => void }) {
  const { colors } = useTheme();
  const { locale } = useI18n();
  const list = useMemo(() => Array.from({ length: days + 1 }, (_, i) => addDays(from, i)), [from, days]);
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const scrolled = useRef(false);

  // Ochilganda tanlangan kun ko'rinib tursin (bir marta, animatsiyasiz)
  const scrollToSelected = () => {
    if (scrolled.current) return;
    scrolled.current = true;
    const i = list.indexOf(value);
    if (i > 2) ref.current?.scrollTo({ x: (i - 2) * (CHIP_W + GAP), animated: false });
  };

  return (
    <ScrollView
      ref={ref}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      onContentSizeChange={scrollToSelected}
      contentContainerStyle={{ gap: GAP, paddingVertical: 2 }}
    >
      {list.map((iso) => {
        const p = dayParts(iso, locale);
        const active = iso === value;
        const fg = active ? colors.primaryForeground : colors.foreground;
        return (
          <PressableScale
            key={iso}
            onPress={() => onChange(iso)}
            scale={0.95}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${p.weekday}, ${p.day} ${p.month}`}
            hoverStyle={active ? null : { borderColor: colors.primary }}
            style={{
              width: CHIP_W,
              paddingVertical: space(2),
              alignItems: 'center',
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: active ? colors.primary : colors.border,
              backgroundColor: active ? colors.primary : colors.card,
            }}
          >
            <Text v="caption" color={active ? fg : undefined} numberOfLines={1}>
              {p.weekday}
            </Text>
            <Text bold color={fg}>
              {p.day}
            </Text>
            <Text v="caption" color={active ? fg : undefined} numberOfLines={1}>
              {p.month}
            </Text>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}
