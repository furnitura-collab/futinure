import { useState } from 'react';
import { Link } from 'react-router';
import { FEEDBACK_STATUSES, FEEDBACK_TEXT_MAX, formatDateTime, formatPhone, type FeedbackStatus } from '@mebel/shared';
import { FormDialog } from '@/components/FormDialog';
import { FormField } from '@/components/FormField';
import { Segmented } from '@/components/Segmented';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { customerName } from '@/lib/format';
import { useApiMutation } from '@/lib/mutation';
import type { FeedbackRow } from './types';

/** Murojaat to'liq matni; feedback.manage bo'lsa — holat va mijozga javob (javob bildirishnoma bo'lib boradi) */
export function FeedbackDialog({ item: f, onClose }: { item: FeedbackRow; onClose: () => void }) {
  const { t, label } = useI18n();
  const { can } = useAuth();
  const manage = can('feedback.manage');
  const [status, setStatus] = useState<FeedbackStatus>(f.status);
  const [reply, setReply] = useState(f.reply ?? '');
  const changed = status !== f.status || reply.trim() !== (f.reply ?? '');
  const save = useApiMutation(
    () => api(`/admin/feedback/${f.id}`, { method: 'PATCH', body: { ...(status !== f.status && { status }), ...(reply.trim() !== (f.reply ?? '') && { reply: reply.trim() }) } }),
    { invalidate: [['feedback']], success: t('feedback.saved'), onSuccess: onClose },
  );

  return (
    <FormDialog
      onClose={onClose}
      onSubmit={manage ? () => changed && save.mutate(undefined) : undefined}
      title={label('feedbackType', f.type)}
      description={
        <>
          <Link to={`/customers/${f.customerId}`} className="hover:text-primary hover:underline">
            {customerName(f.customer)} · {formatPhone(f.customer.phone)}
          </Link>
          {' · '}
          {formatDateTime(f.createdAt)}
          {f.order && (
            <>
              {' · '}
              <Link to={`/orders/${f.order.id}`} className="font-mono text-primary hover:underline">
                {f.order.number}
              </Link>
            </>
          )}
        </>
      }
      footer={
        manage && (
          <>
            <Button variant="outline" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={!changed} loading={save.isPending}>
              {t('feedback.save')}
            </Button>
          </>
        )
      }
    >
      <div className="space-y-4">
        <p className="rounded-lg bg-muted/50 p-3 text-sm whitespace-pre-line">{f.text}</p>
        {manage ? (
          <>
            <Segmented
              label={t('feedback.status')}
              value={status}
              onChange={setStatus}
              options={FEEDBACK_STATUSES.map((s) => ({ value: s, label: label('feedbackStatus', s) }))}
            />
            <FormField label={t('feedback.replyLabel')} hint={f.repliedAt ? t('feedback.repliedAt', { date: formatDateTime(f.repliedAt) }) : undefined}>
              {(p) => (
                <Textarea {...p} rows={4} maxLength={FEEDBACK_TEXT_MAX} value={reply} onChange={(e) => setReply(e.target.value)} placeholder={t('feedback.replyPlaceholder')} />
              )}
            </FormField>
          </>
        ) : (
          <>
            {f.reply && <p className="border-l-2 border-primary/50 pl-2 text-sm whitespace-pre-line">{f.reply}</p>}
            <p className="text-xs text-muted-foreground">{t('feedback.readOnly')}</p>
          </>
        )}
      </div>
    </FormDialog>
  );
}
