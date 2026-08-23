"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

interface CollectorHealth {
  collectorType: "d2c" | "b2b";
  collectorId: string;
  lastRunAt: string | null;
  lastStatus: "success" | "partial" | "failed" | null;
  lastRecordCount: number | null;
  completeCount: number | null;
  partialCount: number | null;
  lastErrorMessage: string | null;
}

interface DataQualitySummary {
  totalComplete: number;
  totalPartial: number;
}

const DEFAULT_URLS = {
  d2c: "https://www.zepto.com/search?query=Snacks",
  b2b: "https://dir.indiamart.com/impcat/hydraulic-drive-motor.html",
};

export default function HealthPage() {
  const [collectorHealth, setCollectorHealth] = useState<{
    d2c: CollectorHealth | null;
    b2b: CollectorHealth | null;
  }>({ d2c: null, b2b: null });
  const [dataQuality, setDataQuality] = useState<DataQualitySummary | null>(null);
  const [existingSnapshots, setExistingSnapshots] = useState({ d2c: 0, b2b: 0 });
  const [selectedCollector, setSelectedCollector] = useState<"d2c" | "b2b">("d2c" as const);
  const [targetUrl, setTargetUrl] = useState("");
  const [description, setDescription] = useState("");
  const [healResult, setHealResult] = useState<Record<string, unknown> | null>(null);
  const [isHealing, setIsHealing] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTargetUrl(DEFAULT_URLS[selectedCollector]);
  }, [selectedCollector]);

  useEffect(() => {
    const loadStatus = async () => {
      try {
        const response = await fetch("/api/health");
        const result = await response.json();
        if (!response.ok || !result.ok) throw new Error(result.error || "Unable to load collector status");
        setCollectorHealth(result.collectors);
        setDataQuality(result.dataQuality);
        setExistingSnapshots(result.existingSnapshots);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to load collector status");
      }
    };
    void loadStatus();
  }, []);

  const handleHeal = async () => {
    setIsHealing(true);
    setError(null);
    setHealResult(null);

    try {
      const collectorId = collectorHealth[selectedCollector]?.collectorId || "";
      const response = await fetch("/api/heal", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.NEXT_PUBLIC_BRIGHTDATA_API_KEY || "demo-secret"}`,
        },
        body: JSON.stringify({
          collectorId,
          url: targetUrl,
          description,
        }),
      });

      const result = await response.json();
      if (!result.ok) {
        setError(result.error || "Heal operation failed");
      } else {
        setHealResult(result.previewResult);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsHealing(false);
    }
  };

  const handleApprove = async () => {
    setIsApproving(true);
    setError(null);

    try {
      const collectorId = collectorHealth[selectedCollector]?.collectorId || "";
      const response = await fetch("/api/approve", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.NEXT_PUBLIC_BRIGHTDATA_API_KEY || "demo-secret"}`,
        },
        body: JSON.stringify({
          collectorId,
          url: targetUrl,
        }),
      });

      const result = await response.json();
      if (!result.ok) {
        setError(result.error || "Approve operation failed");
      } else {
        setHealResult(null);
        alert("Fix approved successfully!");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsApproving(false);
    }
  };

  const maskCollectorId = (id: string) => {
    if (!id) return "Not configured";
    if (id.length <= 8) return id;
    return `${id.slice(0, 4)}${"*".repeat(id.length - 8)}${id.slice(-4)}`;
  };

  return (
    <main className="flex-1 w-full max-w-4xl mx-auto px-6 py-12 space-y-12">
      <nav className="flex items-center justify-between font-data text-ink-muted text-sm uppercase tracking-wider">
        <Link href="/" className="text-brass hover:text-ink transition-colors focus:outline-none focus:underline">
          Ledger
        </Link>
        <span className="text-ink">Back Office</span>
      </nav>

      <header>
        <h1 className="font-display text-3xl font-bold text-ink mb-2">Collector Status</h1>
        <p className="font-body text-ink-muted">
          Internal operational view. Monitor collector health and trigger self-healing.
        </p>
      </header>

      {/* Collector Ledger Table */}
      <section className="border border-brass/30 bg-bg-surface">
        <table className="w-full font-data text-sm">
          <thead>
            <tr className="border-b border-brass/30">
              <th className="px-4 py-3 text-left font-medium text-ink-muted uppercase tracking-wider">Collector</th>
              <th className="px-4 py-3 text-left font-medium text-ink-muted uppercase tracking-wider">ID</th>
              <th className="px-4 py-3 text-left font-medium text-ink-muted uppercase tracking-wider">Status</th>
              <th className="px-4 py-3 text-left font-medium text-ink-muted uppercase tracking-wider">Last Run</th>
              <th className="px-4 py-3 text-right font-medium text-ink-muted uppercase tracking-wider">Records</th>
              <th className="px-4 py-3 text-right font-medium text-ink-muted uppercase tracking-wider">Complete</th>
              <th className="px-4 py-3 text-right font-medium text-ink-muted uppercase tracking-wider">Partial</th>
            </tr>
          </thead>
          <tbody>
            {(["d2c", "b2b"] as const).map((type) => {
              const health = collectorHealth[type];
              return (
                <tr key={type} className="border-b border-brass/20 last:border-b-0">
                  <td className="px-4 py-3 text-ink">{type.toUpperCase()}</td>
                  <td className="px-4 py-3 text-ink-muted">{maskCollectorId(health?.collectorId || "")}</td>
                  <td className="px-4 py-3">
                    <span className={cn(
                      "inline-block px-2 py-0.5 text-xs font-medium",
                      health?.lastStatus === "success" ? "text-stamp-green" :
                      health?.lastStatus === "partial" ? "text-ink-muted" :
                      health?.lastStatus === "failed" ? "text-stamp-red" :
                      "text-ink-muted"
                    )}>
                      {health?.lastStatus
                        ? health.lastStatus.toUpperCase()
                        : existingSnapshots[type] > 0
                          ? "HISTORICAL DATA"
                          : "NEVER RUN"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">
                    {health?.lastRunAt ? new Date(health.lastRunAt).toLocaleString() : "—"}
                  </td>
                  <td className="px-4 py-3 text-right text-ink">{(health?.lastRecordCount ?? existingSnapshots[type]) || "—"}</td>
                  <td className="px-4 py-3 text-right text-ink">{health?.completeCount ?? "—"}</td>
                  <td className="px-4 py-3 text-right text-ink">{health?.partialCount ?? "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {/* Manual Heal Section */}
      <section className="border border-brass/30 bg-bg-surface p-6">
        <h2 className="font-display text-xl font-bold text-ink mb-4">Manual Heal</h2>
        <p className="font-body text-ink-muted text-sm mb-6">
          Trigger self-healing when site markup changes break field extraction.
        </p>

        <div className="space-y-4 font-data text-sm">
          <div>
            <label className="block text-ink-muted mb-2 uppercase tracking-wider text-xs">Collector</label>
            <select
              value={selectedCollector}
              onChange={(e) => setSelectedCollector(e.target.value as "d2c" | "b2b")}
              className="w-full px-3 py-2 bg-bg-base border border-brass/30 text-ink focus:outline-none focus:border-brass focus:ring-1 focus:ring-brass"
            >
              <option value="d2c">D2C Collector</option>
              <option value="b2b">B2B Collector</option>
            </select>
          </div>

          <div>
            <label className="block text-ink-muted mb-2 uppercase tracking-wider text-xs">Target URL</label>
            <input
              type="url"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              placeholder="https://example.com/product"
              className="w-full px-3 py-2 bg-bg-base border border-brass/30 text-ink focus:outline-none focus:border-brass focus:ring-1 focus:ring-brass"
            />
          </div>

          <div>
            <label className="block text-ink-muted mb-2 uppercase tracking-wider text-xs">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g., price field returns null since a markup change, re-capture it"
              rows={3}
              className="w-full px-3 py-2 bg-bg-base border border-brass/30 text-ink focus:outline-none focus:border-brass focus:ring-1 focus:ring-brass"
            />
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleHeal}
              disabled={isHealing || !description}
              className="px-4 py-2 bg-brass text-bg-base font-body font-medium hover:bg-brass/80 disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus:outline-none focus:ring-2 focus:ring-brass"
            >
              {isHealing ? "Healing..." : "Heal"}
            </button>
            <button
              onClick={handleApprove}
              disabled={isApproving || !healResult}
              className="px-4 py-2 bg-bg-surface border border-brass/30 text-ink font-body font-medium hover:border-brass disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus:outline-none focus:ring-2 focus:ring-brass"
            >
              {isApproving ? "Approving..." : "Approve"}
            </button>
          </div>

          {error && (
            <div className="p-3 border border-stamp-red/30 bg-stamp-red/10 text-stamp-red text-sm">
              {error}
            </div>
          )}

          {healResult && (
            <div className="p-4 bg-bg-base border border-brass/30">
              <h3 className="text-ink-muted uppercase tracking-wider text-xs mb-2">Preview Result</h3>
              <pre className="text-ink-muted text-xs overflow-auto max-h-64">
                {JSON.stringify(healResult, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
