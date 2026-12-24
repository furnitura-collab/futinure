import { useState } from 'react';

/** Maydon nomi → xato matni (bo'sh/false — xato yo'q) */
export type Errors = Record<string, string | null | undefined | false>;

/**
 * Forma tekshiruvi: tugma o'chirib qo'yilmaydi — bosilganda xatolar maydon ostida chiqadi va birinchi
 * xato maydonga fokus o'tadi. Yozayotganda qizil bo'lmasin: xatolar birinchi urinishdan keyin ko'rinadi.
 */
export function useValidation(errors: Errors) {
  const [shown, setShown] = useState(false);
  const ok = Object.values(errors).every((e) => !e);
  return {
    ok,
    error: (name: string) => (shown && errors[name]) || null,
    submit: (run: () => void) => {
      if (ok) return run();
      setShown(true);
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    },
  };
}
