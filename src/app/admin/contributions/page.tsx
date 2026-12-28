"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Download,
  Eye,
  HandCoins,
  Loader2,
  RotateCcw,
  X,
  XCircle,
} from "lucide-react";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import {
  formatEtb,
  type ContributionStatusValue,
  type PaymentMethodValue,
} from "@/lib/partnership";

type ContributionRow = {
  id: string;
  amountEtb: number;
  method: PaymentMethodValue;
  referenceNumber: string | null;
  paidAt: string;
  status: ContributionStatusValue;
  note: string | null;
  verifiedByEmail: string | null;
  receipt?: {
    id: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
  } | null;
  partner: {
    id: string;
    fullName: string;
    email: string;
    phoneNumber: string;
  };
};

type PartnerOption = {
  id: string;
  fullName: string;
  amountEtb: number;
};

export default function AdminContributionsPage() {
  const router = useRouter();
  const [contributions, setContributions] = useState<ContributionRow[]>([]);
  const [partners, setPartners] = useState<PartnerOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | ContributionStatusValue
  >("ALL");
  const [previewReceipt, setPreviewReceipt] = useState<ContributionRow | null>(
    null
  );

  // Manual entry form
  const [partnerId, setPartnerId] = useState("");
  const [amountEtb, setAmountEtb] = useState("");
  const [method, setMethod] = useState<PaymentMethodValue>("CBE");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");

  const loadData = useCallback(async () => {
    const [contribRes, partnerRes] = await Promise.all([
      fetch("/api/admin/contributions", {
        credentials: "same-origin",
        cache: "no-store",
      }),
      fetch("/api/admin/partners", {
        credentials: "same-origin",
        cache: "no-store",
      }),
    ]);

    if (contribRes.status === 401 || partnerRes.status === 401) {
      router.push("/admin/login");
      return;
    }

    const contribData = await contribRes.json();
    const partnerData = await partnerRes.json();

    if (contribData.success) {
      setContributions(contribData.contributions || []);
    }
    if (partnerData.success) {
      setPartners(partnerData.partners || []);
    }
    setLoading(false);
  }, [router]);

  useEffect(() => {
    let active = true;
    async function init() {
      const [contribRes, partnerRes] = await Promise.all([
        fetch("/api/admin/contributions", {
          credentials: "same-origin",
          cache: "no-store",
        }),
        fetch("/api/admin/partners", {
          credentials: "same-origin",
          cache: "no-store",
        }),
      ]);
      if (!active) return;
      if (contribRes.status === 401 || partnerRes.status === 401) {
        router.push("/admin/login");
        return;
      }
      const contribData = await contribRes.json();
      const partnerData = await partnerRes.json();
      if (!active) return;
      if (contribData.success) {
        setContributions(contribData.contributions || []);
      }
      if (partnerData.success) {
        setPartners(partnerData.partners || []);
      }
      setLoading(false);
    }
    void init();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleReview(id: string, status: ContributionStatusValue) {
    setReviewingId(id);
    try {
      const response = await fetch("/api/admin/contributions", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });

      if (response.ok) {
        setFeedback(
          status === "PENDING"
            ? "Contribution unverified and moved back to pending."
            : `Contribution marked ${status.toLowerCase()}.`
        );
        await loadData();
      }
    } finally {
      setReviewingId(null);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback("");

    const response = await fetch("/api/admin/contributions", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        partnerId,
        amountEtb: Number(amountEtb),
        method,
        referenceNumber,
        note,
      }),
    });

    setSaving(false);
    if (response.ok) {
      setFeedback("Contribution recorded and verified.");
      setReferenceNumber("");
      setNote("");
      await loadData();
    }
  }

  const visible = contributions.filter(
    (c) => statusFilter === "ALL" || c.status === statusFilter
  );
  const verifiedTotal = contributions
    .filter((c) => c.status === "VERIFIED")
    .reduce((sum, item) => sum + item.amountEtb, 0);
  const pendingCount = contributions.filter((c) => c.status === "PENDING").length;

  if (loading) {
    return <LoadingSpinner label="Loading contributions..." />;
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-brand-gold">
          Finance &amp; Ledger
        </p>
        <h1 className="mt-2 flex items-center gap-3 text-3xl font-bold text-white">
          <HandCoins className="text-brand-gold" size={28} />
          Contributions
        </h1>
      </div>

      {/* Admin-only summary (ETB totals stay private inside Admin) */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-5">
          <p className="text-xs uppercase tracking-widest text-slate-400">
            Verified Total (Admin View)
          </p>
          <p className="mt-2 text-3xl font-black text-brand-gold">
            {formatEtb(verifiedTotal)}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-5">
          <p className="text-xs uppercase tracking-widest text-slate-400">
            Pending Verification
          </p>
          <p className="mt-2 text-3xl font-black text-amber-300">
            {pendingCount}
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-5">
          <p className="text-xs uppercase tracking-widest text-slate-400">
            Total Entries
          </p>
          <p className="mt-2 text-3xl font-black text-white">
            {contributions.length}
          </p>
        </div>
      </div>

      {/* Record Manual Contribution */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-white/10 bg-slate-950/40 p-5"
      >
        <h2 className="mb-4 text-base font-bold text-white">
          Log Received CBE / Cash Contribution
        </h2>
        <div className="grid gap-3 md:grid-cols-5">
          <select
            required
            value={partnerId}
            onChange={(e) => {
              const id = e.target.value;
              setPartnerId(id);
              const selected = partners.find((p) => p.id === id);
              if (selected) setAmountEtb(String(selected.amountEtb));
            }}
            className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white md:col-span-2"
          >
            <option value="">Select partner...</option>
            {partners.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName} ({formatEtb(p.amountEtb)})
              </option>
            ))}
          </select>

          <input
            type="number"
            min={1}
            required
            value={amountEtb}
            onChange={(e) => setAmountEtb(e.target.value)}
            placeholder="Amount ETB"
            className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white"
          />

          <select
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethodValue)}
            className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white"
          >
            <option value="CBE">CBE</option>
            <option value="CASH">Cash</option>
            <option value="OTHER">Other</option>
          </select>

          <input
            type="text"
            value={referenceNumber}
            onChange={(e) => setReferenceNumber(e.target.value)}
            placeholder="CBE Ref #"
            className="rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white"
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note..."
            className="min-w-[240px] flex-1 rounded-xl border border-white/10 bg-slate-900 px-3 py-2 text-sm text-white"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-gold px-5 py-2.5 text-xs font-bold text-brand-navy hover:bg-white disabled:opacity-60"
          >
            {saving && <Loader2 size={14} className="animate-spin" />}
            {saving ? "Recording..." : "Log & Verify"}
          </button>
        </div>
        {feedback && (
          <p className="mt-3 text-xs font-semibold text-emerald-300">
            {feedback}
          </p>
        )}
      </form>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {(["ALL", "PENDING", "VERIFIED", "REJECTED"] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`rounded-full border px-4 py-1.5 text-xs font-semibold ${
              statusFilter === status
                ? "border-brand-gold bg-brand-gold text-brand-navy"
                : "border-white/10 bg-white/5 text-slate-300"
            }`}
          >
            {status}
          </button>
        ))}
      </div>

      {/* Ledger Table */}
      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/40">
        <table className="min-w-[820px] divide-y divide-white/10 text-left text-sm">
          <thead className="bg-slate-950/60 text-xs uppercase tracking-wider text-slate-300">
            <tr>
              <th className="px-4 py-3">Partner</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Method &amp; Receipt</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Verify</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {visible.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                  No contributions in this filter.
                </td>
              </tr>
            ) : (
              visible.map((item) => (
                <tr key={item.id} className="hover:bg-white/5">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-white">
                      {item.partner.fullName}
                    </p>
                    <p className="text-xs text-slate-400">
                      {item.partner.phoneNumber}
                    </p>
                  </td>
                  <td className="px-4 py-3 font-bold text-brand-gold">
                    {formatEtb(item.amountEtb)}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p>{item.method}</p>
                    {item.receipt ? (
                      <button
                        type="button"
                        onClick={() => setPreviewReceipt(item)}
                        className="mt-1 inline-flex items-center gap-1 rounded-lg border border-brand-gold/40 bg-brand-gold/10 px-2 py-1 text-[11px] font-semibold text-brand-gold hover:bg-brand-gold hover:text-brand-navy"
                      >
                        <Eye size={12} /> View Receipt
                      </button>
                    ) : (
                      <p className="text-slate-400">
                        {item.referenceNumber || "—"}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {new Date(item.paidAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        item.status === "VERIFIED"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : item.status === "REJECTED"
                            ? "bg-rose-500/15 text-rose-300"
                            : "bg-amber-400/15 text-amber-200"
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex flex-col items-end gap-1.5">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        {item.status !== "VERIFIED" && (
                          <button
                            type="button"
                            disabled={reviewingId === item.id}
                            onClick={() => void handleReview(item.id, "VERIFIED")}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-200 hover:bg-emerald-500 hover:text-white disabled:opacity-50"
                          >
                            {reviewingId === item.id ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <CheckCircle2 size={13} />
                            )}{" "}
                            Verify
                          </button>
                        )}
                        {item.status !== "PENDING" && (
                          <button
                            type="button"
                            disabled={reviewingId === item.id}
                            onClick={() => void handleReview(item.id, "PENDING")}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-400/10 px-2.5 py-1 text-xs font-semibold text-amber-200 hover:bg-amber-400 hover:text-brand-navy disabled:opacity-50"
                          >
                            {reviewingId === item.id ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <RotateCcw size={13} />
                            )}{" "}
                            {item.status === "VERIFIED" ? "Unverify" : "To Pending"}
                          </button>
                        )}
                        {item.status !== "REJECTED" && (
                          <button
                            type="button"
                            disabled={reviewingId === item.id}
                            onClick={() => void handleReview(item.id, "REJECTED")}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-200 hover:bg-rose-500 hover:text-white disabled:opacity-50"
                          >
                            {reviewingId === item.id ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <XCircle size={13} />
                            )}{" "}
                            Reject
                          </button>
                        )}
                      </div>
                      {item.status !== "PENDING" && item.verifiedByEmail && (
                        <span className="text-[11px] text-slate-400">
                          by {item.verifiedByEmail}
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {previewReceipt?.receipt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setPreviewReceipt(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-white/15 bg-slate-900 p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewReceipt(null)}
              aria-label="Close receipt preview"
              className="absolute right-4 top-4 rounded-full border border-white/15 bg-white/5 p-2 text-slate-300 hover:text-white"
            >
              <X size={18} />
            </button>

            <div className="mb-4 pr-10">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-gold">
                Transaction Receipt
              </p>
              <h2 className="mt-1 text-lg font-bold text-white">
                {previewReceipt.partner.fullName} —{" "}
                {formatEtb(previewReceipt.amountEtb)}
              </h2>
              <p className="text-xs text-slate-400">
                {previewReceipt.receipt.fileName} ·{" "}
                {new Date(previewReceipt.paidAt).toLocaleString()}
              </p>
            </div>

            <div className="overflow-hidden rounded-2xl border border-white/10 bg-slate-950 p-2">
              {previewReceipt.receipt.mimeType === "application/pdf" ? (
                <iframe
                  src={`/api/admin/contributions/${encodeURIComponent(previewReceipt.id)}/receipt`}
                  title="Contribution receipt PDF"
                  className="h-[60vh] w-full rounded-xl bg-white"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/admin/contributions/${encodeURIComponent(previewReceipt.id)}/receipt`}
                  alt="Uploaded contribution receipt"
                  className="mx-auto max-h-[60vh] rounded-xl object-contain"
                />
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <a
                href={`/api/admin/contributions/${encodeURIComponent(previewReceipt.id)}/receipt`}
                download={previewReceipt.receipt.fileName}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:border-brand-gold"
              >
                <Download size={14} /> Download File
              </a>

              <div className="flex flex-wrap gap-2">
                {previewReceipt.status !== "VERIFIED" && (
                  <button
                    type="button"
                    onClick={() => {
                      void handleReview(previewReceipt.id, "VERIFIED");
                      setPreviewReceipt(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-400"
                  >
                    <CheckCircle2 size={14} /> Verify
                  </button>
                )}
                {previewReceipt.status !== "PENDING" && (
                  <button
                    type="button"
                    onClick={() => {
                      void handleReview(previewReceipt.id, "PENDING");
                      setPreviewReceipt(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-brand-navy hover:bg-amber-300"
                  >
                    <RotateCcw size={14} />{" "}
                    {previewReceipt.status === "VERIFIED"
                      ? "Unverify (Pending)"
                      : "Move to Pending"}
                  </button>
                )}
                {previewReceipt.status !== "REJECTED" && (
                  <button
                    type="button"
                    onClick={() => {
                      void handleReview(previewReceipt.id, "REJECTED");
                      setPreviewReceipt(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400"
                  >
                    <XCircle size={14} /> Reject
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
