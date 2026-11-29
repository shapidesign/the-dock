"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { BookOpen, Globe, Plus, Sparkles, UserCheck } from "lucide-react";
import type { CreatorSuggestion, Person } from "@/lib/types";

interface CreatorTypeaheadProps {
  label: string;
  placeholder?: string;
  mode?: "creator" | "book";
  savedPeople: Person[];
  selectedNames: string[];
  onAddCreator?: (creator: {
    name: string;
    personId?: string;
    role?: string;
    externalUrl?: string;
    wikidataId?: string;
  }) => void;
  onRemoveCreator?: (name: string) => void;
  onSelectBook?: (book: CreatorSuggestion) => void;
}

export function CreatorTypeahead({
  label,
  placeholder = "הקלד שם מעצב, אמן, אדריכל או סטודיו (בעברית או באנגלית)...",
  mode = "creator",
  savedPeople,
  selectedNames,
  onAddCreator,
  onRemoveCreator,
  onSelectBook,
}: CreatorTypeaheadProps) {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [remoteSuggestions, setRemoteSuggestions] = useState<CreatorSuggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const localMatches = useMemo<CreatorSuggestion[]>(() => {
    if (mode !== "creator" || query.trim().length < 1) return [];
    const q = query.toLowerCase();
    return savedPeople
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) &&
          !selectedNames.some((s) => s.toLowerCase() === p.name.toLowerCase())
      )
      .slice(0, 4)
      .map((p) => ({
        id: p.id,
        name: p.name,
        role: p.role,
        externalUrl: p.externalUrl ?? undefined,
        wikidataId: p.wikidataId ?? undefined,
        source: "roster" as const,
      }));
  }, [mode, query, savedPeople, selectedNames]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setRemoteSuggestions([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/suggest?q=${encodeURIComponent(trimmed)}&mode=${mode}`,
          { signal: controller.signal }
        );
        if (res.ok) {
          const data = (await res.json()) as { suggestions?: CreatorSuggestion[] };
          setRemoteSuggestions(data.suggestions ?? []);
        }
      } catch {
        // Ignore aborted fetch
      } finally {
        setLoading(false);
      }
    }, 150);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, mode]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const combined = useMemo(() => {
    const seen = new Set<string>();
    const list: CreatorSuggestion[] = [];
    for (const item of [...localMatches, ...remoteSuggestions]) {
      const key = `${item.name.toLowerCase()}-${item.role.toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        list.push(item);
      }
    }
    return list.slice(0, 7);
  }, [localMatches, remoteSuggestions]);

  const commitManual = () => {
    const trimmed = query.trim();
    if (!trimmed) return;
    if (mode === "creator" && onAddCreator) {
      const rosterHit = savedPeople.find(
        (p) => p.name.toLowerCase() === trimmed.toLowerCase()
      );
      onAddCreator({
        name: rosterHit?.name ?? trimmed,
        personId: rosterHit?.id,
        role: rosterHit?.role,
      });
      setQuery("");
      setOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor={inputId}
        className="block text-xs font-bold text-[var(--harbor-ink-secondary)]"
      >
        {label}
      </label>

      {mode === "creator" && selectedNames.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {selectedNames.map((name) => (
            <span
              key={name}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--signal-cobalt)]/20 border border-[var(--signal-cobalt)]/45 px-3 py-1 text-xs font-semibold text-[var(--harbor-ink)]"
            >
              <span>{name}</span>
              {onRemoveCreator && (
                <button
                  type="button"
                  onClick={() => onRemoveCreator(name)}
                  aria-label={`הסר את ${name}`}
                  className="rounded-full px-1 text-[var(--harbor-ink-secondary)] hover:text-white cursor-pointer"
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      <div className="relative mt-1.5">
        <input
          id={inputId}
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && mode === "creator") {
              e.preventDefault();
              commitManual();
            }
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="min-h-[44px] w-full rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-bg)] px-3.5 pl-10 text-sm text-[var(--harbor-ink)] placeholder:text-[var(--harbor-ink-muted)]"
        />
        {loading && (
          <Sparkles className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 animate-pulse text-[var(--signal-buoy)]" />
        )}
      </div>

      {open && (combined.length > 0 || query.trim().length >= 2) && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-50 mt-1.5 max-h-64 overflow-y-auto rounded-2xl border border-[var(--harbor-line-strong)] bg-[#141820] p-1.5 shadow-[var(--shadow-sheet)]"
        >
          {combined.map((item) => (
            <button
              key={`${item.source}-${item.id}`}
              type="button"
              onClick={() => {
                if (mode === "book" && onSelectBook) {
                  onSelectBook(item);
                } else if (onAddCreator) {
                  onAddCreator({
                    name: item.name,
                    personId: item.source === "roster" ? item.id : undefined,
                    role: item.role,
                    externalUrl: item.externalUrl,
                    wikidataId: item.wikidataId,
                  });
                }
                setQuery("");
                setOpen(false);
              }}
              className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-start transition hover:bg-[var(--harbor-elevated)] cursor-pointer"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {item.source === "roster" ? (
                    <UserCheck className="h-3.5 w-3.5 shrink-0 text-[var(--signal-buoy)]" />
                  ) : item.source === "openlibrary" ? (
                    <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--signal-lavender)]" />
                  ) : (
                    <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--signal-cobalt)]" />
                  )}
                  <span className="truncate text-sm font-bold text-[var(--harbor-ink)]">
                    {item.name}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-[var(--harbor-ink-secondary)]">
                  {item.role}
                  {item.year ? ` · ${item.year}` : ""}
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-[var(--harbor-line)] px-2 py-0.5 text-[10px] font-semibold text-[var(--harbor-ink-muted)]">
                {item.source === "roster"
                  ? "בצוות"
                  : item.source === "openlibrary"
                  ? "ספר"
                  : "הצעה"}
              </span>
            </button>
          ))}

          {mode === "creator" && query.trim().length >= 2 && (
            <button
              type="button"
              onClick={commitManual}
              className="mt-1 flex min-h-[40px] w-full items-center gap-2 rounded-xl border-t border-[var(--harbor-line)] px-3 py-2 text-xs font-bold text-[var(--signal-buoy)] hover:bg-[var(--harbor-elevated)] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>הוסף את &ldquo;{query.trim()}&rdquo;</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
