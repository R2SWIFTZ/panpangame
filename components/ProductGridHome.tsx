"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";
import {
  cheapestRentalPlan,
  formatInstallmentPrice,
  formatPrice,
  formatRentalDuration,
  INSTALLMENT_LABEL,
  matchesChip,
  type ChipId,
  type Product,
} from "@/lib/types";
import CategoryChips, { type CategoryFilter } from "./CategoryChips";
import StatusBadge from "./StatusBadge";

export default function ProductGridHome({
  products,
  categoryOrder,
}: {
  products: Product[];
  categoryOrder: ChipId[];
}) {
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const shown = products.filter((p) => matchesChip(p, filter));

  return (
    <section id="products" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold sm:text-3xl">
            รหัสทั้งหมด <span className="text-pink">({products.length})</span>
          </h2>
          <p className="mt-1 text-sm text-muted">กดที่รหัสเพื่อดูรูปและรายละเอียดทั้งหมด</p>
        </div>
        <CategoryChips order={categoryOrder} value={filter} onChange={setFilter} />
      </div>

      {shown.length === 0 ? (
        <p className="mt-14 text-center text-muted">ยังไม่มีรหัสในหมวดนี้ — ทัก LINE สอบถามได้เลย</p>
      ) : (
        <motion.div layout className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {shown.map((p) => {
              const sold = p.status === "sold";
              const rental = cheapestRentalPlan(p.rentalPlans);
              return (
                <motion.div
                  key={p.ep}
                  layout
                  className="min-w-0"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                >
                  <Link
                    href={`/id/${encodeURIComponent(p.ep)}`}
                    className={`group block overflow-hidden rounded-2xl border border-line bg-card transition hover:border-pink/50 hover:glow-pink ${
                      sold ? "opacity-60" : ""
                    }`}
                  >
                    <div className="relative aspect-square overflow-hidden bg-surface">
                      {p.images[0] ? (
                        <Image
                          src={p.images[0]}
                          alt={`รูปตัวอย่างรหัส ${p.ep}`}
                          fill
                          sizes="(max-width: 1024px) 50vw, 33vw"
                          className={`object-cover transition duration-300 group-hover:scale-105 ${sold ? "grayscale" : ""}`}
                        />
                      ) : (
                        <div className="grid h-full place-items-center text-5xl">🔥</div>
                      )}
                      <StatusBadge status={p.status} className="absolute left-2 top-2 backdrop-blur-sm sm:left-3 sm:top-3" />
                      {p.images.length > 1 && (
                        <span className="absolute bottom-2 right-2 rounded-full sm:bottom-3 sm:right-3 bg-black/60 px-2.5 py-0.5 text-xs font-semibold text-white backdrop-blur-sm">
                          🖼️ {p.images.length} รูป
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col gap-1 p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:p-4">
                      <div className="min-w-0">
                        <p className="text-base font-bold tracking-wide sm:text-lg">{p.ep}</p>
                        <p className="truncate text-sm text-muted">{p.details[0] ?? "ดูรายละเอียดด้านใน"}</p>
                      </div>
                      <div className="shrink-0 sm:text-right">
                        <p className={`text-base font-bold sm:text-lg ${p.price > 0 ? "text-pink" : "text-pink-soft"}`}>{formatPrice(p.price)}</p>
                        {p.installmentPrice > 0 && (
                          <p className="text-xs font-semibold text-sky">
                            <span className="whitespace-nowrap">{INSTALLMENT_LABEL}</span>{" "}
                            <span className="whitespace-nowrap">{formatInstallmentPrice(p.installmentPrice)}</span>
                          </p>
                        )}
                        {rental && (
                          <p className="text-xs font-semibold text-violet">
                            <span className="whitespace-nowrap">🔑 เช่า {formatRentalDuration(rental)}</span>{" "}
                            <span className="whitespace-nowrap">{formatPrice(rental.price)}</span>
                            {p.rentalPlans.length > 1 && (
                              <span className="whitespace-nowrap text-muted"> · +{p.rentalPlans.length - 1} แบบ</span>
                            )}
                          </p>
                        )}
                      </div>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>
      )}
    </section>
  );
}
