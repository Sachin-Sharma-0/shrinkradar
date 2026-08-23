import type {
  BrandShrinkScore,
  DataQuality,
  DriftAvailability,
  DriftResult,
  Product,
  ProductDriftRow,
  Snapshot,
} from "./types";
import {
  getAllProducts,
  getBaselineSnapshot,
  getEarliestBaselineDate,
  getLatestSnapshot,
} from "./db";

export function computePricePerUnit(price: number, packSize: number): number {
  if (packSize <= 0) {
    throw new Error("packSize must be greater than zero");
  }
  return price / packSize;
}

function computePercentChange(baseline: number, current: number): number {
  if (baseline === 0) {
    return current === 0 ? 0 : Number.POSITIVE_INFINITY;
  }
  return ((current - baseline) / baseline) * 100;
}

function roundToTwoDecimals(value: number): number {
  if (!Number.isFinite(value)) {
    return value;
  }
  return Math.round(value * 100) / 100;
}

function daysBetween(isoStart: string, isoEnd: string): number {
  const start = new Date(isoStart).getTime();
  const end = new Date(isoEnd).getTime();
  const msPerDay = 1000 * 60 * 60 * 24;
  return Math.max(0, Math.floor((end - start) / msPerDay));
}

function snapshotHasComparableUnitData(snapshot: Snapshot): boolean {
  return (
    typeof snapshot.packSize === "number" &&
    snapshot.packUnit !== null &&
    typeof snapshot.pricePerUnit === "number" &&
    Number.isFinite(snapshot.pricePerUnit)
  );
}

function buildDrift(
  productId: string,
  baseline: Snapshot | null,
  current: Snapshot | null,
  snapshotCount: number
): DriftResult {
  if (!baseline || !current) {
    return {
      productId,
      availability: "insufficient-snapshots",
      baselineDate: baseline?.capturedAt ?? null,
      latestDate: current?.capturedAt ?? null,
      baselineQuality: baseline?.dataQuality ?? null,
      latestQuality: current?.dataQuality ?? null,
      daysTracked:
        baseline && current ? daysBetween(baseline.capturedAt, current.capturedAt) : null,
      pricePerUnitChangePercent: null,
      priceChangePercent: null,
      packSizeChangePercent: null,
    };
  }

  if (baseline.productId !== current.productId) {
    throw new Error(
      `Cannot compute drift across different products: ${baseline.productId} vs ${current.productId}`
    );
  }

  if (snapshotCount < 2 || baseline.id === current.id) {
    return {
      productId,
      availability: "single-snapshot",
      baselineDate: baseline.capturedAt,
      latestDate: current.capturedAt,
      baselineQuality: baseline.dataQuality,
      latestQuality: current.dataQuality,
      daysTracked: 0,
      pricePerUnitChangePercent: null,
      priceChangePercent: null,
      packSizeChangePercent: null,
    };
  }

  if (!snapshotHasComparableUnitData(baseline)) {
    return {
      productId,
      availability: "baseline-incomplete",
      baselineDate: baseline.capturedAt,
      latestDate: current.capturedAt,
      baselineQuality: baseline.dataQuality,
      latestQuality: current.dataQuality,
      daysTracked: daysBetween(baseline.capturedAt, current.capturedAt),
      pricePerUnitChangePercent: null,
      priceChangePercent:
        typeof baseline.price === "number" && typeof current.price === "number"
          ? roundToTwoDecimals(computePercentChange(baseline.price, current.price))
          : null,
      packSizeChangePercent: null,
    };
  }

  if (!snapshotHasComparableUnitData(current)) {
    return {
      productId,
      availability: "latest-incomplete",
      baselineDate: baseline.capturedAt,
      latestDate: current.capturedAt,
      baselineQuality: baseline.dataQuality,
      latestQuality: current.dataQuality,
      daysTracked: daysBetween(baseline.capturedAt, current.capturedAt),
      pricePerUnitChangePercent: null,
      priceChangePercent:
        typeof baseline.price === "number" && typeof current.price === "number"
          ? roundToTwoDecimals(computePercentChange(baseline.price, current.price))
          : null,
      packSizeChangePercent: null,
    };
  }

  if (baseline.packUnit !== current.packUnit) {
    return {
      productId,
      availability: "incomparable-units",
      baselineDate: baseline.capturedAt,
      latestDate: current.capturedAt,
      baselineQuality: baseline.dataQuality,
      latestQuality: current.dataQuality,
      daysTracked: daysBetween(baseline.capturedAt, current.capturedAt),
      pricePerUnitChangePercent: null,
      priceChangePercent:
        typeof baseline.price === "number" && typeof current.price === "number"
          ? roundToTwoDecimals(computePercentChange(baseline.price, current.price))
          : null,
      packSizeChangePercent: null,
    };
  }

  return {
    productId,
    availability: "ok",
    baselineDate: baseline.capturedAt,
    latestDate: current.capturedAt,
    baselineQuality: baseline.dataQuality,
    latestQuality: current.dataQuality,
    daysTracked: daysBetween(baseline.capturedAt, current.capturedAt),
    pricePerUnitChangePercent: roundToTwoDecimals(
      computePercentChange(baseline.pricePerUnit as number, current.pricePerUnit as number)
    ),
    priceChangePercent: roundToTwoDecimals(
      computePercentChange(baseline.price, current.price)
    ),
    packSizeChangePercent: roundToTwoDecimals(
      computePercentChange(baseline.packSize as number, current.packSize as number)
    ),
  };
}

export function computeDrift(baseline: Snapshot, current: Snapshot): DriftResult {
  return buildDrift(baseline.productId, baseline, current, 2);
}

export function computeDriftForProduct(productId: string): DriftResult {
  const baseline = getBaselineSnapshot(productId);
  const current = getLatestSnapshot(productId);

  if (!baseline || !current) {
    return buildDrift(productId, baseline, current, 0);
  }

  const snapshotCount = baseline.id === current.id ? 1 : 2;
  return buildDrift(productId, baseline, current, snapshotCount);
}

export function getAllProductsWithDrift(): ProductDriftRow[] {
  const products = getAllProducts();
  const result: ProductDriftRow[] = [];

  for (const product of products) {
    const drift = computeDriftForProduct(product.id);
    result.push({ product, drift });
  }

  result.sort((a, b) => {
    const aVal = a.drift.pricePerUnitChangePercent;
    const bVal = b.drift.pricePerUnitChangePercent;
    const aIsNull = aVal === null ? 1 : 0;
    const bIsNull = bVal === null ? 1 : 0;
    if (aIsNull !== bIsNull) {
      return aIsNull - bIsNull;
    }
    if (aVal === null || bVal === null) {
      return a.product.brand.localeCompare(b.product.brand);
    }
    return bVal - aVal;
  });
  return result;
}

export function computeBrandShrinkScores(): BrandShrinkScore[] {
  const productsWithDrift = getAllProductsWithDrift();
  const byBrand = new Map<
    string,
    {
      total: number;
      drifts: number[];
    }
  >();

  for (const { product, drift } of productsWithDrift) {
    const bucket = byBrand.get(product.brand) ?? { total: 0, drifts: [] };
    bucket.total += 1;
    if (drift.availability === "ok" && drift.pricePerUnitChangePercent !== null) {
      bucket.drifts.push(drift.pricePerUnitChangePercent);
    }
    byBrand.set(product.brand, bucket);
  }

  const earliestBaseline = getEarliestBaselineDate();
  const scores: BrandShrinkScore[] = [];

  for (const [brand, bucket] of byBrand) {
    const includedCount = bucket.drifts.length;
    if (includedCount === 0) {
      scores.push({
        brand,
        productCount: bucket.total,
        includedProductCount: 0,
        shrinkScore: null,
        earliestBaselineDate: earliestBaseline,
      });
    } else {
      const average = bucket.drifts.reduce((sum, value) => sum + value, 0) / includedCount;
      scores.push({
        brand,
        productCount: bucket.total,
        includedProductCount: includedCount,
        shrinkScore: roundToTwoDecimals(average),
        earliestBaselineDate: earliestBaseline,
      });
    }
  }

  scores.sort((a, b) => {
    const aScore = a.shrinkScore;
    const bScore = b.shrinkScore;
    const aIsNull = aScore === null ? 1 : 0;
    const bIsNull = bScore === null ? 1 : 0;
    if (aIsNull !== bIsNull) {
      return aIsNull - bIsNull;
    }
    if (aScore === null || bScore === null) {
      return a.brand.localeCompare(b.brand);
    }
    return bScore - aScore;
  });
  return scores;
}

export function computeBrandShrinkScore(brandName: string): BrandShrinkScore | null {
  const allScores = computeBrandShrinkScores();
  return allScores.find((score) => score.brand === brandName) ?? null;
}

export type { DataQuality };