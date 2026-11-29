"use client";

import React from "react";
import { motion } from "motion/react";
import { Cloud, HardDrive, LogIn, LogOut } from "lucide-react";
import { ContainerShipSvg } from "@/components/shapes/DockShapes";
import type { VesselActivity } from "@/lib/types";

interface HarborStatusShipProps {
  activity: VesselActivity;
  firebaseReady: boolean;
  userEmail: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function HarborStatusShip({
  activity,
  firebaseReady,
  userEmail,
  onSignIn,
  onSignOut,
}: HarborStatusShipProps) {
  const isBusy = activity.state === "loading" || activity.state === "indexing";

  return (
    <div className="flex items-center gap-2.5">
      {/* Harbor Berth Channel + Vessel */}
      <div
        className="hidden xl:flex items-center gap-2.5 rounded-full border border-[var(--harbor-line)] bg-[var(--harbor-hull)] px-3.5 py-1.5"
        aria-live="polite"
      >
        <div dir="ltr" className="relative h-6 w-14 overflow-hidden">
          <motion.div
            animate={
              isBusy
                ? { x: [-4, 5, -4], y: [0, -1.5, 0] }
                : { x: 0, y: 0 }
            }
            transition={
              isBusy
                ? { duration: 1.8, repeat: Infinity, ease: "easeInOut" }
                : { duration: 0.25 }
            }
          >
            <ContainerShipSvg className="h-6 w-12" />
          </motion.div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              isBusy
                ? "animate-pulse bg-[var(--signal-buoy)]"
                : firebaseReady && userEmail
                ? "bg-[var(--signal-green)]"
                : "bg-[var(--signal-orange)]"
            }`}
          />
          <span className="max-w-[180px] truncate text-xs font-medium text-[var(--harbor-ink-secondary)]">
            {activity.label}
          </span>
        </div>
      </div>

      {/* Sync / Auth Pill */}
      {firebaseReady ? (
        userEmail ? (
          <button
            type="button"
            onClick={onSignOut}
            title={`מחובר כ־${userEmail} — לחץ להתנתקות`}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-berth)] px-3 text-xs font-semibold text-[var(--harbor-ink-secondary)] transition hover:border-[var(--harbor-line-strong)] hover:text-[var(--harbor-ink)] cursor-pointer"
          >
            <Cloud className="h-3.5 w-3.5 text-[var(--signal-green)]" />
            <span dir="ltr" className="hidden sm:inline max-w-[130px] truncate">
              {userEmail}
            </span>
            <LogOut className="h-3.5 w-3.5 opacity-70" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-berth)] px-3.5 text-xs font-bold text-[var(--harbor-ink)] transition hover:bg-[var(--harbor-berth-hover)] cursor-pointer"
          >
            <LogIn className="h-3.5 w-3.5 text-[var(--signal-buoy)]" />
            <span>חיבור ענן · Cloud Sync</span>
          </button>
        )
      ) : (
        <span
          title="פועל על מסד נתונים מקומי מהיר (IndexedDB). הוסף מפתחות Firebase לסנכרון ענן."
          className="hidden md:inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-hull)] px-3 text-xs font-medium text-[var(--harbor-ink-muted)]"
        >
          <HardDrive className="h-3.5 w-3.5 text-[var(--signal-buoy)]" />
          <span>נמל מקומי · Local DB</span>
        </span>
      )}
    </div>
  );
}
