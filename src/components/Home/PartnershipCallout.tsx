"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, HeartHandshake } from "lucide-react";

export default function PartnershipCallout() {
  return (
    <section className="relative overflow-hidden border-t border-white/10 bg-slate-950/60 py-20">
      <div className="pointer-events-none absolute -right-24 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full bg-brand-gold/10 blur-3xl" />

      <div className="container relative z-10 mx-auto px-6">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-8 rounded-3xl border border-brand-gold/25 bg-white/[0.04] p-8 backdrop-blur-md md:flex-row md:items-center md:p-12"
        >
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-brand-gold/25 bg-brand-gold/10 px-3.5 py-1.5">
              <HeartHandshake className="h-4 w-4 text-brand-gold" />
              <span className="text-xs font-bold uppercase tracking-[0.2em] text-brand-gold">
                Partnership &amp; Support Registration
              </span>
            </div>

            <h2 className="text-3xl font-black text-white md:text-4xl">
              A Small Contribution,{" "}
              <span className="text-brand-gold">A Greater Impact!</span>
            </h2>

            <p className="mt-4 text-sm leading-7 text-brand-cream/70 md:text-base">
              Stand with FOCUS ASTU through continuous financial partnership to
              support campus evangelism, fellowship house rental, discipleship,
              and student ministry.
            </p>

            <blockquote className="mt-5 rounded-2xl border border-brand-gold/20 bg-slate-950/50 p-4 text-left">
              <p className="font-serif text-sm italic leading-relaxed text-slate-200">
                &ldquo;Namni adduma addaan garaa duuba yookiis giddiidhaan utuu
                hin ta&apos;in, akka garaa isaatti murtoo godhetti kennuutu
                isaaf ta&apos;a; Waaqayyo nama gammachuudhaan kennu in
                jaallata.&rdquo;
              </p>
              <footer className="mt-2 text-xs font-bold uppercase tracking-[0.2em] text-brand-gold">
                2 Qor. 9:7
              </footer>
            </blockquote>
          </div>

          <div className="flex shrink-0 flex-col gap-3 sm:flex-row md:flex-col">
            <Link
              href="/partnership"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-brand-gold px-7 py-4 text-sm font-black text-brand-navy shadow-lg shadow-brand-gold/15 transition hover:bg-white"
            >
              Partner With Us
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/partnership#participation-board"
              className="inline-flex items-center justify-center rounded-2xl border border-white/15 bg-white/5 px-7 py-3.5 text-xs font-bold uppercase tracking-wider text-white transition hover:border-brand-gold/50"
            >
              View Partner Board
            </Link>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
