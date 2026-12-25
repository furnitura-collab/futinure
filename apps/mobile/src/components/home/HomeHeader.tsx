import { View } from 'react-native';
import { LogoMark } from '@/components/LogoMark';
import { BellButton } from '@/components/nav/BellButton';
import { HeaderControls } from '@/components/nav/HeaderControls';
import { Text } from '@/components/ui';
import { useI18n } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { useSite } from '@/lib/layout';
import { space } from '@/theme';

/**
 * Bosh sahifa boshi. Ilovada — brend (logo + nom), til, mavzu va bildirishnomalar;
 * saytda logo yuqori sarlavhada bor — shuning uchun salomlashish: ism va firma.
 */
export function HomeHeader() {
  const { me } = useAuth();
  const { t } = useI18n();
  const { site } = useSite();
  const p = me?.customerProfile;
  const first = me?.fullName?.split(/\s+/)[0] ?? '';

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space(1) }}>
      {site ? (
        <View style={{ flex: 1, gap: 2 }}>
          <Text v="title" accessibilityRole="header" numberOfLines={1}>{t('hello', { name: first })}</Text>
          {!!p?.companyName && <Text muted numberOfLines={1}>{p.companyName}</Text>}
        </View>
      ) : (
        <View accessibilityRole="header" style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space(2) }}>
          <LogoMark size={28} />
          <Text v="heading" bold numberOfLines={1} style={{ flexShrink: 1 }}>{t('appName')}</Text>
        </View>
      )}
      {!site && <HeaderControls />}
      {!site && <BellButton />}
    </View>
  );
}
