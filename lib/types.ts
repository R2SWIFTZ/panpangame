export type ProductStatus = "available" | "reserved" | "installment" | "rented" | "sold";

export type ProductCategory = "recommended" | "rare" | "budget" | "flag" | "thousand" | "girl" | "prime8";

// One way to rent an ID: `amount` hours or days for `price` baht (0 = "สอบถามราคา").
export type RentalUnit = "hour" | "day";

export type RentalPlan = {
  amount: number;
  unit: RentalUnit;
  price: number;
};

export const RENTAL_UNIT_LABEL: Record<RentalUnit, string> = { hour: "ชั่วโมง", day: "วัน" };
// Compact form for the admin's unit <select>, where four controls share one row.
export const RENTAL_UNIT_SHORT: Record<RentalUnit, string> = { hour: "ชม.", day: "วัน" };
export const RENTAL_UNIT_ORDER: RentalUnit[] = ["hour", "day"];

export type Product = {
  ep: string; // รหัสสินค้า เช่น "EP6431"
  price: number; // 0 = สอบถามราคา
  installmentPrice: number; // ราคาเปิดผ่อนเล่น — 0 = ไม่แสดง
  rentalPlans: RentalPlan[]; // เช่ารหัส — ว่าง = ไม่ให้เช่า, มีอย่างน้อย 1 = โผล่ในชิป "เช่ารหัส" ด้วย
  details: string[];
  images: string[];
  status: ProductStatus;
  category: ProductCategory;
  createdAt: string;
  updatedAt: string;
};

export const STATUS_LABEL: Record<ProductStatus, string> = {
  available: "ว่าง",
  reserved: "ติดจอง",
  installment: "ติดผ่อน",
  rented: "ติดเช่า",
  sold: "ขายแล้ว",
};

export const STATUS_ORDER: ProductStatus[] = ["available", "reserved", "installment", "rented", "sold"];

export const CATEGORY_LABEL: Record<ProductCategory, string> = {
  recommended: "รวมไอดีแนะนำ",
  rare: "รวมไอดีของเทพแรร์",
  budget: "รวมไอดีงบน้อนราคานักเรียน",
  flag: "รวมไอดีปักธง โหดๆ",
  thousand: "รวมไอดีหลักพันตึงๆ",
  girl: "รวมไอดีเน้นหญิงสวยๆ",
  prime8: "ไอดี Prime 8",
};

export const CATEGORY_ORDER: ProductCategory[] = ["recommended", "rare", "budget", "flag", "thousand", "girl", "prime8"];

// The public filter chips are the categories plus one virtual chip, "เช่ารหัส".
// That chip is not a category a product belongs to — it is the rental flag
// (`rentalPlans` non-empty), so a product keeps its own category AND shows
// under this chip. It is reorderable like the rest, hence shares the saved order.
export const RENTAL_CHIP = "rental";
export type ChipId = ProductCategory | typeof RENTAL_CHIP;

export const RENTAL_LABEL = "เช่ารหัส";

export const CHIP_LABEL: Record<ChipId, string> = { ...CATEGORY_LABEL, [RENTAL_CHIP]: RENTAL_LABEL };

export const CHIP_ORDER: ChipId[] = [...CATEGORY_ORDER, RENTAL_CHIP];

export function isForRent(p: Pick<Product, "rentalPlans">): boolean {
  return p.rentalPlans.length > 0;
}

// Does a product sit under a chip? Categories match by field, the rental chip
// by flag — one product can therefore appear under two chips.
export function matchesChip(p: Pick<Product, "category" | "rentalPlans">, chip: ChipId | "all"): boolean {
  if (chip === "all") return true;
  if (chip === RENTAL_CHIP) return isForRent(p);
  return p.category === chip;
}

export function formatPrice(price: number): string {
  return price > 0 ? price.toLocaleString("th-TH") + " บาท" : "สอบถามราคา";
}

export const INSTALLMENT_LABEL = "ราคาเปิดผ่อนเล่น";

// Optional second price. Shown only when set (> 0), so 0 is "not offered".
export function formatInstallmentPrice(price: number): string {
  return price.toLocaleString("th-TH") + " บาท";
}

// "3 ชั่วโมง" — the duration half, for layouts that show the price separately.
export function formatRentalDuration(plan: RentalPlan): string {
  return `${plan.amount} ${RENTAL_UNIT_LABEL[plan.unit]}`;
}

// "3 วัน 150 บาท" / "3 ชั่วโมง สอบถามราคา"
export function formatRentalPlan(plan: RentalPlan): string {
  return `${formatRentalDuration(plan)} ${formatPrice(plan.price)}`;
}

function rentalHours(plan: RentalPlan): number {
  return plan.unit === "day" ? plan.amount * 24 : plan.amount;
}

// The plan a card leads with: the cheapest priced one (shortest on a tie);
// if every plan is "สอบถามราคา", the shortest one.
export function cheapestRentalPlan(plans: RentalPlan[]): RentalPlan | undefined {
  const priced = plans.filter((p) => p.price > 0);
  const pool = priced.length > 0 ? priced : plans;
  let best: RentalPlan | undefined;
  for (const p of pool) {
    if (!best || p.price < best.price || (p.price === best.price && rentalHours(p) < rentalHours(best))) best = p;
  }
  return best;
}
