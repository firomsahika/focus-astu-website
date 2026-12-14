"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Eye,
  EyeOff,
  Handshake,
  Link2,
  Loader2,
  PlusCircle,
  QrCode,
  Search,
  Trash2,
} from "lucide-react";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import {
  AFFILIATION_LABELS,
  FREQUENCY_META,
  formatEtb,
  type ContributionFrequencyValue,
  type PartnerAffiliationValue,
  type PartnerStatusValue,
  type ParticipationLevel,
} from "@/lib/partnership";
import { ParticipationBadge } from "@/components/Partnership/ParticipationBadge";
import { PartnershipQrCard } from "@/components/Partnership/PartnershipQrCard";

type AdminPartner = {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  tgUsername: string | null;
  affiliation: PartnerAffiliationValue;
  graduationBatch: string | null;
  location: string | null;
  frequency: ContributionFrequencyValue;
  amountEtb: number;
  status: PartnerStatusValue;
  showInShowcase: boolean;
  nextDueDate: string;
  verifiedContributionsCount: number;
  manageToken: string;
  participation: {
    level: ParticipationLevel;
    label: string;
    description: string;
  };
};

export default function AdminPartnersPage() {
  const router = useRouter();
  const [partners, setPartners] = useState<AdminPartner[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [levelFilter, setLevelFilter] = useState<"all" | ParticipationLevel>("all");
  const [statusMessage, setStatusMessage] = useState("");
  const [showQrPanel, setShowQrPanel] = useState(false);
  const [busyPartnerId, setBusyPartnerId] = useState<string | null>(null);
  const [copiedPartnerId, setCopiedPartnerId] = useState<string | null>(null);

  // Quick contribution modal state
  const [logPartner, setLogPartner] = useState<AdminPartner | null>(null);
  const [logAmount, setLogAmount] = useState("");
  const [logReference, setLogReference] = useState("");
  const [logNote, setLogNote] = useState("");
  const [submittingLog, setSubmittingLog] = useState(false);

  const loadPartners = useCallback(async () => {
    const response = await fetch("/api/admin/partners", {
      credentials: "same-origin",
      cache: "no-store",
    });

    if (response.status === 401) {
      router.push("/admin/login");
      return;
    }

    const data = await response.json();
    if (data.success) {
      setPartners(data.partners || []);
    }
    setLoading(false);
  }, [router]);

  useEffect(() => {
    let active = true;
    async function init() {
      const response = await fetch("/api/admin/partners", {
        credentials: "same-origin",
        cache: "no-store",
      });
      if (!active) return;
      if (response.status === 401) {
        router.push("/admin/login");
        return;
      }
      const data = await response.json();
      if (active && data.success) {
        setPartners(data.partners || []);
      }
      if (active) setLoading(false);
    }
    void init();
    return () => {
      active = false;
    };
  }, [router]);

  async function updatePartner(
    id: string,
    patch: Partial<{
      status: PartnerStatusValue;
      showInShowcase: boolean;
    }>
  ) {
    setBusyPartnerId(id);
    try {
      const response = await fetch("/api/admin/partners", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...patch }),
      });

      if (response.ok) {
        setStatusMessage("Partner updated.");
        await loadPartners();
      }
    } finally {
      setBusyPartnerId(null);
    }
  }

  async function copyManageLink(partner: AdminPartner) {
    const url = `${window.location.origin}/partnership/manage?token=${encodeURIComponent(partner.manageToken)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedPartnerId(partner.id);
      setStatusMessage(`Copied manage link for ${partner.fullName}.`);
      setTimeout(() => {
        setCopiedPartnerId((curr) => (curr === partner.id ? null : curr));
      }, 2500);
    } catch {
      setStatusMessage("Unable to copy manage link.");
    }
  }

  async function deletePartner(id: string) {
    if (!window.confirm("Delete this partner and all their records?")) return;

    setBusyPartnerId(id);
    try {
      const response = await fetch("/api/admin/partners", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });

      if (response.ok) {
        setStatusMessage("Partner deleted.");
        await loadPartners();
      }
    } finally {
      setBusyPartnerId(null);
    }
  }

  async function handleQuickLogContribution(e: React.FormEvent) {
    e.preventDefault();
    if (!logPartner) return;
    setSubmittingLog(true);

    const response = await fetch("/api/admin/contributions", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        partnerId: logPartner.id,
        amountEtb: Number(logAmount),
        method: "CBE",
        referenceNumber: logReference,
        note: logNote,
      }),
    });

    setSubmittingLog(false);
    if (response.ok) {
      setStatusMessage(`Verified contribution logged for ${logPartner.fullName}.`);
      setLogPartner(null);
      setLogReference("");
      setLogNote("");
      await loadPartners();
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return partners.filter((p) => {
      const matchesLevel =
        levelFilter === "all" || p.participation.level === levelFilter;
      const matchesQuery =
        !q ||
        p.fullName.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.phoneNumber.includes(q);
      return matchesLevel && matchesQuery;
    });
  }, [partners, search, levelFilter]);

  if (loading) {
    return <LoadingSpinner label="Loading partner directory..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-brand-gold">
            Partnership
          </p>
          <h1 className="mt-2 flex items-center gap-3 text-3xl font-bold text-white">
            <Handshake className="text-brand-gold" size={28} />
            Partner Directory
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowQrPanel((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-xs font-bold transition ${
              showQrPanel
                ? "border-brand-gold bg-brand-gold text-brand-navy"
                : "border-brand-gold/50 bg-brand-gold/10 text-brand-gold hover:bg-brand-gold hover:text-brand-navy"
            }`}
          >
            <QrCode size={14} />
            {showQrPanel ? "Hide QR Code" : "Program QR Code"}
          </button>
          {(["all", "green", "yellow", "red"] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setLevelFilter(level)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider transition ${
                levelFilter === level
                  ? "border-brand-gold bg-brand-gold text-brand-navy"
                  : "border-white/10 bg-white/5 text-slate-300"
              }`}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      {showQrPanel && (
        <div className="rounded-3xl border border-brand-gold/30 bg-slate-950/60 p-6">
          <div className="mb-5">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-gold">
              Event &amp; Program Registration QR
            </p>
            <h2 className="mt-1 text-xl font-bold text-white">
              Share or Print Partnership QR Poster
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Attendees scan this QR code to jump directly to the partnership
              registration form.
            </p>
          </div>
          <PartnershipQrCard editable />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, email, or phone..."
            className="w-full rounded-xl border border-white/10 bg-slate-950/50 py-2.5 pl-10 pr-4 text-sm text-white outline-none focus:border-brand-gold"
          />
        </div>
        {statusMessage && (
          <p className="text-xs font-semibold text-emerald-300">
            {statusMessage}
          </p>
        )}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/40">
        <table className="min-w-[900px] divide-y divide-white/10 text-left text-sm">
          <thead className="bg-slate-950/60 text-xs uppercase tracking-wider text-slate-300">
            <tr>
              <th className="px-4 py-3">Partner</th>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">Pledge</th>
              <th className="px-4 py-3">Participation</th>
              <th className="px-4 py-3">Next Due</th>
              <th className="px-4 py-3">Board</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10 text-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                  No partners found.
                </td>
              </tr>
            ) : (
              filtered.map((partner) => (
                <tr key={partner.id} className="hover:bg-white/5">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-white">
                      {partner.fullName}
                    </p>
                    <p className="text-xs text-slate-400">
                      {AFFILIATION_LABELS[partner.affiliation]}
                      {partner.graduationBatch
                        ? ` · ${partner.graduationBatch}`
                        : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p>{partner.email}</p>
                    <p className="text-slate-400">
                      {partner.phoneNumber}
                      {partner.tgUsername ? ` · ${partner.tgUsername}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-brand-gold">
                      {formatEtb(partner.amountEtb)}
                    </p>
                    <p className="text-xs text-slate-400">
                      {FREQUENCY_META[partner.frequency].label}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <ParticipationBadge
                      level={partner.participation.level}
                      label={partner.participation.label}
                    />
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {new Date(partner.nextDueDate).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={busyPartnerId === partner.id}
                      onClick={() =>
                        void updatePartner(partner.id, {
                          showInShowcase: !partner.showInShowcase,
                        })
                      }
                      title="Toggle public showcase visibility"
                      className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-200 hover:border-brand-gold disabled:opacity-50"
                    >
                      {busyPartnerId === partner.id ? (
                        <Loader2 size={13} className="animate-spin text-brand-gold" />
                      ) : partner.showInShowcase ? (
                        <>
                          <Eye size={13} className="text-emerald-400" /> Visible
                        </>
                      ) : (
                        <>
                          <EyeOff size={13} className="text-slate-400" /> Hidden
                        </>
                      )}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void copyManageLink(partner)}
                        title="Copy partner's personal manage link"
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-brand-gold hover:text-brand-gold"
                      >
                        {copiedPartnerId === partner.id ? (
                          <>
                            <Check size={13} className="text-emerald-400" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Link2 size={13} />
                            Copy Link
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setLogPartner(partner);
                          setLogAmount(String(partner.amountEtb));
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500 hover:text-white"
                      >
                        <PlusCircle size={13} />
                        Log Gift
                      </button>

                      <select
                        value={partner.status}
                        disabled={busyPartnerId === partner.id}
                        onChange={(e) =>
                          void updatePartner(partner.id, {
                            status: e.target.value as PartnerStatusValue,
                          })
                        }
                        className="rounded-lg border border-white/10 bg-slate-900 px-2 py-1.5 text-xs text-white disabled:opacity-50"
                      >
                        <option value="ACTIVE">Active</option>
                        <option value="PAUSED">Paused</option>
                        <option value="INACTIVE">Inactive</option>
                      </select>

                      <button
                        type="button"
                        disabled={busyPartnerId === partner.id}
                        onClick={() => void deletePartner(partner.id)}
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-200 hover:bg-rose-500 hover:text-white disabled:opacity-50"
                        aria-label="Delete partner"
                      >
                        {busyPartnerId === partner.id ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Trash2 size={14} />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Quick Log Contribution Modal */}
      {logPartner && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleQuickLogContribution}
            className="w-full max-w-md space-y-4 rounded-3xl border border-white/15 bg-slate-900 p-6 shadow-2xl"
          >
            <h2 className="text-xl font-bold text-white">
              Log Verified Contribution
            </h2>
            <p className="text-xs text-slate-300">
              Partner: <strong>{logPartner.fullName}</strong>
            </p>
            <div>
              <label className="mb-1 block text-xs text-slate-300">
                Amount (ETB)
              </label>
              <input
                type="number"
                min={1}
                required
                value={logAmount}
                onChange={(e) => setLogAmount(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">
                CBE Reference (Optional)
              </label>
              <input
                type="text"
                value={logReference}
                onChange={(e) => setLogReference(e.target.value)}
                placeholder="e.g. FT24..."
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2.5 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">
                Note (Optional)
              </label>
              <input
                type="text"
                value={logNote}
                onChange={(e) => setLogNote(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-slate-950 px-3 py-2.5 text-sm text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLogPartner(null)}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingLog}
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand-gold px-4 py-2 text-xs font-bold text-brand-navy disabled:opacity-60"
              >
                {submittingLog && <Loader2 size={14} className="animate-spin" />}
                {submittingLog ? "Saving..." : "Verify & Save"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
