"use client";

import { useState } from "react";

interface ApiResponse {
  ok: boolean;
  [key: string]: any;
}

export default function DebugPage() {
  const [refreshResponse, setRefreshResponse] = useState<ApiResponse | null>(
    null
  );
  const [leaderboardResponse, setLeaderboardResponse] =
    useState<ApiResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRunDebug = async () => {
    setIsLoading(true);
    setError(null);
    setRefreshResponse(null);
    setLeaderboardResponse(null);

    try {
      // 1. Call /api/refresh
      const refreshRes = await fetch("/api/refresh", {
        method: "POST",
        headers: {
          // Auth is bypassed in dev, so no header is needed here.
          "Content-Type": "application/json",
        },
      });
      const refreshData = await refreshRes.json();
      setRefreshResponse(refreshData);

      if (!refreshData.ok) {
        throw new Error(
          `Refresh failed: ${refreshData.note || "Unknown error"}`
        );
      }

      // 2. Call /api/leaderboard
      const leaderboardRes = await fetch("/api/leaderboard");
      const leaderboardData = await leaderboardRes.json();
      setLeaderboardResponse(leaderboardData);

      if (!leaderboardData.ok) {
        throw new Error(
          `Leaderboard fetch failed: ${
            leaderboardData.error || "Unknown error"
          }`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unknown error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  const summary = refreshResponse
    ? `Scraped: ${refreshResponse.scrapedCount ?? "N/A"}, Normalized: ${
        refreshResponse.normalizedCount ?? "N/A"
      }, Stored: ${refreshResponse.storedCount ?? "N/A"}, Returned to UI: ${
        leaderboardResponse?.data?.length ?? "N/A"
      }`
    : "Run debug to see results.";

  return (
    <div className="p-8 font-data text-ink bg-bg-base min-h-screen">
      <h1 className="font-display text-3xl font-bold mb-4 text-brass">
        End-to-End Data Pipeline Debugger
      </h1>
      <p className="text-ink-muted mb-6">
        This page triggers a full data refresh and then fetches the leaderboard
        to verify the data flow from scraping to UI.
      </p>

      <button
        onClick={handleRunDebug}
        disabled={isLoading}
        className="bg-brass text-bg-base font-bold py-2 px-4 rounded disabled:bg-brass/50 disabled:cursor-not-allowed"
      >
        {isLoading ? "Running..." : "Run Full E2E Test"}
      </button>

      <div className="mt-8 p-4 border border-brass/30 bg-bg-surface">
        <h2 className="font-display text-xl font-bold text-brass">Summary</h2>
        <p className="text-lg mt-2">{summary}</p>
      </div>

      {error && (
        <div className="mt-4 p-4 border border-stamp-red bg-stamp-red/10 text-stamp-red">
          <h2 className="font-bold">Error</h2>
          <pre className="whitespace-pre-wrap">{error}</pre>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
        <div>
          <h2 className="font-display text-xl font-bold text-brass mb-2">
            /api/refresh Response
          </h2>
          <pre className="bg-bg-surface p-4 rounded text-xs overflow-x-auto h-96">
            {refreshResponse
              ? JSON.stringify(refreshResponse, null, 2)
              : "Not yet run."}
          </pre>
        </div>
        <div>
          <h2 className="font-display text-xl font-bold text-brass mb-2">
            /api/leaderboard Response
          </h2>
          <pre className="bg-bg-surface p-4 rounded text-xs overflow-x-auto h-96">
            {leaderboardResponse
              ? JSON.stringify(leaderboardResponse, null, 2)
              : "Not yet run."}
          </pre>
        </div>
      </div>
    </div>
  );
}