import type { PackUnit } from "./types";
import { computePricePerUnit } from "./drift";

export interface NormalizeWarning {
  field: string;
  message: string;
  rawValue: unknown;
}

export interface NormalizeResult {
  price: number;
  packSize: number | null;
  packUnit: PackUnit | null;
  pricePerUnit: number | null;
  warnings: NormalizeWarning[];
}

const KNOWN_PACK_UNITS: ReadonlySet<string> = new Set<string>(["g", "ml", "unit"]);

const PACK_UNIT_ALIASES: Readonly<Record<string, { unit: PackUnit; multiplier: number }>> = {
  g: { unit: "g", multiplier: 1 },
  gram: { unit: "g", multiplier: 1 },
  grams: { unit: "g", multiplier: 1 },
  gm: { unit: "g", multiplier: 1 },
  gr: { unit: "g", multiplier: 1 },
  kg: { unit: "g", multiplier: 1000 },
  kilo: { unit: "g", multiplier: 1000 },
  kilos: { unit: "g", multiplier: 1000 },
  kilogram: { unit: "g", multiplier: 1000 },
  kilograms: { unit: "g", multiplier: 1000 },
  ml: { unit: "ml", multiplier: 1 },
  millilitre: { unit: "ml", multiplier: 1 },
  milliliters: { unit: "ml", multiplier: 1 },
  milliliter: { unit: "ml", multiplier: 1 },
  millilitres: { unit: "ml", multiplier: 1 },
  l: { unit: "ml", multiplier: 1000 },
  liter: { unit: "ml", multiplier: 1000 },
  liters: { unit: "ml", multiplier: 1000 },
  litre: { unit: "ml", multiplier: 1000 },
  litres: { unit: "ml", multiplier: 1000 },
  unit: { unit: "unit", multiplier: 1 },
  units: { unit: "unit", multiplier: 1 },
  count: { unit: "unit", multiplier: 1 },
  counts: { unit: "unit", multiplier: 1 },
  ct: { unit: "unit", multiplier: 1 },
  ea: { unit: "unit", multiplier: 1 },
  each: { unit: "unit", multiplier: 1 },
  piece: { unit: "unit", multiplier: 1 },
  pieces: { unit: "unit", multiplier: 1 },
  pack: { unit: "unit", multiplier: 1 },
  case: { unit: "unit", multiplier: 1 },
};

function warn(
  warnings: NormalizeWarning[],
  field: string,
  message: string,
  rawValue: unknown
): void {
  warnings.push({ field, message, rawValue });
}

function parseFiniteNumber(raw: unknown): number | null {
  if (raw !== null && typeof raw === "object" && "value" in raw) {
    return parseFiniteNumber((raw as { value: unknown }).value);
  }
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw === "string") {
    const cleaned = raw.replace(/[,\s$€£₹]/g, "").trim();
    if (cleaned === "") {
      return null;
    }
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function extractPackSizeAndUnit(
  rawSize: unknown,
  rawUnit: unknown,
  warnings: NormalizeWarning[]
): { packSize: number | null; packUnit: PackUnit | null } {
  let packSize = parseFiniteNumber(rawSize);
  let packUnit: PackUnit | null = null;

  if (typeof rawUnit === "string") {
    const normalizedUnit = rawUnit.trim().toLowerCase();
    if (normalizedUnit !== "") {
      const aliased = PACK_UNIT_ALIASES[normalizedUnit];
      if (aliased) {
        packUnit = aliased.unit;
        if (packSize !== null) {
          packSize *= aliased.multiplier;
        }
      } else {
        warn(warnings, "packUnit", `Unknown pack unit '${rawUnit}' — leaving null`, rawUnit);
      }
    }
  } else if (rawUnit !== undefined && rawUnit !== null) {
    warn(warnings, "packUnit", "packUnit is not a string — leaving null", rawUnit);
  }

  if (packSize === null && typeof rawSize === "string") {
    const combined = rawSize.trim();
    const match = combined.match(/^([\d.,]+)\s*([a-zA-Z]+)$/);
    if (match) {
      const candidateSize = parseFiniteNumber(match[1]);
      const candidateUnitToken = match[2].toLowerCase();
      const aliased = PACK_UNIT_ALIASES[candidateUnitToken];
      if (candidateSize !== null) {
        packSize = candidateSize;
        if (!packUnit && aliased) {
          packUnit = aliased.unit;
          packSize *= aliased.multiplier;
        } else if (!packUnit) {
          warn(
            warnings,
            "packSize",
            `Parsed number from combined packSize '${rawSize}' but couldn't map unit suffix '${match[2]}'`,
            rawSize
          );
        }
      }
    } else {
      warn(warnings, "packSize", `Could not parse packSize from '${rawSize}'`, rawSize);
    }
  } else if (packSize === null && rawSize !== undefined && rawSize !== null) {
    warn(warnings, "packSize", `Could not parse packSize value`, rawSize);
  }

  if (typeof packSize === "number" && packSize <= 0) {
    warn(warnings, "packSize", `packSize must be > 0, got ${packSize} — leaving null`, rawSize);
    packSize = null;
  }

  if (packUnit && !KNOWN_PACK_UNITS.has(packUnit)) {
    warn(warnings, "packUnit", `Unrecognized packUnit '${packUnit}' after normalization`, rawUnit);
    packUnit = null;
  }

  return { packSize, packUnit };
}

export function normalizeScrapeOutput(
  raw: unknown,
  fallbackCapturedAt?: string
): NormalizeResult & { capturedAt: string; rawJson: string } {
  const warnings: NormalizeWarning[] = [];

  let capturedAt = fallbackCapturedAt ?? new Date().toISOString();
  let rawPrice: unknown = undefined;
  let rawPackSize: unknown = undefined;
  let rawPackUnit: unknown = undefined;

  let rawJson: string;
  try {
    rawJson = JSON.stringify(raw);
  } catch {
    rawJson = String(raw);
    warn(warnings, "rawJson", "JSON.stringify of raw scrape failed; stored stringified fallback", raw);
  }

  if (raw === null || typeof raw !== "object") {
    warn(warnings, "price", "Scrape output is not an object — cannot extract fields", raw);
    return {
      price: NaN,
      packSize: null,
      packUnit: null,
      pricePerUnit: null,
      warnings,
      capturedAt,
      rawJson,
    };
  }

  const obj = raw as Record<string, unknown>;

  if (typeof obj.capturedAt === "string") {
    const parsedDate = new Date(obj.capturedAt);
    if (Number.isFinite(parsedDate.getTime())) {
      capturedAt = obj.capturedAt;
    } else {
      warn(warnings, "capturedAt", `Invalid ISO date '${obj.capturedAt}' — using now`, obj.capturedAt);
    }
  }

  rawPrice = obj.price ?? obj.price_amount ?? obj.product_price ?? obj.current_price ?? obj.sale_price;
  rawPackSize = obj.packSize ?? obj.pack_size ?? obj.size ?? obj.weight ?? obj.volume;
  rawPackUnit = obj.packUnit ?? obj.pack_unit ?? obj.unit ?? obj.size_unit ?? obj.weight_unit;

  const price = parseFiniteNumber(rawPrice);
  if (price === null) {
    warn(warnings, "price", "Could not parse a valid numeric price", rawPrice);
  } else if (price < 0) {
    warn(warnings, "price", `Negative price (${price}) — still stored but flagged`, rawPrice);
  }

  const { packSize, packUnit } = extractPackSizeAndUnit(rawPackSize, rawPackUnit, warnings);

  let pricePerUnit: number | null = null;
  const rawPricePerUnit = obj.pricePerUnit ?? obj.price_per_unit ?? obj.unit_price;
  if (typeof rawPricePerUnit === "number" && Number.isFinite(rawPricePerUnit)) {
    pricePerUnit = rawPricePerUnit;
  } else if (typeof rawPricePerUnit === "string") {
    const parsedPpu = parseFiniteNumber(rawPricePerUnit);
    if (parsedPpu !== null) {
      pricePerUnit = parsedPpu;
    } else {
      warn(warnings, "pricePerUnit", `Could not parse provided pricePerUnit '${rawPricePerUnit}'`, rawPricePerUnit);
    }
  }

  if (pricePerUnit === null && typeof price === "number" && price >= 0 && packSize !== null) {
    try {
      pricePerUnit = computePricePerUnit(price, packSize);
    } catch (error) {
      warn(
        warnings,
        "pricePerUnit",
        `Could not compute pricePerUnit: ${error instanceof Error ? error.message : String(error)}`,
        { price, packSize }
      );
      pricePerUnit = null;
    }
  }

  const finalPrice = price ?? NaN;

  if (!Number.isFinite(finalPrice)) {
    warn(
      warnings,
      "price",
      "Snapshot will be stored without a valid price. It cannot participate in any drift math and is flagged dataQuality=partial.",
      rawPrice
    );
  }

  return {
    price: Number.isFinite(finalPrice) ? finalPrice : 0,
    packSize,
    packUnit,
    pricePerUnit,
    warnings,
    capturedAt,
    rawJson,
  };
}

export function normalizeMultipleScrapeOutputs(
  rawResults: unknown[],
  platform: "D2C" | "B2B"
): (ReturnType<typeof normalizeScrapeOutput> & { platform: "D2C" | "B2B"; productUrl: string | null })[] {
  if (!Array.isArray(rawResults)) {
    // Handle cases where the scraper might unexpectedly return a single object
    rawResults = [rawResults];
  }

  return rawResults.map((raw) => {
    const normalized = normalizeScrapeOutput(raw);
    const productUrl = ((raw as any)?.product_page_url ?? (raw as any)?.url ?? null) as string | null;
    return {
      ...normalized,
      platform,
      productUrl,
    };
  });
}
