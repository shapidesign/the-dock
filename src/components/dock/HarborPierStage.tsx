"use client";

import React from "react";
import { motion } from "motion/react";
import { Anchor, Plus, Ship } from "lucide-react";

interface HarborPierStageProps {
  totalContainers: number;
  totalCrates: number;
  unsortedCount: number;
  arrivalSignal: number;
  latestCargoTitle?: string | null;
  onLoadCargo: () => void;
  onSelectUnsorted: () => void;
  onDispatchShip: () => void;
}

export function HarborPierStage({
  totalContainers,
  totalCrates,
  unsortedCount,
  arrivalSignal,
  latestCargoTitle,
  onLoadCargo,
  onSelectUnsorted,
  onDispatchShip,
}: HarborPierStageProps) {
  return (
    <section
      aria-label="רציף הנמל ותנועת אוניות"
      className="relative overflow-hidden rounded-2xl border border-[var(--harbor-line-strong)] bg-gradient-to-b from-[#111621] via-[#0D121B] to-[#0A0E15] shadow-[var(--shadow-berth)]"
    >
      {/* Top Port Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--harbor-line)] bg-[#0B0E14]/80 px-4 py-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 font-bold text-[var(--signal-buoy)]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[var(--signal-buoy)]" />
            <span>רציף פעיל · BERTH 01</span>
          </span>
          <span className="text-[var(--harbor-ink-muted)]">|</span>
          <span className="tabular-nums font-medium text-[var(--harbor-ink-secondary)]">
            {totalContainers} פריטי מטען · {totalCrates} מכולות
          </span>
          <span className="hidden md:inline text-[var(--harbor-ink-muted)]">|</span>
          <span
            dir="ltr"
            className="hidden md:inline font-mono text-[10px] tracking-wider text-[var(--harbor-ink-muted)] tabular-nums"
          >
            32°49&apos;N 34°59&apos;E
          </span>
        </div>

        <div className="flex items-center gap-2">
          {unsortedCount > 0 && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={onSelectUnsorted}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--signal-orange)]/50 bg-[var(--signal-orange)]/15 px-2.5 py-0.5 text-[11px] font-bold text-[var(--harbor-ink)] hover:bg-[var(--signal-orange)]/25 cursor-pointer"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--signal-orange)]" />
              <span className="tabular-nums">{unsortedCount} ממתינים לשיוך למכולה</span>
            </motion.button>
          )}

          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            onClick={onDispatchShip}
            title="השט אוניית מכולות לרציף · Simulate Incoming Vessel"
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--harbor-line)] bg-[var(--harbor-berth)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--harbor-ink-secondary)] hover:border-[var(--harbor-line-strong)] hover:text-[var(--harbor-ink)] cursor-pointer"
          >
            <Ship className="h-3 w-3 text-[var(--signal-buoy)]" />
            <span>כניסת אונייה · Ship Arrival</span>
          </motion.button>
        </div>
      </div>

      {/* Main Pier Horizon: Animated Ship + Gantry Crane + Berth Actions */}
      <div className="relative grid items-center gap-4 px-4 py-4 sm:px-6 lg:grid-cols-[1fr_1.15fr]">
        {/* Right Side (in RTL): Harbor Copy & Primary Trigger */}
        <div className="relative z-10 flex flex-col items-start gap-2.5">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[var(--harbor-ink)]">
              נמל ההשראה והמכולות שלך ·{" "}
              <span className="font-semibold text-[var(--harbor-ink-secondary)]">
                Cargo Bay
              </span>
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm text-[var(--harbor-ink-secondary)]">
              {latestCargoTitle ? (
                <>
                  נפרק לאחרונה ברציף: &ldquo;<bdi>{latestCargoTitle}</bdi>&rdquo;
                </>
              ) : (
                "גרור תמונות לכל מקום להורדת מנוף השער, הדבק קישור או ציטוט (Cmd+V), ושייך כל פריט למכולה."
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <motion.button
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={onLoadCargo}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[var(--signal-buoy)] px-4 text-xs font-extrabold text-[#090A0C] shadow-xs transition hover:brightness-105 cursor-pointer"
            >
              <Plus className="h-4 w-4 stroke-[2.6]" />
              <span>פריקת מטען חדש · Load Cargo</span>
            </motion.button>

            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[var(--harbor-line)] bg-[#0B0E14]/70 px-3 py-2 text-[11px] text-[var(--harbor-ink-muted)]">
              <Anchor className="h-3.5 w-3.5 text-[var(--signal-orange)]" />
              <span>הדבקה מהירה: Cmd+V</span>
            </span>
          </div>
        </div>

        {/* Left Side (in RTL): Animated Container Ship + Gantry Spreader + Quay */}
        <div
          dir="ltr"
          aria-hidden="true"
          className="relative h-[108px] w-full overflow-hidden rounded-xl border border-[var(--harbor-line)] bg-[#080C12]"
        >
          {/* Distant Harbor Gantry Truss */}
          <div className="absolute inset-x-0 top-0 h-3 border-b border-white/10 corrugated-ribs" />

          {/* Overhead Gantry Crane Trolley + Lowering Container */}
          <motion.div
            key={`crane-${arrivalSignal}`}
            initial={{ x: 185 }}
            animate={{ x: [185, 76, 76] }}
            transition={{ duration: 1.5, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-0 top-2 z-20"
          >
            <svg viewBox="0 0 90 76" className="h-[74px] w-[88px]">
              {/* Trolley */}
              <rect x="24" y="0" width="42" height="10" rx="3" fill="#DBFA38" />
              <circle cx="32" cy="10" r="3" fill="#090A0C" />
              <circle cx="58" cy="10" r="3" fill="#090A0C" />
              {/* Hoist Cables */}
              <line x1="35" y1="10" x2="35" y2="34" stroke="#9AA3B2" strokeWidth="1.8" />
              <line x1="55" y1="10" x2="55" y2="34" stroke="#9AA3B2" strokeWidth="1.8" />
              {/* Spreader Bar */}
              <rect x="20" y="32" width="50" height="5" rx="2" fill="#F96928" />
            </svg>

            {/* Suspended ISO Container Lowering to Quay */}
            <motion.div
              key={`container-drop-${arrivalSignal}`}
              initial={{ y: -14, opacity: 0.85, rotate: -2 }}
              animate={{ y: [ -14, 2, 0 ], opacity: 1, rotate: [ -2, 1, 0 ] }}
              transition={{ duration: 1.15, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="-mt-10 ml-[20px] flex h-[24px] w-[50px] items-center justify-between rounded-[4px] border border-black/40 bg-[#F96928] px-1.5 corrugated-ribs shadow-md"
            >
              <span className="font-mono text-[7px] font-black text-[#090A0C]">
                ZIMU
              </span>
              <span className="h-2 w-2 rounded-full bg-[#DBFA38]" />
            </motion.div>
          </motion.div>

          {/* Animated Incoming Cargo Ship Sailing into Berth */}
          <motion.div
            key={`ship-${arrivalSignal}`}
            initial={{ x: 250, opacity: 0.35 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ duration: 1.45, ease: [0.22, 1, 0.36, 1] }}
            className="absolute bottom-[20px] right-5 z-10"
          >
            <div className="vessel-bob">
              <svg viewBox="0 0 230 68" className="h-[62px] w-[210px]">
                {/* Bridge / Wheelhouse */}
                <rect x="170" y="8" width="28" height="26" rx="3" fill="#F4F5F7" />
                <rect x="175" y="13" width="18" height="5" rx="1.5" fill="#090A0C" />
                <rect x="182" y="2" width="6" height="6" rx="1" fill="#F96928" />

                {/* Stacked ISO Signal Containers on Deck */}
                <rect x="26" y="18" width="34" height="16" rx="2.5" fill="#6878F6" />
                <rect x="63" y="18" width="34" height="16" rx="2.5" fill="#1DB936" />
                <rect x="100" y="18" width="34" height="16" rx="2.5" fill="#F96928" />
                <rect x="137" y="18" width="30" height="16" rx="2.5" fill="#C6BAFF" />

                <rect x="44" y="3" width="34" height="14" rx="2.5" fill="#DBFA38" />
                <rect x="81" y="3" width="34" height="14" rx="2.5" fill="#FF6B3D" />
                <rect x="118" y="3" width="34" height="14" rx="2.5" fill="#FAF675" />

                {/* Container Ribs */}
                <g stroke="#090A0C" strokeOpacity="0.28" strokeWidth="1.5">
                  <line x1="35" y1="20" x2="35" y2="32" />
                  <line x1="45" y1="20" x2="45" y2="32" />
                  <line x1="72" y1="20" x2="72" y2="32" />
                  <line x1="82" y1="20" x2="82" y2="32" />
                  <line x1="109" y1="20" x2="109" y2="32" />
                  <line x1="119" y1="20" x2="119" y2="32" />
                </g>

                {/* Steel Vessel Hull */}
                <path
                  d="M8 34 H216 L202 56 H26 Z"
                  fill="#1E2430"
                  stroke="#394256"
                  strokeWidth="1.5"
                />
                {/* Plimsoll Waterline Stripe */}
                <path d="M21 49 H206 L202 56 H26 Z" fill="#F96928" />
                {/* Bow Bulb & Hawsehole */}
                <circle cx="28" cy="41" r="2.5" fill="#DBFA38" />
              </svg>
            </div>
          </motion.div>

          {/* Quay Concrete Pier + Bollards on Left */}
          <div className="absolute bottom-[18px] left-0 z-10 flex h-[28px] w-[124px] items-start justify-between rounded-tr-md border-r border-t border-white/15 bg-[#171C26] px-3 pt-1">
            <div className="h-2.5 w-3 rounded-t-xs bg-[#DBFA38]" />
            <span className="font-mono text-[8px] font-bold tracking-widest text-[var(--harbor-ink-muted)]">
              QUAY 01
            </span>
            <div className="h-2.5 w-3 rounded-t-xs bg-[#CFCBC4]" />
          </div>

          {/* Animated Harbor Water Channel */}
          <div className="absolute inset-x-0 bottom-0 h-[20px] bg-[#0B1522] border-t border-[#1F334D]/60">
            <div className="harbor-wave-drift flex h-full items-center justify-around opacity-55">
              <span className="h-[2px] w-12 rounded-full bg-[#6878F6]/60" />
              <span className="h-[2px] w-16 rounded-full bg-[#DBFA38]/45" />
              <span className="h-[2px] w-10 rounded-full bg-[#6AB19B]/60" />
              <span className="h-[2px] w-14 rounded-full bg-[#6878F6]/50" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
