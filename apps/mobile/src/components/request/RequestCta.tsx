import { router } from 'expo-router';
import { Button, Card, Row, Text } from '@/components/ui';
import { useI18n } from '@/i18n';
import { space } from '@/theme';

/** "Kerakli mahsulotni topmadingizmi?" → yozma murojaat (katalog oxirida, "topilmadi" va buyurtmalarda) */
export function RequestCta() {
  const { t } = useI18n();
  return (
    <Card tone="primary" style={{ paddingVertical: space(3) }}>
      <Row between gap={space(3)} style={{ flexWrap: 'wrap', rowGap: space(2) }}>
        <Text bold style={{ flexShrink: 1 }}>{t('requestCta')}</Text>
        <Button title={t('requestCtaButton')} size="sm" onPress={() => router.push('/request')} />
      </Row>
    </Card>
  );
}
