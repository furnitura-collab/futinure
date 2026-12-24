import type { Dict } from '../uz';
import type { requests as uzPart } from '../uz/requests';

/** Dictionary section: payment choice, written request, driver's collected method */
export const requests: Pick<Dict, keyof typeof uzPart> = {
  stepPayment: 'Payment method',
  choiceHintCASH: 'Pay cash to our driver',
  choiceHintCARD: 'Pay by card, Click or Payme on delivery',
  choiceHintPREPAID: 'The manager confirms the total → you transfer and upload the receipt → we ship after checking',
  pickupPayNote: 'Pay at the warehouse any way you like: cash, card or transfer.',
  choosePayment: 'Choose a payment method',
  requestTitle: 'Written request',
  requestSubtitle: 'The seller replies in chat; once accepted, the request appears in your orders.',
  requestWhat: 'What do you need?',
  requestPlaceholder: 'E.g. white chipboard 16 mm, 10 sheets',
  requestSend: 'Send',
  requestSent: 'Request sent',
  requestCta: "Can't find what you need?",
  requestCtaButton: 'Write to us',
  kindRequests: 'Requests',
  noRequests: 'No requests',
  noRequestsHint: "Describe a product you couldn't find in the catalog — the seller will find it",
  requestYour: 'Your request',
  requestChatHint: 'The seller replies in chat and adds the items — then it becomes a regular order.',
  cancelRequest: 'Cancel request',
  drvCollected: 'Amount collected',
  drvCollectedHint: 'The manager will check the account and confirm',
  drvMethod: 'Paid by',
  drvChoice: "Customer's choice: {choice}",
};
