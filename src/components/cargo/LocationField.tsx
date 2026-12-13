"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Compass, Globe2, Loader2, MapPin, Plus, X } from "lucide-react";
import type { CargoItem, CargoLocation, PlaceSuggestion } from "@/lib/types";
import {
  formatCoordsDMS,
  normalizeLocationKey,
  rankCatalogLocations,
  resolveKnownLocation,
  searchGazetteer,
} from "@/lib/world-atlas";

interface LocationFieldProps {
  label: string;
  kind: "origin" | "found";
  value: CargoLocation | null;
  items: CargoItem[];
  placeholder?: string;
  onChange: (next: CargoLocation | null) => void;
}

function sanitizeLocation(raw: {
  label: string;
  country?: string | null;
  lat?: number | null;
  lng?: number | null;
}): CargoLocation | null {
  const label = raw.label.trim().slice(0, 160);
  if (!label) return null;
  return {
    label,
    country: raw.country?.trim() ? raw.country.trim().slice(0, 100) : null,
    lat: typeof raw.lat === "number" && Number.isFinite(raw.lat) ? Number(raw.lat.toFixed(5)) : null,
    lng: typeof raw.lng === "number" && Number.isFinite(raw.lng) ? Number(raw.lng.toFixed(5)) : null,
  };
}

export function LocationField({
  label,
  kind,
  value,
  items,
  placeholder,
  onChange,
}: LocationFieldProps) {
  const inputId = useId();
  const listboxId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [remoteState, setRemoteState] = useState<{ q: string; places: PlaceSuggestion[]; loading: boolean }>({
    q: "",
    places: [],
    loading: false,
  });

  const Icon = kind === "origin" ? Compass : MapPin;
  const iconColor = kind === "origin" ? "text-[#14B8A6]" : "text-[var(--signal-orange)]";
  const pillStyle =
    kind === "origin"
      ? "border-[#14B8A6]/40 bg-[#14B8A6]/12"
      : "border-[var(--signal-orange)]/40 bg-[var(--signal-orange)]/12";

  // Close dropdown on outside click
  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, [open]);

  // Debounced OpenStreetMap Nominatim lookup when typing >= 2 chars
  const trimmed = query.trim();
  useEffect(() => {
    if (!open || trimmed.length < 2) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setRemoteState((prev) => ({ q: trimmed, places: prev.q === trimmed ? prev.places : [], loading: true }));
      try {
        const res = await fetch(`/api/suggest?mode=place&q=${encodeURIComponent(trimmed)}`);
        const data = res.ok ? ((await res.json()) as { places?: PlaceSuggestion[] }) : { places: [] };
        if (!cancelled) {
          setRemoteState({ q: trimmed, places: data.places ?? [], loading: false });
        }
      } catch {
        if (!cancelled) {
          setRemoteState({ q: trimmed, places: [], loading: false });
        }
      }
    }, 240);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, trimmed]);

  const quickCatalog = useMemo(() => rankCatalogLocations(items, "", 4), [items]);

  const mergedSuggestions = useMemo(() => {
    if (!trimmed) return rankCatalogLocations(items, "", 6);
    const catalogHits = rankCatalogLocations(items, trimmed, 4);
    const gazHits = searchGazetteer(trimmed, 6);
    const nomHits = remoteState.q === trimmed ? remoteState.places : [];
    const seen = new Set<string>();
    const out: PlaceSuggestion[] = [];
    for (const s of [...catalogHits, ...gazHits, ...nomHits]) {
      const key = normalizeLocationKey(s.label);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(s);
      if (out.length >= 8) break;
    }
    return out;
  }, [items, remoteState.places, remoteState.q, trimmed]);

  const selectSuggestion = (sug: PlaceSuggestion) => {
    const clean = sanitizeLocation({
      label: sug.label,
      country: sug.country,
      lat: sug.lat,
      lng: sug.lng,
    });
    onChange(clean);
    setQuery("");
    setOpen(false);
    setActiveIdx(0);
  };

  const commitManual = () => {
    if (!trimmed) return;
    const resolved = resolveKnownLocation(trimmed, items);
    onChange(resolved ? sanitizeLocation(resolved) : sanitizeLocation({ label: trimmed }));
    setQuery("");
    setOpen(false);
    setActiveIdx(0);
  };

  const dms = value ? formatCoordsDMS(value.lat, value.lng) : null;
  const safeActiveIdx = mergedSuggestions.length > 0 ? Math.min(activeIdx, mergedSuggestions.length - 1) : -1;
  const isLoading = open && trimmed.length >= 2 && remoteState.loading && remoteState.q === trimmed;

  return (
    <div ref={rootRef} className="relative space-y-1.5">
      <label htmlFor={inputId} className="flex items-center gap-1.5 text-xs font-semibold text-[var(--harbor-ink-secondary)]">
        <Icon className={`h-3.5 w-3.5 shrink-0 ${iconColor}`} />
        <span>{label}</span>
      </label>

      {value ? (
        <div
          className={`flex min-h-[42px] items-center justify-between gap-2 rounded-xl border px-3 py-1.5 ${pillStyle}`}
        >
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-[var(--harbor-ink)]">
              <bdi>{value.label}</bdi>
            </div>
            {dms && (
              <div dir="ltr" className="truncate font-mono text-[11px] tabular-nums text-[var(--harbor-ink-muted)]">
                {dms}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label={`נקה ${label}`}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--harbor-ink-secondary)] hover:bg-white/12 hover:text-[var(--harbor-ink)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <>
          <div className="relative">
            <Icon className={`pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${iconColor} opacity-80`} />
            <input
              id={inputId}
              type="text"
              dir="auto"
              role="combobox"
              aria-expanded={open && (mergedSuggestions.length > 0 || trimmed.length > 0)}
              aria-controls={listboxId}
              value={query}
              onFocus={() => setOpen(true)}
              onBlur={(e) => {
                const nextFocused = e.relatedTarget as Node | null;
                if (nextFocused && rootRef.current?.contains(nextFocused)) return;
                if (trimmed.length > 0) {
                  commitManual();
                } else {
                  setOpen(false);
                }
              }}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
                setActiveIdx(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" && mergedSuggestions.length > 0) {
                  e.preventDefault();
                  setActiveIdx((i) => (i + 1) % mergedSuggestions.length);
                } else if (e.key === "ArrowUp" && mergedSuggestions.length > 0) {
                  e.preventDefault();
                  setActiveIdx((i) => (i - 1 + mergedSuggestions.length) % mergedSuggestions.length);
                } else if (e.key === "Enter") {
                  if (!trimmed) return;
                  e.preventDefault();
                  if (open && safeActiveIdx >= 0 && mergedSuggestions[safeActiveIdx]) {
                    selectSuggestion(mergedSuggestions[safeActiveIdx]);
                  } else {
                    commitManual();
                  }
                } else if (e.key === "Escape" && open) {
                  e.stopPropagation();
                  setOpen(false);
                }
              }}
              placeholder={placeholder ?? (kind === "origin" ? "עיר או מדינת מקור…" : "איפה נתקלת בזה…")}
              className="min-h-[42px] w-full rounded-xl bg-black/30 ps-8.5 pe-8 text-xs font-semibold text-[var(--harbor-ink)] placeholder:font-normal placeholder:text-[var(--harbor-ink-muted)]"
            />
            {isLoading && (
              <Loader2 className="pointer-events-none absolute end-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin text-[var(--harbor-ink-muted)]" />
            )}
          </div>

          {!open && quickCatalog.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {quickCatalog.slice(0, 3).map((sug) => (
                <button
                  key={sug.id}
                  type="button"
                  onClick={() => selectSuggestion(sug)}
                  className="inline-flex min-h-[26px] max-w-full items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 text-xs font-semibold text-[var(--harbor-ink-secondary)] hover:border-white/22 hover:text-[var(--harbor-ink)] cursor-pointer"
                >
                  <Plus className="h-2.5 w-2.5 shrink-0 opacity-75" />
                  <bdi className="truncate">{sug.label.split(",")[0]}</bdi>
                </button>
              ))}
            </div>
          )}

          {open && (mergedSuggestions.length > 0 || trimmed.length > 0) && (
            <ul
              id={listboxId}
              role="listbox"
              className="absolute inset-x-0 top-[68px] z-40 max-h-60 overflow-y-auto rounded-2xl border border-white/14 bg-[#141923] p-1.5 shadow-[var(--shadow-sheet)]"
            >
              {mergedSuggestions.map((sug, idx) => {
                const active = idx === safeActiveIdx;
                const sugCoords = formatCoordsDMS(sug.lat, sug.lng);
                return (
                  <li key={sug.id} role="option" aria-selected={active}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectSuggestion(sug)}
                      className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-start text-xs transition cursor-pointer ${
                        active ? "bg-white/12 text-[var(--harbor-ink)]" : "text-[var(--harbor-ink-secondary)] hover:bg-white/8 hover:text-[var(--harbor-ink)]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <Globe2 className={`h-3.5 w-3.5 shrink-0 ${sug.lat !== null ? iconColor : "text-[var(--harbor-ink-muted)]"}`} />
                        <bdi className="truncate font-bold text-[var(--harbor-ink)]">{sug.label}</bdi>
                      </span>
                      <span dir="ltr" className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--harbor-ink-muted)]">
                        {sug.source === "catalog" && sug.count ? `×${sug.count}` : sugCoords ?? ""}
                      </span>
                    </button>
                  </li>
                );
              })}

              {trimmed.length > 0 &&
                !mergedSuggestions.some((s) => normalizeLocationKey(s.label) === normalizeLocationKey(trimmed)) && (
                  <li>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={commitManual}
                      className="mt-0.5 flex w-full items-center gap-2 rounded-xl border-t border-white/8 px-2.5 py-2 text-start text-xs font-semibold text-[var(--signal-buoy)] hover:bg-white/8 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        שמור מיקום: <bdi>&ldquo;{trimmed}&rdquo;</bdi>
                      </span>
                    </button>
                  </li>
                )}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
