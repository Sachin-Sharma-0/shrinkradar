export type Platform = "d2c" | "b2b";

export type PackUnit = "g" | "ml" | "unit";

export type DataQuality = "complete" | "partial";

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  platform: Platform;
  url: string;
}  
export interface Snapshot {
  id?: number;
  productId: string;
  capturedAt: string;
  price: number;
  packSize: number | null;
  packUnit: PackUnit | null;
  pricePerUnit: number | null;
  isBaseline: boolean;
  rawJson: string;
  dataQuality: DataQuality;
}

export type DriftAvailability =
  | "ok"
  | "insufficient-snapshots"
  | "single-snapshot"
  | "baseline-incomplete"
  | "latest-incomplete"
  | "incomparable-units";

export interface DriftResult {
  productId: string;
  availability: DriftAvailability;
  baselineDate: string | null;
  latestDate: string | null;
  baselineQuality: DataQuality | null;
  latestQuality: DataQuality | null;
  daysTracked: number | null;
  pricePerUnitChangePercent: number | null;
  priceChangePercent: number | null;
  packSizeChangePercent: number | null;
}

export interface BrandShrinkScore {
  brand: string;
  productCount: number;
  includedProductCount: number;
  shrinkScore: number | null;
  earliestBaselineDate: string | null;
}

export interface ProductDriftRow {
  product: Product;
  drift: DriftResult;
}