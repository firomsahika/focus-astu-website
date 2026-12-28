"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Flame,
  HeartHandshake,
  Home,
  Landmark,
  Loader2,
  Mail,
  Megaphone,
  Phone,
  QrCode,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import {
  AFFILIATION_LABELS,
  CONTRIBUTION_FREQUENCIES,
  DEFAULT_PARTNERSHIP_CONFIG,
  FREQUENCY_META,
  MINISTRY_PURPOSES,
  UPDATE_CATEGORY_LABELS,
  type ContributionFrequencyValue,
  type PartnerAffiliationValue,
  type ParticipationLevel,
  type UpdateCategoryValue,
} from "@/lib/partnership";
import { ParticipationBadge } from "@/components/Partnership/ParticipationBadge";
import { PartnershipQrCard } from "@/components/Partnership/PartnershipQrCard";
import { ReceiptUploadField } from "@/components/Partnership/ReceiptUploadField";
import { CopyAccountButton } from "@/components/Partnership/CopyAccountButton";
import { LoadingSpinner } from "@/components/LoadingSpinner";

type OverviewResponse = {
  success: boolean;
  config: {
    targetPartnersCount: number;
    bankName: string;
    accountNumber: string;
    accountHolder: string;
    contactPhones: string;
  };
  stats: {
    totalActivePartners: number;
    greenCount: number;
    yellowCount: number;
    redCount: number;
    targetPartnersCount: number;
  };
  leaderboard: Array<{
    id: string;
    fullName: string;
    affiliation: PartnerAffiliationValue;
    graduationBatch: string | null;
    frequency: ContributionFrequencyValue;
    verifiedContributionsCount: number;
    participation: {
      level: ParticipationLevel;
      label: string;
      description: string;
    };
  }>;
  updates: Array<{
    id: string;
    title: string;
    category: UpdateCategoryValue;
    summary: string;
    content: string;
    publishedAt: string;
  }>;
};

type RegistrationResult = {
  message: string;
  managePath: string;
  partner: {
    fullName: string;
    frequency: ContributionFrequencyValue;
    amountEtb: number;
  };
  bankConfig: {
    bankName: string;
    accountNumber: string;
    accountHolder: string;
    contactPhones: string;
  };
  emailQueued?: boolean;
  emailSent?: boolean;
};

const PURPOSE_ICONS = [Flame, Home, Sparkles, Users, HeartHandshake];

export default function PartnershipHub() {
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);

  const [levelFilter, setLevelFilter] = useState<"all" | ParticipationLevel>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [showQrModal, setShowQrModal] = useState(false);

  // Registration form state
  const [frequency, setFrequency] =
    useState<ContributionFrequencyValue>("MONTHLY");
  const [selectedPreset, setSelectedPreset] = useState<number | "OTHER">(500);
  const [customAmount, setCustomAmount] = useState("");
  const [fullName, setFullName] = useState("");
  const [showcaseName, setShowcaseName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [tgUsername, setTgUsername] = useState("");
  const [affiliation, setAffiliation] =
    useState<PartnerAffiliationValue>("ALUMNI");
  const [graduationBatch, setGraduationBatch] = useState("");
  const [location, setLocation] = useState("");
  const [showInShowcase, setShowInShowcase] = useState(true);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [registrationResult, setRegistrationResult] =
    useState<RegistrationResult | null>(null);

  async function fetchOverview() {
    try {
      const response = await fetch("/api/partnership/overview", {
        cache: "no-store",
      });
      if (response.ok) {
        const data = (await response.json()) as OverviewResponse;
        if (data.success) {
          setOverview(data);
        }
      }
    } catch {
      // Keep graceful fallback UI if database is not yet initialized
    } finally {
      setLoadingOverview(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const response = await fetch("/api/partnership/overview", {
          cache: "no-store",
        });
        if (response.ok && active) {
          const data = (await response.json()) as OverviewResponse;
          if (data.success) {
            setOverview(data);
          }
        }
      } catch {
        // Keep graceful fallback UI if database is not yet initialized
      } finally {
        if (active) setLoadingOverview(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  const currentPresets = FREQUENCY_META[frequency].presets;
  const effectiveAmount =
    selectedPreset === "OTHER" ? Number(customAmount) : selectedPreset;

  const bankConfig = overview?.config ?? DEFAULT_PARTNERSHIP_CONFIG;

  function handleFrequencySelect(nextFreq: ContributionFrequencyValue) {
    setFrequency(nextFreq);
    const nextPresets = FREQUENCY_META[nextFreq].presets;
    if (selectedPreset !== "OTHER" && !nextPresets.includes(selectedPreset)) {
      setSelectedPreset(nextPresets[1] ?? nextPresets[0]);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setRegistrationResult(null);

    if (!Number.isFinite(effectiveAmount) || effectiveAmount < 50) {
      setFormError("Please select a tier or enter at least 50 ETB.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("fullName", fullName);
      formData.append("showcaseName", showcaseName);
      formData.append("email", email);
      formData.append("phoneNumber", phoneNumber);
      formData.append("tgUsername", tgUsername);
      formData.append("affiliation", affiliation);
      formData.append("graduationBatch", graduationBatch);
      formData.append("location", location);
      formData.append("frequency", frequency);
      formData.append("amountEtb", String(Math.round(effectiveAmount)));
      formData.append(
        "isCustomAmount",
        selectedPreset === "OTHER" ? "true" : "false"
      );
      formData.append("showInShowcase", showInShowcase ? "true" : "false");
      if (receiptFile) {
        formData.append("receipt", receiptFile);
      }

      const response = await fetch("/api/partnership/register", {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (!response.ok) {
        setFormError(data.error || "Unable to complete registration.");
        return;
      }

      setRegistrationResult(data as RegistrationResult);
      setFullName("");
      setShowcaseName("");
      setEmail("");
      setPhoneNumber("");
      setTgUsername("");
      setGraduationBatch("");
      setLocation("");
      setShowInShowcase(true);
      setReceiptFile(null);
      void fetchOverview();
    } catch {
      setFormError("Network error while registering. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const filteredLeaderboard = useMemo(() => {
    if (!overview?.leaderboard) return [];
    return overview.leaderboard.filter((partner) => {
      const matchesLevel =
        levelFilter === "all" || partner.participation.level === levelFilter;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        partner.fullName.toLowerCase().includes(q) ||
        (partner.graduationBatch || "").toLowerCase().includes(q);
      return matchesLevel && matchesSearch;
    });
  }, [overview, levelFilter, searchQuery]);

  const stats = overview?.stats ?? {
    totalActivePartners: 0,
    greenCount: 0,
    yellowCount: 0,
    redCount: 0,
    targetPartnersCount: bankConfig.targetPartnersCount,
  };

  const progressPct = Math.min(
    100,
    Math.round(
      (stats.totalActivePartners / Math.max(1, stats.targetPartnersCount)) * 100
    )
  );

  return (
    <div className="bg-brand-navy text-white">
      {/* HERO */}
      <section className="relative overflow-hidden px-6 pb-20 pt-36">
        <div className="pointer-events-none absolute -left-24 top-12 h-80 w-80 rounded-full bg-brand-gold/10 blur-3xl" />
        <div className="pointer-events-none absolute -right-24 bottom-0 h-96 w-96 rounded-full bg-brand-sage/15 blur-3xl" />

        <div className="relative mx-auto max-w-6xl">
          <div className="max-w-3xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand-gold/25 bg-brand-gold/10 px-4 py-2">
              <HeartHandshake className="h-4 w-4 text-brand-gold" />
              <span className="text-xs font-bold uppercase tracking-[0.22em] text-brand-gold">
                FOCUS ASTU Partnership
              </span>
            </div>

            <h1 className="text-3xl font-black leading-[1.08] tracking-tight sm:text-4xl md:text-5xl">
              A Small Contribution,{" "}
              <span className="text-brand-gold">A Greater Impact!</span>
            </h1>

            <p className="mt-6 text-lg leading-8 text-slate-300">
              Together in Partnership. Together in Ministry. Together in Impact.
              Stand with FOCUS ASTU alumni and supporters to sustain campus
              evangelism, discipleship, fellowship house rental, and student
              ministry.
            </p>

            {/* Scripture Verse Banner at Top */}
            <div className="mt-8 rounded-2xl border border-brand-gold/25 bg-white/[0.04] p-5 backdrop-blur-md sm:p-6">
              <p className="font-serif text-base italic leading-relaxed text-slate-100 sm:text-lg">
                &ldquo;Namni adduma addaan garaa duuba yookiis giddiidhaan utuu
                hin ta&apos;in, akka garaa isaatti murtoo godhetti kennuutu
                isaaf ta&apos;a; Waaqayyo nama gammachuudhaan kennu in
                jaallata.&rdquo;
              </p>
              <div className="mt-3 flex items-center gap-3">
                <div className="h-[1px] w-8 bg-brand-gold/30" />
                <span className="text-xs font-bold uppercase tracking-[0.25em] text-brand-gold">
                  2 Qor. 9:7
                </span>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-4">
              <a
                href="#join-partnership"
                className="inline-flex items-center gap-2 rounded-full bg-brand-gold px-7 py-3.5 text-sm font-bold text-brand-navy transition hover:bg-white"
              >
                Become a Partner
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#participation-board"
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-7 py-3.5 text-sm font-semibold text-white transition hover:border-brand-gold/50"
              >
                View Partner Board
              </a>
              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                className="inline-flex items-center gap-2 rounded-full border border-brand-gold/50 bg-brand-gold/10 px-6 py-3.5 text-sm font-bold text-brand-gold transition hover:bg-brand-gold hover:text-brand-navy"
              >
                <QrCode className="h-4 w-4" />
                QR Code
              </button>
            </div>
          </div>

          {showQrModal && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
              onClick={() => setShowQrModal(false)}
            >
              <div
                className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-white/15 bg-slate-900 p-6 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => setShowQrModal(false)}
                  aria-label="Close QR modal"
                  className="absolute right-4 top-4 rounded-full border border-white/15 bg-white/5 p-2 text-slate-300 transition hover:text-white"
                >
                  <X size={18} />
                </button>
                <div className="mb-4 pr-8">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-gold">
                    Share at Your Program
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-white">
                    Partnership Registration QR Code
                  </h2>
                </div>
                <PartnershipQrCard />
              </div>
            </div>
          )}

          {/* PARTICIPATION SUMMARY STRIP (No ETB amounts shown) */}
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-md">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-slate-400">
                Active Partners
              </p>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-4xl font-black text-brand-gold">
                  {stats.totalActivePartners}
                </span>
                <span className="text-sm text-slate-400">
                  / {stats.targetPartnersCount} goal
                </span>
              </div>
              <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-brand-gold transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-3xl border border-emerald-500/25 bg-emerald-500/10 p-6">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">
                  Active &amp; Up to Date
                </p>
              </div>
              <p className="mt-3 text-4xl font-black text-white">
                {stats.greenCount}
              </p>
              <p className="mt-1 text-xs text-emerald-200/80">
                Consistent in current cycle
              </p>
            </div>

            <div className="rounded-3xl border border-amber-400/25 bg-amber-400/10 p-6">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-200">
                  Due Soon / Pending
                </p>
              </div>
              <p className="mt-3 text-4xl font-black text-white">
                {stats.yellowCount}
              </p>
              <p className="mt-1 text-xs text-amber-100/80">
                Upcoming cycle or verifying transfer
              </p>
            </div>

            <div className="rounded-3xl border border-rose-500/25 bg-rose-500/10 p-6">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-rose-200">
                  Needs Renewal
                </p>
              </div>
              <p className="mt-3 text-4xl font-black text-white">
                {stats.redCount}
              </p>
              <p className="mt-1 text-xs text-rose-100/80">
                Ready for next cycle contribution
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* PURPOSE OF PARTNERSHIP */}
      <section className="border-t border-white/10 bg-slate-950/50 px-6 py-20">
        <div className="mx-auto max-w-6xl">
          <div className="mb-12 max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-brand-gold">
              Purpose of the Partnership
            </p>
            <h2 className="mt-3 text-3xl font-bold sm:text-4xl">
              Investing Together in Campus Ministry
            </h2>
            <p className="mt-3 text-slate-300">
              You don&apos;t need to give more than you can afford—just be
              willing to participate faithfully.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {MINISTRY_PURPOSES.map((purpose, idx) => {
              const Icon = PURPOSE_ICONS[idx % PURPOSE_ICONS.length];
              return (
                <div
                  key={purpose.title}
                  className="rounded-3xl border border-white/10 bg-white/5 p-6 transition hover:border-brand-gold/35"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-gold/15 text-brand-gold">
                    <Icon size={20} />
                  </div>
                  <h3 className="text-lg font-bold text-white">
                    {purpose.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-slate-300">
                    {purpose.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* REGISTRATION & CONTRIBUTION OPTIONS */}
      <section id="join-partnership" className="px-6 py-20">
        <div className="mx-auto max-w-6xl">
          <div className="grid overflow-hidden rounded-[2rem] bg-white text-brand-navy shadow-2xl lg:grid-cols-[0.9fr_1.25fr]">
            {/* Left Info & Bank Account Panel */}
            <div className="flex flex-col justify-between bg-slate-950 p-8 text-white sm:p-10">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-brand-gold">
                  How Partnership Works
                </p>
                <h2 className="mt-3 text-3xl font-black">
                  Simple, Transparent &amp; Consistent
                </h2>
                <p className="mt-4 text-sm leading-6 text-slate-300">
                  Choose a frequency and amount that fits your capacity. We
                  send friendly email reminders based on your schedule and
                  never display individual contribution amounts publicly.
                </p>

                <div className="mt-8 rounded-2xl border border-brand-gold/30 bg-brand-gold/10 p-5">
                  <div className="flex items-center gap-2 text-brand-gold">
                    <Landmark size={18} />
                    <p className="text-xs font-bold uppercase tracking-[0.2em]">
                      Official Account (CBE Only)
                    </p>
                  </div>
                  <p className="mt-3 text-sm font-semibold text-white">
                    {bankConfig.bankName}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-slate-950/70 px-4 py-3">
                    <div>
                      <p className="text-xs text-slate-400">Account Number</p>
                      <p className="font-mono text-lg font-bold tracking-wider text-brand-gold">
                        {bankConfig.accountNumber}
                      </p>
                    </div>
                    <CopyAccountButton accountNumber={bankConfig.accountNumber} />
                  </div>
                  <p className="mt-3 text-sm text-slate-200">
                    Account Name:{" "}
                    <span className="font-semibold text-white">
                      {bankConfig.accountHolder}
                    </span>
                  </p>
                  <p className="mt-2 flex items-center gap-2 text-xs text-slate-300">
                    <Phone size={13} className="text-brand-gold" />
                    {bankConfig.contactPhones}
                  </p>
                </div>
              </div>

              <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-slate-300">
                <p className="font-semibold text-white">
                  Already a registered partner?
                </p>
                <p className="mt-1 text-xs leading-5 text-slate-400">
                  Use the personal link sent to your welcome or reminder email
                  to upload a receipt or adjust your pledge.
                </p>
                <Link
                  href="/partnership/manage"
                  className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-bold text-brand-gold hover:underline"
                >
                  Lost your link? Request a fresh manage link
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>

            {/* Right Form */}
            <div className="bg-slate-50 p-7 sm:p-10">
              <p className="text-xs font-bold uppercase tracking-[0.22em] text-brand-sage">
                Join the Partnership
              </p>
              <h3 className="mt-2 text-2xl font-black text-brand-navy sm:text-3xl">
                Choose Your Commitment
              </h3>

              {registrationResult ? (
                <div className="mt-6 space-y-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-950">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                    <div>
                      <h4 className="text-lg font-bold">
                        Thank you, {registrationResult.partner.fullName}!
                      </h4>
                      <p className="mt-1 text-sm text-emerald-800">
                        {registrationResult.message}{" "}
                        {registrationResult.emailQueued || registrationResult.emailSent
                          ? "A confirmation email with your personal manage link is on the way, and you can also open or bookmark your manage page below."
                          : "Save your personal manage link below to submit transfers or update your pledge anytime."}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-white p-4 text-sm">
                    <p className="font-semibold text-brand-navy">
                      Next Step: Complete Transfer via CBE
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-slate-600">
                      <span>Account:</span>
                      <CopyAccountButton
                        accountNumber={registrationResult.bankConfig.accountNumber}
                        variant="inline"
                        theme="light"
                      />
                      <span>({registrationResult.bankConfig.accountHolder})</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <Link
                      href={registrationResult.managePath}
                      className="inline-flex items-center gap-2 rounded-xl bg-brand-navy px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800"
                    >
                      Open My Partnership Page
                      <ArrowRight size={16} />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setRegistrationResult(null)}
                      className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Register Another Partner
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-6">
                  {/* Frequency Tabs */}
                  <div>
                    <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
                      1. Select Frequency
                    </label>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {CONTRIBUTION_FREQUENCIES.map((freqKey) => {
                        const active = frequency === freqKey;
                        return (
                          <button
                            key={freqKey}
                            type="button"
                            onClick={() => handleFrequencySelect(freqKey)}
                            className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                              active
                                ? "border-brand-navy bg-brand-navy text-brand-gold shadow-sm"
                                : "border-slate-200 bg-white text-slate-700 hover:border-brand-navy/40"
                            }`}
                          >
                            {FREQUENCY_META[freqKey].label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* ETB Amount Presets */}
                  <div>
                    <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
                      2. Select Contribution Amount (ETB)
                    </label>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {currentPresets.map((preset) => {
                        const active = selectedPreset === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setSelectedPreset(preset)}
                            className={`rounded-xl border px-3 py-2.5 text-sm font-bold transition ${
                              active
                                ? "border-brand-gold bg-brand-gold text-brand-navy shadow-sm"
                                : "border-slate-200 bg-white text-brand-navy hover:border-brand-gold"
                            }`}
                          >
                            {preset.toLocaleString()} ETB
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setSelectedPreset("OTHER")}
                        className={`rounded-xl border px-3 py-2.5 text-sm font-bold transition ${
                          selectedPreset === "OTHER"
                            ? "border-brand-gold bg-brand-gold text-brand-navy shadow-sm"
                            : "border-slate-200 bg-white text-slate-700 hover:border-brand-gold"
                        }`}
                      >
                        Other
                      </button>
                    </div>

                    {selectedPreset === "OTHER" && (
                      <div className="mt-3">
                        <input
                          type="number"
                          min={50}
                          step={1}
                          value={customAmount}
                          onChange={(e) => setCustomAmount(e.target.value)}
                          placeholder="Enter your preferred ETB amount (min 50)"
                          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-brand-navy outline-none focus:border-brand-gold focus:ring-4 focus:ring-brand-gold/20"
                          required
                        />
                      </div>
                    )}
                  </div>

                  {/* Partner Details */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-sm font-semibold text-brand-navy">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Enter your full name"
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-brand-navy outline-none focus:border-brand-gold"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1.5 block text-sm font-semibold text-brand-navy">
                        Name on Partner Participation Board{" "}
                        <span className="text-xs font-normal text-slate-400">
                          (Optional)
                        </span>
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={showcaseName}
                        onChange={(e) => setShowcaseName(e.target.value)}
                        placeholder="Leave blank to use your full name, or enter a display name (e.g. Abebe B. / Family)"
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-brand-navy outline-none focus:border-brand-gold"
                      />
                      <p className="mt-1 text-[11px] text-slate-500">
                        This is the name displayed publicly on the Partner
                        Participation Board.
                      </p>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-sm font-semibold text-brand-navy">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-4 text-sm text-brand-navy outline-none focus:border-brand-gold"
                        />
                      </div>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Used for automated reminders &amp; your manage link.
                      </p>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-sm font-semibold text-brand-navy">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        required
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="+251 9..."
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-brand-navy outline-none focus:border-brand-gold"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-sm font-semibold text-brand-navy">
                        Affiliation
                      </label>
                      <select
                        value={affiliation}
                        onChange={(e) =>
                          setAffiliation(
                            e.target.value as PartnerAffiliationValue
                          )
                        }
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-brand-navy outline-none focus:border-brand-gold"
                      >
                        <option value="ALUMNI">FOCUS ASTU Alumni</option>
                        <option value="SUPPORTER">Friend &amp; Supporter</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-sm font-semibold text-brand-navy">
                        Graduation Batch / Year (Optional)
                      </label>
                      <input
                        type="text"
                        value={graduationBatch}
                        onChange={(e) => setGraduationBatch(e.target.value)}
                        placeholder="e.g. 2016 E.C."
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-brand-navy outline-none focus:border-brand-gold"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-sm font-semibold text-brand-navy">
                        Telegram Username (Optional)
                      </label>
                      <input
                        type="text"
                        value={tgUsername}
                        onChange={(e) => setTgUsername(e.target.value)}
                        placeholder="@username"
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-brand-navy outline-none focus:border-brand-gold"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-sm font-semibold text-brand-navy">
                        City / Location (Optional)
                      </label>
                      <input
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="e.g. Addis Ababa / Adama"
                        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-brand-navy outline-none focus:border-brand-gold"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <ReceiptUploadField
                        label="Transaction Screenshot / Receipt (if already paid)"
                        file={receiptFile}
                        onFileChange={setReceiptFile}
                        onError={setFormError}
                        theme="light"
                      />
                    </div>
                  </div>

                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs leading-5 text-slate-600">
                    <input
                      type="checkbox"
                      checked={showInShowcase}
                      onChange={(e) => setShowInShowcase(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-brand-navy focus:ring-brand-gold"
                    />
                    <span>
                      Show my name and participation status on the public{" "}
                      <strong className="text-brand-navy">
                        Partner Participation Board
                      </strong>{" "}
                      (your contribution amount is never shown publicly). Uncheck
                      to keep your partnership private to leadership only.
                    </span>
                  </label>

                  {formError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                      {formError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-navy px-6 py-4 text-sm font-bold text-white shadow-lg transition hover:bg-slate-800 disabled:opacity-60"
                  >
                    {submitting && <Loader2 size={16} className="animate-spin" />}
                    {submitting
                      ? "Registering Partnership..."
                      : "Register Partnership Commitment"}
                    {!submitting && <ArrowRight size={16} />}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* PARTICIPATION LEADERBOARD (Green / Yellow / Red, NO ETB) */}
      <section
        id="participation-board"
        className="border-t border-white/10 bg-slate-950/60 px-6 py-20"
      >
        <div className="mx-auto max-w-6xl">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-brand-gold">
                Partner Showcase
              </p>
              <h2 className="mt-2 text-3xl font-bold sm:text-4xl">
                Partner Participation Board
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-slate-300">
                Celebrating the faithful alumni and friends standing with FOCUS
                ASTU. Colors show participation status only—individual
                contribution amounts are always kept private.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { key: "all", label: "All" },
                  { key: "green", label: "Green · Active" },
                  { key: "yellow", label: "Yellow · Pending / Soon" },
                  { key: "red", label: "Red · Renewal Due" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setLevelFilter(tab.key)}
                  className={`rounded-full border px-4 py-2 text-xs font-semibold transition ${
                    levelFilter === tab.key
                      ? "border-brand-gold bg-brand-gold text-brand-navy"
                      : "border-white/15 bg-white/5 text-slate-300 hover:border-white/30"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 flex items-center gap-3">
            <div className="relative max-w-sm flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search partner name or batch..."
                className="w-full rounded-xl border border-white/10 bg-white/5 py-2.5 pl-10 pr-4 text-sm text-white outline-none focus:border-brand-gold"
              />
            </div>
          </div>

          <div className="mt-8">
            {loadingOverview ? (
              <div className="rounded-3xl border border-white/10 bg-white/5 px-6">
                <LoadingSpinner label="Loading partner participation board..." />
              </div>
            ) : filteredLeaderboard.length === 0 ? (
              <div className="rounded-3xl border border-white/10 bg-white/5 p-10 text-center text-slate-300">
                No partners match this view yet. Be one of the first to stand
                with FOCUS ASTU!
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredLeaderboard.map((partner, idx) => (
                  <div
                    key={partner.id}
                    className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/5 p-5 transition hover:border-brand-gold/30"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-gold/15 text-sm font-black text-brand-gold">
                          #{idx + 1}
                        </div>
                        <div>
                          <h3 className="font-bold text-white">
                            {partner.fullName}
                          </h3>
                          <p className="text-xs text-slate-400">
                            {AFFILIATION_LABELS[partner.affiliation]}
                            {partner.graduationBatch
                              ? ` · ${partner.graduationBatch}`
                              : ""}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                      <ParticipationBadge
                        level={partner.participation.level}
                        label={partner.participation.label}
                      />
                      <span className="text-xs text-slate-400">
                        {FREQUENCY_META[partner.frequency].shortLabel}
                        {partner.verifiedContributionsCount > 0
                          ? ` · ${partner.verifiedContributionsCount} verified`
                          : ""}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* MINISTRY UPDATES & ANNOUNCEMENTS */}
      <section className="border-t border-white/10 px-6 py-20">
        <div className="mx-auto max-w-6xl">
          <div className="mb-10 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-gold/15 text-brand-gold">
              <Megaphone size={20} />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-brand-gold">
                Partnership Dashboard
              </p>
              <h2 className="text-2xl font-bold sm:text-3xl">
                Ministry Activities &amp; Updates
              </h2>
            </div>
          </div>

          {!overview?.updates?.length ? (
            <div className="rounded-3xl border border-white/10 bg-white/5 p-8 text-sm text-slate-300">
              <div className="flex items-center gap-3">
                <Building2 className="text-brand-gold" size={18} />
                <span>
                  Ministry updates and fellowship announcements published by
                  leadership will appear here.
                </span>
              </div>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {overview.updates.map((update) => (
                <article
                  key={update.id}
                  className="flex flex-col justify-between rounded-3xl border border-white/10 bg-white/5 p-6"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-brand-gold/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-gold">
                        {UPDATE_CATEGORY_LABELS[update.category]}
                      </span>
                      <span className="text-xs text-slate-400">
                        {new Date(update.publishedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-white">
                      {update.title}
                    </h3>
                    <p className="mt-2 text-sm text-slate-300">
                      {update.summary}
                    </p>
                    <p className="mt-3 whitespace-pre-line text-xs leading-6 text-slate-400">
                      {update.content}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
