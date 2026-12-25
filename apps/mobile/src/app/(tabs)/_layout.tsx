import { Tabs } from 'expo-router';
import { StyleSheet, View, type ColorValue } from 'react-native';
import { BellButton } from '@/components/nav/BellButton';
import { HeaderControls } from '@/components/nav/HeaderControls';
import { useNavChrome } from '@/components/nav/useNavChrome';
import { GlassView, Icon, type IconName } from '@/components/ui';
import { useI18n } from '@/i18n';
import { useCart } from '@/lib/cart';
import { useLayout, useSite } from '@/lib/layout';
import { useAttentionCount } from '@/lib/orders';
import { radius, space, useTheme } from '@/theme';

const icon = (name: IconName) =>
  function TabIcon({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) {
    return <Icon name={name} weight={focused ? 'fill' : 'regular'} color={color as string} size={size - 2} />;
  };

export default function TabsLayout() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { header } = useNavChrome();
  const cart = useCart();
  const { wide, desktop } = useLayout();
  // Saytda navigatsiya umumiy sarlavhada — tab bar va tab sarlavhalari kerak emas
  const { site } = useSite();
  const attention = useAttentionCount();

  return (
    <Tabs
      tabBar={site ? () => null : undefined}
      screenOptions={{
        ...header,
        ...(site && { headerShown: false }),
        // Til, mavzu va qo'ng'iroqcha har bo'lim sarlavhasida (saytda — umumiy sarlavhada)
        headerRight: () => (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1) }}>
            <HeaderControls />
            <BellButton />
          </View>
        ),
        headerRightContainerStyle: { paddingRight: space(2) },
        // Native planshetda — chapda sidebar (ikonka + nom), telefonda — pastda shisha panel
        tabBarPosition: wide ? 'left' : 'bottom',
        tabBarVariant: wide && !desktop ? 'material' : 'uikit',
        // Ikonka yoki matn — biri: ikonkalar mazmunli, nomi (title) ekran o'quvchiga boradi
        tabBarShowLabel: false,
        tabBarStyle: wide
          ? { backgroundColor: 'transparent', borderRightColor: colors.glassBorder, paddingTop: space(4) }
          : { position: 'absolute', backgroundColor: 'transparent', borderTopWidth: 0, elevation: 0 },
        tabBarBackground: () => (
          <GlassView
            bordered={false}
            intensity={60}
            style={[StyleSheet.absoluteFill, wide ? null : { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.glassBorder }]}
          />
        ),
        tabBarItemStyle: desktop ? { marginHorizontal: space(2), borderRadius: radius.md, maxHeight: 44 } : undefined,
        tabBarActiveBackgroundColor: desktop ? colors.primarySoft : undefined,
        tabBarActiveTintColor: colors.accentForeground,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarBadgeStyle: { backgroundColor: colors.primary, color: colors.primaryForeground, fontSize: 11 },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabHome'), headerShown: false, tabBarIcon: icon('house') }} />
      <Tabs.Screen name="catalog" options={{ title: t('tabCatalog'), tabBarIcon: icon('squares-four') }} />
      <Tabs.Screen name="cart" options={{ title: t('tabCart'), tabBarIcon: icon('shopping-cart'), tabBarBadge: cart.data?.count || undefined }} />
      <Tabs.Screen
        name="orders"
        options={{
          title: t('tabOrders'),
          tabBarIcon: icon('receipt'),
          tabBarBadge: attention || undefined,
          tabBarBadgeStyle: { backgroundColor: colors.violet, color: colors.background, fontSize: 11 },
        }}
      />
      <Tabs.Screen name="profile" options={{ title: t('tabProfile'), tabBarIcon: icon('user') }} />
    </Tabs>
  );
}
