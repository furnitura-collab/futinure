import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl } from 'react-native';
import { CartRow } from '@/components/cart/CartRow';
import { CartSummary } from '@/components/cart/CartSummary';
import { TotalRow } from '@/components/cart/TotalRow';
import { Appear, Button, EmptyState, ErrorState, Screen, SkeletonList, Text } from '@/components/ui';
import { useI18n } from '@/i18n';
import { useCart } from '@/lib/cart';
import { useSite } from '@/lib/layout';
import { space, useTheme } from '@/theme';

export default function CartScreen() {
  const { t } = useI18n();
  const cart = useCart();
  const { site } = useSite();
  const { colors } = useTheme();
  const c = cart.data;
  // Faqat qo'lda tortilganda aylanadi (savat mutatsiyalardan keyin ham fonda yangilanadi)
  const [refreshing, setRefreshing] = useState(false);
  const refresh = () => {
    setRefreshing(true);
    void cart.refetch().finally(() => setRefreshing(false));
  };

  if (!c || c.count === 0) {
    return (
      <Screen title={t('tabCart')} refreshing={refreshing} onRefresh={refresh}>
        {cart.isPending ? (
          <SkeletonList count={3} />
        ) : cart.error ? (
          <ErrorState error={cart.error} onRetry={() => void cart.refetch()} />
        ) : (
          <EmptyState
            icon="shopping-cart"
            title={t('cartEmpty')}
            hint={t('cartEmptyHint')}
            action={<Button title={t('goToCatalog')} size="md" onPress={() => router.navigate('/catalog')} />}
          />
        )}
      </Screen>
    );
  }

  const footer = (
    <>
      {c.hasBlockingIssues && <Text v="small" tone="destructive">{t('fixIssues')}</Text>}
      {/* Saytda jami summa yonidagi xulosa kartasida turibdi */}
      {!site && <TotalRow label={t('total')} amount={c.itemsTotal} />}
      <Button title={t('checkout')} block disabled={c.hasBlockingIssues} onPress={() => router.push('/checkout')} />
    </>
  );

  // Saytda: chapda qatorlar, o'ngda yopishgan xulosa — "Rasmiylashtirish" shu kartaning ichida
  if (site) {
    return (
      <Screen
        title={t('tabCart')}
        aside={<CartSummary c={c} withTotal action={footer} />}
        contentStyle={{ gap: space(3) }}
        refreshing={refreshing}
        onRefresh={refresh}
      >
        {c.lines.map((l, index) => (
          <Appear key={l.variantId} index={index}>
            <CartRow line={l} />
          </Appear>
        ))}
      </Screen>
    );
  }

  return (
    <Screen scroll={false} title={t('tabCart')} footer={footer}>
      {(insets) => (
        <FlatList
          data={c.lines}
          keyExtractor={(l) => l.variantId}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} colors={[colors.primary]} progressViewOffset={insets.top} />
          }
          contentContainerStyle={{ ...insets.container, paddingTop: insets.top + space(4), paddingBottom: insets.bottom + space(4), gap: space(3) }}
          renderItem={({ item, index }) => (
            <Appear index={index}>
              <CartRow line={item} />
            </Appear>
          )}
          ListFooterComponent={<CartSummary c={c} />}
        />
      )}
    </Screen>
  );
}
