import type { ExportIdea, ExportStatus, ExportTask } from "@/lib/types";

export const EXPORT_STATUS_LABELS: Record<ExportStatus, string> = {
  draft: "טיוטה",
  active: "בעבודה",
  done: "הושלם",
};

const STATUSES = new Set<ExportStatus>(["draft", "active", "done"]);

export function exportId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function blankIdea(binId: string | null, now = Date.now()): ExportIdea {
  return {
    id: exportId("idea"),
    title: "רעיון חדש",
    body: "",
    tags: [],
    binId,
    status: "draft",
    tasks: [],
    attachments: [],
    cargoIds: [],
    createdAt: now,
    updatedAt: now,
    completedAt: null,
  };
}

/** Moving to הושלם stamps completion once. Leaving it clears the stamp. */
export function applyIdeaStatus<T extends { status: ExportStatus; completedAt: number | null; updatedAt: number }>(
  idea: T,
  status: ExportStatus,
  now: number
): T {
  const completedAt =
    status === "done" ? (idea.status === "done" && idea.completedAt ? idea.completedAt : now) : null;
  return { ...idea, status, completedAt, updatedAt: now };
}

/** Checking a task stamps completion. Unchecking clears it. Added-at stays. */
export function toggleExportTask(tasks: readonly ExportTask[], taskId: string, now: number): ExportTask[] {
  return tasks.map((task) =>
    task.id === taskId ? { ...task, completedAt: task.completedAt ? null : now } : task
  );
}

export function ideasForPlace(ideas: readonly ExportIdea[], binId: string | null): ExportIdea[] {
  return ideas
    .filter((idea) => (idea.binId ?? null) === binId)
    .slice()
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

function httpsOrNull(value: string | null | undefined): string | null {
  if (!value || value.length > 4096 || !/^https?:\/\//i.test(value)) return null;
  return value;
}

/** Keeps a saved idea inside the Firestore rules. */
export function clampIdea(idea: ExportIdea): ExportIdea {
  const title = idea.title.trim().slice(0, 200);
  return {
    ...idea,
    title: title || "רעיון",
    body: idea.body.slice(0, 20000),
    tags: idea.tags.map((tag) => tag.trim()).filter(Boolean).slice(0, 40),
    status: STATUSES.has(idea.status) ? idea.status : "draft",
    tasks: idea.tasks.slice(0, 80).map((task) => ({
      ...task,
      text: task.text.slice(0, 400),
    })),
    attachments: idea.attachments.slice(0, 20).map((att) => ({
      ...att,
      url: httpsOrNull(att.url),
      thumbUrl: httpsOrNull(att.thumbUrl),
      title: att.title ? att.title.slice(0, 300) : null,
      fileName: att.fileName ? att.fileName.slice(0, 300) : null,
      mimeType: att.mimeType ? att.mimeType.slice(0, 160) : null,
    })),
    cargoIds: [...new Set(idea.cargoIds)].slice(0, 40),
  };
}
