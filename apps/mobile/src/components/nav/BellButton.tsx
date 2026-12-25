import { router } from 'expo-router';
import { View } from 'react-native';
import { CountBadge, IconButton } from '@/components/ui';
import { useI18n } from '@/i18n';
import { useUnreadCount } from '@/lib/notifications';
import { HEADER_BUTTON } from './HeaderControls';

/** Sarlavhadagi qo'ng'iroqcha (faqat ikonka, nomi — label) + o'qilmaganlar soni; bosilsa — bildirishnomalar */
export function BellButton() {
  const { t } = useI18n();
  const unread = useUnreadCount();
  return (
    <View>
      <IconButton icon="bell" size={HEADER_BUTTON} label={t('notifications')} onPress={() => router.push('/notifications')} />
      {unread > 0 && (
        <View pointerEvents="none" style={{ position: 'absolute', top: -6, right: -6 }}>
          <CountBadge count={unread} />
        </View>
      )}
    </View>
  );
}
