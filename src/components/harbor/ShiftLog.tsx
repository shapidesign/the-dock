"use client";

import React from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Award, Ship, X } from "lucide-react";
import { useModalDialog } from "@/hooks/useModalDialog";
import type { ShiftGain } from "@/hooks/useShiftLog";
import { BADGES, DAILY_GOAL, POINTS, RANKS, type ShiftSummary } from "@/lib/shift-log";
import { MOTION } from "./motion";

const WEEKDAYS = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
const fmt = (n: number) => n.toLocaleString("he-IL");

function Ring({ value, size, stroke, children }: { value: number; size: number; stroke: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const done = value >= 1;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={done ? "var(--signal-buoy)" : "var(--signal-green)"}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(1, value))}
          style={{ transition: "stroke-dashoffset 400ms cubic-bezier(0.22,1,0.36,1)" }}
        />
      </svg>
      {children}
    </span>
  );
}

/** Header chip: today's quota ring, today's tonnage and the streak. */
export function ShiftChip({ summary, gain, onOpen }: { summary: ShiftSummary; gain: ShiftGain | null; onOpen: () => void }) {
  const reduced = useReducedMotion();
  const today = summary.today.points;
  const streakText = summary.streak === 1 ? "רצף של יום אחד" : `רצף ${summary.streak} ימים`;
  const label = `יומן משמרת: ${today} מתוך ${DAILY_GOAL} טון היום, ${streakText}`;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={label}
      title={label}
      className="relative flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full bg-white/6 px-1 text-sm font-semibold text-[var(--harbor-ink)] hover:bg-white/12 cursor-pointer sm:h-10 lg:pe-3"
    >
      <Ring value={today / DAILY_GOAL} size={32} stroke={3}>
        <Ship className="h-3.5 w-3.5" aria-hidden="true" />
      </Ring>
      <span className="font-mono text-xs tabular-nums max-lg:sr-only" aria-hidden="true">
        {today}/{DAILY_GOAL}
        {summary.streak > 0 && <span className="ms-1.5 text-[var(--harbor-ink-secondary)]">· {summary.streak}🔥</span>}
      </span>
      <AnimatePresence>
        {gain && (
          <motion.span
            key={gain.id}
            aria-hidden="true"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.8 }}
            animate={reduced ? { opacity: [0, 1, 1, 0] } : { opacity: [0, 1, 1, 0], y: [4, 28, 34, 40], scale: [0.8, 1.1, 1, 1] }}
            transition={{ duration: 1.4, times: [0, 0.2, 0.7, 1] }}
            className="pointer-events-none absolute left-1/2 top-full -translate-x-1/2 rounded-full bg-[var(--signal-buoy)] px-2 py-0.5 font-mono text-xs font-bold text-[#090A0C] shadow-lg"
          >
            +{gain.amount}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}

export function ShiftPanel({
  open,
  summary,
  onClose,
  onGoQuay,
}: {
  open: boolean;
  summary: ShiftSummary;
  onClose: () => void;
  onGoQuay: () => void;
}) {
  const ref = useModalDialog<HTMLDivElement>(open, onClose);
  const rank = RANKS[summary.rankIndex];
  const nextRank = RANKS[summary.rankIndex + 1];
  const rankSpan = summary.nextRankAt ? summary.nextRankAt - rank.min : 1;
  const rankProgress = summary.nextRankAt ? (summary.total - rank.min) / rankSpan : 1;
  const maxWeek = Math.max(DAILY_GOAL, ...summary.week.map((d) => d.points));
  const t = summary.today;

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="fixed inset-0 z-[70] bg-black/55"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby="shift-title"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10 }}
            transition={MOTION.settle}
            className="fixed inset-x-3 top-[max(16px,calc(var(--hud-h,64px)+8px))] bottom-[calc(16px+env(safe-area-inset-bottom))] z-[71] mx-auto flex w-[min(440px,calc(100vw-24px))] flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#151a23] shadow-[var(--shadow-sheet)] sm:bottom-auto sm:max-h-[calc(100dvh-var(--hud-h,64px)-32px)]"
          >
            <div className="flex items-center justify-between border-b border-white/8 px-4 py-2">
              <h2 id="shift-title" className="text-base font-extrabold text-[var(--harbor-ink)]">
                יומן משמרת
              </h2>
              <button type="button" onClick={onClose} aria-label="סגור" className="flex size-11 items-center justify-center rounded-full hover:bg-white/8 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
              {/* Rank */}
              <section aria-label="דרגה" className="rounded-xl bg-white/[0.04] p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-lg font-extrabold text-[var(--harbor-ink)]">{rank.name}</span>
                  <span className="font-mono text-sm tabular-nums text-[var(--harbor-ink-secondary)]">{fmt(summary.total)} טון</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(rankProgress * 100)} aria-label="התקדמות לדרגה הבאה">
                  <div className="h-full rounded-full bg-[var(--signal-buoy)] transition-[width] duration-500" style={{ width: `${Math.round(rankProgress * 100)}%` }} />
                </div>
                <p className="mt-1.5 text-xs text-[var(--harbor-ink-secondary)]">
                  {nextRank && summary.nextRankAt
                    ? `עוד ${fmt(summary.nextRankAt - summary.total)} טון לדרגת ${nextRank.name}`
                    : "הדרגה הגבוהה בנמל. כל הכבוד."}
                </p>
              </section>

              {/* Today */}
              <section aria-label="היום" className="flex items-center gap-4">
                <Ring value={t.points / DAILY_GOAL} size={76} stroke={7}>
                  <span className="font-mono text-sm font-bold tabular-nums text-[var(--harbor-ink)]">{t.points}</span>
                </Ring>
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-extrabold text-[var(--harbor-ink)]">
                    {t.points >= DAILY_GOAL ? "המכסה היומית הושלמה" : `היום: ${t.points} מתוך ${DAILY_GOAL} טון`}
                  </p>
                  <p className="text-xs text-[var(--harbor-ink-secondary)]">
                    שובצו {fmt(t.stows)} · משימות {t.tasks} · רעיונות {t.ideas}
                  </p>
                  <p className="text-xs font-semibold text-[var(--harbor-ink)]">
                    {summary.streak > 0
                      ? summary.streakAtRisk
                        ? `${summary.streak === 1 ? "אתמול עבדת" : `רצף של ${summary.streak} ימים`}. שיבוץ אחד היום ${summary.streak === 1 ? "יהפוך את זה לרצף" : "ישמור עליו"}.`
                        : summary.streak === 1 ? "היום התחלת רצף 🔥" : `רצף של ${summary.streak} ימים 🔥`
                      : "שיבוץ אחד היום פותח רצף."}
                  </p>
                </div>
              </section>

              {/* Week */}
              <section aria-label="שבוע אחרון">
                <h3 className="mb-2 text-xs font-semibold text-[var(--harbor-ink-secondary)]">7 ימים אחרונים</h3>
                <ol className="flex h-24 items-end gap-1.5">
                  {summary.week.map((d) => {
                    const [y, m, day] = d.key.split("-").map(Number);
                    const wd = WEEKDAYS[new Date(y, m - 1, day).getDay()];
                    const h = d.points ? Math.max(6, Math.round((d.points / maxWeek) * 72)) : 3;
                    return (
                      <li key={d.key} className="flex flex-1 flex-col items-center gap-1" aria-label={`${wd}: ${d.points} טון`}>
                        <span
                          className={`w-full rounded-t-md ${d.points >= DAILY_GOAL ? "bg-[var(--signal-buoy)]" : d.points ? "bg-[var(--signal-green)]" : "bg-white/10"}`}
                          style={{ height: h }}
                        />
                        <span className="text-xs text-[var(--harbor-ink-muted)]">{wd}</span>
                      </li>
                    );
                  })}
                </ol>
              </section>

              {/* Unsorted nudge */}
              {summary.unsortedCount > 0 && (
                <section className="flex items-center justify-between gap-3 rounded-xl border border-white/10 p-3">
                  <p className="text-sm text-[var(--harbor-ink)]">
                    <span className="font-extrabold">{fmt(summary.unsortedCount)}</span> פריטים מחכים ב״לא ממוין״
                    <span className="block text-xs text-[var(--harbor-ink-secondary)]">
                      שווים {fmt(summary.unsortedCount * POINTS.stow)} טון
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={onGoQuay}
                    className="min-h-11 shrink-0 rounded-full bg-[var(--signal-buoy)] px-4 text-sm font-extrabold text-[#090A0C] cursor-pointer"
                  >
                    לשבץ עכשיו
                  </button>
                </section>
              )}

              {/* Badges */}
              <section aria-label="אותות">
                <h3 className="mb-2 text-xs font-semibold text-[var(--harbor-ink-secondary)]">
                  אותות ({BADGES.filter((b) => summary.earned.has(b.id)).length}/{BADGES.length})
                </h3>
                <ul className="grid grid-cols-2 gap-2">
                  {BADGES.map((b) => {
                    const has = summary.earned.has(b.id);
                    return (
                      <li
                        key={b.id}
                        className={`flex items-start gap-2 rounded-xl p-2.5 ${has ? "bg-[var(--signal-buoy)]/12" : "bg-white/[0.03]"}`}
                      >
                        <Award className={`mt-0.5 h-4 w-4 shrink-0 ${has ? "text-[var(--signal-buoy)]" : "text-white/25"}`} aria-hidden="true" />
                        <span className="min-w-0">
                          <span className={`block text-sm font-bold ${has ? "text-[var(--harbor-ink)]" : "text-[var(--harbor-ink-muted)]"}`}>
                            {b.name}
                            <span className="sr-only">{has ? " (הושג)" : " (עוד לא)"}</span>
                          </span>
                          <span className="block text-xs text-[var(--harbor-ink-muted)]">{b.hint}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* How to earn */}
              <section aria-label="איך צוברים טון" className="text-xs leading-relaxed text-[var(--harbor-ink-secondary)]">
                <h3 className="mb-1 font-semibold">איך צוברים טון</h3>
                <p>
                  שיבוץ פריט מ״לא ממוין״ למכולה: {POINTS.stow} · משימה שהושלמה: {POINTS.task} · רעיון שהושלם: {POINTS.idea}.
                  מכסת משמרת: {DAILY_GOAL} טון ביום.
                </p>
              </section>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
