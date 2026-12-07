"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Megaphone, Settings, Trash2 } from "lucide-react";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import {
  DEFAULT_PARTNERSHIP_CONFIG,
  UPDATE_CATEGORY_LABELS,
  type UpdateCategoryValue,
} from "@/lib/partnership";

type UpdateRow = {
  id: string;
  title: string;
  category: UpdateCategoryValue;
  summary: string;
  content: string;
  isPublished: boolean;
  publishedAt: string;
};

export default function AdminUpdatesPage() {
  const router = useRouter();
  const [updates, setUpdates] = useState<UpdateRow[]>([]);
  const [loading, setLoading] = useState(true);

  // New update form
  const [title, setTitle] = useState("");
  const [category, setCategory] =
    useState<UpdateCategoryValue>("ANNOUNCEMENT");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const [posting, setPosting] = useState(false);

  // Config form
  const [targetPartnersCount, setTargetPartnersCount] = useState(
    DEFAULT_PARTNERSHIP_CONFIG.targetPartnersCount
  );
  const [bankName, setBankName] = useState(DEFAULT_PARTNERSHIP_CONFIG.bankName);
  const [accountNumber, setAccountNumber] = useState(
    DEFAULT_PARTNERSHIP_CONFIG.accountNumber
  );
  const [accountHolder, setAccountHolder] = useState(
    DEFAULT_PARTNERSHIP_CONFIG.accountHolder
  );
  const [contactPhones, setContactPhones] = useState(
    DEFAULT_PARTNERSHIP_CONFIG.contactPhones
  );
  const [savingConfig, setSavingConfig] = useState(false);
  const [busyUpdateId, setBusyUpdateId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");

  const loadAll = useCallback(async () => {
    const [updatesRes, configRes] = await Promise.all([
      fetch("/api/admin/updates", {
        credentials: "same-origin",
        cache: "no-store",
      }),
      fetch("/api/admin/partnership-config", {
        credentials: "same-origin",
        cache: "no-store",
      }),
    ]);

    if (updatesRes.status === 401 || configRes.status === 401) {
      router.push("/admin/login");
      return;
    }

    const updatesData = await updatesRes.json();
    const configData = await configRes.json();

    if (updatesData.success) {
      setUpdates(updatesData.updates || []);
    }
    if (configData.success && configData.config) {
      setTargetPartnersCount(configData.config.targetPartnersCount);
      setBankName(configData.config.bankName);
      setAccountNumber(configData.config.accountNumber);
      setAccountHolder(configData.config.accountHolder);
      setContactPhones(configData.config.contactPhones);
    }

    setLoading(false);
  }, [router]);

  useEffect(() => {
    let active = true;
    async function init() {
      const [updatesRes, configRes] = await Promise.all([
        fetch("/api/admin/updates", {
          credentials: "same-origin",
          cache: "no-store",
        }),
        fetch("/api/admin/partnership-config", {
          credentials: "same-origin",
          cache: "no-store",
        }),
      ]);
      if (!active) return;
      if (updatesRes.status === 401 || configRes.status === 401) {
        router.push("/admin/login");
        return;
      }
      const updatesData = await updatesRes.json();
      const configData = await configRes.json();
      if (!active) return;
      if (updatesData.success) {
        setUpdates(updatesData.updates || []);
      }
      if (configData.success && configData.config) {
        setTargetPartnersCount(configData.config.targetPartnersCount);
        setBankName(configData.config.bankName);
        setAccountNumber(configData.config.accountNumber);
        setAccountHolder(configData.config.accountHolder);
        setContactPhones(configData.config.contactPhones);
      }
      setLoading(false);
    }
    void init();
    return () => {
      active = false;
    };
  }, [router]);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    setPosting(true);
    setFeedback("");

    const response = await fetch("/api/admin/updates", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        category,
        summary,
        content,
        isPublished,
      }),
    });

    setPosting(false);
    if (response.ok) {
      setTitle("");
      setSummary("");
      setContent("");
      setFeedback("Update published.");
      await loadAll();
    }
  }

  async function togglePublished(update: UpdateRow) {
    setBusyUpdateId(update.id);
    try {
      const response = await fetch("/api/admin/updates", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: update.id,
          isPublished: !update.isPublished,
        }),
      });
      if (response.ok) await loadAll();
    } finally {
      setBusyUpdateId(null);
    }
  }

  async function deleteUpdate(id: string) {
    if (!window.confirm("Delete this update?")) return;
    setBusyUpdateId(id);
    try {
      const response = await fetch("/api/admin/updates", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (response.ok) await loadAll();
    } finally {
      setBusyUpdateId(null);
    }
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    setSavingConfig(true);
    setFeedback("");

    const response = await fetch("/api/admin/partnership-config", {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        targetPartnersCount: Number(targetPartnersCount),
        bankName,
        accountNumber,
        accountHolder,
        contactPhones,
      }),
    });

    setSavingConfig(false);
    if (response.ok) {
      setFeedback("Partnership settings saved.");
    }
  }

  if (loading) {
    return <LoadingSpinner label="Loading updates & settings..." />;
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.25em] text-brand-gold">
          Content &amp; Settings
        </p>
        <h1 className="mt-2 flex items-center gap-3 text-3xl font-bold text-white">
          <Megaphone className="text-brand-gold" size={28} />
          Ministry Updates &amp; Account Config
        </h1>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-200">
          {feedback}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Publish Update */}
        <form
          onSubmit={handlePublish}
          className="space-y-4 rounded-2xl border border-white/10 bg-slate-950/40 p-6"
        >
          <h2 className="text-lg font-bold text-white">
            Publish Announcement / Ministry Activity
          </h2>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Update title"
            className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white"
          />
          <select
            value={category}
            onChange={(e) =>
              setCategory(e.target.value as UpdateCategoryValue)
            }
            className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white"
          >
            <option value="ANNOUNCEMENT">Announcement</option>
            <option value="MINISTRY_ACTIVITY">Ministry Activity</option>
            <option value="MILESTONE">Milestone</option>
          </select>
          <input
            type="text"
            required
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Short summary (shown on cards)"
            className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white"
          />
          <textarea
            rows={4}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Full update details..."
            className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white"
          />
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="h-4 w-4"
            />
            Publish immediately on /partnership
          </label>
          <button
            type="submit"
            disabled={posting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-gold px-4 py-3 text-sm font-bold text-brand-navy hover:bg-white disabled:opacity-60"
          >
            {posting && <Loader2 size={16} className="animate-spin" />}
            {posting ? "Publishing..." : "Publish Update"}
          </button>
        </form>

        {/* Partnership Config */}
        <form
          onSubmit={handleSaveConfig}
          className="space-y-4 rounded-2xl border border-white/10 bg-slate-950/40 p-6"
        >
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <Settings size={18} className="text-brand-gold" />
            Partnership Goal &amp; CBE Account Settings
          </h2>
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Target Active Partners Count
            </label>
            <input
              type="number"
              min={1}
              required
              value={targetPartnersCount}
              onChange={(e) => setTargetPartnersCount(Number(e.target.value))}
              className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Bank Name
            </label>
            <input
              type="text"
              required
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Account Number
            </label>
            <input
              type="text"
              required
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Account Holder Name
            </label>
            <input
              type="text"
              required
              value={accountHolder}
              onChange={(e) => setAccountHolder(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-slate-300">
              Contact Phones
            </label>
            <input
              type="text"
              required
              value={contactPhones}
              onChange={(e) => setContactPhones(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            disabled={savingConfig}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-brand-gold/50 bg-white/10 px-4 py-3 text-sm font-bold text-white hover:bg-brand-gold hover:text-brand-navy disabled:opacity-60"
          >
            {savingConfig && <Loader2 size={16} className="animate-spin" />}
            {savingConfig ? "Saving..." : "Save Settings"}
          </button>
        </form>
      </div>

      {/* Existing Updates List */}
      <div className="space-y-3">
        <h2 className="text-lg font-bold text-white">Published &amp; Draft Updates</h2>
        {updates.length === 0 ? (
          <p className="text-sm text-slate-400">No updates created yet.</p>
        ) : (
          <div className="space-y-3">
            {updates.map((update) => (
              <div
                key={update.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-slate-950/40 p-5 md:flex-row md:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-brand-gold/15 px-2.5 py-0.5 text-[11px] font-bold text-brand-gold">
                      {UPDATE_CATEGORY_LABELS[update.category]}
                    </span>
                    <span className="text-xs text-slate-400">
                      {new Date(update.publishedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <h3 className="mt-2 font-bold text-white">{update.title}</h3>
                  <p className="mt-1 text-xs text-slate-300">
                    {update.summary}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={busyUpdateId === update.id}
                    onClick={() => void togglePublished(update)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                      update.isPublished
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                        : "border-slate-500/40 bg-slate-500/10 text-slate-300"
                    }`}
                  >
                    {busyUpdateId === update.id && <Loader2 size={12} className="animate-spin" />}
                    {update.isPublished ? "Published" : "Draft"}
                  </button>
                  <button
                    type="button"
                    disabled={busyUpdateId === update.id}
                    onClick={() => void deleteUpdate(update.id)}
                    className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-rose-200 hover:bg-rose-500 hover:text-white disabled:opacity-50"
                    aria-label="Delete update"
                  >
                    {busyUpdateId === update.id ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <Trash2 size={14} />
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
