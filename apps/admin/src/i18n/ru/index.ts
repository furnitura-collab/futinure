import type { Dictionary } from '../types';
import { common } from './common';
import { orders } from './orders';
import { catalog } from './catalog';
import { finance } from './finance';
import { access } from './access';
import { pos } from './pos';
import { feedback } from './feedback';
import { notifications } from './notifications';

export const ru: Dictionary = { ...common, ...orders, ...catalog, ...finance, ...access, ...pos, ...feedback, ...notifications };
