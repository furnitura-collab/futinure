import type { Dict } from '../uz';
import type { slots as uzPart } from '../uz/slots';

/** Раздел словаря: время самовывоза и чек к уже принятой оплате */
export const slots: Pick<Dict, keyof typeof uzPart> = {
  pickupTime: 'Время',
  pickupTimeAny: 'Не важно',
  pickupTimeHint: 'Склад работает: {hours}',
  pickupTimeNoneToday: 'На сегодня время закончилось — выберите другой день',
  pickupTimeChooseDay: 'Чтобы выбрать время, укажите день',
  pickupAt: 'Самовывоз: {when}',
  uploadReceipt: 'Загрузить чек',
  attachReceipt: 'Прикрепить чек',
  attachReceiptTitle: 'Прикрепить чек',
  attachReceiptHint: 'Загрузите чек об оплате — менеджер проверит',
  receiptAttached: 'Чек прикреплён',
  receiptSent: 'Чек отправлен',
};
