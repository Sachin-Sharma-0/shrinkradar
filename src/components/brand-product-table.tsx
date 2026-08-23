"use client";

import { useState } from "react";
import Link from "next/link";
import { ShrinkScoreBadge } from "./shrink-score-badge";
import { cn } from "@/lib/utils";
import { Code } from "lucide-react";

interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  platform: "d2c" | "b2b";
  url: string;
}

interface Snapshot {
  pricePerUnit: number | null;
  price: number;
  packSize: number | null;
  packUnit: string | null;
  rawJson: string;
  dataQuality: "complete" | "partial";
}

interface DriftResult {
  pricePerUnitChangePercent: number | null;
  packSizeChangePercent: number | null;
  daysTracked: number | null;
}

interface BrandProduct {
  product: Product;
  drift: DriftResult;
  baseline: Snapshot | null;
  current: Snapshot | null;
}

interface BrandProductTableProps {
  decodedBrand: string;
  brandProducts: BrandProduct[];
  brandScore: { shrinkScore: number | null } | null;
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

function formatPercent(value: number | null): string {
  if (value === null) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
}

export function BrandProductTable({ decodedBrand, brandProducts, brandScore }: BrandProductTableProps) {
  const [showJson, setShowJson] = useState(false);
  const [jsonData, setJsonData] = useState<unknown>(null);
  const [jsonTitle, setJsonTitle] = useState("");

  const handleViewRawJson = (productName: string, rawJson: string) => {
    try {
      const parsed = JSON.parse(rawJson);
      setJsonData(parsed);
      setJsonTitle(`Raw JSON: ${productName}`);
      setShowJson(true);
    } catch (err) {
      console.error("Failed to parse JSON:", err);
    }
  };

  return (
    <>
      <main className="flex-1 w-full max-w-2xl mx-auto px-6 py-12 space-y-8">
        <nav className="flex items-center justify-between font-data text-ink-muted text-sm uppercase tracking-wider">
          <Link href="/" className="text-brass hover:text-ink transition-colors focus:outline-none focus:underline">
            Ledger
          </Link>
          <Link href="/health" className="hover:text-ink transition-colors focus:outline-none focus:underline">
            Back Office
          </Link>
        </nav>

        <header className="text-center space-y-4">
          <h1 className="font-display text-4xl font-black text-ink">{decodedBrand}</h1>
          <div className="flex items-center justify-center gap-4">
            <span className="font-data text-ink-muted">{brandProducts.length} products</span>
            {brandScore && brandScore.shrinkScore !== null && (
              <ShrinkScoreBadge score={brandScore.shrinkScore} size="medium" />
            )}
          </div>
        </header>

        {/* Receipt Panel */}
        <div 
          className="relative bg-paper text-ink-on-paper p-8 font-data text-sm"
          style={{
            clipPath: "polygon(0 2%, 2% 0, 98% 0, 100% 2%, 100% 98%, 98% 100%, 2% 100%, 0 98%)",
          }}
        >
          {/* Torn paper edge effect */}
          <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-b from-bg-base/10 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 h-2 bg-gradient-to-t from-bg-base/10 to-transparent" />

          <div className="space-y-3">
            {brandProducts.length === 0 ? (
              <div className="py-8 text-center text-ink-on-paper/60">
                <p>No products found for this brand.</p>
              </div>
            ) : (
              brandProducts.map(({ product, drift, baseline, current }) => {
                const packSizeChanged = drift.packSizeChangePercent !== null && drift.packSizeChangePercent !== 0;

                return (
                  <div key={product.id} className="flex items-center gap-2">
                    <div className="flex-1">
                      <a
                        href={product.url}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="hover:text-brass transition-colors focus:outline-none focus:underline block"
                      >
                        {product.name}
                        {current?.dataQuality === "partial" && (
                          <span
                            className="ml-2 text-ink-muted"
                            title="This product has incomplete data and is not included in the ShrinkScore calculation."
                          >
                            ⚠️
                          </span>
                        )}
                      </a>
                      {drift.daysTracked !== null && (
                        <span className="text-xs text-ink-muted block mt-1">({drift.daysTracked} days tracked)</span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {packSizeChanged && baseline?.packSize && current?.packSize && (
                        <span className="line-through opacity-50">
                          {baseline.packSize}
                          {baseline.packUnit}
                        </span>
                      )}
                      {current?.packSize && (
                        <span>
                          {current.packSize}
                          {current.packUnit}
                        </span>
                      )}
                    </div>

                    <div className="border-b border-dotted border-ink-on-paper/30 flex-1 mx-2" />

                    <div className="flex items-center gap-3">
                      {current?.pricePerUnit && formatCurrency(current.pricePerUnit)}
                      <ShrinkScoreBadge score={drift.pricePerUnitChangePercent} size="small" />
                      <button
                        onClick={() => current?.rawJson && handleViewRawJson(product.name, current.rawJson)}
                        disabled={!current?.rawJson}
                        className={cn(
                          "p-1 hover:bg-ink-on-paper/10 transition-colors",
                          !current?.rawJson && "opacity-50 cursor-not-allowed"
                        )}
                        title="View raw JSON"
                      >
                        <Code className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="mt-8 pt-4 border-t border-ink-on-paper/30 text-center text-xs opacity-70">
            <p>INSPECTOR&apos;S LEDGER • {new Date().toLocaleDateString()}</p>
          </div>
        </div>

        {/* JSON Panel - "Flipping the receipt over" */}
        {showJson && (
          <div 
            className="relative bg-bg-surface border border-brass/30 p-6 font-data text-xs"
            style={{
              clipPath: "polygon(0 2%, 2% 0, 98% 0, 100% 2%, 100% 98%, 98% 100%, 2% 100%, 0 98%)",
            }}
          >
            <div className="flex items-center justify-between mb-4">
              <span className="text-ink-muted uppercase tracking-wider">Audit Code</span>
              <div>
                <button
                  onClick={() => navigator.clipboard.writeText(JSON.stringify(jsonData, null, 2))}
                  className="text-ink-muted hover:text-ink transition-colors focus:outline-none focus:underline mr-4"
                >
                  Copy
                </button>
                <button
                  onClick={() => setShowJson(false)}
                  className="text-ink-muted hover:text-ink transition-colors focus:outline-none focus:underline"
                >
                  Close
                </button>
              </div>
            </div>
            <pre className="text-ink-muted overflow-auto max-h-96">
              {JSON.stringify(jsonData, null, 2)}
            </pre>
          </div>
        )}
      </main>
    </>
  );
}
