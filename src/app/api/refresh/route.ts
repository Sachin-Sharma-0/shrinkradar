import { NextResponse } from "next/server";
import { B2B_LISTING_URL, D2C_LISTING_URL } from "@/lib/config";
import { scrapeB2B, scrapeD2C, type RawScrapeResult } from "@/lib/brightdata";
import { getCollectorId } from "@/lib/brightdata-env";
import { normalizeMultipleScrapeOutputs } from "@/lib/normalize";
import { captureSnapshot, getSnapshotCount, recordCollectorRun, upsertProduct } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

interface RefreshProductResult {
  productId: string;
  name: string;
  price: number;
  packSize: number;
  packUnit: string;
  isBaseline: boolean;
  snapshotId: number;
}

interface RefreshResponse {
  ok: boolean;
  productsSynced: number;
  results: RefreshProductResult[];
  note: string;
  scrapedCount?: number;
  storedCount?: number;
  filteredCount?: number;
}

function stringField(record: Record<string, unknown>, names: string[]): string | null {
  for (const name of names) {
    const value = record[name];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

export async function POST(): Promise<NextResponse<RefreshResponse>> {
  const collectors = [
    { type: "d2c" as const, id: getCollectorId("d2c"), run: () => scrapeD2C(D2C_LISTING_URL) },
    { type: "b2b" as const, id: getCollectorId("b2b"), run: () => scrapeB2B(B2B_LISTING_URL) },
  ];
  const settled = await Promise.allSettled(collectors.map((collector) => collector.run()));
  const successfulRows: Array<{ type: "D2C" | "B2B"; rows: RawScrapeResult[] }> = [];
  const failures: string[] = [];

  settled.forEach((result, index) => {
    const collector = collectors[index];
    const runAt = new Date().toISOString();
    if (result.status === "fulfilled") {
      recordCollectorRun({
        collectorType: collector.type,
        collectorId: collector.id,
        runAt,
        status: "success",
        recordCount: result.value.length,
        completeCount: result.value.length,
        partialCount: 0,
      });
      successfulRows.push({ type: collector.type.toUpperCase() as "D2C" | "B2B", rows: result.value });
    } else {
      const message = result.reason instanceof Error ? result.reason.message : "Unknown collector error";
      recordCollectorRun({
        collectorType: collector.type,
        collectorId: collector.id,
        runAt,
        status: "failed",
        recordCount: 0,
        completeCount: 0,
        partialCount: 0,
        errorMessage: message,
      });
      failures.push(`${collector.type.toUpperCase()}: ${message}`);
    }
  });

  if (successfulRows.length === 0) {
    return NextResponse.json(
      { ok: false, productsSynced: 0, results: [], note: failures.join(" | ") || "Both collectors failed." },
      { status: 500 }
    );
  }

  const normalizedRows = successfulRows.flatMap(({ type, rows }) => normalizeMultipleScrapeOutputs(rows, type));
  const results: RefreshProductResult[] = [];
  let filteredCount = 0;

  for (const normalized of normalizedRows) {
    const raw = JSON.parse(normalized.rawJson) as Record<string, unknown>;
    const url = normalized.productUrl ?? stringField(raw, ["product_url", "product_link", "link"]);
    if (!url || !/^https?:\/\//i.test(url)) {
      filteredCount++;
      continue;
    }
    const name = stringField(raw, ["name", "product_name", "title", "product_title"]) ?? "Untitled product";
    const brand = stringField(raw, ["brand", "brand_name", "manufacturer", "company_name", "seller_name"]) ?? "Unbranded";
    const category = stringField(raw, ["category", "product_category", "type"]) ?? "Uncategorized";
    const { id: productId } = upsertProduct({
      url,
      name,
      brand,
      category,
      platform: normalized.platform.toLowerCase() as "d2c" | "b2b",
    });
    const { snapshotId, isBaseline } = captureSnapshot({ productId, ...normalized });
    results.push({
      productId,
      name,
      price: normalized.price,
      packSize: normalized.packSize ?? 0,
      packUnit: normalized.packUnit ?? "unit",
      isBaseline,
      snapshotId,
    });
  }

  return NextResponse.json({
    ok: true,
    productsSynced: results.length,
    results,
    note: failures.length
      ? `Saved ${results.length} product snapshots. ${failures.join(" | ")}`
      : `Saved ${results.length} product snapshots from both collectors.`,
    scrapedCount: normalizedRows.length,
    storedCount: getSnapshotCount(),
    filteredCount,
  });
}
