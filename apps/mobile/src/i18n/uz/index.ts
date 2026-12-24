import { common } from './common';
import { catalog } from './catalog';
import { orders } from './orders';
import { profile } from './profile';
import { forms } from './forms';
import { requests } from './requests';

/** Asosiy lug'at — kalitlar shu yerdan olinadi; ru/en shu turga mos bo'lishi shart */
export const uz = { ...common, ...catalog, ...orders, ...profile, ...forms, ...requests };

export type Dict = Record<keyof typeof uz, string>;
export type Key = keyof Dict;
