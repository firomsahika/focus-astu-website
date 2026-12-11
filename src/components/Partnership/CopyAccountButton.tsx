"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export function CopyAccountButton({
  accountNumber,
  variant = "button",
  theme = "dark",
}: {
  accountNumber: string;
  variant?: "button" | "inline";
  theme?: "dark" | "light";
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  if (variant === "inline") {
    return (
      <button
        type="button"
        onClick={() => void handleCopy()}
        title={`Copy account ${accountNumber}`}
        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs font-semibold transition ${
          theme === "light"
            ? "border-slate-300 bg-slate-100 text-brand-navy hover:border-brand-navy hover:bg-brand-gold/25"
            : "border-white/15 bg-white/10 text-brand-gold hover:bg-brand-gold hover:text-brand-navy"
        }`}
      >
        <span>{accountNumber}</span>
        {copied ? <Check size={12} /> : <Copy size={12} />}
        {copied && <span className="font-sans text-[10px]">Copied</span>}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
        theme === "light"
          ? "border-slate-300 bg-white text-brand-navy hover:bg-brand-gold"
          : "border-white/15 bg-white/10 text-white hover:bg-brand-gold hover:text-brand-navy"
      }`}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}
