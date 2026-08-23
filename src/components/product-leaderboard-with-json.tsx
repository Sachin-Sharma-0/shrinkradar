"use client";

import { useState } from "react";
import { ExternalLink, Code, Package, TrendingUp } from "lucide-react";
import { JsonModal } from "./json-modal";
import { cn } from "@/lib/utils";
import type { ProductDriftRow, Snapshot } from "@/lib/types";

type LedgerRow = ProductDriftRow & { latest: Snapshot | null };

interface ProductLeaderboardWithJsonProps {
  rows: LedgerRow[];
  anyHasDrift: boolean;
}

function formatInr(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatPack(snapshot: Snapshot | null): string {
  if (!snapshot) return "No pack data";
  if (snapshot.packSize !== null) return `${snapshot.packSize} ${snapshot.packUnit ?? "units"}`;
  if (snapshot.packUnit === "unit") return "1 piece";
  return "Pack not listed";
}

function changeLabel(value: number | null): string {
  if (value === null) return "Awaiting next capture";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
}

export function ProductLeaderboardWithJson({ rows = [], anyHasDrift }: ProductLeaderboardWithJsonProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [modalData, setModalData] = useState<unknown>(null);

  const handleViewRawOutput = async () => {
    try {
      const response = await fetch("/api/leaderboard");
      const result = await response.json();
      setModalData(result);
      setModalOpen(true);
    } catch (err) {
      console.error("Failed to fetch leaderboard data:", err);
    }
  };

  return (
    <section className="space-y-5">
      <header className="flex flex-col justify-between gap-4 rounded-2xl border border-brass/25 bg-bg-surface px-5 py-5 sm:flex-row sm:items-center sm:px-6">
        <div>
          <p className="font-data text-xs uppercase tracking-[0.16em] text-brass">Live product intelligence</p>
          <h2 className="mt-1 font-display text-3xl font-black text-ink">Product ledger</h2>
          <p className="mt-1 font-body text-sm text-ink-muted">Current marketplace evidence, preserved as a historical trail.</p>
        </div>
        <button
          onClick={handleViewRawOutput}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-brass/30 px-3 py-2 font-data text-sm text-ink-muted transition hover:border-brass hover:text-ink focus:outline-none focus:ring-2 focus:ring-brass"
        >
          <Code className="h-4 w-4" /> Inspect JSON
        </button>
      </header>

      {!anyHasDrift && rows.length > 0 && (
        <div className="rounded-xl border border-brass/20 bg-brass/10 px-4 py-3 font-body text-sm text-ink-muted">
          First capture complete. Refresh again later to reveal price and pack-size changes.
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-brass/30 bg-bg-surface/60 px-6 py-16 text-center">
          <Package className="mx-auto h-8 w-8 text-brass" />
          <p className="mt-4 font-display text-xl font-bold text-ink">No evidence captured yet</p>
          <p className="mx-auto mt-2 max-w-md font-body text-sm text-ink-muted">Run a refresh to pull your collectors’ latest product data into the ledger.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map(({ product, drift, latest }) => (
            <article key={product.id} className="rounded-2xl border border-brass/20 bg-bg-surface p-4 shadow-lg shadow-black/5 transition hover:-translate-y-0.5 hover:border-brass/45 sm:p-5">
              <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_repeat(4,minmax(0,.7fr))] lg:items-center">
                <div className="min-w-0">
                  <div className="mb-3 flex flex-wrap items-center gap-2 font-data text-[11px] uppercase tracking-wider">
                    <span className="rounded-full border border-brass/30 px-2 py-1 text-brass">{product.platform}</span>
                    <span className="rounded-full bg-bg-base px-2 py-1 text-ink-muted">{product.category}</span>
                  </div>
                  <a href={product.url} target="_blank" rel="noreferrer noopener" className="group inline-flex max-w-full items-center gap-2 font-display text-lg font-bold text-ink transition hover:text-brass">
                    <span className="truncate">{product.name}</span><ExternalLink className="h-4 w-4 shrink-0 opacity-0 transition group-hover:opacity-100" />
                  </a>
                  <p className="mt-1 font-body text-sm text-ink-muted">{product.brand}</p>
                </div>

                <Metric label="Current price" value={latest ? formatInr(latest.price) : "—"} emphasis />
                <Metric label="Pack / unit" value={formatPack(latest)} />
                <Metric label="Price movement" value={changeLabel(drift.priceChangePercent)} tone={drift.priceChangePercent} />
                <div className="border-t border-brass/15 pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                  <p className="font-data text-[11px] uppercase tracking-wider text-ink-muted">Tracking</p>
                  <div className="mt-1 flex items-center gap-2 font-data text-sm text-ink">
                    <TrendingUp className="h-4 w-4 text-brass" /> {drift.daysTracked ? `${drift.daysTracked} days` : "First capture"}
                  </div>
                  <p className="mt-1 font-body text-xs text-ink-muted">{latest ? new Date(latest.capturedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "Not available"}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <JsonModal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Structured collector output" data={modalData} />
    </section>
  );
}

function Metric({ label, value, emphasis = false, tone }: { label: string; value: string; emphasis?: boolean; tone?: number | null }) {
  return (
    <div className="border-t border-brass/15 pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
      <p className="font-data text-[11px] uppercase tracking-wider text-ink-muted">{label}</p>
      <p className={cn("mt-1 font-data text-sm font-semibold text-ink", emphasis && "text-lg", tone !== undefined && tone !== null && tone > 0 && "text-stamp-red", tone !== undefined && tone !== null && tone < 0 && "text-stamp-green")}>{value}</p>
    </div>
  );
}
