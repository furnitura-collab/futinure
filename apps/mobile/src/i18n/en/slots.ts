import type { Dict } from '../uz';
import type { slots as uzPart } from '../uz/slots';

/** Dictionary section: pickup time and attaching a receipt later */
export const slots: Pick<Dict, keyof typeof uzPart> = {
  pickupTime: 'Time',
  pickupTimeAny: 'Any time',
  pickupTimeHint: 'Warehouse hours: {hours}',
  pickupTimeNoneToday: 'No time left today — pick another day',
  pickupTimeChooseDay: 'Pick a day to choose a time',
  pickupAt: 'Pickup: {when}',
  uploadReceipt: 'Upload receipt',
  attachReceipt: 'Attach receipt',
  attachReceiptTitle: 'Attach receipt',
  attachReceiptHint: 'Upload the payment receipt — the manager will check it',
  receiptAttached: 'Receipt attached',
  receiptSent: 'Receipt sent',
};
