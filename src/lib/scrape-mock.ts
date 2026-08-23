import type { PackUnit, Platform, Product } from "./types";

interface MockBump {
  priceMultiplier: number;
  packSizeMultiplier: number;
}

const deterministic = (seed: string): number => {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return (hash % 1000) / 1000;
};

const platformDefaults: Record<Platform, { price: number; packSize: number; packUnit: PackUnit }> = {
  d2c: { price: 4.99, packSize: 500, packUnit: "g" },
  b2b: { price: 249.0, packSize: 100, packUnit: "unit" },
};

function pickBump(product: Product, passNumber: number): MockBump {
  const rnd = deterministic(`${product.id}-${passNumber}`);
  const shrinkflation = rnd < 0.4;
  if (shrinkflation) {
    return {
      priceMultiplier: 1 + (0.02 + rnd * 0.05),
      packSizeMultiplier: 1 - (0.03 + rnd * 0.07),
    };
  }
  return {
    priceMultiplier: 1 + (0.01 + rnd * 0.12),
    packSizeMultiplier: 1,
  };
}

interface RawMockOutput {
  price: number;
  packSize?: number | string;
  packUnit?: string;
  capturedAt?: string;
  _raw?: {
    title: string;
    listingUrl: string;
  };
}

export function mockScrapeRawOutput(
  product: Product,
  passNumber: number = 0,
  options?: { forcePartial?: boolean }
): RawMockOutput {
  const defaults = platformDefaults[product.platform];
  const bump = pickBump(product, passNumber);

  const price = +(defaults.price * bump.priceMultiplier).toFixed(2);
  const packSizeNumeric = +(defaults.packSize * bump.packSizeMultiplier).toFixed(0);
  const capturedAt = new Date().toISOString();

  const partial = options?.forcePartial ?? deterministic(`${product.id}-${passNumber}-partial`) < 0.15;

  const output: RawMockOutput = {
    price,
    capturedAt,
    _raw: {
      title: product.name,
      listingUrl: product.url,
    },
  };

  if (partial) {
    output.packSize = undefined;
    output.packUnit = undefined;
  } else {
    output.packSize = `${packSizeNumeric}${defaults.packUnit}`;
    output.packUnit = defaults.packUnit.toUpperCase();
  }

  return output;
}

