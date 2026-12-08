import { CATEGORY_ORDER, STATUS_ORDER, type Product, type ProductCategory, type ProductStatus, type RentalPlan } from "./types";

const MAX_DETAILS = 30;
const MAX_IMAGES = 30;
const MAX_TEXT_LEN = 200;
const MAX_RENTAL_PLANS = 10;
const MAX_RENTAL_DAYS = 365;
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

// Rental plans: optional list of { days, price }. Missing or empty = not for
// rent. Each plan needs a whole number of days; price 0 = "สอบถามราคา".
function parseRentalPlans(raw: unknown): RentalPlan[] | string {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) return "แบบเช่าไม่ถูกต้อง";
  const out: RentalPlan[] = [];
  for (const item of raw.slice(0, MAX_RENTAL_PLANS)) {
    if (typeof item !== "object" || item === null) return "แบบเช่าไม่ถูกต้อง";
    const r = item as Record<string, unknown>;
    const days = Number(r.days);
    if (!Number.isInteger(days) || days < 1 || days > MAX_RENTAL_DAYS) {
      return `จำนวนวันเช่าต้องเป็นเลขจำนวนเต็ม 1–${MAX_RENTAL_DAYS} วัน`;
    }
    const price = Number(r.price);
    if (!Number.isFinite(price) || price < 0 || price > MAX_PRICE) return "ราคาเช่าไม่ถูกต้อง";
    out.push({ days, price: Math.round(price) });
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
