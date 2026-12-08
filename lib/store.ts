import "server-only";
import { head, put } from "@vercel/blob";
import { CHIP_ORDER, type ChipId, type Product, type RentalPlan } from "./types";

const DATA_PATH = "data/products.json";
const SETTINGS_PATH = "data/settings.json";
// Blob edge cache ขั้นต่ำ 60 วิ — อ่านผ่าน query cache-bust เพื่อให้ข้อมูลสดเสมอ
const CACHE_MAX_AGE = 60;

// Plans saved by the first rental release were { days, price }; read them as
// unit "day". Anything unreadable is dropped rather than crashing the page.
function normalizeRentalPlans(raw: unknown): RentalPlan[] {
  if (!Array.isArray(raw)) return [];
  const out: RentalPlan[] = [];
  for (const item of raw) {
    if (typeof item !== "object" || item === null) continue;
    const r = item as Record<string, unknown>;
    const legacyDays = r.unit === undefined && r.days !== undefined;
    const unit = legacyDays ? "day" : r.unit === "hour" || r.unit === "day" ? r.unit : undefined;
    const amount = Number(legacyDays ? r.days : r.amount);
    const price = Number(r.price);
    if (!unit || !Number.isFinite(amount) || !Number.isFinite(price)) continue;
    out.push({ amount, unit, price });
  }
  return out;
}

export async function readProducts(): Promise<Product[]> {
  try {
    const meta = await head(DATA_PATH);
    const res = await fetch(`${meta.url}?v=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return [];
    const data = (await res.json()) as Product[];
    if (!Array.isArray(data)) return [];
    // Products saved before a field existed get its default here, so the rest
    // of the app never sees undefined.
    return data.map((p) => ({
      ...p,
      category: p.category ?? "recommended",
      installmentPrice: p.installmentPrice ?? 0,
      rentalPlans: normalizeRentalPlans(p.rentalPlans),
    }));
  } catch {
    // ยังไม่มีไฟล์ข้อมูล (ร้านใหม่) — เริ่มจากรายการว่าง
    return [];
  }
}

// ลำดับชิปที่ admin จัดไว้ (หมวด + "เช่ารหัส") — ใช้เรียงชิปกรองบนหน้าเว็บ. ทำให้ทน
// ต่อการเพิ่ม/ลบชิปในโค้ด: ชิปที่ไม่รู้จักถูกทิ้ง ชิปที่ยังไม่มีในลำดับต่อท้ายตาม CHIP_ORDER
export function normalizeCategoryOrder(raw: unknown): ChipId[] {
  const known = new Set<string>(CHIP_ORDER);
  const seen = new Set<ChipId>();
  const out: ChipId[] = [];
  if (Array.isArray(raw)) {
    for (const x of raw) {
      if (typeof x === "string" && known.has(x) && !seen.has(x as ChipId)) {
        seen.add(x as ChipId);
        out.push(x as ChipId);
      }
    }
  }
  for (const c of CHIP_ORDER) if (!seen.has(c)) out.push(c);
  return out;
}

export async function readCategoryOrder(): Promise<ChipId[]> {
  try {
    const meta = await head(SETTINGS_PATH);
    const res = await fetch(`${meta.url}?v=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return [...CHIP_ORDER];
    const data = (await res.json()) as { categoryOrder?: unknown };
    return normalizeCategoryOrder(data?.categoryOrder);
  } catch {
    return [...CHIP_ORDER];
  }
}

export async function writeCategoryOrder(order: ChipId[]): Promise<void> {
  await put(SETTINGS_PATH, JSON.stringify({ categoryOrder: order }), {
    access: "public",
    contentType: "application/json",
    allowOverwrite: true,
    addRandomSuffix: false,
    cacheControlMaxAge: CACHE_MAX_AGE,
  });
}

export async function writeProducts(products: Product[]): Promise<void> {
  await put(DATA_PATH, JSON.stringify(products), {
    access: "public",
    contentType: "application/json",
    allowOverwrite: true,
    addRandomSuffix: false,
    cacheControlMaxAge: CACHE_MAX_AGE,
  });
}
