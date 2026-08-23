import { getAllProductsWithDrift } from "@/lib/drift";
import { getLatestSnapshot } from "@/lib/db";
import { ProductLeaderboardWithJson } from "./product-leaderboard-with-json";

export function ProductLeaderboard() {
  const rows = getAllProductsWithDrift().map((row) => ({
    ...row,
    latest: getLatestSnapshot(row.product.id),
  }));

  if (rows.length === 0) {
    return (
      <div className="border border-brass/30 bg-bg-surface p-6 font-body text-ink-muted text-sm">
        No products tracked yet. Run a scrape to start weighing the evidence.
      </div>
    );
  }

  const anyHasDrift = rows.some((row) => (row.drift.daysTracked ?? 0) > 0);

  return (
    <ProductLeaderboardWithJson 
      rows={rows} 
      anyHasDrift={anyHasDrift}
    />
  );
}
