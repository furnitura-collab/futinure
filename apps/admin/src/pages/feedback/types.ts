import type { FeedbackItem } from '@mebel/shared';
import type { CustomerBrief } from '@/lib/types';

/** GET /admin/feedback elementi */
export interface FeedbackRow extends FeedbackItem {
  repliedBy: string | null;
  customer: CustomerBrief;
}
