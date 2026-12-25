import type { Dict } from '../uz';
import type { feedback as uzPart } from '../uz/feedback';

export const feedback: Pick<Dict, keyof typeof uzPart> = {
  feedbackTitle: 'Suggestions and feedback',
  feedbackSubtitle: 'Write a suggestion, complaint or question — the reply comes here and as a notification.',
  feedbackType: 'Type',
  feedbackText: 'Text',
  feedbackPlaceholder: 'Describe it in detail',
  feedbackOrder: 'Order (optional)',
  feedbackNoOrder: 'No order',
  feedbackSend: 'Send',
  feedbackSent: 'Your message was sent',
  feedbackMine: 'My messages',
  feedbackEmpty: 'No messages yet',
  feedbackEmptyHint: 'Write your first suggestion above',
  feedbackReply: 'Reply',
  feedbackOrderLine: 'Order {number}',
};
