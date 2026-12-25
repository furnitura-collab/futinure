import { z } from 'zod';
import { FEEDBACK_STATUSES, FEEDBACK_TYPES, type FeedbackStatus, type FeedbackType } from '../enums.js';
import { paginationSchema, uuidSchema } from './common.js';

/** Taklif va murojaatlar — server nusxasi: apps/api-py/app/modules/feedback/schemas.py */
export const FEEDBACK_TEXT_MIN = 3;
export const FEEDBACK_TEXT_MAX = 2000;

export const feedbackSchema = z.object({
  type: z.enum(FEEDBACK_TYPES),
  text: z.string().trim().min(FEEDBACK_TEXT_MIN).max(FEEDBACK_TEXT_MAX),
  orderId: uuidSchema.optional(),
});
export type FeedbackInput = z.infer<typeof feedbackSchema>;

/** Xodim: holat va/yoki javob (bo'sh satr — javob o'chiriladi) */
export const feedbackUpdateSchema = z.object({
  status: z.enum(FEEDBACK_STATUSES).optional(),
  reply: z.string().trim().max(FEEDBACK_TEXT_MAX).optional(),
});
export type FeedbackUpdateInput = z.infer<typeof feedbackUpdateSchema>;

export const adminFeedbackQuerySchema = paginationSchema.extend({
  status: z.enum(FEEDBACK_STATUSES).optional(),
  type: z.enum(FEEDBACK_TYPES).optional(),
  q: z.string().trim().min(2).max(100).optional(),
});

/** GET /feedback (mijoz) elementi; admin ro'yxatida qo'shimcha `customer` bor */
export interface FeedbackItem {
  id: string;
  customerId: string;
  orderId: string | null;
  order: { id: string; number: string } | null;
  type: FeedbackType;
  text: string;
  status: FeedbackStatus;
  reply: string | null;
  repliedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
