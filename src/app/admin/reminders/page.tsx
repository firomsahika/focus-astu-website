"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { BellRing, Loader2, Mail, Send } from "lucide-react";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import {
  FREQUENCY_META,
  formatEtb,
  type ContributionFrequencyValue,
  type ParticipationLevel,
} from "@/lib/partnership";
import { ParticipationBadge } from "@/components/Partnership/ParticipationBadge";

type QueuePartner = {
  id: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  tgUsername: string | null;
  frequency: ContributionFrequencyValue;
  amountEtb: number;
  nextDueDate: string;
  lastWelcomeStatus?: "SENT" | "FAILED" | "NONE";
  participation: {
    level: ParticipationLevel;
    label: string;
    description: string;
  };
};

type ReminderLogRow = {
  id: string;
  type: string;
  recipientEmail: string;
  subject: string;
  status: string;
  errorMessage: string | null;
  sentAt: string;
  partner: {
    fullName: string;
  };
};

export default function AdminRemindersPage() {
  const router = useRouter();
  const [queue, setQueue] = useState<QueuePartner[]>([]);
  const [logs, setLogs] = useState<ReminderLogRow[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const [subject, setSubject] = useState(
    "Thank You for Standing With FOCUS ASTU!"
  );
  const [message, setMessage] = useState(
    "Your faithful partnership is helping students grow in Christ and sustaining campus ministry at ASTU. Thank you for being part of this mission!"
  );
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState("");

  const loadReminders = useCallback(async () => {
    const response = await fetch("/api/admin/reminders", {
      credentials: "same-origin",
      cache: "no-store",
    });

    if (response.status === 401) {
      router.push("/admin/login");
      return;
    }

    const data = await response.json();
    if (data.success) {
      setQueue(data.queue || []);
      setLogs(data.logs || []);
    }
    setLoading(false);
  }, [router]);

  useEffect(() => {
    let active = true;
    async function init() {
      const response = await fetch("/api/admin/reminders", {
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
        setQueue(data.queue || []);
        setLogs(data.logs || []);
      }
      if (active) setLoading(false);
    }
    void init();
    return () => {
      active = false;
    };
  }, [router]);

  function toggleId(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function selectAttentionNeeded() {
    const dueIds = queue
      .filter((p) => p.participation.level !== "green")
      .map((p) => p.id);
    setSelectedIds(dueIds);
  }

  function selectNeedsWelcome() {
    const failedIds = queue
      .filter((p) => p.lastWelcomeStatus !== "SENT")
      .map((p) => p.id);
    setSelectedIds(failedIds);
  }

  async function sendBatch(mode: "WELCOME" | "DUE_REMINDER" | "ENCOURAGEMENT") {
    if (selectedIds.length === 0) {
      setFeedback("Select at least one partner first.");
      return;
    }

    setSending(true);
    setFeedback("");

    const chunkSize = 10;
    let totalSent = 0;
    let totalFailed = 0;
    const total = selectedIds.length;
    const totalBatches = Math.ceil(total / chunkSize);

    try {
      for (let i = 0; i < total; i += chunkSize) {
        const batchIds = selectedIds.slice(i, i + chunkSize);
        const batchNum = Math.floor(i / chunkSize) + 1;
        if (totalBatches > 1) {
          setFeedback(
            `Sending batch ${batchNum} of ${totalBatches} (${Math.min(i + chunkSize, total)}/${total} partners)...`
          );
        }

        const response = await fetch("/api/admin/reminders", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode,
            partnerIds: batchIds,
            ...(mode === "ENCOURAGEMENT" ? { subject, message } : {}),
          }),
        });

        const data = await response.json();
        if (!response.ok) {
          setFeedback(
            `${data.error || "Batch send interrupted."} Sent so far: ${totalSent}, Failed: ${totalFailed}.`
          );
          await loadReminders();
          return;
        }

        totalSent += Number(data.sentCount || 0);
        totalFailed += Number(data.failedCount || 0);

        if (i + chunkSize < total) {
          await new Promise((resolve) => setTimeout(resolve, 800));
        }
      }

      setFeedback(
        totalFailed === 0
          ? `Sent ${totalSent} email(s) successfully.`
          : `Sent ${totalSent} email(s), ${totalFailed} failed (check SMTP_USER / SMTP_PASS and reminder logs).`
      );
      await loadReminders();
    } catch {
      setFeedback(
        `Network error while sending batch. Sent so far: ${totalSent}, Failed: ${totalFailed}.`
      );
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return <LoadingSpinner label="Loading reminders..." />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-brand-gold">
            Automated &amp; Manual Email
          </p>
          <h1 className="mt-2 flex items-center gap-3 text-3xl font-bold text-white">
            <BellRing className="text-brand-gold" size={28} />
            Partner Reminders
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Daily automated reminders run via <code>/api/cron/reminders</code>{" "}
            using SMTP. Use this panel to trigger reminders or encouragement
            emails manually.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={selectNeedsWelcome}
            className="rounded-xl border border-rose-400/40 bg-rose-400/10 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-400/20"
          >
            Select Failed / Unsent Welcome
          </button>
          <button
            type="button"
            onClick={selectAttentionNeeded}
            className="rounded-xl border border-amber-400/40 bg-amber-400/10 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-400/20"
          >
            Select Yellow &amp; Red
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds(queue.map((p) => p.id))}
            className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
          >
            Select All
          </button>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/10"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            disabled={sending}
            onClick={() => void sendBatch("WELCOME")}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-gold px-4 py-2 text-xs font-bold text-brand-navy hover:bg-white disabled:opacity-60"
          >
            {sending ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
            {sending
              ? "Sending..."
              : `Resend Welcome & Link (${selectedIds.length})`}
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={() => void sendBatch("DUE_REMINDER")}
            className="inline-flex items-center gap-2 rounded-xl border border-brand-gold/50 bg-brand-gold/15 px-4 py-2 text-xs font-bold text-brand-gold hover:bg-brand-gold hover:text-brand-navy disabled:opacity-60"
          >
            {sending ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
            {sending ? "Sending..." : `Send Due Reminder (${selectedIds.length})`}
          </button>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-brand-gold/30 bg-brand-gold/10 px-4 py-3 text-xs font-semibold text-brand-gold">
          {feedback}
        </div>
      )}

      {/* Queue Table */}
      <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-950/40">
        <table className="min-w-[820px] divide-y divide-white/10 text-left text-sm">
          <thead className="bg-slate-950/60 text-xs uppercase tracking-wider text-slate-300">
            <tr>
              <th className="px-4 py-3">Pick</th>
              <th className="px-4 py-3">Partner</th>
              <th className="px-4 py-3">Pledge</th>
              <th className="px-4 py-3">Next Due</th>
              <th className="px-4 py-3">Welcome Email</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Telegram</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {queue.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                  No active partners in queue.
                </td>
              </tr>
            ) : (
              queue.map((partner) => (
                <tr key={partner.id} className="hover:bg-white/5">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(partner.id)}
                      onChange={() => toggleId(partner.id)}
                      className="h-4 w-4"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-white">
                      {partner.fullName}
                    </p>
                    <p className="text-xs text-slate-400">{partner.email}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-bold text-brand-gold">
                      {formatEtb(partner.amountEtb)}
                    </p>
                    <p className="text-slate-400">
                      {FREQUENCY_META[partner.frequency].label}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {new Date(partner.nextDueDate).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 font-semibold ${
                        partner.lastWelcomeStatus === "SENT"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : partner.lastWelcomeStatus === "FAILED"
                            ? "bg-rose-500/15 text-rose-300"
                            : "bg-slate-500/20 text-slate-300"
                      }`}
                    >
                      {partner.lastWelcomeStatus === "SENT"
                        ? "SENT"
                        : partner.lastWelcomeStatus === "FAILED"
                          ? "FAILED"
                          : "NOT SENT"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <ParticipationBadge
                      level={partner.participation.level}
                      label={partner.participation.label}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {partner.tgUsername ? (
                      <a
                        href={`https://t.me/${partner.tgUsername.replace(/^@/, "")}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-slate-200 hover:border-brand-gold hover:text-brand-gold"
                      >
                        <Send size={12} />
                        {partner.tgUsername}
                      </a>
                    ) : (
                      <span className="text-xs text-slate-500">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Encouragement Composer */}
      <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-5 space-y-4">
        <h2 className="text-base font-bold text-white">
          Send Encouragement Message to Selected Partners ({selectedIds.length})
        </h2>
        <input
          type="text"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="Email subject"
          className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white"
        />
        <textarea
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Write an encouraging message..."
          className="w-full rounded-xl border border-white/10 bg-slate-900 px-3 py-2.5 text-sm text-white"
        />
        <button
          type="button"
          disabled={sending}
          onClick={() => void sendBatch("ENCOURAGEMENT")}
          className="inline-flex items-center gap-2 rounded-xl border border-brand-gold/50 bg-white/10 px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-gold hover:text-brand-navy disabled:opacity-60"
        >
          {sending && <Loader2 size={14} className="animate-spin" />}
          {sending ? "Sending..." : "Send Encouragement Email"}
        </button>
      </div>

      {/* Delivery Logs */}
      <div className="rounded-2xl border border-white/10 bg-slate-950/40 p-5">
        <h2 className="mb-3 text-base font-bold text-white">
          Recent Email Delivery Log
        </h2>
        {logs.length === 0 ? (
          <p className="text-xs text-slate-400">No reminders logged yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-white/10 text-left text-xs">
              <thead className="uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-2 pr-4">Sent</th>
                  <th className="py-2 pr-4">Partner</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2 pr-4">Subject</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 pr-4 text-slate-300">
                      {new Date(log.sentAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-4 font-semibold text-white">
                      {log.partner.fullName}
                    </td>
                    <td className="py-2.5 pr-4">{log.type}</td>
                    <td className="py-2.5 pr-4 text-slate-300">
                      {log.subject}
                    </td>
                    <td className="py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold ${
                          log.status === "SENT"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-rose-500/15 text-rose-300"
                        }`}
                      >
                        {log.status}
                      </span>
                      {log.errorMessage && (
                        <span className="ml-2 text-rose-300">
                          ({log.errorMessage})
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
