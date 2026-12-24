import { View } from 'react-native';
import { IconButton, Text } from '@/components/ui';
import { useI18n } from '@/i18n';
import { radius, space, useTheme } from '@/theme';

const SIZE = 40;

/**
 * Kartadagi miqdor: savatda bo'lmasa — faqat "+", bo'lsa — [− son +].
 * Hisob-kitob (qaysi qator, qadam, olib tashlash) — chaqiruvchida; bu yerda faqat ko'rinish.
 */
export function CardQtyControl({
  qty,
  unit: u,
  removes,
  addLabel,
  disabled,
  onAdd,
  onDecrease,
}: {
  /** Savatdagi miqdor (bir nechta variant bo'lsa — yig'indisi); yo'q bo'lsa — faqat "+" */
  qty?: string;
  unit?: string | null;
  /** "−" qatorni savatdan olib tashlaydi (minimaldan pastga tushadi) */
  removes?: boolean;
  addLabel: string;
  disabled?: boolean;
  onAdd: () => void;
  onDecrease: () => void;
}) {
  const { t, unit } = useI18n();
  const { colors, shadow } = useTheme();

  const plus = <IconButton icon="plus" variant="primary" size={SIZE} label={addLabel} disabled={disabled} onPress={onAdd} />;
  if (!qty) return <View style={{ borderRadius: radius.full, ...shadow }}>{plus}</View>;

  const amount = `${qty} ${u ? unit(u) : ''}`.trim();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: radius.full, backgroundColor: colors.primary, ...shadow }}>
      <IconButton
        icon={removes ? 'trash' : 'minus'}
        variant="primary"
        size={SIZE}
        label={removes ? t('removeFromCart') : t('qtyDecrease')}
        onPress={onDecrease}
      />
      {/* O'qish uchun yorliq sonning o'zida: o'rovchiga `accessible` qo'yilsa, ichidagi tugmalar ekran o'quvchidan yashirinardi */}
      <Text
        bold
        color={colors.primaryForeground}
        style={{ minWidth: space(5), textAlign: 'center' }}
        numberOfLines={1}
        accessible
        accessibilityLabel={t('inCartQty', { qty: amount })}
      >
        {qty}
      </Text>
      {plus}
    </View>
  );
}
