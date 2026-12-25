import type { Dict } from '../uz';
import { common } from './common';
import { catalog } from './catalog';
import { orders } from './orders';
import { profile } from './profile';
import { forms } from './forms';
import { requests } from './requests';
import { slots } from './slots';
import { feedback } from './feedback';

export const en: Dict = { ...common, ...catalog, ...orders, ...profile, ...forms, ...requests, ...slots, ...feedback };
