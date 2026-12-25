import type { Dict } from '../uz';
import type { feedback as uzPart } from '../uz/feedback';

export const feedback: Pick<Dict, keyof typeof uzPart> = {
  feedbackTitle: 'Предложения и обращения',
  feedbackSubtitle: 'Напишите предложение, жалобу или вопрос — ответ придёт сюда и в уведомления.',
  feedbackType: 'Тип',
  feedbackText: 'Текст',
  feedbackPlaceholder: 'Опишите подробно',
  feedbackOrder: 'Заказ (необязательно)',
  feedbackNoOrder: 'Без заказа',
  feedbackSend: 'Отправить',
  feedbackSent: 'Обращение отправлено',
  feedbackMine: 'Мои обращения',
  feedbackEmpty: 'Обращений пока нет',
  feedbackEmptyHint: 'Напишите первое предложение выше',
  feedbackReply: 'Ответ',
  feedbackOrderLine: 'Заказ {number}',
};
