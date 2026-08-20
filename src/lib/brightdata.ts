const BRIGHTDATA_API_KEY = process.env.BRIGHTDATA_API_KEY;
const BRIGHTDATA_COLLECTOR_ID_D2C = process.env.BRIGHTDATA_COLLECTOR_ID_D2C;
const BRIGHTDATA_COLLECTOR_ID_B2B = process.env.BRIGHTDATA_COLLECTOR_ID_B2B;

export type CollectorType = "d2c" | "b2b";

export function getCollectorId(type: CollectorType): string {
  const id = type === "d2c" ? BRIGHTDATA_COLLECTOR_ID_D2C : BRIGHTDATA_COLLECTOR_ID_B2B;
  if (!id) {
    throw new Error(`BRIGHTDATA_COLLECTOR_ID_${type.toUpperCase()} is not configured`);
  }
  return id;
}

export function getApiKey(): string {
  if (!BRIGHTDATA_API_KEY) {
    throw new Error("BRIGHTDATA_API_KEY is not configured");
  }
  return BRIGHTDATA_API_KEY;
}
