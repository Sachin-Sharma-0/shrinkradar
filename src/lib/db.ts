import "server-only";

import Database from "better-sqlite3";
import path from "node:path";
import fs from "node:fs";
import type { DataQuality, PackUnit, Product, Snapshot } from "./types";

const DATA_DIR = path.resolve(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "shrinkradar.db");

let dbInstance: Database.Database | null = null;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function getDb(): Database.Database {
  if (dbInstance) {
    return dbInstance;
  }

  ensureDataDir();
  dbInstance = new Database(DB_PATH);
  dbInstance.pragma("journal_mode = WAL");
  dbInstance.pragma("foreign_keys = ON");

  initializeSchema(dbInstance);
  repairLegacySnapshots(dbInstance);
  return dbInstance;
}

function initializeSchema(database: Database.Database): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      brand TEXT NOT NULL,
      category TEXT NOT NULL,
      platform TEXT NOT NULL CHECK (platform IN ('d2c', 'b2b')),
      url TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id TEXT NOT NULL,
      captured_at TEXT NOT NULL,
      price REAL NOT NULL,
      pack_size REAL,
      pack_unit TEXT CHECK (pack_unit IN ('g', 'ml', 'unit')),
      price_per_unit REAL,
      is_baseline INTEGER NOT NULL DEFAULT 0,
      raw_json TEXT NOT NULL,
      data_quality TEXT NOT NULL CHECK (data_quality IN ('complete', 'partial')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS collector_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      collector_type TEXT NOT NULL CHECK (collector_type IN ('d2c', 'b2b')),
      collector_id TEXT NOT NULL,
      run_at TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('success', 'partial', 'failed')),
      record_count INTEGER NOT NULL DEFAULT 0,
      complete_count INTEGER NOT NULL DEFAULT 0,
      partial_count INTEGER NOT NULL DEFAULT 0,
      error_message TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_snapshots_product_id ON snapshots(product_id);
    CREATE INDEX IF NOT EXISTS idx_snapshots_captured_at ON snapshots(captured_at);
    CREATE INDEX IF NOT EXISTS idx_snapshots_is_baseline ON snapshots(is_baseline);
    CREATE INDEX IF NOT EXISTS idx_snapshots_data_quality ON snapshots(data_quality);
    CREATE INDEX IF NOT EXISTS idx_products_brand ON products(brand);
    CREATE INDEX IF NOT EXISTS idx_collector_runs_type ON collector_runs(collector_type);
    CREATE INDEX IF NOT EXISTS idx_collector_runs_run_at ON collector_runs(run_at);
  `);
}

export function closeDb(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

export function upsertProduct(product: Omit<Product, "id">): { id: string; isNew: boolean } {
  const database = getDb();

  const existing = database.prepare("SELECT id FROM products WHERE url = ?").get(product.url) as { id: string } | undefined;
  if (existing) {
    return { id: existing.id, isNew: false };
  }

  // The original schema has `id TEXT PRIMARY KEY`, so we can't rely on autoincrement.
  // We'll generate a UUID for the new product id.
  const { randomUUID } = require("node:crypto");
  const newId = randomUUID();
  const newProduct: Product = { ...product, id: newId };

  const stmt = database.prepare(`
    INSERT INTO products (id, name, brand, category, platform, url)
    VALUES (@id, @name, @brand, @category, @platform, @url)
  `);
  stmt.run(newProduct);

  return { id: newId, isNew: true };
}

export function snapshotCountForProduct(productId: string): number {
  const database = getDb();
  const row = database
    .prepare(`SELECT COUNT(*) AS count FROM snapshots WHERE product_id = ?`)
    .get(productId) as { count: number };
  return row.count;
}

function computeDataQuality(
  price: number,
  packSize: number | null,
  packUnit: PackUnit | null,
  pricePerUnit: number | null
): DataQuality {
  const hasCompleteUnitData =
    typeof packSize === "number" &&
    packUnit !== null &&
    typeof pricePerUnit === "number";
  const priceValid = typeof price === "number" && Number.isFinite(price) && price >= 0;
  if (!priceValid) {
    return "partial";
  }
  return hasCompleteUnitData ? "complete" : "partial";
}

export interface SnapshotInput {
  productId: string;
  capturedAt: string;
  price: number;
  packSize: number | null;
  packUnit: PackUnit | null;
  pricePerUnit: number | null;
  rawJson: string;
}

export function captureSnapshot(input: SnapshotInput): {
  snapshotId: number;
  isBaseline: boolean;
  dataQuality: DataQuality;
} {
  const database = getDb();

  const existingCount = snapshotCountForProduct(input.productId);
  const isBaseline = existingCount === 0;
  const dataQuality = computeDataQuality(
    input.price,
    input.packSize,
    input.packUnit,
    input.pricePerUnit
  );

  const stmt = database.prepare(`
    INSERT INTO snapshots (
      product_id, captured_at, price, pack_size, pack_unit, price_per_unit,
      is_baseline, raw_json, data_quality
    ) VALUES (
      @productId, @capturedAt, @price, @packSize, @packUnit, @pricePerUnit,
      @isBaseline, @rawJson, @dataQuality
    )
  `);

  const result = stmt.run({
    productId: input.productId,
    capturedAt: input.capturedAt,
    price: input.price,
    packSize: input.packSize,
    packUnit: input.packUnit,
    pricePerUnit: input.pricePerUnit,
    isBaseline: isBaseline ? 1 : 0,
    rawJson: input.rawJson,
    dataQuality,
  });

  return {
    snapshotId: Number(result.lastInsertRowid),
    isBaseline,
    dataQuality,
  };
}

export function getAllProducts(): Product[] {
  const database = getDb();
  const rows = database
    .prepare(
      `SELECT id, name, brand, category, platform, url FROM products ORDER BY brand, name`
    )
    .all() as Array<{
      id: string;
      name: string;
      brand: string;
      category: string;
      platform: string;
      url: string;
    }>;

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    brand: row.brand,
    category: row.category,
    platform: row.platform as Product["platform"],
    url: row.url,
  }));
}

export function getProductById(productId: string): Product | null {
  const database = getDb();
  const row = database
    .prepare(
      `SELECT id, name, brand, category, platform, url FROM products WHERE id = ?`
    )
    .get(productId) as {
    id: string;
    name: string;
    brand: string;
    category: string;
    platform: string;
    url: string;
  } | null;

  if (!row) return null;

  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    category: row.category,
    platform: row.platform as Product["platform"],
    url: row.url,
  };
}

type SnapshotRow = {
  id: number;
  product_id: string;
  captured_at: string;
  price: number;
  pack_size: number | null;
  pack_unit: string | null;
  price_per_unit: number | null;
  is_baseline: number;
  raw_json: string;
  data_quality: string;
};

function rowToSnapshot(row: SnapshotRow): Snapshot {
  return {
    id: row.id,
    productId: row.product_id,
    capturedAt: row.captured_at,
    price: row.price,
    packSize: row.pack_size,
    packUnit: row.pack_unit as PackUnit | null,
    pricePerUnit: row.price_per_unit,
    isBaseline: row.is_baseline === 1,
    rawJson: row.raw_json,
    dataQuality: row.data_quality as DataQuality,
  };
}

export function getSnapshotsForProduct(productId: string): Snapshot[] {
  const database = getDb();
  const rows = database
    .prepare(
      `SELECT id, product_id, captured_at, price, pack_size, pack_unit, price_per_unit,
              is_baseline, raw_json, data_quality
       FROM snapshots
       WHERE product_id = ?
       ORDER BY captured_at ASC`
    )
    .all(productId) as SnapshotRow[];

  return rows.map(rowToSnapshot);
}

export function getLatestSnapshot(productId: string): Snapshot | null {
  const database = getDb();
  const row = database
    .prepare(
      `SELECT id, product_id, captured_at, price, pack_size, pack_unit, price_per_unit,
              is_baseline, raw_json, data_quality
       FROM snapshots
       WHERE product_id = ?
       ORDER BY captured_at DESC
       LIMIT 1`
    )
    .get(productId) as SnapshotRow | null;

  if (!row) return null;
  return rowToSnapshot(row);
}

export function getBaselineSnapshot(productId: string): Snapshot | null {
  const database = getDb();
  const row = database
    .prepare(
      `SELECT id, product_id, captured_at, price, pack_size, pack_unit, price_per_unit,
              is_baseline, raw_json, data_quality
       FROM snapshots
       WHERE product_id = ? AND is_baseline = 1
       ORDER BY captured_at ASC
       LIMIT 1`
    )
    .get(productId) as SnapshotRow | null;

  if (!row) return null;
  return rowToSnapshot(row);
}

export function getEarliestBaselineDate(): string | null {
  const database = getDb();
  const row = database
    .prepare(
      `SELECT MIN(captured_at) AS earliest FROM snapshots WHERE is_baseline = 1`
    )
    .get() as { earliest: string | null };
  return row.earliest ?? null;
}

export interface CollectorRunInput {
  collectorType: "d2c" | "b2b";
  collectorId: string;
  runAt: string;
  status: "success" | "partial" | "failed";
  recordCount: number;
  completeCount: number;
  partialCount: number;
  errorMessage?: string;
}

export function recordCollectorRun(input: CollectorRunInput): number {
  const database = getDb();
  const stmt = database.prepare(`
    INSERT INTO collector_runs (
      collector_type, collector_id, run_at, status, 
      record_count, complete_count, partial_count, error_message
    ) VALUES (
      @collectorType, @collectorId, @runAt, @status,
      @recordCount, @completeCount, @partialCount, @errorMessage
    )
  `);

  const result = stmt.run({
    collectorType: input.collectorType,
    collectorId: input.collectorId,
    runAt: input.runAt,
    status: input.status,
    recordCount: input.recordCount,
    completeCount: input.completeCount,
    partialCount: input.partialCount,
    errorMessage: input.errorMessage ?? null,
  });

  return Number(result.lastInsertRowid);
}

export interface CollectorHealth {
  collectorType: "d2c" | "b2b";
  collectorId: string;
  lastRunAt: string | null;
  lastStatus: "success" | "partial" | "failed" | null;
  lastRecordCount: number | null;
  completeCount: number | null;
  partialCount: number | null;
  lastErrorMessage: string | null;
}

export function getCollectorHealth(collectorType: "d2c" | "b2b", collectorId: string): CollectorHealth {
  const database = getDb();
  const row = database
    .prepare(
      `SELECT collector_id, run_at, status, record_count, 
              complete_count, partial_count, error_message
       FROM collector_runs
       WHERE collector_type = ? AND collector_id = ?
       ORDER BY run_at DESC
       LIMIT 1`
    )
    .get(collectorType, collectorId) as {
      collector_id: string;
      run_at: string | null;
      status: string | null;
      record_count: number | null;
      complete_count: number | null;
      partial_count: number | null;
      error_message: string | null;
    } | null;

  return {
    collectorType,
    collectorId,
    lastRunAt: row?.run_at ?? null,
    lastStatus: row?.status as "success" | "partial" | "failed" | null,
    lastRecordCount: row?.record_count ?? null,
    completeCount: row?.complete_count ?? null,
    partialCount: row?.partial_count ?? null,
    lastErrorMessage: row?.error_message ?? null,
  };
}

export function getDataQualitySummary(): {
  totalComplete: number;
  totalPartial: number;
} {
  const database = getDb();
  const row = database
    .prepare(
      `SELECT 
         SUM(CASE WHEN data_quality = 'complete' THEN 1 ELSE 0 END) as complete,
         SUM(CASE WHEN data_quality = 'partial' THEN 1 ELSE 0 END) as partial
       FROM snapshots`
    )
    .get() as { complete: number | null; partial: number | null };

  return {
    totalComplete: row.complete ?? 0,
    totalPartial: row.partial ?? 0,
  };
}

export function getSnapshotCount(): number {
  const database = getDb();
  const row = database
    .prepare(`SELECT COUNT(*) as count FROM snapshots`)
    .get() as { count: number };
  return row.count;
}

export function getSnapshotCountForPlatform(platform: "d2c" | "b2b"): number {
  const database = getDb();
  const row = database
    .prepare(
      `SELECT COUNT(*) AS count
       FROM snapshots s
       INNER JOIN products p ON p.id = s.product_id
       WHERE p.platform = ?`
    )
    .get(platform) as { count: number };
  return row.count;
}

/**
 * Earlier versions persisted Bright Data's nested `price.value` object as 0
 * and saved placeholder product metadata. Repair those local records from the
 * raw JSON already stored in SQLite so the ledger becomes useful immediately.
 */
function repairLegacySnapshots(database: Database.Database): void {
  const legacySnapshots = database
    .prepare("SELECT id, product_id, raw_json FROM snapshots WHERE price = 0")
    .all() as Array<{ id: number; product_id: string; raw_json: string }>;
  const updatePrice = database.prepare("UPDATE snapshots SET price = ? WHERE id = ?");
  const updateProduct = database.prepare(
    `UPDATE products
     SET name = CASE WHEN name IN ('Unknown Product', 'Untitled product') THEN ? ELSE name END,
         brand = CASE WHEN brand IN ('Unknown Brand', 'Unbranded') THEN ? ELSE brand END
     WHERE id = ?`
  );

  const repair = database.transaction(() => {
    for (const snapshot of legacySnapshots) {
      try {
        const raw = JSON.parse(snapshot.raw_json) as Record<string, unknown>;
        const priceSource = raw.price ?? raw.price_amount;
        const priceValue =
          typeof priceSource === "number"
            ? priceSource
            : typeof priceSource === "object" && priceSource !== null && "value" in priceSource
              ? Number((priceSource as { value: unknown }).value)
              : Number(priceSource);
        if (Number.isFinite(priceValue) && priceValue > 0) updatePrice.run(priceValue, snapshot.id);

        const name = typeof raw.product_name === "string" ? raw.product_name : "Untitled product";
        const brand =
          typeof raw.company_name === "string"
            ? raw.company_name
            : typeof raw.brand === "string"
              ? raw.brand
              : "Unbranded";
        updateProduct.run(name, brand, snapshot.product_id);
      } catch {
        // Keep malformed legacy JSON untouched; it remains available for audit.
      }
    }
  });
  repair();
}