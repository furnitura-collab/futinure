import { router } from 'expo-router';
import { View } from 'react-native';
import { Badge, Text } from '@/components/ui';
import { useI18n } from '@/i18n';
import { addQty, cardDraft, useAddToCart, useCart, useSetCartItem } from '@/lib/cart';
import { LEVEL_TONE } from '@/lib/catalog';
import type { ProductCard as Product } from '@/lib/types';
import { makeStyles, space } from '@/theme';
import { CardQtyControl } from './CardQtyControl';
import { ProductThumb } from './ProductThumb';
import { TileCard } from './TileCard';

/** Bitta bosishda qo'shib bo'ladimi: yagona variant va 1 dona qadam (aks holda — tanlash oynasi) */
export const canQuickAdd = (p: Product) => !!p.variantId && Number(p.minQty) === 1 && Number(p.qtyStep) === 1;

export function ProductCard({ p, width, onQuickAdd }: { p: Product; width: number; onQuickAdd: (p: Product) => void }) {
  const { t, name, money, level, unit } = useI18n();
  const s = useStyles();
  const cart = useCart();
  const add = useAddToCart();
  const set = useSetCartItem();
  const price = money(p.priceFrom);
  const out = p.stockLevel === 'OUT_OF_STOCK';
  const quick = canQuickAdd(p);
  // Yagona variant — aynan shu qator; bir nechta variant — mahsulotning barcha qatorlari (yig'indi)
  const lines = cart.data?.lines.filter((l) => (quick ? l.variantId === p.variantId : l.productId === p.id)) ?? [];
  const line = quick ? lines[0] : undefined;
  const qty = lines.length ? lines.reduce((sum, l) => addQty(sum, l.qty), '0') : undefined;
  const step = line?.qtyStep ?? '1';
  const next = line ? addQty(line.qty, `-${step}`) : '0';
  const removes = !!line && Number(next) < Number(line.minQty ?? step);

  // Miqdor optimistik yangilangan qatordan olinadi — tez ketma-ket bosishlar yo'qolmaydi
  const onAdd = () => {
    if (!quick) return onQuickAdd(p);
    const q = addQty(line?.qty, '1');
    add.mutate({ variantId: p.variantId!, qty: q, label: `${name(p)} — ${q} ${unit(p.unit)}`, draft: cardDraft(p, p.priceFrom) });
  };
  // Bir nechta variant: qaysi birini kamaytirish noaniq — tanlash oynasi ochiladi
  const onDecrease = () => {
    if (!line) return onQuickAdd(p);
    set.mutate({ variantId: line.variantId, qty: removes ? '0' : next });
  };

  return (
    <TileCard onPress={() => router.push({ pathname: '/product/[id]', params: { id: p.id } })} accessibilityLabel={name(p)} style={{ width, flex: 1 }}>
      <View style={s.image}>
        <ProductThumb imageUrl={p.imageUrl} categoryId={p.categoryId} kind={p.kind} iconSize={Math.max(24, Math.min(36, width / 6))} />
        {/* "Bor" — odatiy holat, belgisiz; faqat kam/tugagan/buyurtmaga ko'rsatiladi */}
        {p.stockLevel !== 'IN_STOCK' && (
          <View style={s.badge}>
            <Badge label={level(p.stockLevel)} tone={LEVEL_TONE[p.stockLevel]} dot />
          </View>
        )}
        {/* Miqdor rasm burchagida — narx uchun to'liq kenglik qoladi; savatda bo'lsa [− son +] */}
        <View style={s.actions}>
          <CardQtyControl
            qty={qty}
            unit={p.unit}
            removes={removes}
            addLabel={t('addToCartOf', { name: name(p) })}
            disabled={out}
            onAdd={onAdd}
            onDecrease={onDecrease}
          />
        </View>
      </View>
      <View style={s.body}>
        <Text v="small" bold numberOfLines={2} style={s.name}>{name(p)}</Text>
        {p.brand ? <Text v="caption" numberOfLines={1}>{p.brand.name}</Text> : null}
        <View style={s.price}>
          <Text v="h2" bold numberOfLines={1} adjustsFontSizeToFit>{p.variantCount > 1 ? t('priceFrom', { price }) : price}</Text>
          <Text v="caption" numberOfLines={1}>
            {p.priceFrom < p.basePriceFrom ? <Text v="caption" style={{ textDecorationLine: 'line-through' }}>{money(p.basePriceFrom)} </Text> : null}
            {t('perUnit', { unit: unit(p.unit) })}
          </Text>
        </View>
      </View>
    </TileCard>
  );
}

const useStyles = makeStyles((t) => ({
  image: { aspectRatio: 4 / 3, backgroundColor: t.colors.muted },
  badge: { position: 'absolute', top: space(2), left: space(2) },
  actions: { position: 'absolute', bottom: space(2), right: space(2) },
  body: { flex: 1, padding: space(3), paddingTop: space(2), gap: 2 },
  name: { minHeight: 36 },
  // Brendsiz kartochkada ham narx kartaning pastida — qatordagi narxlar bir chiziqda
  price: { marginTop: 'auto', paddingTop: space(1) },
}));
