"use client";

import React, { useId, useMemo, useState } from "react";
import { Plus, Sparkles, X } from "lucide-react";
import type { CargoItem, Person } from "@/lib/types";
import { normalizeTag, rankSuggestedTags } from "@/lib/dock-utils";

export function TagPill({
  tag,
  onClick,
  onRemove,
  active = true,
  prefixPlus = false,
  ai = false,
}: {
  tag: string;
  onClick?: () => void;
  onRemove?: () => void;
  active?: boolean;
  prefixPlus?: boolean;
  ai?: boolean;
}) {
  // Tags are one category, so they share one neutral look; color stays for crates and people
  const cls = `inline-flex min-h-[32px] items-center gap-1 rounded-full px-3 text-xs font-semibold transition ${
    active
      ? "bg-white/12 text-[var(--harbor-ink)] ring-1 ring-inset ring-white/10"
      : "text-[var(--harbor-ink-secondary)] ring-1 ring-inset ring-[var(--harbor-line-strong)] hover:text-[var(--harbor-ink)]"
  }`;

  if (onRemove) {
    return (
      <span className={cls}>
        <bdi>{tag}</bdi>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`הסר תגית ${tag}`}
          className="hit-44 relative -me-1.5 flex h-6 w-6 items-center justify-center rounded-full hover:bg-white/15 cursor-pointer"
        >
          <X className="h-3 w-3" />
        </button>
      </span>
    );
  }
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
       
        className={`${cls} cursor-pointer hover:bg-white/16 active:scale-95`}
      >
        {ai ? (
          <Sparkles aria-label="הצעת AI" className="h-3 w-3 shrink-0 opacity-90" />
        ) : (
          prefixPlus && <Plus className="h-3 w-3 shrink-0 opacity-85" />
        )}
        <bdi>{tag}</bdi>
      </button>
    );
  }
  return (
    <span className={cls}>
      <bdi>{tag}</bdi>
    </span>
  );
}

/**
 * Shared tag composer with 1-tap suggestions ranked by relevance to the item
 * (AI, similar items, co-occurring tags, text, crate, creator), plus live autocomplete.
 */
export function TagField({
  label,
  id,
  placeholder = "הוסף תגית…",
  tags,
  onChange,
  items,
  people = [],
  crateIds = [],
  creatorNames = [],
  maxSuggestions = 9,
  text,
  vector,
  selfId,
  aiTags,
}: {
  label?: string;
  id?: string;
  placeholder?: string;
  tags: string[];
  onChange: (next: string[]) => void;
  items: ReadonlyArray<
    Pick<CargoItem, "tags" | "crateIds" | "creatorNames"> & Partial<Pick<CargoItem, "id" | "vectorPreview">>
  >;
  people?: ReadonlyArray<Pick<Person, "tags" | "crateIds" | "name">>;
  crateIds?: ReadonlyArray<string>;
  creatorNames?: ReadonlyArray<string>;
  maxSuggestions?: number;
  text?: string;
  vector?: number[];
  selfId?: string;
  aiTags?: ReadonlyArray<string>;
}) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const [input, setInput] = useState("");

  const suggestions = useMemo(
    () =>
      rankSuggestedTags({
        items,
        people,
        selectedTags: tags,
        query: input,
        crateIds,
        creatorNames,
        text,
        vector,
        selfId,
        aiTags,
        limit: maxSuggestions,
      }),
    [aiTags, crateIds, creatorNames, input, items, maxSuggestions, people, selfId, tags, text, vector]
  );

  const commit = (raw: string) => {
    const clean = normalizeTag(raw);
    if (clean && !tags.some((t) => normalizeTag(t) === clean)) {
      onChange([...tags, clean]);
    }
    setInput("");
  };

  return (
    <div>
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-xs font-semibold text-[var(--harbor-ink-secondary)]">
          {label}
        </label>
      )}
      <div className="flex gap-2">
        <input
          id={inputId}
          aria-label={label ?? "תגית"}
          dir="auto"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              if (input.trim()) {
                const exactOrPrefix = suggestions.find((s) => s.tag === normalizeTag(input));
                commit(exactOrPrefix ? exactOrPrefix.tag : input);
              }
            } else if (e.key === "Tab" && input.trim() && suggestions.length > 0) {
              e.preventDefault();
              commit(suggestions[0].tag);
            } else if (e.key === "Backspace" && !input && tags.length > 0) {
              onChange(tags.slice(0, -1));
            }
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="min-h-[44px] flex-1 rounded-xl border border-[var(--harbor-line)] bg-black/30 px-3.5 text-sm text-[var(--harbor-ink)] placeholder:text-[var(--harbor-ink-muted)]"
        />
        <button
          type="button"
          onClick={() => commit(input)}
          aria-label="הוסף תגית"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/8 hover:bg-white/14 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {tags.map((t) => (
            <TagPill key={t} tag={t} onRemove={() => onChange(tags.filter((x) => x !== t))} />
          ))}
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="me-0.5 text-xs font-medium text-[var(--harbor-ink-muted)]">
            {input.trim() ? "התאמות:" : "הצעות:"}
          </span>
          {(input.trim() ? suggestions : suggestions.slice(0, 6)).map((s) => (
            <TagPill
              key={s.tag}
              tag={s.tag}
              active={false}
              prefixPlus
              ai={s.ai}
              onClick={() => commit(s.tag)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
