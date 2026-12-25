import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Hint, IconButton } from '@/components/IconButton';
import { Bell, BellOff, CheckAll } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { ago } from '@/lib/format';
import { useApiMutation } from '@/lib/mutation';
import { notificationTarget, type NotificationPage, type StaffNotification } from '@/lib/notifications';
import { cn } from '@/lib/utils';

const KEY = ['notifications', 'staff'];

/**
 * Yuqori paneldagi qo'ng'iroqcha: o'qilmaganlar soni va oxirgi 30 ta bildirishnoma.
 * Yangi bildirishnoma socket orqali keladi (realtime.tsx → ['notifications'] yangilanadi).
 */
export function NotificationBell() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const q = useQuery({ queryKey: KEY, queryFn: () => api<NotificationPage>('/notifications', { query: { limit: 30 } }) });
  const read = useApiMutation((body: { ids: string[] } | { all: true }) => api('/notifications/read', { method: 'POST', body }), {
    invalidate: [['notifications']],
  });
  const unread = q.data?.unread ?? 0;
  const items = q.data?.items ?? [];

  const choose = (n: StaffNotification) => {
    if (!n.readAt) read.mutate({ ids: [n.id] });
    const to = notificationTarget(n);
    setOpen(false);
    if (to) void navigate(to);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Hint label={t('notifications.title')} side="bottom">
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label={t('notifications.title')} className="relative">
            <Bell />
            {unread > 0 && (
              <span className="pointer-events-none absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-none font-semibold text-primary-foreground tabular-nums">
                {Math.min(unread, 99)}
              </span>
            )}
          </Button>
        </PopoverTrigger>
      </Hint>
      <PopoverContent align="end" className="w-[min(24rem,calc(100vw-1.5rem))] p-0">
        <div className="flex items-center gap-2 border-b px-3 py-2">
          <div className="flex-1">
            <p className="text-sm font-medium">{t('notifications.title')}</p>
            {unread > 0 && <p className="text-xs text-muted-foreground">{t('notifications.unread', { n: unread })}</p>}
          </div>
          {unread > 0 && (
            <IconButton icon={CheckAll} label={t('notifications.markAll')} side="left" loading={read.isPending} onClick={() => read.mutate({ all: true })} />
          )}
        </div>
        {items.length === 0 ? (
          <div className="flex flex-col items-center gap-1 px-4 py-8 text-center">
            <BellOff className="mb-1 size-6 text-muted-foreground" />
            <p className="text-sm font-medium">{t('notifications.empty')}</p>
            <p className="text-xs text-muted-foreground">{t('notifications.emptyHint')}</p>
          </div>
        ) : (
          <ul className="max-h-[min(28rem,70dvh)] overflow-y-auto py-1">
            {items.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => choose(n)}
                  className="flex w-full gap-2.5 px-3 py-2 text-left outline-none transition-colors hover:bg-accent focus-visible:bg-accent"
                >
                  <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : 'bg-primary')} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className={cn('flex-1 truncate text-sm', n.readAt ? 'text-muted-foreground' : 'font-medium')}>{n.title}</span>
                      <span className="shrink-0 text-[11px] text-muted-foreground">{ago(n.createdAt, t)}</span>
                    </span>
                    <span className="line-clamp-2 text-xs text-muted-foreground">{n.body}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
