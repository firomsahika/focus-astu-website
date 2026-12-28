"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Eye,
  Landmark,
  Loader2,
  Mail,
  Receipt,
  Settings2,
} from "lucide-react";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import {
  CONTRIBUTION_FREQUENCIES,
  FREQUENCY_META,
  formatEtb,
  type ContributionFrequencyValue,
  type ContributionStatusValue,
  type PartnerStatusValue,
  type ParticipationLevel,
  type PaymentMethodValue,
} from "@/lib/partnership";
import { ParticipationBadge } from "@/components/Partnership/ParticipationBadge";
import { ReceiptUploadField } from "@/components/Partnership/ReceiptUploadField";
import { CopyAccountButton } from "@/components/Partnership/CopyAccountButton";

type ManagePayload = {
  partner: {
    id: string;
    fullName: string;
    showcaseName: string | null;
    email: string;
    frequency: ContributionFrequencyValue;
    amountEtb: number;
    isCustomAmount: boolean;
    status: PartnerStatusValue;
    showInShowcase: boolean;
    nextDueDate: string;
    lastContributionAt: string | null;
    verifiedContributionsCount: number;
    participation: {
      level: ParticipationLevel;
      label: string;
      description: string;
    };
    contributions: Array<{
      id: string;
      amountEtb: number;
      method: PaymentMethodValue;
      referenceNumber: string | null;
      paidAt: string;
      status: ContributionStatusValue;
      note: string | null;
      receipt?: {
        id: string;
        fileName: string;
        mimeType: string;
        sizeBytes: number;
      } | null;
    }>;
  };
  bankConfig: {
    bankName: string;
    accountNumber: string;
    accountHolder: string;
    contactPhones: string;
  };
};

export default function PartnerManageClient() {
  const searchParams = useSearchParams();
  const rawToken = searchParams.get("token") || "";
  const token = rawToken
    .trim()
    .replace(/\s+/g, "")
    .replace(/[.,;)>\]"']+$/, "");

  const [data, setData] = useState<ManagePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Pledge update state
  const [frequency, setFrequency] =
    useState<ContributionFrequencyValue>("MONTHLY");
  const [amountEtb, setAmountEtb] = useState<number>(500);
  const [showcaseName, setShowcaseName] = useState<string>("");
  const [showInShowcase, setShowInShowcase] = useState<boolean>(true);
  const [savingPledge, setSavingPledge] = useState(false);
  const [pledgeFeedback, setPledgeFeedback] = useState("");

  // Transfer receipt state
  const [receiptAmount, setReceiptAmount] = useState<string>("");
  const [receiptMethod, setReceiptMethod] = useState<PaymentMethodValue>("CBE");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptNote, setReceiptNote] = useState("");
  const [submittingReceipt, setSubmittingReceipt] = useState(false);
  const [receiptFeedback, setReceiptFeedback] = useState("");

  // Manage link recovery state
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [resendingLink, setResendingLink] = useState(false);
  const [resendFeedback, setResendFeedback] = useState("");
  const [resendOk, setResendOk] = useState(false);

  const loadManageData = useCallback(async () => {
    if (!token) {
      setError("Missing partnership management token.");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(
        `/api/partnership/manage?token=${encodeURIComponent(token)}`,
        { cache: "no-store" }
      );
      const json = await response.json();
      if (!response.ok || !json.success) {
        setError(json.error || "Unable to find this partnership record.");
        setLoading(false);
        return;
      }

      setData(json as ManagePayload);
      setFrequency(json.partner.frequency);
      setAmountEtb(json.partner.amountEtb);
      setShowcaseName(json.partner.showcaseName || "");
      setShowInShowcase(Boolean(json.partner.showInShowcase));
      setReceiptAmount(String(json.partner.amountEtb));
      setError("");
    } catch {
      setError("Network error loading your partnership.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    let active = true;
    async function init() {
      if (!token) {
        if (active) {
          setError("Missing partnership management token.");
          setLoading(false);
        }
        return;
      }
      try {
        const response = await fetch(
          `/api/partnership/manage?token=${encodeURIComponent(token)}`,
          { cache: "no-store" }
        );
        const json = await response.json();
        if (!active) return;
        if (!response.ok || !json.success) {
          setError(json.error || "Unable to find this partnership record.");
          setLoading(false);
          return;
        }
        setData(json as ManagePayload);
        setFrequency(json.partner.frequency);
        setAmountEtb(json.partner.amountEtb);
        setShowcaseName(json.partner.showcaseName || "");
        setShowInShowcase(Boolean(json.partner.showInShowcase));
        setReceiptAmount(String(json.partner.amountEtb));
        setError("");
      } catch {
        if (active) setError("Network error loading your partnership.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [token]);

  async function handleSavePledge(e: React.FormEvent) {
    e.preventDefault();
    setSavingPledge(true);
    setPledgeFeedback("");

    try {
      const response = await fetch("/api/partnership/manage", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          frequency,
          amountEtb,
          showcaseName,
          showInShowcase,
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        setPledgeFeedback(json.error || "Unable to update preferences.");
        return;
      }
      setPledgeFeedback("Pledge preferences saved successfully.");
      await loadManageData();
    } catch {
      setPledgeFeedback("Network error while saving preferences.");
    } finally {
      setSavingPledge(false);
    }
  }

  async function handleSubmitReceipt(e: React.FormEvent) {
    e.preventDefault();
    if (!receiptFile) {
      setReceiptFeedback("Please upload a screenshot or PDF of your transaction.");
      return;
    }

    setSubmittingReceipt(true);
    setReceiptFeedback("");

    try {
      const formData = new FormData();
      formData.append("action", "submit_receipt");
      formData.append("token", token);
      formData.append("amountEtb", String(Number(receiptAmount)));
      formData.append("method", receiptMethod);
      formData.append("note", receiptNote);
      formData.append("receipt", receiptFile);

      const response = await fetch("/api/partnership/manage", {
        method: "PATCH",
        body: formData,
      });
      const json = await response.json();
      if (!response.ok) {
        setReceiptFeedback(json.error || "Unable to submit transfer.");
        return;
      }

      setReceiptFeedback(
        json.message || "Transfer receipt uploaded for verification."
      );
      setReceiptFile(null);
      setReceiptNote("");
      await loadManageData();
    } catch {
      setReceiptFeedback("Network error while submitting transfer.");
    } finally {
      setSubmittingReceipt(false);
    }
  }

  async function handleResendLink(e: React.FormEvent) {
    e.preventDefault();
    if (!recoveryEmail.trim()) return;

    setResendingLink(true);
    setResendFeedback("");
    setResendOk(false);

    try {
      const response = await fetch("/api/partnership/resend-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: recoveryEmail.trim() }),
      });
      const json = await response.json();
      if (!response.ok) {
        setResendFeedback(
          json.error || "Unable to send manage link. Please try again."
        );
        return;
      }

      setResendOk(true);
      setResendFeedback(
        json.message ||
          "Your personal manage link has been sent to your email."
      );
      setRecoveryEmail("");
    } catch {
      setResendFeedback("Network error while sending link. Please try again.");
    } finally {
      setResendingLink(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-brand-navy px-6 py-36 text-white">
        <div className="mx-auto max-w-4xl rounded-3xl border border-white/10 bg-white/5 p-8">
          <LoadingSpinner label="Loading your partnership details..." />
        </div>
      </div>
    );
  }

  if (error || !data) {
    const hasToken = Boolean(token);
    return (
      <div className="min-h-screen bg-brand-navy px-6 py-36 text-white">
        <div
          className={`mx-auto max-w-xl rounded-3xl border p-8 ${
            hasToken
              ? "border-rose-500/30 bg-rose-500/10"
              : "border-white/15 bg-white/5"
          }`}
        >
          <h1 className="text-2xl font-bold">
            {hasToken ? "Partnership Link Not Found" : "Find Your Partnership Link"}
          </h1>
          <p className="mt-2 text-sm text-slate-200">
            {hasToken
              ? error
              : "Enter the email address you registered with to receive a fresh link to manage your partnership."}
          </p>

          <form onSubmit={handleResendLink} className="mt-6 space-y-3 rounded-2xl border border-white/10 bg-slate-950/60 p-5">
            <label
              htmlFor="recovery-email"
              className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-gold"
            >
              <Mail size={14} />
              Request a Fresh Manage Link
            </label>
            <p className="text-xs leading-5 text-slate-300">
              Enter your registered email address and we&apos;ll send your
              personal manage link (remember to also check Spam/Promotions if
              it doesn&apos;t appear in your main inbox).
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="recovery-email"
                type="email"
                required
                value={recoveryEmail}
                onChange={(e) => setRecoveryEmail(e.target.value)}
                placeholder="you@example.com"
                className="flex-1 rounded-xl border border-white/15 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-brand-gold focus:outline-none"
              />
              <button
                type="submit"
                disabled={resendingLink}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand-gold px-4 py-2.5 text-sm font-bold text-brand-navy transition hover:bg-amber-300 disabled:opacity-60"
              >
                {resendingLink && <Loader2 size={15} className="animate-spin" />}
                {resendingLink ? "Sending..." : "Send Link"}
              </button>
            </div>
            {resendFeedback && (
              <p
                className={`text-xs ${
                  resendOk ? "text-emerald-300" : "text-rose-200"
                }`}
              >
                {resendFeedback}
              </p>
            )}
          </form>

          <Link
            href="/partnership"
            className="mt-6 inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
          >
            <ArrowLeft size={16} />
            Back to Partnership
          </Link>
        </div>
      </div>
    );
  }

  const { partner, bankConfig } = data;
  const presets = FREQUENCY_META[frequency].presets;

  return (
    <div className="min-h-screen bg-brand-navy px-6 pb-20 pt-32 text-white">
      <div className="mx-auto max-w-5xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/partnership"
              className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-brand-gold hover:underline"
            >
              <ArrowLeft size={14} />
              Back to FOCUS ASTU Partnership
            </Link>
            <h1 className="mt-3 text-3xl font-black sm:text-4xl">
              Welcome back, {partner.fullName}
            </h1>
            <p className="mt-1 text-sm text-slate-300">{partner.email}</p>
          </div>
          <ParticipationBadge
            level={partner.participation.level}
            label={partner.participation.label}
          />
        </div>

        {/* Summary Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <p className="text-xs uppercase tracking-widest text-slate-400">
              Current Pledge
            </p>
            <p className="mt-2 text-2xl font-black text-brand-gold">
              {formatEtb(partner.amountEtb)}
            </p>
            <p className="mt-1 text-xs text-slate-300">
              {FREQUENCY_META[partner.frequency].label}
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
            <div className="flex items-center gap-2 text-slate-400">
              <CalendarClock size={15} />
              <p className="text-xs uppercase tracking-widest">Next Cycle Date</p>
            </div>
            <p className="mt-2 text-2xl font-bold text-white">
              {new Date(partner.nextDueDate).toLocaleDateString()}
            </p>
            <p className="mt-1 text-xs text-slate-300">
              {partner.verifiedContributionsCount} verified contribution(s)
            </p>
          </div>

          <div className="rounded-2xl border border-brand-gold/30 bg-brand-gold/10 p-5">
            <div className="flex items-center gap-2 text-brand-gold">
              <Landmark size={15} />
              <p className="text-xs font-bold uppercase tracking-widest">
                CBE Account
              </p>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <p className="font-mono text-xl font-black text-white">
                {bankConfig.accountNumber}
              </p>
              <CopyAccountButton accountNumber={bankConfig.accountNumber} />
            </div>
            <p className="mt-1 text-xs text-slate-200">
              {bankConfig.accountHolder}
            </p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Submit Transfer Reference */}
          <form
            onSubmit={handleSubmitReceipt}
            className="rounded-3xl border border-white/10 bg-slate-900/80 p-6 space-y-4"
          >
            <div className="flex items-center gap-2 text-brand-gold">
              <Receipt size={18} />
              <h2 className="text-xl font-bold text-white">
                Record a Manual Transfer
              </h2>
            </div>
            <p className="flex flex-wrap items-center gap-1.5 text-xs text-slate-300">
              <span>Already transferred to CBE</span>
              <CopyAccountButton
                accountNumber={bankConfig.accountNumber}
                variant="inline"
              />
              <span>
                ? Upload a screenshot or PDF of your transaction so leadership
                can verify and update your participation badge.
              </span>
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Amount (ETB)
                </label>
                <input
                  type="number"
                  min={50}
                  required
                  value={receiptAmount}
                  onChange={(e) => setReceiptAmount(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2.5 text-sm text-white outline-none focus:border-brand-gold"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-300">
                  Method
                </label>
                <select
                  value={receiptMethod}
                  onChange={(e) =>
                    setReceiptMethod(e.target.value as PaymentMethodValue)
                  }
                  className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2.5 text-sm text-white outline-none focus:border-brand-gold"
                >
                  <option value="CBE">CBE Transfer</option>
                  <option value="CASH">Cash / In-Person</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
            </div>

            <ReceiptUploadField
              label="Transaction Screenshot / Receipt"
              required
              file={receiptFile}
              onFileChange={setReceiptFile}
              onError={setReceiptFeedback}
              theme="dark"
            />

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-300">
                Optional Note
              </label>
              <input
                type="text"
                value={receiptNote}
                onChange={(e) => setReceiptNote(e.target.value)}
                placeholder="Optional note for finance team"
                className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2.5 text-sm text-white outline-none focus:border-brand-gold"
              />
            </div>

            {receiptFeedback && (
              <p className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                <CheckCircle2 size={14} />
                {receiptFeedback}
              </p>
            )}

            <button
              type="submit"
              disabled={submittingReceipt}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-gold px-4 py-3 text-sm font-bold text-brand-navy transition hover:bg-white disabled:opacity-60"
            >
              {submittingReceipt && <Loader2 size={16} className="animate-spin" />}
              {submittingReceipt ? "Uploading..." : "Upload Transaction Receipt"}
            </button>
          </form>

          {/* Update Pledge Preferences */}
          <form
            onSubmit={handleSavePledge}
            className="rounded-3xl border border-white/10 bg-slate-900/80 p-6 space-y-4"
          >
            <div className="flex items-center gap-2 text-brand-gold">
              <Settings2 size={18} />
              <h2 className="text-xl font-bold text-white">
                Manage Commitment
              </h2>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Frequency
              </label>
              <div className="grid grid-cols-2 gap-2">
                {CONTRIBUTION_FREQUENCIES.map((freqKey) => (
                  <button
                    key={freqKey}
                    type="button"
                    onClick={() => setFrequency(freqKey)}
                    className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      frequency === freqKey
                        ? "border-brand-gold bg-brand-gold text-brand-navy"
                        : "border-white/10 bg-slate-950/50 text-slate-300"
                    }`}
                  >
                    {FREQUENCY_META[freqKey].label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Contribution Amount (ETB)
              </label>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {presets.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setAmountEtb(preset)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                      amountEtb === preset
                        ? "border-brand-gold bg-brand-gold text-brand-navy"
                        : "border-white/10 bg-slate-950/50 text-slate-300"
                    }`}
                  >
                    {preset.toLocaleString()}
                  </button>
                ))}
              </div>
              <input
                type="number"
                min={50}
                required
                value={amountEtb}
                onChange={(e) => setAmountEtb(Number(e.target.value))}
                className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2.5 text-sm text-white outline-none focus:border-brand-gold"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Name on Partner Board (Optional)
              </label>
              <input
                type="text"
                maxLength={80}
                value={showcaseName}
                onChange={(e) => setShowcaseName(e.target.value)}
                placeholder="Leave blank to use your full name"
                className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2.5 text-sm text-white outline-none focus:border-brand-gold"
              />
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-white/10 bg-slate-950/50 p-3 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={showInShowcase}
                onChange={(e) => setShowInShowcase(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-white/20 bg-slate-900 text-brand-gold focus:ring-brand-gold"
              />
              <span>
                Show my name on the public Partner Participation Board (amounts
                are always private)
              </span>
            </label>

            {pledgeFeedback && (
              <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                {pledgeFeedback}
              </p>
            )}

            <button
              type="submit"
              disabled={savingPledge}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-brand-gold/50 bg-white/10 px-4 py-3 text-sm font-bold text-white transition hover:bg-brand-gold hover:text-brand-navy disabled:opacity-60"
            >
              {savingPledge && <Loader2 size={16} className="animate-spin" />}
              {savingPledge ? "Saving..." : "Save Partnership Settings"}
            </button>
          </form>
        </div>

        {/* Contribution History */}
        <div className="rounded-3xl border border-white/10 bg-slate-900/80 p-6">
          <h2 className="mb-4 text-lg font-bold text-white">
            Your Contribution History
          </h2>
          {partner.contributions.length === 0 ? (
            <p className="flex flex-wrap items-center gap-1.5 text-sm text-slate-400">
              <span>No contributions logged yet. Once you transfer to CBE</span>
              <CopyAccountButton
                accountNumber={bankConfig.accountNumber}
                variant="inline"
              />
              <span>, upload your transaction screenshot above.</span>
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-white/10 text-left text-sm">
                <thead className="text-xs uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-2 pr-4">Date</th>
                    <th className="py-2 pr-4">Amount</th>
                    <th className="py-2 pr-4">Method</th>
                    <th className="py-2 pr-4">Receipt</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {partner.contributions.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 pr-4">
                        {new Date(item.paidAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 pr-4 font-semibold">
                        {formatEtb(item.amountEtb)}
                      </td>
                      <td className="py-3 pr-4">{item.method}</td>
                      <td className="py-3 pr-4 text-slate-300">
                        {item.receipt ? (
                          <a
                            href={`/api/partnership/receipt?id=${encodeURIComponent(item.id)}&token=${encodeURIComponent(token)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs font-semibold text-brand-gold hover:border-brand-gold"
                          >
                            <Eye size={12} /> View Receipt
                          </a>
                        ) : (
                          item.referenceNumber || "—"
                        )}
                      </td>
                      <td className="py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
