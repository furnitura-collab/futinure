import { common } from './common';
import { catalog } from './catalog';
import { orders } from './orders';
import { profile } from './profile';
import { forms } from './forms';
import { requests } from './requests';
import { slots } from './slots';
import { feedback } from './feedback';

/** Asosiy lug'at — kalitlar shu yerdan olinadi; ru/en shu turga mos bo'lishi shart */
export const uz = { ...common, ...catalog, ...orders, ...profile, ...forms, ...requests, ...slots, ...feedback };

export type Dict = Record<keyof typeof uz, string>;
export type Key = keyof Dict;
