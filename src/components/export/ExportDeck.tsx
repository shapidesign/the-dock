"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { useModalDialog } from "@/hooks/useModalDialog";
import {
  Box,
  Check,
  ChevronLeft,
  Folder,
  Image as ImageIcon,
  Link2,
  Menu,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { CargoImg } from "@/components/cargo/CargoImg";
import { TagField } from "@/components/harbor/TagPill";
import {
  EXPORT_STATUS_LABELS,
  applyIdeaStatus,
  blankIdea,
  clampIdea,
  exportId,
  ideasForPlace,
  toggleExportTask,
} from "@/lib/export-ideas";
import { resolveVideoUrl, type CargoVideoSource } from "@/lib/dock-utils";
import { previewCandidates } from "@/lib/image-processing";
import { SIGNAL_SWATCHES } from "@/lib/types";
import type {
  CargoItem,
  ExportAttachment,
  ExportBin,
  ExportBinKind,
  ExportIdea,
  ExportStatus,
  Person,
} from "@/lib/types";

const FIELD =
  "min-h-11 w-full rounded-xl border border-white/10 bg-black/30 px-3 text-sm font-semibold text-[var(--harbor-ink)] placeholder:text-[var(--harbor-ink-muted)]";

function formatWhen(ts: number): string {
  return new Intl.DateTimeFormat("he-IL", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(ts);
}

function countIn(ideas: readonly ExportIdea[], binId: string | null): number {
  return ideas.reduce((n, idea) => n + ((idea.binId ?? null) === binId ? 1 : 0), 0);
}

function fileKind(file: File): "image" | "video" | null {
  if (file.type.startsWith("image/") || /\.(png|jpe?g|gif|webp|heic|heif|avif)$/i.test(file.name)) return "image";
  if (file.type.startsWith("video/") || /\.(mp4|m4v|mov|webm|ogv)$/i.test(file.name)) return "video";
  return null;
}

function httpsOrNull(value: unknown): string | null {
  return typeof value === "string" && value.length <= 4096 && /^https?:\/\//i.test(value) ? value : null;
}

export function ExportDeck({
  bins,
  ideas,
  items,
  people,
  binId,
  ideaId,
  suspendEscape,
  onSelectBin,
  onOpenIdea,
  onCreateBin,
  onRenameBin,
  onDeleteBin,
  onSaveIdea,
  onDeleteIdea,
  onAttachFile,
  onReleaseFiles,
  onOpenCargo,
}: {
  bins: ExportBin[];
  ideas: ExportIdea[];
  items: CargoItem[];
  people: Person[];
  binId: string | null;
  ideaId: string | null;
  suspendEscape: boolean;
  onSelectBin: (id: string | null) => void;
  onOpenIdea: (id: string | null) => void;
  onCreateBin: (input: { kind: ExportBinKind; parentId: string | null; name: string }) => void;
  onRenameBin: (bin: ExportBin, name: string) => void;
  onDeleteBin: (binId: string) => void;
  onSaveIdea: (idea: ExportIdea) => void;
  onDeleteIdea: (ideaId: string) => void;
  onAttachFile: (ideaId: string, file: File, kind: "image" | "video") => Promise<ExportAttachment | null>;
  onReleaseFiles: (paths: Array<string | null | undefined>) => void;
  onOpenCargo: (cargoId: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [treeOpen, setTreeOpen] = useState(false);
  const treeRef = useModalDialog<HTMLDivElement>(treeOpen, () => setTreeOpen(false));
  const bin = bins.find((b) => b.id === binId) ?? null;
  const parent = bin?.parentId ? bins.find((b) => b.id === bin.parentId) ?? null : null;
  const folder = bin?.kind === "folder" ? bin : parent;
  const openIdea = ideas.find((idea) => idea.id === ideaId) ?? null;
  const q = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      ideasForPlace(ideas, bin?.id ?? null).filter((idea) => {
        if (!q) return true;
        return `${idea.title}\n${idea.body}\n${idea.tags.join(" ")}`.toLowerCase().includes(q);
      }),
    [bin?.id, ideas, q]
  );
  const childBoxes = folder
    ? bins.filter((b) => b.parentId === folder.id).slice().sort((a, b) => a.order - b.order)
    : [];

  useEffect(() => {
    if (suspendEscape) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (treeOpen) {
        setTreeOpen(false);
        return;
      }
      if (ideaId) onOpenIdea(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ideaId, onOpenIdea, suspendEscape, treeOpen]);

  const selectBin = (id: string | null) => {
    onSelectBin(id);
    setTreeOpen(false);
  };

  return (
    <div className="fixed inset-0 z-20 flex bg-[var(--harbor-bg)] pt-[calc(60px+env(safe-area-inset-top))]">
      <aside className="hidden w-72 shrink-0 overflow-y-auto border-e border-white/10 md:block">
        <BinTree
          bins={bins}
          ideas={ideas}
          binId={bin?.id ?? null}
          onSelect={selectBin}
          onCreateBin={onCreateBin}
          onRenameBin={onRenameBin}
          onDeleteBin={onDeleteBin}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-2 border-b border-white/8 px-3 py-3 sm:px-5">
          <button
            type="button"
            onClick={() => setTreeOpen(true)}
            className="inline-flex h-11 items-center gap-1.5 rounded-full bg-white/8 px-3 text-sm font-bold md:hidden cursor-pointer"
          >
            <Menu className="h-4 w-4" />
            תיקיות
          </button>
          <PlaceCrumb bin={bin} parent={parent} onSelect={selectBin} />
          <div className="relative min-w-[160px] flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--harbor-ink-muted)]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="חיפוש רעיון"
              aria-label="חיפוש רעיון"
              className={`${FIELD} ps-9`}
            />
          </div>
          <button
            type="button"
            onClick={() => {
              const idea = blankIdea(bin?.id ?? null);
              onSaveIdea(idea);
              onOpenIdea(idea.id);
            }}
            className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[var(--signal-buoy)] px-3.5 text-sm font-extrabold text-[#090A0C] cursor-pointer"
          >
            <Plus className="h-4 w-4 stroke-[2.6]" />
            רעיון
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5">
          {bin?.kind === "folder" && childBoxes.length > 0 && (
            <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
              {childBoxes.map((box) => (
                <button
                  key={box.id}
                  type="button"
                  onClick={() => selectBin(box.id)}
                  className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-white/8 px-3 text-sm font-bold hover:bg-white/14 cursor-pointer"
                >
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: SIGNAL_SWATCHES[box.color].bg }} />
                  <bdi>{box.name}</bdi>
                  <span className="tabular-nums text-xs text-[var(--harbor-ink-muted)]">{countIn(ideas, box.id)}</span>
                </button>
              ))}
            </div>
          )}

          {visible.length === 0 ? (
            q ? (
              <p className="py-16 text-center text-sm font-semibold text-[var(--harbor-ink-secondary)]">אין רעיונות תואמים</p>
            ) : (
              <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
                <p className="text-base font-semibold text-[var(--harbor-ink)]">אין כאן רעיונות עדיין</p>
                <p className="text-sm leading-relaxed text-[var(--harbor-ink-secondary)]">
                  מחלקת הייצוא היא המקום להפוך השראה לעבודה: רעיון הוא כרטיס עם טקסט, משימות וקבצים, שאפשר לקשר אליו פריטים מהנמל.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const idea = blankIdea(bin?.id ?? null);
                    onSaveIdea(idea);
                    onOpenIdea(idea.id);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[var(--signal-buoy)] px-4 text-sm font-extrabold text-[#090A0C] cursor-pointer"
                >
                  <Plus className="h-4 w-4 stroke-[2.6]" aria-hidden="true" />
                  רעיון ראשון
                </button>
              </div>
            )
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((idea) => (
                <li key={idea.id}>
                  <IdeaCard idea={idea} onOpen={() => onOpenIdea(idea.id)} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {typeof document !== "undefined" &&
        createPortal(
          <>
      <AnimatePresence>
        {treeOpen && (
          <motion.div
            className="fixed inset-0 z-[70] bg-black/55 md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setTreeOpen(false)}
          >
            <motion.div
              ref={treeRef}
              role="dialog"
              aria-modal="true"
              aria-label="תיקיות"
              onClick={(e) => e.stopPropagation()}
              initial={{ x: 24, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: 24, opacity: 0 }}
              className="absolute inset-y-0 start-0 flex w-[min(100%,320px)] flex-col bg-[var(--harbor-hull)] pt-[env(safe-area-inset-top)]"
            >
              <div className="flex items-center justify-between px-3 py-3">
                <span className="text-sm font-extrabold">תיקיות</span>
                <button type="button" onClick={() => setTreeOpen(false)} aria-label="סגור" className="flex size-11 items-center justify-center rounded-full hover:bg-white/8 cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">
                <BinTree
                  bins={bins}
                  ideas={ideas}
                  binId={bin?.id ?? null}
                  onSelect={selectBin}
                  onCreateBin={onCreateBin}
                  onRenameBin={onRenameBin}
                  onDeleteBin={onDeleteBin}
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {openIdea && (
          <IdeaSheet
            key={openIdea.id}
            idea={openIdea}
            bins={bins}
            items={items}
            people={people}
            onClose={() => onOpenIdea(null)}
            onSave={onSaveIdea}
            onDelete={() => {
              onDeleteIdea(openIdea.id);
              onOpenIdea(null);
            }}
            onAttachFile={onAttachFile}
            onReleaseFiles={onReleaseFiles}
            onOpenCargo={onOpenCargo}
          />
        )}
      </AnimatePresence>
          </>,
          document.body
        )}
    </div>
  );
}

function PlaceCrumb({
  bin,
  parent,
  onSelect,
}: {
  bin: ExportBin | null;
  parent: ExportBin | null;
  onSelect: (id: string | null) => void;
}) {
  return (
    <nav aria-label="מיקום במחלקה" className="flex min-w-0 items-center gap-0.5 text-sm font-bold">
      {!bin && (
        <span className="truncate rounded-full bg-white/10 px-2.5 py-2" aria-current="location">
          בלי תיקייה
        </span>
      )}
      {bin?.kind === "box" && parent && (
        <button type="button" onClick={() => onSelect(parent.id)} className="max-w-[28vw] truncate rounded-full px-2.5 py-2 text-[var(--harbor-ink-secondary)] hover:bg-white/8 cursor-pointer">
          <bdi>{parent.name}</bdi>
        </button>
      )}
      {bin?.kind === "box" && <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-white/25" />}
      {bin && (
        <span className="max-w-[34vw] truncate rounded-full bg-white/10 px-2.5 py-2" aria-current="location">
          <bdi>{bin.name}</bdi>
        </span>
      )}
    </nav>
  );
}

function IdeaCard({ idea, onOpen }: { idea: ExportIdea; onOpen: () => void }) {
  const done = idea.tasks.filter((task) => task.completedAt).length;
  const cover = idea.attachments.find((att) => att.kind === "image" && (att.thumbUrl || att.url));
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex h-full w-full flex-col gap-2 rounded-2xl border border-white/10 bg-[var(--harbor-hull)] p-3 text-start hover:bg-[var(--harbor-berth)] cursor-pointer"
    >
      <span className="flex items-start justify-between gap-2">
        <span dir="auto" className="line-clamp-2 text-base font-extrabold leading-snug">
          {idea.title}
        </span>
        <StatusPill status={idea.status} />
      </span>
      {idea.body.trim() && (
        <span dir="auto" className="line-clamp-3 text-sm font-medium leading-relaxed text-[var(--harbor-ink-secondary)]">
          {idea.body}
        </span>
      )}
      {cover && (
        <CargoImg srcs={[cover.thumbUrl, cover.url].filter((u): u is string => Boolean(u))} className="h-28 w-full rounded-xl object-cover" />
      )}
      {idea.tags.length > 0 && (
        <span className="flex flex-wrap gap-1">
          {idea.tags.slice(0, 3).map((tag) => (
            <span key={tag} className="rounded-full bg-white/8 px-2 py-0.5 text-xs font-semibold text-[var(--harbor-ink-secondary)]">
              <bdi>{tag}</bdi>
            </span>
          ))}
        </span>
      )}
      <span className="mt-auto flex items-center justify-between gap-2 text-xs font-semibold text-[var(--harbor-ink-muted)]">
        <span>נוסף {formatWhen(idea.createdAt)}</span>
        <span className="flex items-center gap-2">
          {idea.tasks.length > 0 && (
            <span className="tabular-nums">
              {done}/{idea.tasks.length}
            </span>
          )}
          {idea.cargoIds.length > 0 && <span className="tabular-nums">{idea.cargoIds.length} מהנמל</span>}
        </span>
      </span>
    </button>
  );
}

function StatusPill({ status }: { status: ExportStatus }) {
  const tone =
    status === "done"
      ? "bg-[var(--signal-green)]/15 text-[var(--signal-green)]"
      : status === "active"
        ? "bg-[var(--signal-orange)]/15 text-[var(--signal-orange)]"
        : "bg-white/8 text-[var(--harbor-ink-secondary)]";
  return <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-bold ${tone}`}>{EXPORT_STATUS_LABELS[status]}</span>;
}

function BinTree({
  bins,
  ideas,
  binId,
  onSelect,
  onCreateBin,
  onRenameBin,
  onDeleteBin,
}: {
  bins: ExportBin[];
  ideas: ExportIdea[];
  binId: string | null;
  onSelect: (id: string | null) => void;
  onCreateBin: (input: { kind: ExportBinKind; parentId: string | null; name: string }) => void;
  onRenameBin: (bin: ExportBin, name: string) => void;
  onDeleteBin: (binId: string) => void;
}) {
  const [draft, setDraft] = useState<{ kind: ExportBinKind; parentId: string | null } | null>(null);
  const [draftName, setDraftName] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameName, setRenameName] = useState("");
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const folders = bins.filter((b) => b.kind === "folder").slice().sort((a, b) => a.order - b.order);

  const commitDraft = () => {
    const name = draftName.trim();
    if (!draft || !name) {
      setDraft(null);
      return;
    }
    onCreateBin({ ...draft, name: name.slice(0, 80) });
    setDraft(null);
    setDraftName("");
  };

  return (
    <div className="flex flex-col gap-1 p-3">
      <TreeRow
        active={binId === null}
        label="בלי תיקייה"
        count={countIn(ideas, null)}
        icon={<Folder className="h-4 w-4" />}
        onClick={() => onSelect(null)}
      />
      {folders.map((folder) => {
        const boxes = bins.filter((b) => b.parentId === folder.id).slice().sort((a, b) => a.order - b.order);
        return (
          <div key={folder.id} className="flex flex-col gap-1">
            <BinRow
              bin={folder}
              active={binId === folder.id}
              count={countIn(ideas, folder.id)}
              renaming={renaming === folder.id}
              renameName={renameName}
              confirm={confirmId === folder.id}
              confirmText="הארגזים שבפנים יימחקו. הרעיונות יישארו בלי תיקייה."
              onSelect={() => onSelect(folder.id)}
              onStartRename={() => {
                setRenaming(folder.id);
                setRenameName(folder.name);
              }}
              onRenameName={setRenameName}
              onCommitRename={() => {
                const name = renameName.trim();
                if (name && name !== folder.name) onRenameBin(folder, name.slice(0, 80));
                setRenaming(null);
              }}
              onCancelRename={() => setRenaming(null)}
              onAskDelete={() => setConfirmId(folder.id)}
              onCancelDelete={() => setConfirmId(null)}
              onDelete={() => {
                setConfirmId(null);
                onDeleteBin(folder.id);
              }}
              extra={
                <button
                  type="button"
                  aria-label={`ארגז חדש ב${folder.name}`}
                  onClick={() => {
                    setDraft({ kind: "box", parentId: folder.id });
                    setDraftName("");
                  }}
                  className="flex size-9 items-center justify-center rounded-full text-[var(--harbor-ink-secondary)] hover:bg-white/10 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              }
            />
            {boxes.map((box) => (
              <div key={box.id} className="ps-4">
                <BinRow
                  bin={box}
                  active={binId === box.id}
                  count={countIn(ideas, box.id)}
                  renaming={renaming === box.id}
                  renameName={renameName}
                  confirm={confirmId === box.id}
                  confirmText="הרעיונות יעברו לתיקייה."
                  onSelect={() => onSelect(box.id)}
                  onStartRename={() => {
                    setRenaming(box.id);
                    setRenameName(box.name);
                  }}
                  onRenameName={setRenameName}
                  onCommitRename={() => {
                    const name = renameName.trim();
                    if (name && name !== box.name) onRenameBin(box, name.slice(0, 80));
                    setRenaming(null);
                  }}
                  onCancelRename={() => setRenaming(null)}
                  onAskDelete={() => setConfirmId(box.id)}
                  onCancelDelete={() => setConfirmId(null)}
                  onDelete={() => {
                    setConfirmId(null);
                    onDeleteBin(box.id);
                  }}
                />
              </div>
            ))}
            {draft?.kind === "box" && draft.parentId === folder.id && (
              <div className="ps-4">
                <NameDraft
                  placeholder="שם הארגז"
                  value={draftName}
                  onChange={setDraftName}
                  onCommit={commitDraft}
                  onCancel={() => setDraft(null)}
                />
              </div>
            )}
          </div>
        );
      })}
      {draft?.kind === "folder" ? (
        <NameDraft
          placeholder="שם התיקייה"
          value={draftName}
          onChange={setDraftName}
          onCommit={commitDraft}
          onCancel={() => setDraft(null)}
        />
      ) : (
        <button
          type="button"
          onClick={() => {
            setDraft({ kind: "folder", parentId: null });
            setDraftName("");
          }}
          className="mt-1 inline-flex h-11 items-center gap-2 rounded-xl px-2 text-sm font-bold text-[var(--harbor-ink-secondary)] hover:bg-white/8 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          תיקייה חדשה
        </button>
      )}
    </div>
  );
}

function TreeRow({
  active,
  label,
  count,
  icon,
  onClick,
}: {
  active: boolean;
  label: string;
  count: number;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "location" : undefined}
      className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-2 text-start text-sm font-bold cursor-pointer ${active ? "bg-white/10" : "hover:bg-white/6"}`}
    >
      {icon}
      <span className="truncate">{label}</span>
      <span className="ms-auto tabular-nums text-xs text-[var(--harbor-ink-muted)]">{count}</span>
    </button>
  );
}

function BinRow({
  bin,
  active,
  count,
  renaming,
  renameName,
  confirm,
  confirmText,
  extra,
  onSelect,
  onStartRename,
  onRenameName,
  onCommitRename,
  onCancelRename,
  onAskDelete,
  onCancelDelete,
  onDelete,
}: {
  bin: ExportBin;
  active: boolean;
  count: number;
  renaming: boolean;
  renameName: string;
  confirm: boolean;
  confirmText: string;
  extra?: React.ReactNode;
  onSelect: () => void;
  onStartRename: () => void;
  onRenameName: (name: string) => void;
  onCommitRename: () => void;
  onCancelRename: () => void;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onDelete: () => void;
}) {
  const sw = SIGNAL_SWATCHES[bin.color];
  const skipBlur = useRef(false);
  if (confirm) {
    return (
      <div className="rounded-xl bg-[var(--status-danger)]/12 p-2">
        <p className="text-xs font-semibold leading-relaxed">{confirmText}</p>
        <div className="mt-2 flex gap-2">
          <button type="button" onClick={onCancelDelete} className="h-9 rounded-lg px-2 text-xs font-semibold cursor-pointer">
            ביטול
          </button>
          <button type="button" onClick={onDelete} className="h-9 rounded-lg bg-[var(--status-danger-solid)] px-3 text-xs font-bold text-white cursor-pointer">
            מחק
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className={`flex min-h-11 items-center gap-1 rounded-xl pe-1 ${active ? "bg-white/10" : "hover:bg-white/6"}`}>
      {renaming ? (
        <input
          autoFocus
          value={renameName}
          onChange={(e) => onRenameName(e.target.value)}
          onBlur={() => {
            if (skipBlur.current) return;
            onCommitRename();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") onCommitRename();
            if (e.key === "Escape") {
              e.stopPropagation();
              e.preventDefault();
              skipBlur.current = true;
              onCancelRename();
            }
          }}
          aria-label="שם"
          maxLength={80}
          className="min-h-10 min-w-0 flex-1 rounded-lg bg-black/30 px-2 text-sm font-bold"
        />
      ) : (
        <button type="button" onClick={onSelect} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 px-2 text-start text-sm font-bold cursor-pointer">
          <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: sw.bg }} />
          {bin.kind === "box" ? <Box className="h-3.5 w-3.5 shrink-0 opacity-70" /> : <Folder className="h-3.5 w-3.5 shrink-0 opacity-70" />}
          <bdi className="min-w-0 break-words [overflow-wrap:anywhere] py-1 leading-snug">{bin.name}</bdi>
          <span className="ms-auto tabular-nums text-xs text-[var(--harbor-ink-muted)]">{count}</span>
        </button>
      )}
      {active && !renaming && (
        <button type="button" onClick={onStartRename} aria-label={`שנה שם ${bin.name}`} className="hit-44 relative flex size-9 items-center justify-center rounded-full hover:bg-white/10 cursor-pointer">
          <Pencil className="h-3.5 w-3.5" />
        </button>
      )}
      {extra}
      {active && !renaming && (
        <button type="button" onClick={onAskDelete} aria-label={`מחק ${bin.name}`} className="hit-44 relative flex size-9 items-center justify-center rounded-full text-[var(--status-danger)] hover:bg-[var(--status-danger)]/12 cursor-pointer">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

function NameDraft({
  placeholder,
  value,
  onChange,
  onCommit,
  onCancel,
}: {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onCommit: () => void;
  onCancel: () => void;
}) {
  const skipBlur = useRef(false);
  return (
    <input
      autoFocus
      value={value}
      placeholder={placeholder}
      aria-label={placeholder}
      maxLength={80}
      onChange={(e) => onChange(e.target.value)}
      onBlur={() => {
        if (skipBlur.current) return;
        onCommit();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") onCommit();
        if (e.key === "Escape") {
          e.stopPropagation();
          skipBlur.current = true;
          onCancel();
        }
      }}
      className={FIELD}
    />
  );
}

function IdeaSheet({
  idea,
  bins,
  items,
  people,
  onClose,
  onSave,
  onDelete,
  onAttachFile,
  onReleaseFiles,
  onOpenCargo,
}: {
  idea: ExportIdea;
  bins: ExportBin[];
  items: CargoItem[];
  people: Person[];
  onClose: () => void;
  onSave: (idea: ExportIdea) => void;
  onDelete: () => void;
  onAttachFile: (ideaId: string, file: File, kind: "image" | "video") => Promise<ExportAttachment | null>;
  onReleaseFiles: (paths: Array<string | null | undefined>) => void;
  onOpenCargo: (cargoId: string) => void;
}) {
  const [draft, setDraft] = useState(idea);
  const sheetRef = useModalDialog<HTMLDivElement>(true, onClose);
  const draftRef = useRef(draft);
  const saveRef = useRef(onSave);
  const timer = useRef<number | null>(null);
  useEffect(() => {
    saveRef.current = onSave;
  }, [onSave]);
  const [taskText, setTaskText] = useState("");
  const [linkMode, setLinkMode] = useState<null | "link" | "video">(null);
  const [linkUrl, setLinkUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [picker, setPicker] = useState("");
  const imageRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const discardRef = useRef(false);
  const [pending, setPending] = useState(false);
  const folders = bins.filter((b) => b.kind === "folder").slice().sort((a, b) => a.order - b.order);

  const flush = (next: ExportIdea) => {
    saveRef.current(clampIdea(next));
    setPending(false);
  };

  const saveNow = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    flush(draftRef.current);
  };

  const queue = (next: ExportIdea, immediate = false) => {
    draftRef.current = next;
    setDraft(next);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    if (!next.title.trim()) {
      if (immediate) {
        const stored = clampIdea(next);
        draftRef.current = stored;
        setDraft(stored);
        saveRef.current(stored);
      }
      return;
    }
    if (immediate) {
      flush(next);
      return;
    }
    setPending(true);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      flush(draftRef.current);
    }, 450);
  };

  useEffect(
    () => () => {
      if (discardRef.current) return;
      if (timer.current) {
        window.clearTimeout(timer.current);
        saveRef.current(clampIdea(draftRef.current));
      } else if (!draftRef.current.title.trim()) {
        saveRef.current(clampIdea(draftRef.current));
      }
    },
    []
  );

  const addFiles = async (files: File[], forced?: "image" | "video") => {
    setBusy(true);
    try {
      for (const file of files) {
        if (draftRef.current.attachments.length >= 20) break;
        const kind = forced ?? fileKind(file);
        if (!kind) continue;
        const att = await onAttachFile(draftRef.current.id, file, kind);
        if (!att) continue;
        queue({ ...draftRef.current, attachments: [...draftRef.current.attachments, att] }, true);
      }
    } finally {
      setBusy(false);
    }
  };

  const addUrl = async (raw: string, forceVideo: boolean) => {
    const url = raw.trim();
    if (!/^https?:\/\//i.test(url) || draftRef.current.attachments.length >= 20) return;
    setBusy(true);
    try {
      const res = await fetch("/api/unfurl", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      }).catch(() => null);
      const meta = res?.ok
        ? ((await res.json()) as {
            url?: string;
            title?: string;
            previewImage?: string | null;
            video?: CargoVideoSource | null;
          })
        : null;
      const page = meta?.url && /^https?:\/\//i.test(meta.url) ? meta.url : url;
      const sync = resolveVideoUrl(page);
      const probed = meta?.video ?? null;
      const playable = Boolean(sync || probed);
      const kind = forceVideo || playable ? "video" : "link";
      const storedUrl = kind === "video" && !sync && probed?.kind === "video" ? probed.src : page;
      const att: ExportAttachment = {
        id: exportId("att"),
        kind,
        url: httpsOrNull(storedUrl),
        storagePath: null,
        thumbUrl: httpsOrNull(meta?.previewImage) || httpsOrNull(sync?.thumbUrl) || httpsOrNull(probed?.thumbUrl),
        title: meta?.title ? meta.title.slice(0, 300) : null,
        mimeType: null,
        fileName: null,
      };
      queue({ ...draftRef.current, attachments: [...draftRef.current.attachments, att] }, true);
      setLinkMode(null);
      setLinkUrl("");
    } finally {
      setBusy(false);
    }
  };

  const addTask = () => {
    const text = taskText.trim();
    if (!text || draft.tasks.length >= 80) return;
    queue(
      {
        ...draftRef.current,
        tasks: [
          ...draftRef.current.tasks,
          { id: exportId("task"), text: text.slice(0, 400), createdAt: Date.now(), completedAt: null },
        ],
      },
      true
    );
    setTaskText("");
  };

  const linked = new Set(draft.cargoIds);
  const pickerQuery = picker.trim().toLowerCase();
  const pickerHits = items
    .filter((item) => !linked.has(item.id))
    .filter((item) => {
      if (!pickerQuery) return true;
      return `${item.title}\n${item.tags.join(" ")}\n${item.creatorNames.join(" ")}`.toLowerCase().includes(pickerQuery);
    })
    .slice(0, 30);

  return (
    <motion.div
      className="fixed inset-0 z-[80] flex justify-end bg-black/50"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={draft.title || "רעיון"}
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-[520px] flex-col overflow-y-auto bg-[var(--harbor-hull)] shadow-[var(--shadow-sheet)]"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-white/8 bg-[var(--harbor-hull)] px-4 py-3">
          <div className="min-w-0 text-xs font-semibold text-[var(--harbor-ink-muted)]">
            <div>נוסף {formatWhen(idea.createdAt)}</div>
            {draft.completedAt && <div>הושלם {formatWhen(draft.completedAt)}</div>}
          </div>
          <button type="button" onClick={onClose} aria-label="סגור" className="flex size-11 items-center justify-center rounded-full hover:bg-white/10 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col gap-5 px-4 py-4 pb-6">
          <input
            autoFocus
            dir="auto"
            value={draft.title}
            maxLength={200}
            aria-label="כותרת"
            onChange={(e) => queue({ ...draftRef.current, title: e.target.value })}
            className="w-full bg-transparent text-2xl font-extrabold leading-tight outline-none"
          />
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="סטטוס ביצוע">
            {(["draft", "active", "done"] as const).map((status) => (
              <button
                key={status}
                type="button"
                role="radio"
                aria-checked={draft.status === status}
                onClick={() => queue(applyIdeaStatus(draftRef.current, status, Date.now()), true)}
                className={`h-10 rounded-full px-3 text-sm font-extrabold cursor-pointer ${
                  draft.status === status ? "bg-white text-[#090A0C]" : "bg-white/8 text-[var(--harbor-ink-secondary)]"
                }`}
              >
                {EXPORT_STATUS_LABELS[status]}
              </button>
            ))}
          </div>

          <label className="block text-xs font-semibold text-[var(--harbor-ink-secondary)]">
            מיקום
            <select
              value={draft.binId ?? ""}
              onChange={(e) => queue({ ...draftRef.current, binId: e.target.value || null }, true)}
              className={`${FIELD} mt-1.5`}
            >
              <option value="">בלי תיקייה</option>
              {folders.map((folder) => (
                <React.Fragment key={folder.id}>
                  <option value={folder.id}>{folder.name}</option>
                  {bins
                    .filter((box) => box.parentId === folder.id)
                    .map((box) => (
                      <option key={box.id} value={box.id}>
                        {folder.name} / {box.name}
                      </option>
                    ))}
                </React.Fragment>
              ))}
            </select>
          </label>

          <textarea
            dir="auto"
            value={draft.body}
            maxLength={20000}
            aria-label="הרעיון"
            placeholder="כתוב את הרעיון"
            onChange={(e) => queue({ ...draftRef.current, body: e.target.value })}
            className="min-h-36 w-full resize-y rounded-xl border border-white/10 bg-black/30 p-3 text-sm leading-relaxed outline-none"
          />

          <TagField
            label="תגיות"
            tags={draft.tags}
            onChange={(tags) => queue({ ...draftRef.current, tags }, true)}
            items={items}
            people={people}
            text={`${draft.title}\n${draft.body}`}
          />

          <section
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes("Files")) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              void addFiles(Array.from(e.dataTransfer.files));
            }}
          >
            <h3 className="mb-2 text-xs font-semibold text-[var(--harbor-ink-secondary)]">צרופות</h3>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={busy || draft.attachments.length >= 20} onClick={() => imageRef.current?.click()} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-white/8 px-3 text-sm font-bold disabled:opacity-40 cursor-pointer">
                <ImageIcon className="h-4 w-4" />
                תמונה
              </button>
              <button type="button" disabled={busy || draft.attachments.length >= 20} onClick={() => setLinkMode(linkMode === "link" ? null : "link")} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-white/8 px-3 text-sm font-bold disabled:opacity-40 cursor-pointer">
                <Link2 className="h-4 w-4" />
                קישור
              </button>
              <button type="button" disabled={busy || draft.attachments.length >= 20} onClick={() => setLinkMode(linkMode === "video" ? null : "video")} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-white/8 px-3 text-sm font-bold disabled:opacity-40 cursor-pointer">
                <Video className="h-4 w-4" />
                סרטון
              </button>
              <button type="button" disabled={busy || draft.attachments.length >= 20} onClick={() => videoRef.current?.click()} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-white/8 px-3 text-sm font-bold disabled:opacity-40 cursor-pointer">
                קובץ וידאו
              </button>
            </div>
            <input ref={imageRef} type="file" accept="image/*" multiple hidden onChange={(e) => { void addFiles(Array.from(e.target.files ?? []), "image"); e.target.value = ""; }} />
            <input ref={videoRef} type="file" accept="video/*" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) void addFiles([file], "video"); e.target.value = ""; }} />
            {linkMode && (
              <form
                className="mt-2 flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void addUrl(linkUrl, linkMode === "video");
                }}
              >
                <input
                  autoFocus
                  dir="ltr"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://"
                  aria-label={linkMode === "video" ? "כתובת סרטון" : "כתובת קישור"}
                  className={FIELD}
                />
                <button type="submit" disabled={busy} className="h-11 shrink-0 rounded-xl bg-[var(--signal-buoy)] px-3 text-sm font-extrabold text-[#090A0C] disabled:opacity-40 cursor-pointer">
                  הוסף
                </button>
              </form>
            )}
            <ul className="mt-3 flex flex-col gap-3">
              {draft.attachments.map((att) => (
                <li key={att.id} className="relative">
                  <AttachmentView att={att} />
                  <button
                    type="button"
                    aria-label="הסר צרופה"
                    onClick={() => {
                      onReleaseFiles([att.storagePath]);
                      queue(
                        { ...draftRef.current, attachments: draftRef.current.attachments.filter((a) => a.id !== att.id) },
                        true
                      );
                    }}
                    className="absolute top-2 end-2 flex size-9 items-center justify-center rounded-full bg-black/70 text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3 className="mb-2 text-xs font-semibold text-[var(--harbor-ink-secondary)]">משימות</h3>
            <ul className="flex flex-col gap-2">
              {draft.tasks.map((task) => (
                <li key={task.id} className="flex items-start gap-2">
                  <button
                    type="button"
                    aria-pressed={Boolean(task.completedAt)}
                    aria-label={task.completedAt ? "סמן כלא הושלם" : "סמן כהושלם"}
                    onClick={() =>
                      queue({ ...draftRef.current, tasks: toggleExportTask(draftRef.current.tasks, task.id, Date.now()) }, true)
                    }
                    className={`mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-md border cursor-pointer ${
                      task.completedAt ? "border-[var(--signal-green)] bg-[var(--signal-green)] text-[#071309]" : "border-white/20"
                    }`}
                  >
                    {task.completedAt && <Check className="h-4 w-4" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p dir="auto" className={`text-sm font-semibold ${task.completedAt ? "text-[var(--harbor-ink-muted)] line-through" : ""}`}>
                      {task.text}
                    </p>
                    <p className="text-xs font-semibold text-[var(--harbor-ink-muted)]">
                      נוסף {formatWhen(task.createdAt)}
                      {task.completedAt ? ` · הושלם ${formatWhen(task.completedAt)}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="מחק משימה"
                    onClick={() =>
                      queue(
                        { ...draftRef.current, tasks: draftRef.current.tasks.filter((t) => t.id !== task.id) },
                        true
                      )
                    }
                    className="flex size-9 items-center justify-center rounded-full text-[var(--harbor-ink-muted)] hover:bg-white/8 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                addTask();
              }}
            >
              <input
                value={taskText}
                onChange={(e) => setTaskText(e.target.value)}
                placeholder="משימה חדשה"
                aria-label="משימה חדשה"
                maxLength={400}
                className={FIELD}
              />
              <button type="submit" aria-label="הוסף משימה" className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/8 cursor-pointer">
                <Plus className="h-4 w-4" />
              </button>
            </form>
          </section>

          <section>
            <h3 className="mb-2 text-xs font-semibold text-[var(--harbor-ink-secondary)]">מהנמל</h3>
            <ul className="flex flex-col gap-2">
              {draft.cargoIds.map((id) => {
                const item = items.find((candidate) => candidate.id === id);
                return (
                  <li key={id} className="flex items-center gap-2 rounded-xl bg-white/5 p-1.5">
                    {item ? (
                      <button type="button" onClick={() => onOpenCargo(item.id)} className="flex min-w-0 flex-1 items-center gap-2 text-start cursor-pointer">
                        <CargoThumb item={item} />
                        <span className="min-w-0">
                          <span dir="auto" className="block truncate text-sm font-bold">{item.title}</span>
                          <span className="text-xs font-semibold text-[var(--harbor-ink-muted)]">{cargoKindLabel(item.kind)}</span>
                        </span>
                      </button>
                    ) : (
                      <span className="min-w-0 flex-1 px-1 text-sm font-semibold text-[var(--harbor-ink-muted)]">הפריט כבר לא בנמל</span>
                    )}
                    <button
                      type="button"
                      aria-label="נתק מהרעיון"
                      onClick={() =>
                        queue(
                          { ...draftRef.current, cargoIds: draftRef.current.cargoIds.filter((cargoId) => cargoId !== id) },
                          true
                        )
                      }
                      className="flex size-9 items-center justify-center rounded-full hover:bg-white/10 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
            <input
              value={picker}
              onChange={(e) => setPicker(e.target.value)}
              placeholder="חפש בנמל כדי לקשר"
              aria-label="חפש בנמל כדי לקשר"
              className={`${FIELD} mt-2`}
            />
            {picker.trim() && (
              <ul className="mt-2 max-h-64 overflow-y-auto rounded-xl border border-white/10">
                {pickerHits.length === 0 && (
                  <li className="px-3 py-3 text-sm font-semibold text-[var(--harbor-ink-muted)]">אין פריטים תואמים</li>
                )}
                {pickerHits.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        queue({ ...draftRef.current, cargoIds: [...draftRef.current.cargoIds, item.id].slice(0, 40) }, true);
                        setPicker("");
                      }}
                      className="flex w-full items-center gap-2 px-2 py-2 text-start hover:bg-white/8 cursor-pointer"
                    >
                      <CargoThumb item={item} />
                      <span className="min-w-0">
                        <span dir="auto" className="block truncate text-sm font-bold">{item.title}</span>
                        <span className="text-xs font-semibold text-[var(--harbor-ink-muted)]">{cargoKindLabel(item.kind)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {!confirmDelete ? (
            <button type="button" onClick={() => setConfirmDelete(true)} className="inline-flex h-11 items-center gap-1.5 self-start rounded-xl px-2 text-sm font-bold text-[var(--status-danger)] cursor-pointer">
              <Trash2 className="h-4 w-4" />
              מחק רעיון
            </button>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--status-danger)]/12 p-3">
              <span className="text-sm font-semibold">למחוק את הרעיון?</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => setConfirmDelete(false)} className="h-10 rounded-lg px-3 text-sm font-bold cursor-pointer">
                  ביטול
                </button>
                <button
                  type="button"
                  onClick={() => {
                    discardRef.current = true;
                    if (timer.current) window.clearTimeout(timer.current);
                    timer.current = null;
                    onDelete();
                  }}
                  className="h-10 rounded-lg bg-[var(--status-danger-solid)] px-3 text-sm font-extrabold text-white cursor-pointer"
                >
                  מחק
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="sticky bottom-0 z-10 mt-auto flex items-center gap-3 border-t border-white/8 bg-[var(--harbor-hull)] px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <span role="status" aria-live="polite" className="min-w-0 flex-1 text-xs font-semibold text-[var(--harbor-ink-muted)]">
            {pending ? "שומר…" : "השינויים נשמרים גם אוטומטית"}
          </span>
          <button
            type="button"
            onClick={() => {
              saveNow();
              onClose();
            }}
            className="inline-flex h-12 shrink-0 items-center gap-2 rounded-full bg-[var(--signal-buoy)] px-5 text-base font-extrabold text-[#090A0C] shadow-[0_6px_18px_rgba(0,0,0,0.35)] cursor-pointer"
          >
            <Save className="h-4 w-4 stroke-[2.4]" aria-hidden="true" />
            שמירת הרעיון
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function AttachmentView({ att }: { att: ExportAttachment }) {
  if (att.kind === "image" && (att.thumbUrl || att.url)) {
    return <CargoImg srcs={[att.thumbUrl, att.url].filter((u): u is string => Boolean(u))} alt={att.title || ""} className="max-h-72 w-full rounded-xl bg-black object-contain" />;
  }
  if (att.kind === "video") {
    if (att.storagePath && att.url) {
      return <video src={att.url} poster={att.thumbUrl ?? undefined} controls playsInline className="max-h-72 w-full rounded-xl bg-black" />;
    }
    const video = resolveVideoUrl(att.url);
    if (video?.kind === "iframe") {
      const vertical = video.aspect === "9/16" || video.aspect === "4/5";
      return (
        <div className={vertical ? "mx-auto aspect-[9/16] max-h-[420px] w-full max-w-[280px] overflow-hidden rounded-xl bg-black" : "aspect-video w-full overflow-hidden rounded-xl bg-black"}>
          <iframe
            src={video.src}
            title={att.title || video.provider}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="h-full w-full border-0"
          />
        </div>
      );
    }
    if (video?.kind === "video") {
      return <video src={video.src} poster={att.thumbUrl || video.thumbUrl} controls playsInline className="max-h-72 w-full rounded-xl bg-black" />;
    }
  }
  if (!att.url) return null;
  return (
    <a href={att.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-xl bg-white/5 p-2 pe-12">
      {att.thumbUrl && <CargoImg srcs={[att.thumbUrl]} className="h-16 w-16 shrink-0 rounded-lg object-cover" />}
      <span className="min-w-0">
        <span dir="auto" className="block truncate text-sm font-bold">{att.title || att.url}</span>
        <span dir="ltr" className="block truncate text-xs text-[var(--harbor-ink-muted)]">{att.url}</span>
      </span>
    </a>
  );
}

function CargoThumb({ item }: { item: CargoItem }) {
  return (
    <CargoImg
      srcs={previewCandidates(item)}
      className="size-11 shrink-0 rounded-lg object-cover"
      fallback={
        <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-white/8 text-xs font-semibold">
          {cargoKindLabel(item.kind)}
        </span>
      }
    />
  );
}

function cargoKindLabel(kind: CargoItem["kind"]): string {
  if (kind === "image") return "תמונה";
  if (kind === "quote") return "ציטוט";
  if (kind === "book") return "ספר";
  if (kind === "link") return "קישור";
  return "קובץ";
}
