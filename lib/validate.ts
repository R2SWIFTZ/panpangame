import {
  CATEGORY_ORDER,
  RENTAL_UNIT_ORDER,
  STATUS_ORDER,
  type Product,
  type ProductCategory,
  type ProductStatus,
  type RentalPlan,
  type RentalUnit,
} from "./types";

const MAX_DETAILS = 30;
const MAX_IMAGES = 30;
const MAX_TEXT_LEN = 200;
const MAX_RENTAL_PLANS = 10;
// Longest rental per unit: 30 days in hours, a year in days.
const MAX_RENTAL_AMOUNT: Record<RentalUnit, number> = { hour: 720, day: 365 };
const MAX_PRICE = 10_000_000;

export type ProductInput = {
  ep: string;
  price: number;
  installmentPrice: number;
  rentalPlans: RentalPlan[];
  details: string[];
  images: string[];
  status: ProductStatus;
  category: ProductCategory;
};

// Rental plans: optional list of { amount, unit, price }. Missing or empty =
// not for rent. Each plan needs a whole number of hours/days; price 0 =
// "สอบถามราคา". The first rental release saved { days, price } — still accepted
// (an admin tab left open across the deploy sends it) and read as unit "day".
function parseRentalPlans(raw: unknown): RentalPlan[] | string {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) return "แบบเช่าไม่ถูกต้อง";
  const out: RentalPlan[] = [];
  for (const item of raw.slice(0, MAX_RENTAL_PLANS)) {
    if (typeof item !== "object" || item === null) return "แบบเช่าไม่ถูกต้อง";
    const r = item as Record<string, unknown>;
    const legacyDays = r.unit === undefined && r.amount === undefined && r.days !== undefined;
    const unit: RentalUnit | undefined = legacyDays
      ? "day"
      : RENTAL_UNIT_ORDER.includes(r.unit as RentalUnit)
        ? (r.unit as RentalUnit)
        : undefined;
    if (!unit) return "หน่วยเช่าต้องเป็น ชั่วโมง หรือ วัน";
    const amount = Number(legacyDays ? r.days : r.amount);
    const max = MAX_RENTAL_AMOUNT[unit];
    if (!Number.isInteger(amount) || amount < 1 || amount > max) {
      return `จำนวน${unit === "hour" ? "ชั่วโมง" : "วัน"}เช่าต้องเป็นเลขจำนวนเต็ม 1–${max}`;
    }
    const price = Number(r.price);
    if (!Number.isFinite(price) || price < 0 || price > MAX_PRICE) return "ราคาเช่าไม่ถูกต้อง";
    out.push({ amount, unit, price: Math.round(price) });
  }
  return out;
}

export function parseProductInput(body: unknown): ProductInput | string {
  if (typeof body !== "object" || body === null) return "ข้อมูลไม่ถูกต้อง";
  const b = body as Record<string, unknown>;

  const ep = typeof b.ep === "string" ? b.ep.trim().toUpperCase().replace(/\s+/g, "") : "";
  if (!/^EP[0-9A-Z-]{1,20}$/.test(ep)) return "รหัส EP ต้องขึ้นต้นด้วย EP ตามด้วยตัวเลข เช่น EP6431";

  const price = Number(b.price);
  if (!Number.isFinite(price) || price < 0 || price > MAX_PRICE) return "ราคาไม่ถูกต้อง";

  // Optional — older clients/data omit it, which means "not offered" (0).
  const rawInstallment = b.installmentPrice;
  const installmentPrice = rawInstallment === undefined || rawInstallment === null || rawInstallment === "" ? 0 : Number(rawInstallment);
  if (!Number.isFinite(installmentPrice) || installmentPrice < 0 || installmentPrice > MAX_PRICE) return "ราคาเปิดผ่อนเล่นไม่ถูกต้อง";

  const rentalPlans = parseRentalPlans(b.rentalPlans);
  if (typeof rentalPlans === "string") return rentalPlans;

  const details = Array.isArray(b.details)
    ? b.details
        .filter((d): d is string => typeof d === "string")
        .map((d) => d.trim().slice(0, MAX_TEXT_LEN))
        .filter(Boolean)
        .slice(0, MAX_DETAILS)
    : [];

  const images = Array.isArray(b.images)
    ? b.images
        .filter((u): u is string => typeof u === "string")
        .filter((u) => /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\//.test(u))
        .slice(0, MAX_IMAGES)
    : [];

  const status = STATUS_ORDER.includes(b.status as ProductStatus) ? (b.status as ProductStatus) : "available";
  const category = CATEGORY_ORDER.includes(b.category as ProductCategory)
    ? (b.category as ProductCategory)
    : "recommended";

  return {
    ep,
    price: Math.round(price),
    installmentPrice: Math.round(installmentPrice),
    rentalPlans,
    details,
    images,
    status,
    category,
  };
}

export function touchProduct(input: ProductInput, existing?: Product): Product {
  const now = new Date().toISOString();
  return {
    ...input,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
}
