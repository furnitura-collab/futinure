import { useState } from 'react';
import { Link } from 'react-router';
import { formatDateTime, formatPhone } from '@mebel/shared';
import { StatusBadge } from '@/components/StatusBadge';
import { useI18n } from '@/i18n';
import { customerName } from '@/lib/format';
import { FeedbackDialog } from './FeedbackDialog';
import type { FeedbackRow } from './types';

const TYPE_TONE = { SUGGESTION: 'info', COMPLAINT: 'destructive', QUESTION: 'teal' } as const;

/** Qator: turi, holati, mijoz, buyurtma, sana; matn (3 qator) va javob. Bosilganda — oyna (holat va javob) */
export function FeedbackItem({ item: f }: { item: FeedbackRow }) {
  const { t, label } = useI18n();
  const [open, setOpen] = useState(false);
  return (
    <li className="animate-fade-up">
      <button type="button" onClick={() => setOpen(true)} className="block w-full space-y-1 px-4 py-3 text-left transition-colors hover:bg-muted/40">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <StatusBadge tone={TYPE_TONE[f.type]}>{label('feedbackType', f.type)}</StatusBadge>
          <StatusBadge kind="feedbackStatus" value={f.status} />
          <span className="min-w-0 truncate text-sm font-medium">
            {customerName(f.customer)} <span className="font-normal text-muted-foreground">· {formatPhone(f.customer.phone)}</span>
          </span>
          <span className="ml-auto text-xs text-muted-foreground">{formatDateTime(f.createdAt)}</span>
        </span>
        <span className="line-clamp-3 block text-sm whitespace-pre-line">{f.text}</span>
        {f.reply && (
          <span className="line-clamp-2 block border-l-2 border-primary/50 pl-2 text-sm text-muted-foreground">
            {t('feedback.reply')}: {f.reply}
          </span>
        )}
      </button>
      {f.order && (
        <p className="px-4 pb-3 -mt-1 text-xs text-muted-foreground">
          {t('feedback.order')}{' '}
          <Link to={`/orders/${f.order.id}`} className="font-mono text-primary hover:underline">
            {f.order.number}
          </Link>
        </p>
      )}
      {open && <FeedbackDialog item={f} onClose={() => setOpen(false)} />}
    </li>
  );
}
