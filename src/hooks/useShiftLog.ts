"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { CargoItem, ExportIdea } from "@/lib/types";
import { bumpCloudStows, subscribeShiftLog } from "@/lib/harbor-store";
import {
  BADGES,
  DAILY_GOAL,
  POINTS,
  RANKS,
  dayKey,
  mergeDays,
  readLocalStows,
  readSeenBadges,
  summarizeShift,
  writeLocalStows,
  writeSeenBadges,
  type DayCounts,
} from "@/lib/shift-log";
import { honk, playTune } from "@/lib/harbor-sound";

// A clock that ticks once a minute, so the day rolls over at midnight while the app stays open
const minuteNow = () => Math.floor(Date.now() / 60_000) * 60_000;
function subscribeMinute(cb: () => void) {
  const id = window.setInterval(cb, 60_000);
  return () => window.clearInterval(id);
}

export interface ShiftGain {
  id: number;
  amount: number;
}

/**
 * Tracks finished work and fires the rewards: a "+N" pulse on the chip, a toast and horn when
 * the daily quota fills, a fanfare on a new rank, and a toast for each new badge.
 */
export function useShiftLog({
  uid,
  items,
  ideas,
  ready,
  notify,
}: {
  uid: string | null;
  items: CargoItem[];
  ideas: ExportIdea[];
  /** Cloud items and ideas have loaded, so changes from here on are real progress. */
  ready: boolean;
  notify: (text: string) => void;
}) {
  // The chip only renders after sign-in, on the client, so reading storage here can't mismatch SSR
  const [localDays, setLocalDays] = useState<DayCounts>(() => (typeof window === "undefined" ? {} : readLocalStows()));
  const [cloudDays, setCloudDays] = useState<DayCounts>({});
  const [gain, setGain] = useState<ShiftGain | null>(null);
  const now = useSyncExternalStore(subscribeMinute, minuteNow, () => 0);

  const cloudOk = useRef(false);
  useEffect(() => {
    if (!uid) return;
    return subscribeShiftLog(
      uid,
      (days) => {
        cloudOk.current = true;
        setCloudDays(days);
      },
      () => {
        cloudOk.current = false;
      }
    );
  }, [uid]);

  const recordStows = useCallback(
    (count = 1) => {
      if (count <= 0) return;
      const key = dayKey(Date.now());
      setLocalDays((prev) => {
        const next = { ...prev, [key]: (prev[key] ?? 0) + count };
        writeLocalStows(next);
        return next;
      });
      if (uid) void bumpCloudStows(uid, key, count).catch(() => undefined);
    },
    [uid]
  );

  const stowDays = useMemo(() => mergeDays(localDays, cloudDays), [localDays, cloudDays]);
  const summary = useMemo(() => summarizeShift(items, ideas, stowDays, now), [items, ideas, stowDays, now]);

  // Rewards fire on change only, never for what was already there when the app opened
  const prev = useRef<{ day: string; today: number; rank: number; tasks: number; ideas: number } | null>(null);
  const notifyRef = useRef(notify);
  useEffect(() => {
    notifyRef.current = notify;
  }, [notify]);

  useEffect(() => {
    if (!ready) return;
    const day = summary.today.key;
    const today = summary.today.points;
    const rank = summary.rankIndex;

    let seen = readSeenBadges();
    if (!seen) {
      seen = new Set(summary.earned);
      writeSeenBadges(seen);
    }

    const before = prev.current;
    const { tasks, ideas: ideasToday } = summary.today;
    prev.current = { day, today, rank, tasks, ideas: ideasToday };
    if (!before || before.day !== day) return;

    const messages: string[] = [];
    if (today > before.today) {
      setGain({ id: Date.now(), amount: today - before.today });
      // A checked task or a finished idea gets its own line; stows stay quiet (they can come in bulk)
      if (ideasToday > before.ideas) messages.push(`רעיון הושלם · +${POINTS.idea} טון`);
      else if (tasks > before.tasks) messages.push(`משימה הושלמה · +${POINTS.task} טון (${today}/${DAILY_GOAL} היום)`);
      if (before.today < DAILY_GOAL && today >= DAILY_GOAL) {
        messages.push(`מכסת המשמרת הושלמה: ${today} טון היום`);
        honk(1.2);
      }
    }
    if (rank > before.rank) {
      messages.push(`דרגה חדשה: ${RANKS[rank].name}`);
      playTune();
    }
    const fresh = BADGES.filter((b) => summary.earned.has(b.id) && !seen.has(b.id));
    if (fresh.length) {
      for (const b of fresh) seen.add(b.id);
      writeSeenBadges(seen);
      messages.push(`אות חדש: ${fresh.map((b) => b.name).join(", ")}`);
    }
    if (messages.length) notifyRef.current(messages.join(" · "));
  }, [ready, summary]);

  return { summary, gain, recordStows };
}
