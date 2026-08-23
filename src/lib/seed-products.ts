import fs from "node:fs";
import path from "node:path";
import type { Product } from "./types";

const SEED_FILE_PATH = path.resolve(
  process.cwd(),
  "src",
  "data",
  "seed-products.json"
);

export interface SeedProductMeta {
  id: string;
  name: string;
  brand: string;
  category: string;
  platform: "d2c" | "b2b";
  url: string;
}

export function loadSeedProducts(): Product[] {
  if (!fs.existsSync(SEED_FILE_PATH)) {
    return [];
  }

  const raw = fs.readFileSync(SEED_FILE_PATH, "utf-8");
  const parsed = JSON.parse(raw) as unknown;

  if (!Array.isArray(parsed)) {
    throw new Error("seed-products.json must contain a JSON array.");
  }

  return parsed as Product[];
}
