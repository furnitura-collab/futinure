import type { Dictionary } from '../types';

export const feedback: Pick<Dictionary, 'feedback'> = {
  feedback: {
    nav: 'Обращения',
    title: 'Предложения и обращения',
    subtitle: 'Предложения, жалобы и вопросы клиентов',
    all: 'Все',
    search: 'Текст, клиент, телефон или заказ',
    type: 'Тип',
    allTypes: 'Все типы',
    status: 'Статус',
    order: 'Заказ',
    empty: 'Обращений пока нет',
    emptyNew: 'Новых обращений нет',
    emptyFiltered: 'Ничего не найдено',
    emptyFilteredHint: 'Измените поиск или фильтр',
    reply: 'Ответ',
    replyLabel: 'Ответ клиенту',
    replyPlaceholder: 'Ответ придёт клиенту уведомлением',
    repliedAt: 'Ответ дан: {date}',
    save: 'Сохранить',
    saved: 'Обращение сохранено',
    readOnly: 'Нет прав на изменение статуса и ответа',
    newToast: 'Новое обращение: {type}',
  },
};
