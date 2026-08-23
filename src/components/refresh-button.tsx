"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";

export function RefreshButton() {
  const router = useRouter();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setStatus("idle");
    setErrorMessage("");

    try {
      const res = await fetch("/api/refresh", { method: "POST" });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.note || "Refresh failed");
      }

      setStatus("success");
      router.refresh();
      
      setTimeout(() => setStatus("idle"), 3000);
    } catch (err) {
      console.error(err);
      setStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="flex items-center gap-3">
      {status === "error" && (
        <span className="font-data text-sm text-stamp-red flex items-center gap-1.5">
          <AlertCircle className="w-4 h-4" />
          {errorMessage}
        </span>
      )}
      {status === "success" && (
        <span className="font-data text-sm text-stamp-green flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" />
          Evidence updated
        </span>
      )}
      <button
        onClick={handleRefresh}
        disabled={isRefreshing}
        className="flex items-center gap-2 rounded-lg bg-brass px-4 py-2 font-data text-sm font-semibold text-bg-base transition-colors hover:bg-[#dfba35] disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-brass focus:ring-offset-2 focus:ring-offset-bg-base"
      >
        <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
        {isRefreshing ? "Collecting live data…" : "Refresh evidence"}
      </button>
    </div>
  );
}
