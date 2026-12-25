import { Link } from 'react-router';
import { SectionCard } from '@/components/SectionCard';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { useAuth } from '@/lib/auth';
import type { OrderDetail } from '@/lib/types';
import { hasItems } from '../request';

/** Yozma murojaat matni; yangi buyurtmada menejer tovarlarni kassada (POS) qo'shadi/o'zgartiradi */
export function RequestCard({ order }: { order: OrderDetail }) {
  const { t } = useI18n();
  const { can } = useAuth();
  if (!order.requestText) return null;
  const filled = hasItems(order);
  const editable = can('orders.manage') && order.status === 'NEW';
  return (
    <SectionCard
      title={t('request.title')}
      description={editable && !filled ? t('request.pendingHint') : undefined}
      actions={
        editable && (
          <Button asChild size="sm" variant={filled ? 'outline' : 'default'}>
            <Link to={`/pos?order=${order.id}`}>{filled ? t('request.editItems') : t('request.addItems')}</Link>
          </Button>
        )
      }
    >
      <p className="text-sm break-words whitespace-pre-line">{order.requestText}</p>
    </SectionCard>
  );
}
