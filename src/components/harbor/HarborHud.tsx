"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Anchor, ChevronLeft, FolderOutput, Globe, Mountain, MountainSnow, Pencil, Plus, Search, Trash2, Users, Volume2, VolumeX, Waves, X } from "lucide-react";
import { setSceneMode, useSceneMode } from "@/lib/scene-pref";
import { isMuted, setMuted, subscribeMuted } from "@/lib/harbor-sound";
import { useModalDialog } from "@/hooks/useModalDialog";
import { useBottomPin } from "@/hooks/useBottomPin";
import {
  CRATE_COLOR_KEYS,
  SIGNAL_SWATCHES,
  type AdvancedSearchFilters,
  type Crate,
  type DockShapeKey,
  type SignalColorKey,
} from "@/lib/types";
import {
  LEVEL_NOUNS,
  getCrateDepth,
  getCratePath,
} from "@/lib/dock-utils";
import { DockShape, DockShapePicker } from "@/components/shapes/DockShapes";
import { HelmSearchControls } from "@/components/search/AdvancedFilterBar";
import { MiniUnitIcon } from "./CargoUnits";
import { MOTION } from "./motion";

interface HarborHudProps {
  deck: "harbor" | "export" | "wash";
  crates: Crate[];
  currentId: string | null;
  searching?: boolean;
  editingCrateId: string | null;
  editingHasContents?: boolean;
  filters: AdvancedSearchFilters;
  advancedOpen: boolean;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onNavigate: (id: string | null) => void;
  onEditCrate: (id: string | null) => void;
  onFiltersChange: (next: AdvancedSearchFilters) => void;
  onToggleAdvanced: () => void;
  onOpenLoad: () => void;
  onOpenWorld: () => void;
  onOpenCrew: () => void;
  onOpenExport: () => void;
  onOpenWash: () => void;
  onOpenHarbor: () => void;
  onUpdateCrate: (crate: Crate) => void;
  onDeleteCrate: (crateId: string) => void;
  /** Shift log chip (progress and rewards), shown before the sound toggle. */
  shiftChip?: React.ReactNode;
}

export function HarborHud(props: HarborHudProps) {
  const {
    deck,
    crates,
    currentId,
    searching = false,
    editingCrateId,
    editingHasContents = false,
    filters,
    advancedOpen,
    searchInputRef,
  } = props;
  const [mobileSearch, setMobileSearch] = useState(false);
  const muted = useSyncExternalStore(subscribeMuted, isMuted, () => true);
  const scene = useSceneMode();
  const headerRef = useRef<HTMLElement | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const typing = useBottomPin(navRef, deck === "harbor");

  // Publish the header's real height so the scene and content sit right below it,
  // including when the breadcrumb wraps or mobile search opens.
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const root = document.documentElement.style;
    const sync = () => root.setProperty("--hud-h", `${Math.round(el.getBoundingClientRect().height)}px`);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const path = currentId ? getCratePath(crates, currentId) : [];
  const current = path.at(-1) ?? null;
  const editingCrate = editingCrateId ? crates.find((c) => c.id === editingCrateId) ?? null : null;
  const editingDepth = editingCrate ? getCrateDepth(crates, editingCrate.id) : 0;

  const toggleSearch = () => {
    setMobileSearch((v) => {
      if (!v) window.setTimeout(() => searchInputRef.current?.focus(), 60);
      return !v;
    });
  };

  return (
    <>
    <header ref={headerRef} data-dock-surface className="fixed inset-x-0 top-0 z-50 border-b border-white/[0.07] bg-[#080c14]/96 pt-safe backdrop-blur-md">
      <div className={`flex min-h-[60px] items-center gap-2 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] sm:gap-3 sm:pl-[max(1.25rem,env(safe-area-inset-left))] sm:pr-[max(1.25rem,env(safe-area-inset-right))]`}>
        {/* Breadcrumb of cargo icons */}
        <nav aria-label="מיקום בנמל" className="flex min-w-0 flex-1 items-center gap-0.5">
          <CrumbButton
            active={deck === "harbor" && !searching && !current}
            onClick={() => (deck === "harbor" ? props.onNavigate(null) : props.onOpenHarbor())}
            label="נמל"
          >
            <MiniUnitIcon depth={null} className="h-4 w-4" />
            <span className={deck === "harbor" && current ? "hidden md:inline" : "max-[359px]:sr-only"}>נמל</span>
          </CrumbButton>
          <CrumbButton active={deck === "export"} onClick={props.onOpenExport} label="מחלקת ייצוא">
            <FolderOutput className="h-4 w-4" />
            <span className={deck === "harbor" && current ? "hidden lg:inline" : ""}>ייצוא</span>
          </CrumbButton>
          <CrumbButton active={deck === "wash"} onClick={props.onOpenWash} label="שטיפה">
            <Waves className="h-4 w-4" />
            <span className={deck === "harbor" && current ? "hidden lg:inline" : "max-sm:sr-only"}>שטיפה</span>
          </CrumbButton>
          {deck === "harbor" && <AnimatePresence initial={false}>
            {path.map((crate, depth) => {
              const isLast = depth === path.length - 1;
              return (
                <motion.span
                  key={crate.id}
                  className="flex min-w-0 items-center gap-0.5"
                  initial={{ opacity: 0, x: 8 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 8 }}
                  transition={MOTION.settle}
                >
                  <ChevronLeft aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-white/25" />
                  <CrumbButton
                    active={!searching && isLast}
                    onClick={() => props.onNavigate(crate.id)}
                    label={`${LEVEL_NOUNS[depth]?.one ?? ""} ${crate.name}, רמה ${depth + 1}`}
                  >
                    <MiniUnitIcon depth={depth} color={crate.color} />
                    <span className={`break-words [overflow-wrap:anywhere] leading-tight ${isLast ? "max-w-[34vw] sm:max-w-[220px]" : "hidden max-w-[140px] lg:inline"}`}>
                      <bdi>{crate.name}</bdi>
                    </span>
                  </CrumbButton>
                </motion.span>
              );
            })}
          </AnimatePresence>}
          {deck === "harbor" && current && !searching && (
            <button
              type="button"
              onClick={() => props.onEditCrate(current.id)}
              aria-label={`ערוך ${current.name}`}
              className="ms-1 flex size-11 shrink-0 items-center justify-center rounded-full text-[var(--harbor-ink-secondary)] hover:bg-white/8 hover:text-[var(--harbor-ink)] cursor-pointer sm:size-9"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          )}
        </nav>

        {deck === "harbor" && (
        <div className="hidden w-[min(380px,32vw)] md:block">
          <HelmSearchControls
            filters={filters}
            advancedOpen={advancedOpen}
            onToggleAdvanced={props.onToggleAdvanced}
            onChange={props.onFiltersChange}
            searchInputRef={searchInputRef}
          />
        </div>
        )}

        <div className="flex shrink-0 items-center gap-1.5">
          {deck === "harbor" && (
          <IconButton label="חיפוש" className="max-sm:hidden md:hidden" pressed={mobileSearch} onClick={toggleSearch}>
            <Search className="h-4 w-4" />
          </IconButton>
          )}
          {props.shiftChip}
          <IconButton label={muted ? "הפעלת צליל" : "השתקת צליל"} pressed={!muted} onClick={() => setMuted(!muted)}>
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </IconButton>
          {deck === "harbor" && (
          <IconButton
            label={scene === "full" ? "הקטנת נוף הנמל" : "הצגת נוף הנמל המלא"}
            pressed={scene === "full"}
            onClick={() => setSceneMode(scene === "full" ? "compact" : "full")}
          >
            {scene === "full" ? <MountainSnow className="h-4 w-4" /> : <Mountain className="h-4 w-4" />}
          </IconButton>
          )}
          {deck === "harbor" && (
          <>
          <LabeledButton label="נמלי העולם" className="max-sm:hidden" onClick={props.onOpenWorld}>
            <Globe className="h-4 w-4" aria-hidden="true" />
          </LabeledButton>
          <LabeledButton label="צוות" className="max-sm:hidden" onClick={props.onOpenCrew}>
            <Users className="h-4 w-4" aria-hidden="true" />
          </LabeledButton>
          <motion.button
            type="button"
            onClick={props.onOpenLoad}
            aria-label="הוספת פריט (פריקה)"
            whileTap={{ scale: 0.95 }}
            className="inline-flex h-10 min-w-11 items-center justify-center gap-1.5 rounded-full bg-[var(--signal-buoy)] px-3.5 text-sm font-extrabold text-[#090A0C] hover:brightness-105 cursor-pointer max-sm:hidden"
          >
            <Plus className="h-4 w-4 stroke-[2.6]" aria-hidden="true" />
            <span>פריקה</span>
          </motion.button>
          </>
          )}
        </div>
      </div>

      <AnimatePresence>
        {deck === "harbor" && mobileSearch && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="px-3 pb-2 md:hidden"
          >
            <HelmSearchControls
              filters={filters}
              advancedOpen={advancedOpen}
              onToggleAdvanced={props.onToggleAdvanced}
              onChange={props.onFiltersChange}
              searchInputRef={searchInputRef}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {editingCrate && (
          <UnitEditor
            key={editingCrate.id}
            crate={editingCrate}
            depth={editingDepth}
            hasContents={editingHasContents}
            onClose={() => props.onEditCrate(null)}
            onSave={(c) => {
              props.onUpdateCrate(c);
              props.onEditCrate(null);
            }}
            onDelete={() => {
              props.onEditCrate(null);
              props.onDeleteCrate(editingCrate.id);
            }}
          />
        )}
      </AnimatePresence>
    </header>

    {deck === "harbor" && (
      <nav
        ref={navRef}
        aria-label="ניווט ראשי"
        data-dock-surface
        hidden={typing}
        className="fixed inset-x-0 bottom-0 z-50 border-t border-white/[0.08] bg-[#080c14]/96 pb-[env(safe-area-inset-bottom)] backdrop-blur-md will-change-transform sm:hidden"
      >
        <ul className="grid grid-cols-5 items-end px-1">
          <li>
            <BottomTab label="נמל" active={!current && !searching && !mobileSearch} onClick={() => props.onNavigate(null)}>
              <Anchor className="h-5 w-5" aria-hidden="true" />
            </BottomTab>
          </li>
          <li>
            <BottomTab label="חיפוש" active={mobileSearch || searching} onClick={toggleSearch}>
              <Search className="h-5 w-5" aria-hidden="true" />
            </BottomTab>
          </li>
          <li className="flex justify-center">
            <button
              type="button"
              onClick={props.onOpenLoad}
              aria-label="הוספת פריט (פריקה)"
              className="-mt-4 flex flex-col items-center gap-1 pb-1.5 text-xs font-semibold text-[var(--harbor-ink)] cursor-pointer"
            >
              <span className="flex size-12 items-center justify-center rounded-full bg-[var(--signal-buoy)] text-[#090A0C] shadow-[0_6px_18px_-6px_rgba(219,250,56,0.6)]">
                <Plus className="h-6 w-6 stroke-[2.6]" aria-hidden="true" />
              </span>
              <span aria-hidden="true">פריקה</span>
            </button>
          </li>
          <li>
            <BottomTab label="צוות" onClick={props.onOpenCrew}>
              <Users className="h-5 w-5" aria-hidden="true" />
            </BottomTab>
          </li>
          <li>
            <BottomTab label="העולם" onClick={props.onOpenWorld}>
              <Globe className="h-5 w-5" aria-hidden="true" />
            </BottomTab>
          </li>
        </ul>
      </nav>
    )}
    </>
  );
}

function BottomTab({
  label,
  active = false,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-[56px] w-full flex-col items-center justify-center gap-1 text-xs font-semibold cursor-pointer ${
        active ? "text-[var(--harbor-ink)]" : "text-[var(--harbor-ink-muted)]"
      }`}
    >
      {children}
      <span>{label}</span>
    </button>
  );
}

function LabeledButton({
  label,
  onClick,
  className = "",
  children,
}: {
  label: string;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      className={`flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-full bg-white/6 px-2.5 text-sm font-semibold text-[var(--harbor-ink)] hover:bg-white/12 cursor-pointer lg:px-3.5 ${className}`}
    >
      {children}
      <span className="max-lg:sr-only">{label}</span>
    </button>
  );
}

function CrumbButton({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active ? "location" : undefined}
      className={`flex min-h-11 min-w-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-bold transition cursor-pointer sm:min-h-9 ${
        active ? "bg-white/10 text-[var(--harbor-ink)]" : "text-[var(--harbor-ink-secondary)] hover:bg-white/6 hover:text-[var(--harbor-ink)]"
      }`}
    >
      {children}
    </button>
  );
}

function IconButton({
  label,
  onClick,
  className = "",
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  className?: string;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={`flex size-11 items-center justify-center rounded-full bg-white/6 text-[var(--harbor-ink)] hover:bg-white/12 cursor-pointer sm:size-10 ${className}`}
    >
      {children}
    </button>
  );
}

function UnitEditor({
  crate,
  depth,
  hasContents,
  onClose,
  onSave,
  onDelete,
}: {
  crate: Crate;
  depth: number;
  hasContents: boolean;
  onClose: () => void;
  onSave: (crate: Crate) => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(crate.name);
  const [color, setColor] = useState<SignalColorKey>(crate.color);
  const [shape, setShape] = useState<DockShapeKey>(crate.shape);
  const [confirm, setConfirm] = useState(false);
  const noun = LEVEL_NOUNS[depth]?.one ?? "";
  const emptyHint = "ריקה מתוכן";
  const formRef = useModalDialog<HTMLFormElement>(true, onClose);

  return (
    <>
      <motion.div
        data-modal-backdrop
        aria-hidden="true"
        className="fixed inset-0 z-[70] bg-black/50"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
      />
      <motion.form
        ref={formRef}
        role="dialog"
        aria-modal="true"
        aria-label={`עריכת ${noun}`}
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = name.trim();
          if (!trimmed) return;
          onSave({ ...crate, name: trimmed, color, shape, updatedAt: Date.now() });
        }}
        initial={{ opacity: 0, y: 10, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 10, scale: 0.97 }}
        transition={MOTION.settle}
        className="fixed inset-x-3 top-[72px] z-[71] mx-auto w-[min(340px,calc(100vw-24px))] space-y-3 rounded-2xl border border-white/12 bg-[#151a23] p-4 shadow-[var(--shadow-sheet)] sm:inset-x-auto sm:start-5 sm:mx-0"
      >
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-sm font-extrabold text-[var(--harbor-ink)]">
            <span
              className="flex h-6 w-6 items-center justify-center rounded-md"
              style={{ backgroundColor: SIGNAL_SWATCHES[color].bg, color: SIGNAL_SWATCHES[color].ink }}
            >
              <DockShape shape={shape} className="h-3.5 w-3.5" />
            </span>
            עריכת {noun}
          </span>
          <button type="button" onClick={onClose} aria-label="סגור" className="flex size-11 items-center justify-center rounded-full hover:bg-white/8 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          aria-label="שם"
          maxLength={80}
          className="min-h-[42px] w-full rounded-lg bg-black/30 px-3 text-sm font-semibold text-[var(--harbor-ink)]"
        />
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="צבע">
          {(CRATE_COLOR_KEYS.includes(crate.color) ? CRATE_COLOR_KEYS : [crate.color, ...CRATE_COLOR_KEYS]).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={color === k}
              aria-label={SIGNAL_SWATCHES[k].label}
              onClick={() => setColor(k)}
              style={{ backgroundColor: SIGNAL_SWATCHES[k].bg }}
              className={`hit-44 relative h-8 w-8 rounded-full transition cursor-pointer ${color === k ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#151a23]" : "opacity-75 hover:opacity-100"}`}
            />
          ))}
        </div>
        <DockShapePicker value={shape} onChange={setShape} accentColor={SIGNAL_SWATCHES[color].bg} />
        <button type="submit" className="min-h-[42px] w-full rounded-lg bg-[var(--signal-buoy)] text-sm font-extrabold text-[#090A0C] cursor-pointer">
          שמור
        </button>
        {!confirm ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => setConfirm(true)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-[var(--status-danger)] hover:bg-[var(--status-danger)]/12 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            מחק {noun}
          </motion.button>
        ) : (
          <div className="flex items-center justify-between gap-2 rounded-lg bg-[var(--status-danger)]/12 p-2.5">
            <span className="text-xs font-semibold text-[var(--harbor-ink)]">
              {hasContents ? "התוכן יעלה רמה אחת למעלה" : emptyHint}
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setConfirm(false)}
                className="min-h-[34px] rounded-md px-2 text-xs font-semibold text-[var(--harbor-ink-secondary)] hover:bg-white/8 hover:text-[var(--harbor-ink)] cursor-pointer"
              >
                ביטול
              </button>
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={onDelete}
                className="min-h-[34px] rounded-md bg-[var(--status-danger-solid)] px-3 text-xs font-bold text-white hover:brightness-110 cursor-pointer"
              >
                מחק
              </motion.button>
            </div>
          </div>
        )}
      </motion.form>
    </>
  );
}
