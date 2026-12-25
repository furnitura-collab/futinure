import type { Dictionary } from '../types';

export const feedback: Pick<Dictionary, 'feedback'> = {
  feedback: {
    nav: 'Feedback',
    title: 'Suggestions and feedback',
    subtitle: 'Customer suggestions, complaints and questions',
    all: 'All',
    search: 'Text, customer, phone or order',
    type: 'Type',
    allTypes: 'All types',
    status: 'Status',
    order: 'Order',
    empty: 'No feedback yet',
    emptyNew: 'No new feedback',
    emptyFiltered: 'Nothing found',
    emptyFilteredHint: 'Try changing the search or filter',
    reply: 'Reply',
    replyLabel: 'Reply to customer',
    replyPlaceholder: 'The customer will get the reply as a notification',
    repliedAt: 'Replied: {date}',
    save: 'Save',
    saved: 'Feedback saved',
    readOnly: 'You are not allowed to change status or reply',
    newToast: 'New feedback: {type}',
  },
};
