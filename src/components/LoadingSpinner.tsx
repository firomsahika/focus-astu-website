import { Loader2 } from "lucide-react";

export function LoadingSpinner({
  label = "Loading...",
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex flex-col items-center justify-center gap-3 py-16 text-slate-300 ${className}`}
    >
      <Loader2 className="h-8 w-8 animate-spin text-brand-gold" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

