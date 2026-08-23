"use client";

import { useState } from "react";
import { X, Copy, Check } from "lucide-react";

interface JsonModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  data: unknown;
}

export function JsonModal({ isOpen, onClose, title, data }: JsonModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const formattedJson = JSON.stringify(data, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center bg-bg-base/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div 
        className="bg-bg-surface border border-brass/30 rounded-lg shadow-xl w-full max-w-4xl max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 border-b border-brass/30">
          <h3 className="font-display text-lg font-bold text-ink">{title}</h3>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-bg-base transition-colors focus:outline-none focus:ring-2 focus:ring-brass"
            aria-label="Close"
          >
            <X className="w-5 h-5 text-ink-muted" />
          </button>
        </div>
        
        <div className="flex-1 overflow-auto p-4">
          <pre className="font-data text-xs text-ink-muted whitespace-pre-wrap break-all">
            {formattedJson}
          </pre>
        </div>

        <div className="flex justify-end p-4 border-t border-brass/30">
          <button
            onClick={handleCopy}
            className="flex items-center gap-2 px-4 py-2 font-data text-sm text-ink-muted bg-bg-base border border-brass/30 hover:border-brass hover:text-ink transition-colors focus:outline-none focus:ring-2 focus:ring-brass"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copy to clipboard
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
