"use client";

import { useState } from "react";
import Image from "next/image";
import { upload } from "@vercel/blob/client";
import {
  CATEGORY_LABEL,
  CATEGORY_ORDER,
  INSTALLMENT_LABEL,
  isForRent,
  RENTAL_LABEL,
  RENTAL_UNIT_ORDER,
  RENTAL_UNIT_SHORT,
  STATUS_LABEL,
  STATUS_ORDER,
  type Product,
  type ProductCategory,
  type ProductStatus,
  type RentalPlan,
  type RentalUnit,
} from "@/lib/types";

const MAX_RENTAL_PLANS = 10;

// Rental plan rows are edited as strings so a half-typed number never snaps.
type PlanDraft = { amount: string; unit: RentalUnit; price: string };
const EMPTY_PLAN: PlanDraft = { amount: "", unit: "day", price: "" };
const toDrafts = (plans: RentalPlan[]): PlanDraft[] =>
  plans.map((r) => ({ amount: String(r.amount), unit: r.unit, price: String(r.price) }));

type Props = {
  product: Product | null; // null = สร้างใหม่
  defaultCategory?: ProductCategory; // สร้างใหม่จากหน้าที่กรองหมวดไว้ — เลือกหมวดนั้นให้ก่อน
  defaultForRent?: boolean; // สร้างใหม่จากชิป "เช่ารหัส" — ติ๊กเช่ารหัสให้ก่อน
  onClose: () => void;
  onSaved: (saved: Product, previousEp?: string) => void;
};

export default function ProductForm({ product, defaultCategory, defaultForRent, onClose, onSaved }: Props) {
  const [ep, setEp] = useState(product?.ep ?? "EP");
  const [price, setPrice] = useState(product ? String(product.price) : "0");
  const [installmentPrice, setInstallmentPrice] = useState(product ? String(product.installmentPrice) : "0");
  const [details, setDetails] = useState(product?.details.join("\n") ?? "");
  const [status, setStatus] = useState<ProductStatus>(product?.status ?? "available");
  const [category, setCategory] = useState<ProductCategory>(product?.category ?? defaultCategory ?? "recommended");
  const [images, setImages] = useState<string[]>(product?.images ?? []);
  // "เช่ารหัส": the checkbox only reveals the plan rows; what is saved is the
  // plan list (ticked + no usable row = error, unticked = empty list).
  const [forRent, setForRent] = useState(product ? isForRent(product) : Boolean(defaultForRent));
  const [plans, setPlans] = useState<PlanDraft[]>(() => (product && isForRent(product) ? toDrafts(product.rentalPlans) : [EMPTY_PLAN]));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError("");
    try {
      for (const file of Array.from(files)) {
        const blob = await upload(`ids/${ep || "misc"}/${file.name}`, file, {
          access: "public",
          handleUploadUrl: "/api/admin/upload",
        });
        setImages((prev) => [...prev, blob.url]);
      }
    } catch (e) {
      setError(`อัปโหลดรูปไม่สำเร็จ: ${(e as Error).message}`);
    }
    setUploading(false);
  };

  const moveToFront = (url: string) => setImages((prev) => [url, ...prev.filter((u) => u !== url)]);
  const removeImage = (url: string) => setImages((prev) => prev.filter((u) => u !== url));

  const updatePlan = (i: number, patch: Partial<PlanDraft>) =>
    setPlans((prev) => prev.map((row, j) => (j === i ? { ...row, ...patch } : row)));
  const addPlan = () => setPlans((prev) => (prev.length < MAX_RENTAL_PLANS ? [...prev, EMPTY_PLAN] : prev));
  // Always keep one row so the section never collapses to nothing while ticked.
  const removePlan = (i: number) => setPlans((prev) => (prev.length > 1 ? prev.filter((_, j) => j !== i) : [EMPTY_PLAN]));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    // Blank rows are dropped; a row with anything typed is sent as-is so the
    // server can say exactly what is wrong with it.
    const rentalPlans = forRent
      ? plans
          .filter((row) => row.amount.trim() !== "" || row.price.trim() !== "")
          .map((row) => ({ amount: Number(row.amount), unit: row.unit, price: Number(row.price) || 0 }))
      : [];
    if (forRent && rentalPlans.length === 0) {
      setError(`ติ๊ก${RENTAL_LABEL}แล้ว ต้องใส่แบบเช่าอย่างน้อย 1 แบบ (จำนวน หน่วย และราคา)`);
      return;
    }
    setSaving(true);
    const payload = {
      ep,
      price: Number(price) || 0,
      installmentPrice: Number(installmentPrice) || 0,
      rentalPlans,
      details: details.split("\n").map((d) => d.trim()).filter(Boolean),
      images,
      status,
      category,
    };
    const res = product
      ? await fetch(`/api/admin/products/${encodeURIComponent(product.ep)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
      : await fetch("/api/admin/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
    setSaving(false);
    if (res.ok) {
      onSaved((await res.json()) as Product, product?.ep);
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "บันทึกไม่สำเร็จ");
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onClick={onClose}>
      <form
        onSubmit={save}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-line bg-card p-6"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">{product ? `แก้ไข ${product.ep}` : "เพิ่มรหัสใหม่"}</h2>
          <button type="button" onClick={onClose} aria-label="ปิด" className="rounded-full bg-surface px-3 py-1 font-bold text-muted hover:text-ink">
            ✕
          </button>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-semibold">รหัส EP</span>
            <input
              value={ep}
              onChange={(e) => setEp(e.target.value.toUpperCase())}
              required
              placeholder="EP6431"
              className="mt-1 w-full rounded-xl border border-line bg-surface px-4 py-2.5 outline-none focus:border-pink"
            />
          </label>
          <label className="block">
            <span className="text-sm font-semibold">ราคา (บาท) — ใส่ 0 = สอบถามราคา</span>
            <input
              type="number"
              min={0}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="mt-1 w-full rounded-xl border border-line bg-surface px-4 py-2.5 outline-none focus:border-pink"
            />
          </label>
        </div>

        <label className="mt-4 block">
          <span className="text-sm font-semibold">{INSTALLMENT_LABEL} (บาท) — ใส่ 0 = ไม่แสดง</span>
          <input
            type="number"
            min={0}
            value={installmentPrice}
            onChange={(e) => setInstallmentPrice(e.target.value)}
            className="mt-1 w-full rounded-xl border border-line bg-surface px-4 py-2.5 outline-none focus:border-pink"
          />
        </label>

        <div className="mt-4 rounded-2xl border border-line bg-surface/60 p-4">
          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={forRent}
              onChange={(e) => setForRent(e.target.checked)}
              className="h-5 w-5 shrink-0 accent-pink"
            />
            <span className="text-sm font-semibold">🔑 {RENTAL_LABEL}</span>
          </label>
          <p className="mt-1 text-xs text-muted">
            <span className="whitespace-nowrap">ติ๊กแล้วรหัสนี้โผล่ในหมวด &ldquo;{RENTAL_LABEL}&rdquo; ด้วย</span>{" "}
            <span className="whitespace-nowrap">(หมวดเดิมยังอยู่)</span>
          </p>
          {forRent && (
            <div className="mt-3 space-y-2">
              <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1.3fr)_2.5rem] gap-2 text-xs font-semibold text-muted">
                <span>จำนวน</span>
                <span>หน่วย</span>
                <span className="whitespace-nowrap">ราคา (บาท) — 0 = สอบถาม</span>
                <span aria-hidden />
              </div>
              {plans.map((row, i) => (
                <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1.3fr)_2.5rem] gap-2">
                  <input
                    type="number"
                    min={1}
                    step={1}
                    inputMode="numeric"
                    value={row.amount}
                    onChange={(e) => updatePlan(i, { amount: e.target.value })}
                    placeholder="เช่น 3"
                    aria-label={`จำนวน แบบเช่าที่ ${i + 1}`}
                    className="h-11 w-full min-w-0 rounded-xl border border-line bg-surface px-2.5 outline-none focus:border-pink"
                  />
                  <select
                    value={row.unit}
                    onChange={(e) => updatePlan(i, { unit: e.target.value as RentalUnit })}
                    aria-label={`หน่วย แบบเช่าที่ ${i + 1}`}
                    className="h-11 rounded-xl border border-line bg-surface px-2 text-sm font-semibold outline-none focus:border-pink"
                  >
                    {RENTAL_UNIT_ORDER.map((u) => (
                      <option key={u} value={u}>
                        {RENTAL_UNIT_SHORT[u]}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    inputMode="numeric"
                    value={row.price}
                    onChange={(e) => updatePlan(i, { price: e.target.value })}
                    placeholder="เช่น 150"
                    aria-label={`ราคาเช่า แบบเช่าที่ ${i + 1}`}
                    className="h-11 w-full min-w-0 rounded-xl border border-line bg-surface px-2.5 outline-none focus:border-pink"
                  />
                  <button
                    type="button"
                    onClick={() => removePlan(i)}
                    aria-label={`ลบแบบเช่าที่ ${i + 1}`}
                    className="h-11 rounded-xl border border-line bg-surface font-bold text-rose transition hover:border-rose/50"
                  >
                    ✕
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={addPlan}
                disabled={plans.length >= MAX_RENTAL_PLANS}
                className="w-full rounded-xl border border-dashed border-pink/40 py-2 text-sm font-semibold text-pink transition hover:bg-pink/10 disabled:opacity-40"
              >
                ＋ เพิ่มแบบเช่า (เช่น 3 ชม. / 1 วัน / 7 วัน)
              </button>
            </div>
          )}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-semibold">สถานะ</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ProductStatus)}
              className="mt-1 w-full rounded-xl border border-line bg-surface px-4 py-2.5 outline-none focus:border-pink"
            >
              {STATUS_ORDER.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-semibold">หมวดไอดี</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ProductCategory)}
              className="mt-1 w-full rounded-xl border border-line bg-surface px-4 py-2.5 outline-none focus:border-pink"
            >
              {CATEGORY_ORDER.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABEL[c]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="mt-4 block">
          <span className="text-sm font-semibold">รายละเอียด (บรรทัดละ 1 ข้อ)</span>
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            rows={5}
            placeholder={"เลเวล 73\nปืนวิวัฒน์ Lv.7 หลายกระบอก\nยกรหัสให้ทั้งอีเมล"}
            className="mt-1 w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm outline-none focus:border-pink"
          />
        </label>

        <div className="mt-4">
          <span className="text-sm font-semibold">รูปภาพ ({images.length}) — รูปแรกคือรูปหน้าปก</span>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {images.map((url, i) => (
              <div key={url} className="group relative aspect-square overflow-hidden rounded-lg border border-line">
                <Image src={url} alt="" fill sizes="120px" className="object-cover" />
                {i === 0 && (
                  <span className="absolute left-1 top-1 rounded bg-pink px-1 text-[10px] font-bold text-white">ปก</span>
                )}
                <div className="absolute inset-0 flex items-center justify-center gap-1 bg-black/60 opacity-0 transition group-hover:opacity-100">
                  {i !== 0 && (
                    <button type="button" onClick={() => moveToFront(url)} title="ตั้งเป็นรูปปก" className="rounded bg-surface px-1.5 py-0.5 text-xs">
                      ⭐
                    </button>
                  )}
                  <button type="button" onClick={() => removeImage(url)} title="ลบรูป" className="rounded bg-rose px-1.5 py-0.5 text-xs text-white">
                    🗑
                  </button>
                </div>
              </div>
            ))}
            <label className="grid aspect-square cursor-pointer place-items-center rounded-lg border-2 border-dashed border-pink/40 text-2xl text-pink transition hover:bg-pink/10">
              {uploading ? "⏳" : "＋"}
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                disabled={uploading}
                onChange={(e) => handleFiles(e.target.files)}
              />
            </label>
          </div>
        </div>

        {error && <p className="mt-4 rounded-xl border border-rose/40 bg-rose/10 px-4 py-2 text-sm font-semibold text-rose">{error}</p>}

        <div className="mt-6 flex gap-3">
          <button
            type="submit"
            disabled={saving || uploading}
            className="flex-1 rounded-xl bg-pink py-3 font-bold text-white transition hover:bg-pink-strong disabled:opacity-50"
          >
            {saving ? "กำลังบันทึก..." : "บันทึก"}
          </button>
          <button type="button" onClick={onClose} className="rounded-xl border border-line bg-surface px-6 py-3 font-semibold text-muted hover:text-ink">
            ยกเลิก
          </button>
        </div>
      </form>
    </div>
  );
}
