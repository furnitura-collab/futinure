import type { StockLevel, Unit } from '@mebel/shared';

type Attrs = Record<string, string | number>;

/** GET /admin/pos/products — bitta variant (narx tanlangan mijoz uchun, aniq qoldiq) */
export interface PosVariant {
  variantId: string;
  productId: string;
  sku: string;
  nameUz: string;
  nameRu: string;
  attributes: Attrs;
  unit: Unit;
  categoryId: string;
  imageUrl: string | null;
  unitPrice: number;
  basePrice: number;
  availableQty: string;
  stockLevel: StockLevel;
  onOrder: boolean;
  minQty: string;
  qtyStep: string;
}

export interface PosCustomer {
  id: string;
  fullName: string | null;
  phone: string;
  companyName: string | null;
  priceGroup: { id: string; name: string } | null;
}

export interface LineIssue {
  code: string;
  minQty?: string;
  qtyStep?: string;
  available?: string;
}

/** POST /admin/pos/quote */
export interface QuoteLine {
  variantId: string;
  qty: string;
  unitPrice: number;
  lineTotal: number;
  minQty: string | null;
  qtyStep: string | null;
  issues: LineIssue[];
}

export interface Quote {
  lines: QuoteLine[];
  itemsTotal: number;
  hasIssues: boolean;
}

/** Savat qatori: miqdor — foydalanuvchi yozgan matn (vergul ham mumkin) */
export interface CartLine {
  variantId: string;
  sku: string;
  nameUz: string;
  nameRu: string;
  attributes: Attrs;
  unit: Unit;
  qty: string;
  minQty?: string;
  qtyStep?: string;
  /** Katalogdagi narx — quote kelguncha taxminiy jami uchun */
  unitPrice?: number;
}

export interface PosWarehouse {
  id: string;
  name: string;
  addressText: string;
}

export interface PosCategory {
  id: string;
  nameUz: string;
  nameRu: string;
  children: PosCategory[];
}
