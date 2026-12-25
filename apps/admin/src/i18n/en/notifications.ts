import type { Dictionary } from '../types';
import type { notifications as uzPart } from '../uz/notifications';

export const notifications: Pick<Dictionary, keyof typeof uzPart> = {
  notifications: {
    title: 'Notifications',
    markAll: 'Mark all as read',
    empty: 'No notifications yet',
    emptyHint: 'New orders, receipts and customer messages will appear here',
    unread: '{n} unread',
  },
};
