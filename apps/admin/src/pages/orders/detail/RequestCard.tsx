import { useState } from 'react';
import { SectionCard } from '@/components/SectionCard';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { useAuth } from '@/lib/auth';
import type { OrderDetail } from '@/lib/types';
import { hasItems } from '../request';
import { ItemsEditorDialog } from './ItemsEditorDialog';

/** Yozma murojaat matni; yangi buyurtmada menejer tovarlarni shu yerdan qo'shadi/o'zgartiradi */
export function RequestCard({ order }: { order: OrderDetail }) {
  const { t } = useI18n();
  const { can } = useAuth();
  const [editing, setEditing] = useState(false);
  if (!order.requestText) return null;
  const filled = hasItems(order);
  const editable = can('orders.manage') && order.status === 'NEW';
  return (
    <SectionCard
      title={t('request.title')}
      description={editable && !filled ? t('request.pendingHint') : undefined}
      actions={
        editable && (
          <Button size="sm" variant={filled ? 'outline' : 'default'} onClick={() => setEditing(true)}>
            {filled ? t('request.editItems') : t('request.addItems')}
          </Button>
        )
      }
    >
      <p className="text-sm break-words whitespace-pre-line">{order.requestText}</p>
      {editing && <ItemsEditorDialog order={order} onClose={() => setEditing(false)} />}
    </SectionCard>
  );
}
