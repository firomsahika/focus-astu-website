"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, Printer, QrCode } from "lucide-react";

const DEFAULT_PARTNERSHIP_URL =
  "https://focus-astu-website.vercel.app/partnership#join-partnership";

function getDefaultUrl() {
  if (typeof window !== "undefined" && window.location.origin) {
    if (!window.location.origin.includes("localhost")) {
      return `${window.location.origin}/partnership#join-partnership`;
    }
  }
  return DEFAULT_PARTNERSHIP_URL;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const subscribeNoop = () => () => {};
const getServerDefaultUrl = () => DEFAULT_PARTNERSHIP_URL;

export function PartnershipQrCard({
  editable = false,
}: {
  editable?: boolean;
}) {
  const defaultOriginUrl = useSyncExternalStore(
    subscribeNoop,
    getDefaultUrl,
    getServerDefaultUrl
  );
  const [customTargetUrl, setCustomTargetUrl] = useState<string | null>(null);
  const targetUrl = customTargetUrl ?? defaultOriginUrl;
  const [scanPrompt, setScanPrompt] = useState<string>(
    "Scan to Join FOCUS ASTU Partnership"
  );
  const [subPrompt, setSubPrompt] = useState<string>(
    "A Small Contribution, A Greater Impact!"
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [qrSvg, setQrSvg] = useState<string>("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const urlToEncode = targetUrl.trim() || DEFAULT_PARTNERSHIP_URL;

    async function renderQr() {
      try {
        const [dataUrl, svg] = await Promise.all([
          QRCode.toDataURL(urlToEncode, {
            width: 640,
            margin: 2,
            color: {
              dark: "#0B1221",
              light: "#FFFFFF",
            },
          }),
          QRCode.toString(urlToEncode, {
            type: "svg",
            margin: 2,
            color: {
              dark: "#0B1221",
              light: "#FFFFFF",
            },
          }),
        ]);

        if (active) {
          setQrDataUrl(dataUrl);
          setQrSvg(svg);
        }
      } catch {
        // Ignore transient invalid URL edits while typing
      }
    }

    void renderQr();
    return () => {
      active = false;
    };
  }, [targetUrl]);

  async function handleCopyUrl() {
    try {
      await navigator.clipboard.writeText(
        targetUrl.trim() || DEFAULT_PARTNERSHIP_URL
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  }

  async function handleDownloadPng() {
    if (!qrDataUrl) return;

    const canvas = document.createElement("canvas");
    canvas.width = 900;
    canvas.height = 1120;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // White card background
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Navy header banner
    ctx.fillStyle = "#0B1221";
    ctx.fillRect(0, 0, canvas.width, 220);

    // Gold accent stripe
    ctx.fillStyle = "#F5D06E";
    ctx.fillRect(0, 212, canvas.width, 8);

    ctx.textAlign = "center";
    ctx.fillStyle = "#F5D06E";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText("FOCUS ASTU PARTNERSHIP", canvas.width / 2, 84);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "bold 40px sans-serif";
    ctx.fillText(scanPrompt.slice(0, 42), canvas.width / 2, 154);

    // QR Code image
    const qrImg = new Image();
    qrImg.src = qrDataUrl;
    await new Promise<void>((resolve) => {
      qrImg.onload = () => resolve();
    });
    ctx.drawImage(qrImg, 130, 260, 640, 640);

    // Bottom prompt
    ctx.fillStyle = "#0B1221";
    ctx.font = "bold 30px sans-serif";
    ctx.fillText(subPrompt.slice(0, 52), canvas.width / 2, 975);

    ctx.fillStyle = "#64748B";
    ctx.font = "22px sans-serif";
    ctx.fillText(
      "Point your phone camera at the QR code to register",
      canvas.width / 2,
      1030
    );

    const link = document.createElement("a");
    link.download = "focus-astu-partnership-qr.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  function handleDownloadSvg() {
    if (!qrSvg) return;
    const blob = new Blob([qrSvg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.download = "focus-astu-partnership-qr.svg";
    link.href = url;
    link.click();
    URL.revokeObjectURL(url);
  }

  function handlePrintCard() {
    if (!qrDataUrl) return;
    const printWin = window.open("", "_blank", "width=720,height=900");
    if (!printWin) return;

    printWin.document.write(`<!doctype html>
      <html>
        <head>
          <title>FOCUS ASTU Partnership QR</title>
          <style>
            body { margin: 0; font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; background: #fff; color: #0B1221; }
            .card { width: 520px; border: 2px solid #0B1221; border-radius: 24px; overflow: hidden; text-align: center; }
            .header { background: #0B1221; color: #fff; padding: 28px 24px; border-bottom: 6px solid #F5D06E; }
            .eyebrow { margin: 0 0 8px; font-size: 12px; letter-spacing: 3px; text-transform: uppercase; color: #F5D06E; font-weight: 700; }
            h1 { margin: 0; font-size: 24px; line-height: 1.25; }
            .body { padding: 32px 24px; }
            img { width: 340px; height: 340px; display: block; margin: 0 auto; }
            .tagline { margin: 20px 0 6px; font-size: 18px; font-weight: 700; color: #0B1221; }
            .hint { margin: 0; font-size: 14px; color: #475569; }
            @media print { body { min-height: auto; padding: 24px; } }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="header">
              <p class="eyebrow">FOCUS ASTU PARTNERSHIP</p>
              <h1>${escapeHtml(scanPrompt)}</h1>
            </div>
            <div class="body">
              <img src="${qrDataUrl}" alt="Partnership QR Code" />
              <p class="tagline">${escapeHtml(subPrompt)}</p>
              <p class="hint">Point your phone camera at the QR code to register</p>
            </div>
          </div>
          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>`);
    printWin.document.close();
  }

  return (
    <div className="space-y-5">
      {editable && (
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              QR Destination URL
            </label>
            <input
              type="url"
              value={targetUrl}
              onChange={(e) => setCustomTargetUrl(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-xs text-white outline-none focus:border-brand-gold"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Card Headline
            </label>
            <input
              type="text"
              value={scanPrompt}
              onChange={(e) => setScanPrompt(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-xs text-white outline-none focus:border-brand-gold"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-300">
              Tagline Prompt
            </label>
            <input
              type="text"
              value={subPrompt}
              onChange={(e) => setSubPrompt(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-xs text-white outline-none focus:border-brand-gold"
            />
          </div>
        </div>
      )}

      {/* Printable / Shareable QR Card (Only QR + Scan Prompt) */}
      <div className="mx-auto max-w-sm overflow-hidden rounded-3xl border border-white/15 bg-white text-center text-brand-navy shadow-2xl">
        <div className="border-b-4 border-brand-gold bg-brand-navy px-6 py-5 text-white">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-brand-gold">
            FOCUS ASTU Partnership
          </p>
          <h3 className="mt-1.5 text-lg font-black leading-snug">
            {scanPrompt}
          </h3>
        </div>

        <div className="p-6">
          {qrDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={qrDataUrl}
              alt="QR code to register for FOCUS ASTU Partnership"
              className="mx-auto h-56 w-56 rounded-xl"
            />
          ) : (
            <div className="mx-auto flex h-56 w-56 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
              <QrCode size={40} />
            </div>
          )}

          <p className="mt-4 text-sm font-bold text-brand-navy">{subPrompt}</p>
          <p className="mt-1 text-xs text-slate-500">
            Scan with your phone camera to register
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={() => void handleDownloadPng()}
          disabled={!qrDataUrl}
          className="inline-flex items-center gap-1.5 rounded-xl bg-brand-gold px-4 py-2.5 text-xs font-bold text-brand-navy transition hover:bg-white disabled:opacity-50"
        >
          <Download size={14} />
          Download PNG
        </button>

        <button
          type="button"
          onClick={handleDownloadSvg}
          disabled={!qrSvg}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white transition hover:border-brand-gold"
        >
          <Download size={14} />
          Download SVG
        </button>

        <button
          type="button"
          onClick={handlePrintCard}
          disabled={!qrDataUrl}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white transition hover:border-brand-gold"
        >
          <Printer size={14} />
          Print Poster
        </button>

        <button
          type="button"
          onClick={() => void handleCopyUrl()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-semibold text-white transition hover:border-brand-gold"
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? "Copied Link" : "Copy Link"}
        </button>
      </div>
    </div>
  );
}
