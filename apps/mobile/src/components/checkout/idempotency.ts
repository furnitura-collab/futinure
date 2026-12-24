/** Bir martalik kalit — tarmoq uzilib qayta yuborilsa ham bitta buyurtma/murojaat */
export const newIdempotencyKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
