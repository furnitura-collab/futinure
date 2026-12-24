import type { Dict } from '../uz';
import type { requests as uzPart } from '../uz/requests';

/** Раздел словаря: способ оплаты, письменная заявка, способ получения денег водителем */
export const requests: Pick<Dict, keyof typeof uzPart> = {
  stepPayment: 'Способ оплаты',
  choiceHintCASH: 'Отдадите наличные нашему водителю',
  choiceHintCARD: 'При получении картой, Click или Payme',
  choiceHintPREPAID: 'Менеджер подтвердит сумму → переведёте и загрузите чек → после проверки отправим',
  pickupPayNote: 'На складе оплатите любым способом: наличными, картой или переводом.',
  choosePayment: 'Выберите способ оплаты',
  requestTitle: 'Письменная заявка',
  requestSubtitle: 'Продавец ответит в чате, после принятия заявка появится в заказах.',
  requestWhat: 'Что нужно?',
  requestPlaceholder: 'Например: белый ЛДСП 16 мм, 10 листов',
  requestSend: 'Отправить',
  requestSent: 'Заявка отправлена',
  requestCta: 'Не нашли нужный товар?',
  requestCtaButton: 'Напишите нам',
  kindRequests: 'Заявки',
  noRequests: 'Заявок нет',
  noRequestsHint: 'Напишите, какой товар не нашли в каталоге, — продавец подберёт',
  requestYour: 'Ваша заявка',
  requestChatHint: 'Продавец ответит в чате и добавит товары — после этого заявка станет обычным заказом.',
  cancelRequest: 'Отменить заявку',
  drvCollected: 'Получено',
  drvCollectedHint: 'Менеджер проверит поступление и подтвердит',
  drvMethod: 'Как оплатил',
  drvChoice: 'Выбор клиента: {choice}',
};
