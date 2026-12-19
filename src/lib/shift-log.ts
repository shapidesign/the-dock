/**
 * Shift log: the harbor's progress system.
 *
 * Finished work earns tonnage ("טון"):
 *  - stowing an item out of "לא ממוין" into a crate
 *  - checking off a task on an export idea
 *  - marking an export idea done
 *
 * Tasks and ideas carry their own completedAt, so their history is derived from cloud data
 * and stays in step across devices. Stows have no timestamp on the item, so each stow is
 * counted per day in a small log (localStorage, plus users/{uid}/meta/shiftLog when the
 * Firestore rules allow it).
 */

import type { CargoItem, ExportIdea } from "@/lib/types";

export const POINTS = { stow: 2, task: 10, idea: 40 } as const;
export const DAILY_GOAL = 60;

export const RANKS = [
  { name: "חניך רציף", min: 0 },
  { name: "סוור", min: 100 },
  { name: "מלגזן", min: 300 },
  { name: "מנופאי", min: 700 },
  { name: "מפקח רציף", min: 1500 },
  { name: "רב־חובל", min: 3000 },
  { name: "מנהל נמל", min: 6000 },
  { name: "אדמירל", min: 12000 },
] as const;

export type DayCounts = Record<string, number>;

export interface DayTally {
  key: string;
  stows: number;
  tasks: number;
  ideas: number;
  points: number;
}

export interface BadgeDef {
  id: string;
  name: string;
  hint: string;
}

export const BADGES: BadgeDef[] = [
  { id: "first-stow", name: "שיבוץ ראשון", hint: "לשבץ פריט ראשון מ״לא ממוין״" },
  { id: "first-task", name: "וי ראשון", hint: "להשלים משימה ראשונה" },
  { id: "first-idea", name: "יצא לדרך", hint: "להשלים רעיון במחלקת הייצוא" },
  { id: "daily-goal", name: "משמרת מלאה", hint: `להגיע למכסה היומית (${DAILY_GOAL} טון)` },
  { id: "clear-quay", name: "רציף נקי", hint: "לרוקן את ״לא ממוין״" },
  { id: "stow-100", name: "מאה ארגזים", hint: "100 פריטים משובצים במכולות" },
  { id: "tasks-25", name: "רשימה סגורה", hint: "25 משימות שהושלמו" },
  { id: "streak-7", name: "שבוע על הרציף", hint: "7 ימים ברצף" },
  { id: "stow-1000", name: "נמל עמוס", hint: "1,000 פריטים משובצים במכולות" },
  { id: "streak-30", name: "ותיק הנמל", hint: "30 ימים ברצף" },
];

export function dayKey(ts: number): string {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function shiftDay(key: string, delta: number): string {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + delta, 12).getTime());
}

/** Per day, the larger count wins: the cloud log includes this device's stows once it syncs. */
export function mergeDays(a: DayCounts, b: DayCounts): DayCounts {
  const out: DayCounts = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
}

export interface ShiftSummary {
  total: number;
  today: DayTally;
  week: DayTally[];
  streak: number;
  /** True when today has no activity yet but yesterday did: the streak is still alive. */
  streakAtRisk: boolean;
  rankIndex: number;
  nextRankAt: number | null;
  sortedCount: number;
  unsortedCount: number;
  tasksDone: number;
  ideasDone: number;
  earned: Set<string>;
}

export function summarizeShift(
  items: CargoItem[],
  ideas: ExportIdea[],
  stowDays: DayCounts,
  now = Date.now()
): ShiftSummary {
  const tallies = new Map<string, DayTally>();
  const tally = (key: string) => {
    let t = tallies.get(key);
    if (!t) {
      t = { key, stows: 0, tasks: 0, ideas: 0, points: 0 };
      tallies.set(key, t);
    }
    return t;
  };

  for (const [key, n] of Object.entries(stowDays)) {
    if (n > 0) tally(key).stows += n;
  }
  let tasksDone = 0;
  let ideasDone = 0;
  for (const idea of ideas) {
    for (const task of idea.tasks ?? []) {
      if (!task.completedAt) continue;
      tasksDone += 1;
      tally(dayKey(task.completedAt)).tasks += 1;
    }
    if (idea.status === "done") {
      ideasDone += 1;
      if (idea.completedAt) tally(dayKey(idea.completedAt)).ideas += 1;
    }
  }
  for (const t of tallies.values()) {
    t.points = t.stows * POINTS.stow + t.tasks * POINTS.task + t.ideas * POINTS.idea;
  }

  const real = items.filter((i) => !i.synthetic);
  const sortedCount = real.filter((i) => i.crateIds.length > 0).length;
  const unsortedCount = real.length - sortedCount;
  // Items already sitting in crates count toward rank, so past sorting work is not lost
  const total = sortedCount * POINTS.stow + tasksDone * POINTS.task + ideasDone * POINTS.idea;

  const todayKey = dayKey(now);
  const today = tallies.get(todayKey) ?? { key: todayKey, stows: 0, tasks: 0, ideas: 0, points: 0 };
  const week: DayTally[] = [];
  for (let i = 6; i >= 0; i--) {
    const key = shiftDay(todayKey, -i);
    week.push(tallies.get(key) ?? { key, stows: 0, tasks: 0, ideas: 0, points: 0 });
  }

  const active = (key: string) => (tallies.get(key)?.points ?? 0) > 0;
  let cursor = active(todayKey) ? todayKey : shiftDay(todayKey, -1);
  let streak = 0;
  while (active(cursor)) {
    streak += 1;
    cursor = shiftDay(cursor, -1);
  }
  const streakAtRisk = streak > 0 && !active(todayKey);

  let rankIndex = 0;
  for (let i = 0; i < RANKS.length; i++) if (total >= RANKS[i].min) rankIndex = i;
  const nextRankAt = rankIndex + 1 < RANKS.length ? RANKS[rankIndex + 1].min : null;

  const anyStow = Object.values(stowDays).some((n) => n > 0);
  const bestDay = Math.max(0, ...Array.from(tallies.values(), (t) => t.points));
  const earned = new Set<string>();
  if (anyStow || sortedCount > 0) earned.add("first-stow");
  if (tasksDone > 0) earned.add("first-task");
  if (ideasDone > 0) earned.add("first-idea");
  if (bestDay >= DAILY_GOAL) earned.add("daily-goal");
  if (real.length > 0 && unsortedCount === 0) earned.add("clear-quay");
  if (sortedCount >= 100) earned.add("stow-100");
  if (tasksDone >= 25) earned.add("tasks-25");
  if (streak >= 7) earned.add("streak-7");
  if (sortedCount >= 1000) earned.add("stow-1000");
  if (streak >= 30) earned.add("streak-30");

  return {
    total,
    today,
    week,
    streak,
    streakAtRisk,
    rankIndex,
    nextRankAt,
    sortedCount,
    unsortedCount,
    tasksDone,
    ideasDone,
    earned,
  };
}

const LOCAL_KEY = "dock-shift-stows-v1";
const SEEN_KEY = "dock-shift-badges-v1";

export function readLocalStows(): DayCounts {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    if (!parsed || typeof parsed !== "object") return {};
    const out: DayCounts = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === "number" && v > 0) out[k] = v;
    }
    return out;
  } catch {
    return {};
  }
}

export function writeLocalStows(days: DayCounts) {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(days));
  } catch {}
}

export function readSeenBadges(): Set<string> | null {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    return raw ? new Set(JSON.parse(raw) as string[]) : null;
  } catch {
    return null;
  }
}

export function writeSeenBadges(ids: Set<string>) {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...ids]));
  } catch {}
}
