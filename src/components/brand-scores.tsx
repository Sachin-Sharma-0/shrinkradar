import Link from "next/link";
import { computeBrandShrinkScores } from "@/lib/drift";
import { formatDate } from "@/lib/format";
import { ShrinkScoreBadge } from "./shrink-score-badge";
import { cn } from "@/lib/utils";

function formatShrinkScore(value: number | null): string {
  if (value === null) return "—";
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(1)}%`;
}

export function BrandScores() {
  const scores = computeBrandShrinkScores();

  if (scores.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-brass/30 bg-bg-surface p-12 text-center">
        <p className="font-body text-ink-muted">No products tracked yet. Run a scrape to start weighing the evidence.</p>
      </div>
    );
  }

  const earliestBaseline = scores[0]?.earliestBaselineDate;
  const worstOffender = scores.find(s => s.shrinkScore !== null && s.shrinkScore > 0) || scores[0];

  return (
    <div className="space-y-8">
      {/* Hero Section - Worst Offender */}
      {worstOffender && worstOffender.shrinkScore !== null && (
        <div className="flex flex-col gap-5 rounded-2xl border border-brass/30 bg-bg-surface p-6 shadow-lg shadow-black/5 sm:flex-row sm:items-center">
          <div className="flex-1">
            <p className="font-data text-ink-muted text-sm mb-2">
              {scores.reduce((sum, s) => sum + s.productCount, 0)} products weighed.
            </p>
            <h2 className="font-display text-3xl font-black text-ink">
              {worstOffender.brand} is cutting corners hardest.
            </h2>
          </div>
          <ShrinkScoreBadge score={worstOffender.shrinkScore} size="large" />
        </div>
      )}

      {/* Ledger Entries */}
      <div className="space-y-3">
        {scores.map((score, index) => (
          <div 
            key={score.brand}
            className={cn(
              "flex flex-wrap items-center gap-3 rounded-xl border border-brass/20 bg-bg-surface px-4 py-4 sm:flex-nowrap sm:px-5",
              "hover:border-brass/45 hover:bg-bg-surface/80 transition-colors"
            )}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-bg-base font-data text-xs text-brass">{index + 1}</span>
            
            <Link 
              href={`/brand/${encodeURIComponent(score.brand)}`}
              className="flex-1 font-display font-bold text-ink hover:text-brass transition-colors focus:outline-none focus:underline"
            >
              {score.brand}
            </Link>
            
            <div className="flex items-center gap-3 font-data text-ink-muted text-xs sm:text-sm">
              <span>{score.productCount} products</span>
              <span className="text-xs opacity-50">•</span>
              <span>{score.includedProductCount} tracked</span>
            </div>
            
            <ShrinkScoreBadge score={score.shrinkScore} size="medium" />
          </div>
        ))}
      </div>

      {earliestBaseline && (
        <p className="font-body text-ink-muted text-sm text-center">
          Tracking drift since {formatDate(earliestBaseline)}{" "}
          <span className="cursor-help" title="Drift is measured from the first tracked snapshot of each product.">
            (i)
          </span>
        </p>
      )}
    </div>
  );
}
