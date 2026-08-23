import Link from "next/link";
import { ArrowLeft, TrendingUp, TrendingDown, Minus, ShoppingBag, Building2 } from "lucide-react";
import { getAllProductsWithDrift, computeBrandShrinkScore } from "@/lib/drift";
import { getBaselineSnapshot, getLatestSnapshot } from "@/lib/db";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

function formatPercent(value: number | null): string {
  if (value === null) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export default async function BrandPage({
  params,
}: {
  params: Promise<{ brand: string }>;
}) {
  const { brand } = await params;
  const decodedBrand = decodeURIComponent(brand);

  const allProducts = getAllProductsWithDrift();
  const brandProducts = allProducts.filter((p) => p.product.brand === decodedBrand);
  const brandScore = computeBrandShrinkScore(decodedBrand);

  if (brandProducts.length === 0) {
    return (
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-12 space-y-8">
        <Link
          href="/"
          className="inline-flex items-center text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          Back to Dashboard
        </Link>
        <div className="p-12 text-center">
          <h1 className="text-2xl font-bold">Brand not found</h1>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-12 space-y-8">
      <Link
        href="/"
        className="inline-flex items-center text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors"
      >
        <ArrowLeft className="w-4 h-4 mr-1.5" />
        Back to Dashboard
      </Link>
      
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {decodedBrand}
          </h1>
          <p className="text-slate-500 dark:text-slate-400">
            {brandProducts.length} tracked product{brandProducts.length === 1 ? "" : "s"}
          </p>
        </div>
        
        {brandScore && brandScore.shrinkScore !== null && (
          <div className="flex items-center gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">Average Drift</span>
            <div className={cn(
              "flex items-center gap-2 px-3 py-1 rounded-full font-bold tabular-nums",
              brandScore.shrinkScore > 0 ? "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400" :
              brandScore.shrinkScore < 0 ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400" :
              "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
            )}>
              {brandScore.shrinkScore > 0 ? <TrendingUp className="w-4 h-4" /> : 
               brandScore.shrinkScore < 0 ? <TrendingDown className="w-4 h-4" /> : 
               <Minus className="w-4 h-4" />}
              {formatPercent(brandScore.shrinkScore)}
            </div>
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {brandProducts.map(({ product, drift }) => {
          const baseline = getBaselineSnapshot(product.id);
          const current = getLatestSnapshot(product.id);

          const isPositiveDrift = drift.pricePerUnitChangePercent !== null && drift.pricePerUnitChangePercent > 0;
          const isNegativeDrift = drift.pricePerUnitChangePercent !== null && drift.pricePerUnitChangePercent < 0;
          const isZeroOrNull = !isPositiveDrift && !isNegativeDrift;

          // For the visual bar chart
          let baselineWidth = 50;
          let currentWidth = 50;
          
          if (baseline?.pricePerUnit && current?.pricePerUnit) {
            const max = Math.max(baseline.pricePerUnit, current.pricePerUnit);
            if (max > 0) {
              baselineWidth = (baseline.pricePerUnit / max) * 100;
              currentWidth = (current.pricePerUnit / max) * 100;
            }
          }

          return (
            <div key={product.id} className="flex flex-col p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-sm transition-shadow hover:shadow-md">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                    {product.name}
                  </h3>
                  <div className="flex items-center gap-2 mt-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <span className={cn(
                      "inline-flex items-center gap-1 px-2 py-0.5 rounded-md",
                      product.platform === "d2c" ? "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400" : "bg-purple-50 text-purple-700 dark:bg-purple-500/10 dark:text-purple-400"
                    )}>
                      {product.platform === "d2c" ? <ShoppingBag className="w-3 h-3" /> : <Building2 className="w-3 h-3" />}
                      {product.platform.toUpperCase()}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">•</span>
                    <span>{product.category}</span>
                  </div>
                </div>
                
                <div className={cn(
                  "flex items-center gap-1.5 px-2.5 py-1 rounded-full text-sm font-bold tabular-nums ml-4 shrink-0",
                  isPositiveDrift ? "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400" :
                  isNegativeDrift ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400" :
                  "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                )}>
                  {isPositiveDrift && <TrendingUp className="w-4 h-4" />}
                  {isNegativeDrift && <TrendingDown className="w-4 h-4" />}
                  {isZeroOrNull && <Minus className="w-4 h-4" />}
                  {formatPercent(drift.pricePerUnitChangePercent)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 my-6">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Baseline</p>
                  {baseline ? (
                    <>
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {baseline.packSize} {baseline.packUnit}
                      </p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        {formatCurrency(baseline.price)}
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-slate-400">No data</p>
                  )}
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Current</p>
                  {current ? (
                    <>
                      <p className="font-medium text-slate-900 dark:text-slate-100">
                        {current.packSize} {current.packUnit}
                      </p>
                      <p className="text-sm text-slate-500 dark:text-slate-400">
                        {formatCurrency(current.price)}
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-slate-400">No data</p>
                  )}
                </div>
              </div>

              {/* Price Per Unit Visual Bar */}
              <div className="mt-auto pt-4 border-t border-slate-100 dark:border-slate-800/50">
                <div className="flex justify-between text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                  <span>Price per {baseline?.packUnit ?? "unit"}</span>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <span className="w-8 text-xs text-slate-400 text-right">Then</span>
                    <div className="flex-1 h-5 bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden flex items-center relative">
                      <div 
                        className="h-full bg-slate-300 dark:bg-slate-600 rounded-sm transition-all duration-500" 
                        style={{ width: `${baselineWidth}%` }}
                      />
                      <span className="absolute left-2 text-xs font-medium text-slate-800 dark:text-slate-200">
                        {baseline?.pricePerUnit ? formatCurrency(baseline.pricePerUnit) : "—"}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="w-8 text-xs text-slate-400 text-right">Now</span>
                    <div className="flex-1 h-5 bg-slate-100 dark:bg-slate-800 rounded-sm overflow-hidden flex items-center relative">
                      <div 
                        className={cn(
                          "h-full rounded-sm transition-all duration-500",
                          isPositiveDrift ? "bg-red-400 dark:bg-red-500/80" : 
                          isNegativeDrift ? "bg-emerald-400 dark:bg-emerald-500/80" : 
                          "bg-slate-400 dark:bg-slate-500"
                        )}
                        style={{ width: `${currentWidth}%` }}
                      />
                      <span className="absolute left-2 text-xs font-medium text-white mix-blend-difference">
                        {current?.pricePerUnit ? formatCurrency(current.pricePerUnit) : "—"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

            </div>
          );
        })}
      </div>
    </main>
  );
}
