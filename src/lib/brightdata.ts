import { getApiKey, getCollectorId } from "./brightdata-env";

const API_BASE = "https://api.brightdata.com/dca";
const POLL_INTERVAL_MS = 5_000;
const POLL_TIMEOUT_MS = 175_000;

export class ScrapeError extends Error {
  constructor(message: string, public readonly details?: unknown) {
    super(message);
    this.name = "ScrapeError";
  }
}

export type RawScrapeResult = Record<string, unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function errorMessage(body: unknown): string {
  if (isRecord(body) && typeof body.error === "string") return body.error;
  if (isRecord(body) && isRecord(body.error) && typeof body.error.message === "string") {
    return body.error.message;
  }
  return typeof body === "string" ? body : JSON.stringify(body);
}

function toRows(value: unknown): RawScrapeResult[] {
  const rows = Array.isArray(value) ? value : [value];
  return rows.filter(isRecord);
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Runs either a batch or real-time published Scraper Studio collector. */
export async function runScraper(collectorId: string, url: string): Promise<RawScrapeResult[]> {
  const apiKey = getApiKey();
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
  const trigger = await fetch(
    `${API_BASE}/trigger?collector=${encodeURIComponent(collectorId)}&queue_next=1`,
    { method: "POST", headers, body: JSON.stringify([{ url }]) }
  );
  const triggerBody = await readBody(trigger);

  if (trigger.ok && isRecord(triggerBody) && typeof triggerBody.collection_id === "string") {
    return pollDataset(triggerBody.collection_id, apiKey);
  }

  const batchError = errorMessage(triggerBody);
  if (!trigger.ok && /real.?time|trigger_immediate/i.test(batchError)) {
    return runRealtimeCollector(collectorId, url, headers);
  }
  throw new ScrapeError(
    `Bright Data could not start collector ${collectorId} (${trigger.status}): ${batchError}`,
    triggerBody
  );
}

async function pollDataset(collectionId: string, apiKey: string): Promise<RawScrapeResult[]> {
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const response = await fetch(`${API_BASE}/dataset?id=${encodeURIComponent(collectionId)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      cache: "no-store",
    });
    const body = await readBody(response);
    if (response.ok && Array.isArray(body)) return toRows(body);
    if (response.status !== 202 && !response.ok) {
      throw new ScrapeError(
        `Bright Data dataset ${collectionId} failed (${response.status}): ${errorMessage(body)}`,
        body
      );
    }
    await wait(POLL_INTERVAL_MS);
  }
  throw new ScrapeError("Bright Data is still preparing the dataset. Please refresh again in a moment.");
}

async function runRealtimeCollector(
  collectorId: string,
  url: string,
  headers: Record<string, string>
): Promise<RawScrapeResult[]> {
  const trigger = await fetch(`${API_BASE}/trigger_immediate?collector=${encodeURIComponent(collectorId)}`, {
    method: "POST",
    headers,
    body: JSON.stringify({ url }),
  });
  const triggerBody = await readBody(trigger);
  const responseId = isRecord(triggerBody) ? triggerBody.response_id : null;
  if (!trigger.ok || typeof responseId !== "string") {
    throw new ScrapeError(
      `Bright Data could not start real-time collector ${collectorId} (${trigger.status}): ${errorMessage(triggerBody)}`,
      triggerBody
    );
  }
  const result = await fetch(`${API_BASE}/get_result?response_id=${encodeURIComponent(responseId)}`, {
    headers: { Authorization: headers.Authorization },
    cache: "no-store",
  });
  const body = await readBody(result);
  if (!result.ok) {
    throw new ScrapeError(`Bright Data real-time result failed (${result.status}): ${errorMessage(body)}`, body);
  }
  return toRows(body);
}

export async function scrapeD2C(url: string): Promise<RawScrapeResult[]> {
  return runScraper(getCollectorId("d2c"), url);
}

export async function scrapeB2B(url: string): Promise<RawScrapeResult[]> {
  return runScraper(getCollectorId("b2b"), url);
}
