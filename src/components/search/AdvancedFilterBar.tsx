"use client";

import React, { useEffect, useRef } from "react";
import {
  Radar,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import type {
  AdvancedSearchFilters,
  CargoItem,
  CargoKind,
  Crate,
} from "@/lib/types";

const COLOR_FAMILIES = [
  { id: "warm", label: "חם / כתום · Warm", swatch: "#F96928" },
  { id: "yellow", label: "צהוב איתות · Yellow", swatch: "#FAF675" },
  { id: "green", label: "ירוק נמל · Green", swatch: "#1DB936" },
  { id: "cool", label: "קובלט / כחול · Cool", swatch: "#6878F6" },
  { id: "purple", label: "לבנדר · Lavender", swatch: "#C6BAFF" },
  { id: "mono", label: "מונוכרום · Mono", swatch: "#CFCBC4" },
];

const KIND_LABELS: Array<{ id: CargoKind; label: string }> = [
  { id: "image", label: "תמונה · Image" },
  { id: "quote", label: "ציטוט · Quote" },
  { id: "book", label: "ספר · Book" },
  { id: "link", label: "קישור · Link" },
];

interface HelmSearchControlsProps {
  filters: AdvancedSearchFilters;
  advancedOpen: boolean;
  onToggleAdvanced: () => void;
  onChange: (next: AdvancedSearchFilters) => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
}

export function HelmSearchControls({
  filters,
  advancedOpen,
  onToggleAdvanced,
  onChange,
  searchInputRef,
}: HelmSearchControlsProps) {
  const internalRef = useRef<HTMLInputElement | null>(null);
  const inputRef = searchInputRef ?? internalRef;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inputRef]);

  const activeFilterCount =
    filters.kinds.length +
    (filters.creatorName ? 1 : 0) +
    filters.tags.length +
    (filters.colorFamily ? 1 : 0) +
    (filters.dateRange !== "all" ? 1 : 0);

  return (
    <div className="flex items-center gap-2">
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute right-3.5 top-3 h-4 w-4 text-[var(--harbor-ink-muted)]" />
        <input
          ref={inputRef}
          type="search"
          aria-label="חיפוש מהיר בקטלוג · Quick Search"
          value={filters.query}
          onChange={(e) => onChange({ ...filters, query: e.target.value })}
          placeholder={
            filters.semanticMode
              ? "חיפוש קרבה לפי סגנון, אווירה או קונספט..."
              : "חיפוש כותרות, מעצבים, תגיות וציטוטים..."
          }
          className="min-h-[42px] w-full rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-bg)] pr-10 pl-20 sm:pl-24 text-sm text-[var(--harbor-ink)] placeholder:text-[var(--harbor-ink-muted)]"
        />
        {filters.query && (
          <button
            type="button"
            onClick={() => onChange({ ...filters, query: "" })}
            aria-label="נקה חיפוש"
            className="absolute left-20 top-2.5 flex h-6 w-6 items-center justify-center rounded-md text-[var(--harbor-ink-muted)] hover:text-[var(--harbor-ink)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            onChange({ ...filters, semanticMode: !filters.semanticMode })
          }
          title="חיפוש קרבה חזותי וסמנטי מבוסס AI · Proximity Search"
          aria-pressed={filters.semanticMode}
          className={`absolute left-1.5 top-1.5 inline-flex h-[30px] items-center gap-1 rounded-lg px-2 text-[11px] font-bold transition cursor-pointer ${
            filters.semanticMode
              ? "bg-[var(--signal-buoy)] text-[#090A0C]"
              : "bg-[var(--harbor-berth)] text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)]"
          }`}
        >
          <Sparkles className="h-3 w-3" />
          <span>קרבה</span>
        </button>
      </div>

      <button
        type="button"
        onClick={onToggleAdvanced}
        aria-expanded={advancedOpen}
        className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition cursor-pointer ${
          advancedOpen || activeFilterCount > 0
            ? "border-[var(--signal-buoy)] bg-[var(--signal-buoy)]/15 text-[var(--harbor-ink)]"
            : "border-[var(--harbor-line)] bg-[var(--harbor-berth)] text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)]"
        }`}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">סינון מתקדם</span>
        {activeFilterCount > 0 && (
          <span className="tabular-nums rounded-full bg-[var(--signal-buoy)] px-1.5 py-0.2 text-[10px] font-extrabold text-[#090A0C]">
            {activeFilterCount}
          </span>
        )}
      </button>
    </div>
  );
}

interface AdvancedFilterDrawerProps {
  open: boolean;
  filters: AdvancedSearchFilters;
  allTags: string[];
  allCreators: string[];
  crates: Crate[];
  proximityAnchorItem: CargoItem | null;
  onChange: (next: AdvancedSearchFilters) => void;
  onReset: () => void;
}

export function AdvancedFilterDrawer({
  open,
  filters,
  allTags,
  allCreators,
  crates,
  proximityAnchorItem,
  onChange,
  onReset,
}: AdvancedFilterDrawerProps) {
  const toggleKind = (kind: CargoKind) => {
    const exists = filters.kinds.includes(kind);
    onChange({
      ...filters,
      kinds: exists
        ? filters.kinds.filter((k) => k !== kind)
        : [...filters.kinds, kind],
    });
  };

  const toggleTag = (tag: string) => {
    const exists = filters.tags.includes(tag);
    onChange({
      ...filters,
      tags: exists
        ? filters.tags.filter((t) => t !== tag)
        : [...filters.tags, tag],
    });
  };

  if (!open && !proximityAnchorItem) return null;

  return (
    <div className="space-y-3">
      {proximityAnchorItem && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--signal-buoy)]/45 bg-[var(--signal-buoy)]/10 px-4 py-2.5">
          <div className="flex items-center gap-2.5 text-xs">
            <Radar className="h-4 w-4 shrink-0 text-[var(--signal-buoy)]" />
            <span className="text-[var(--harbor-ink-secondary)]">
              מציג עבודות קרובות חזותית ורעיונית אל{" "}
              <strong className="text-[var(--harbor-ink)]">
                {proximityAnchorItem.title}
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => onChange({ ...filters, proximityAnchorId: null })}
            className="min-h-[36px] rounded-lg border border-[var(--harbor-line-strong)] bg-[var(--harbor-bg)] px-3 py-1 text-xs font-bold text-[var(--harbor-ink)] hover:bg-[var(--harbor-berth)] cursor-pointer"
          >
            יציאה מתצוגת קרבה
          </button>
        </div>
      )}

      {open && (
        <div className="space-y-4 rounded-2xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-hull)] p-4">
          <div className="grid gap-4 md:grid-cols-4">
            <div>
              <span className="block text-xs font-bold text-[var(--harbor-ink-secondary)]">
                סוג מטען · Medium
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {KIND_LABELS.map(({ id, label }) => {
                  const active = filters.kinds.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleKind(id)}
                      className={`min-h-[36px] rounded-lg px-2.5 text-xs font-bold transition cursor-pointer ${
                        active
                          ? "bg-[var(--signal-buoy)] text-[#090A0C]"
                          : "border border-[var(--harbor-line)] bg-[var(--harbor-bg)] text-[var(--harbor-ink-secondary)]"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="adv-creator-select"
                className="block text-xs font-bold text-[var(--harbor-ink-secondary)]"
              >
                מעצב / יוצר · Creator
              </label>
              <select
                id="adv-creator-select"
                value={filters.creatorName ?? ""}
                onChange={(e) =>
                  onChange({
                    ...filters,
                    creatorName: e.target.value || null,
                  })
                }
                className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-bg)] px-3 text-xs text-[var(--harbor-ink)]"
              >
                <option value="">כל היוצרים · All Creators</option>
                {allCreators.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="adv-crate-select"
                className="block text-xs font-bold text-[var(--harbor-ink-secondary)]"
              >
                מכולה · Crate Scope
              </label>
              <select
                id="adv-crate-select"
                value={filters.crateId ?? ""}
                onChange={(e) =>
                  onChange({ ...filters, crateId: e.target.value || null })
                }
                className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-bg)] px-3 text-xs text-[var(--harbor-ink)]"
              >
                <option value="">כל המכולות · All Crates</option>
                <option value="__unsorted__">רציף מיון בלבד · Unsorted</option>
                {crates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.parentId ? `↳ ${c.name}` : c.name}
                  </option>
                ))}
              </select>
              <label className="mt-1.5 inline-flex items-center gap-2 text-xs text-[var(--harbor-ink-muted)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.includeSubcrates}
                  onChange={(e) =>
                    onChange({
                      ...filters,
                      includeSubcrates: e.target.checked,
                    })
                  }
                  className="accent-[var(--signal-buoy)]"
                />
                <span>כלול תת־מכולות מקוננות</span>
              </label>
            </div>

            <div>
              <label
                htmlFor="adv-date-select"
                className="block text-xs font-bold text-[var(--harbor-ink-secondary)]"
              >
                זמן פריקה · Date
              </label>
              <select
                id="adv-date-select"
                value={filters.dateRange}
                onChange={(e) =>
                  onChange({
                    ...filters,
                    dateRange: e.target.value as AdvancedSearchFilters["dateRange"],
                  })
                }
                className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-bg)] px-3 text-xs text-[var(--harbor-ink)]"
              >
                <option value="all">כל הזמנים · Any Time</option>
                <option value="7d">7 ימים אחרונים</option>
                <option value="30d">30 ימים אחרונים</option>
                <option value="90d">90 ימים אחרונים</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--harbor-line)] pt-3">
            <div>
              <span className="block text-xs font-bold text-[var(--harbor-ink-secondary)]">
                משפחת צבע דומיננטי · Color Signal
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {COLOR_FAMILIES.map((fam) => {
                  const active = filters.colorFamily === fam.id;
                  return (
                    <button
                      key={fam.id}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...filters,
                          colorFamily: active ? null : fam.id,
                        })
                      }
                      className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "border-[var(--signal-buoy)] bg-white/12 text-[var(--harbor-ink)]"
                          : "border-[var(--harbor-line)] bg-[var(--harbor-bg)] text-[var(--harbor-ink-secondary)]"
                      }`}
                    >
                      <span
                        style={{ backgroundColor: fam.swatch }}
                        className="h-3 w-3 rounded-full"
                      />
                      <span>{fam.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={onReset}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[var(--harbor-line)] px-3 text-xs font-bold text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>איפוס סינון · Reset</span>
            </button>
          </div>

          {allTags.length > 0 && (
            <div className="border-t border-[var(--harbor-line)] pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[var(--harbor-ink-secondary)]">
                  תגיות אישיות · Personal Tags
                </span>
                <div className="flex items-center gap-1 rounded-lg bg-[var(--harbor-bg)] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => onChange({ ...filters, tagMatchMode: "all" })}
                    className={`rounded-md px-2 py-0.5 font-bold cursor-pointer ${
                      filters.tagMatchMode === "all"
                        ? "bg-[var(--harbor-elevated)] text-[var(--harbor-ink)]"
                        : "text-[var(--harbor-ink-muted)]"
                    }`}
                  >
                    הכל · ALL
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ ...filters, tagMatchMode: "any" })}
                    className={`rounded-md px-2 py-0.5 font-bold cursor-pointer ${
                      filters.tagMatchMode === "any"
                        ? "bg-[var(--harbor-elevated)] text-[var(--harbor-ink)]"
                        : "text-[var(--harbor-ink-muted)]"
                    }`}
                  >
                    לפחות אחת · ANY
                  </button>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {allTags.slice(0, 24).map((tag) => {
                  const active = filters.tags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "bg-[var(--signal-buoy)] text-[#090A0C]"
                          : "border border-[var(--harbor-line)] bg-[var(--harbor-bg)] text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)]"
                      }`}
                    >
                      #{tag}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
