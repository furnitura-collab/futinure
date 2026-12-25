import type { Dictionary } from '../types';
import type { notifications as uzPart } from '../uz/notifications';

export const notifications: Pick<Dictionary, keyof typeof uzPart> = {
  notifications: {
    title: 'Уведомления',
    markAll: 'Отметить все прочитанными',
    empty: 'Пока уведомлений нет',
    emptyHint: 'Здесь появятся новые заказы, чеки и сообщения клиентов',
    unread: 'Непрочитанных: {n}',
  },
};
