"use client";

import { useEffect, useId, useMemo } from "react";
import { FileText, ImagePlus, Trash2, UploadCloud } from "lucide-react";
import { formatBytes, prepareReceiptFile } from "@/lib/receipt-client";

export function ReceiptUploadField({
  label,
  required = false,
  file,
  onFileChange,
  onError,
  theme = "light",
}: {
  label: string;
  required?: boolean;
  file: File | null;
  onFileChange: (file: File | null) => void;
  onError?: (message: string) => void;
  theme?: "light" | "dark";
}) {
  const inputId = useId();
  const isLight = theme === "light";

  const previewUrl = useMemo(() => {
    if (!file || !file.type.startsWith("image/")) return null;
    return URL.createObjectURL(file);
  }, [file]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  async function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;

    try {
      const prepared = await prepareReceiptFile(picked);
      onError?.("");
      onFileChange(prepared);
    } catch (err) {
      onFileChange(null);
      onError?.(
        err instanceof Error ? err.message : "Could not process receipt file."
      );
    }
  }

  return (
    <div>
      <label
        htmlFor={inputId}
        className={`mb-1.5 block text-sm font-semibold ${
          isLight ? "text-brand-navy" : "text-slate-200 text-xs"
        }`}
      >
        {label}
        {required ? (
          <span className="ml-1 text-rose-500">*</span>
        ) : (
          <span
            className={`ml-1.5 text-xs font-normal ${
              isLight ? "text-slate-400" : "text-slate-400"
            }`}
          >
            (Optional)
          </span>
        )}
      </label>

      {file ? (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
            isLight
              ? "border-emerald-200 bg-emerald-50/70 text-brand-navy"
              : "border-emerald-500/30 bg-emerald-500/10 text-white"
          }`}
        >
          <div className="flex min-w-0 items-center gap-3">
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Receipt preview"
                className="h-12 w-12 shrink-0 rounded-lg border border-black/10 object-cover"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-gold/20 text-brand-gold">
                <FileText size={20} />
              </div>
            )}
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold">{file.name}</p>
              <p
                className={`text-[11px] ${
                  isLight ? "text-slate-500" : "text-slate-300"
                }`}
              >
                {formatBytes(file.size)} · Ready to upload
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onFileChange(null)}
            aria-label="Remove receipt"
            className={`shrink-0 rounded-lg p-2 transition ${
              isLight
                ? "text-slate-500 hover:bg-red-100 hover:text-red-700"
                : "text-slate-300 hover:bg-rose-500/20 hover:text-rose-200"
            }`}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          className={`flex cursor-pointer items-center justify-center gap-3 rounded-xl border-2 border-dashed px-4 py-4 text-center transition ${
            isLight
              ? "border-slate-300 bg-white text-slate-600 hover:border-brand-gold hover:bg-slate-50"
              : "border-white/15 bg-slate-950/40 text-slate-300 hover:border-brand-gold/60 hover:bg-white/5"
          }`}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-gold/15 text-brand-gold">
            {isLight ? <UploadCloud size={18} /> : <ImagePlus size={18} />}
          </div>
          <div className="text-left">
            <p className="text-xs font-semibold">
              Upload transaction screenshot or PDF
            </p>
            <p className="text-[11px] text-slate-400">
              JPG, PNG, WebP (auto-compressed) or PDF up to 1.5 MB
            </p>
          </div>
        </label>
      )}

      <input
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        onChange={(e) => void handleChange(e)}
        className="sr-only"
      />
    </div>
  );
}
