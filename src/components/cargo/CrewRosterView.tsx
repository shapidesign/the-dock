"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { ArrowUpRight, Plus, Trash2, UserPlus } from "lucide-react";
import {
  SIGNAL_COLOR_KEYS,
  SIGNAL_SWATCHES,
  type CargoItem,
  type Crate,
  type DockShapeKey,
  type Person,
  type SignalColorKey,
} from "@/lib/types";
import { DOCK_SHAPE_KEYS, DockShape } from "@/components/shapes/DockShapes";
import { CreatorTypeahead } from "@/components/cargo/CreatorTypeahead";

interface CrewRosterViewProps {
  people: Person[];
  items: CargoItem[];
  crates: Crate[];
  onSavePerson: (person: Person) => void;
  onDeletePerson: (personId: string) => void;
  onFilterBayByCreator: (creatorName: string) => void;
}

export function CrewRosterView({
  people,
  items,
  crates,
  onSavePerson,
  onDeletePerson,
  onFilterBayByCreator,
}: CrewRosterViewProps) {
  const [editing, setEditing] = useState<Person | null>(null);
  const [creating, setCreating] = useState(false);

  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [bio, setBio] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [wikidataId, setWikidataId] = useState<string | null>(null);
  const [color, setColor] = useState<SignalColorKey>("cobalt");
  const [shape, setShape] = useState<DockShapeKey>("asterisk");
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [crateIds, setCrateIds] = useState<string[]>([]);

  const openEditor = (person?: Person) => {
    if (person) {
      setEditing(person);
      setCreating(false);
      setName(person.name);
      setRole(person.role);
      setBio(person.bio ?? "");
      setExternalUrl(person.externalUrl ?? "");
      setWikidataId(person.wikidataId ?? null);
      setColor(person.color);
      setShape(person.shape);
      setTags(person.tags);
      setCrateIds(person.crateIds);
    } else {
      setEditing(null);
      setCreating(true);
      setName("");
      setRole("מעצב · Designer");
      setBio("");
      setExternalUrl("");
      setWikidataId(null);
      setColor(SIGNAL_COLOR_KEYS[people.length % SIGNAL_COLOR_KEYS.length]);
      setShape(DOCK_SHAPE_KEYS[(people.length + 2) % DOCK_SHAPE_KEYS.length]);
      setTags([]);
      setCrateIds([]);
    }
  };

  const closeEditor = () => {
    setEditing(null);
    setCreating(false);
  };

  const addTag = () => {
    const clean = tagInput.trim().toLowerCase().replace(/^#+/, "");
    if (clean && !tags.includes(clean)) {
      setTags([...tags, clean]);
    }
    setTagInput("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const now = Date.now();
    const record: Person = {
      id: editing?.id ?? `person-${now}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      role: role.trim() || "מעצב · Designer",
      bio: bio.trim() || null,
      externalUrl: externalUrl.trim() || null,
      wikidataId,
      color,
      shape,
      tags,
      crateIds,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    };
    onSavePerson(record);
    closeEditor();
  };

  const cratesById = new Map(crates.map((c) => [c.id, c]));

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--harbor-ink)]">
            צוות ויוצרים מועדפים ·{" "}
            <span className="font-semibold text-[var(--harbor-ink-secondary)]">
              Crew Roster
            </span>
          </h1>
          <p className="mt-1 text-sm text-[var(--harbor-ink-secondary)]">
            מעצבים, אמנים, אדריכלים, סטודיואים ומחברים — מתויגים ומשויכים לאותן מכולות.
          </p>
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={() => openEditor()}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--signal-buoy)] px-4 text-sm font-extrabold text-[#090A0C] hover:brightness-105 cursor-pointer"
        >
          <UserPlus className="h-4 w-4" />
          <span>הוסף יוצר / מעצב · Add Person</span>
        </motion.button>
      </div>

      {/* Inline Add / Edit Designer Drawer */}
      {(creating || editing) && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-hull)] p-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--harbor-ink)]">
              {editing ? `עריכת ${editing.name}` : "הוספת יוצר או מעצב מועדף"}
            </h2>
            <button
              type="button"
              onClick={closeEditor}
              className="min-h-[36px] rounded-lg px-2.5 text-xs font-semibold text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)] cursor-pointer"
            >
              ביטול
            </button>
          </div>

          {!editing && (
            <CreatorTypeahead
              label="חיפוש ב־Wikidata למילוי אוטומטי (בעברית או באנגלית)"
              placeholder="חפש למשל: דן רייזינגר, רון ארד, Naoto Fukasawa, Susan Kare..."
              savedPeople={[]}
              selectedNames={[]}
              onAddCreator={(sug) => {
                setName(sug.name);
                if (sug.role) setRole(sug.role);
                if (sug.externalUrl) setExternalUrl(sug.externalUrl);
                if (sug.wikidataId) setWikidataId(sug.wikidataId);
              }}
            />
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="person-name-input"
                className="block text-xs font-bold text-[var(--harbor-ink-secondary)]"
              >
                שם מלא · Full Name *
              </label>
              <input
                id="person-name-input"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="למשל: דיטר ראמס · Dieter Rams"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-bg)] px-3.5 text-sm text-[var(--harbor-ink)]"
              />
            </div>

            <div>
              <label
                htmlFor="person-role-input"
                className="block text-xs font-bold text-[var(--harbor-ink-secondary)]"
              >
                תחום / תפקיד · Discipline *
              </label>
              <input
                id="person-role-input"
                type="text"
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="למשל: מעצב תעשייתי · Industrial Designer"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-bg)] px-3.5 text-sm text-[var(--harbor-ink)]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="person-link-input"
                className="block text-xs font-bold text-[var(--harbor-ink-secondary)]"
              >
                אתר / קישור · Website
              </label>
              <input
                id="person-link-input"
                dir="ltr"
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-bg)] px-3.5 text-sm text-[var(--harbor-ink)]"
              />
            </div>

            <div>
              <label
                htmlFor="person-tags-input"
                className="block text-xs font-bold text-[var(--harbor-ink-secondary)]"
              >
                תגיות אישיות · Personal Tags
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="person-tags-input"
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addTag();
                    }
                  }}
                  placeholder="הקלד תגית והקש Enter..."
                  className="min-h-[44px] flex-1 rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-bg)] px-3.5 text-sm text-[var(--harbor-ink)]"
                />
                <button
                  type="button"
                  onClick={addTag}
                  aria-label="הוסף תגית"
                  className="min-h-[44px] rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-berth)] px-3.5 text-xs font-bold text-[var(--harbor-ink)] cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              {tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {tags.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTags(tags.filter((x) => x !== t))}
                      className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs text-[var(--harbor-ink)] cursor-pointer"
                    >
                      #{t} ×
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="person-bio-input"
              className="block text-xs font-bold text-[var(--harbor-ink-secondary)]"
            >
              הערות / מה מעורר השראה אצלם
            </label>
            <textarea
              id="person-bio-input"
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="עבודות בולטות, גישה עיצובית, ספרים..."
              className="mt-1.5 w-full rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-bg)] p-3 text-sm text-[var(--harbor-ink)]"
            />
          </div>

          {/* Crates + Card Color */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="block text-xs font-bold text-[var(--harbor-ink-secondary)]">
                שיוך למכולות · Crates
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {crates.map((crate) => {
                  const active = crateIds.includes(crate.id);
                  return (
                    <button
                      key={crate.id}
                      type="button"
                      onClick={() =>
                        setCrateIds(
                          active
                            ? crateIds.filter((id) => id !== crate.id)
                            : [...crateIds, crate.id]
                        )
                      }
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition cursor-pointer ${
                        active
                          ? "bg-[var(--signal-buoy)] text-[#090A0C]"
                          : "border border-[var(--harbor-line)] bg-[var(--harbor-bg)] text-[var(--harbor-ink-secondary)]"
                      }`}
                    >
                      {crate.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold text-[var(--harbor-ink-secondary)]">
                צבע כרטיס בצוות · Signal Swatch
              </span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {SIGNAL_COLOR_KEYS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setColor(key)}
                    aria-label={SIGNAL_SWATCHES[key].label}
                    style={{ backgroundColor: SIGNAL_SWATCHES[key].bg }}
                    className={`h-7 w-7 rounded-lg cursor-pointer ${
                      color === key
                        ? "ring-2 ring-white ring-offset-2 ring-offset-[#111318]"
                        : ""
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-[var(--signal-buoy)] px-5 text-sm font-extrabold text-[#090A0C] cursor-pointer"
            >
              {editing ? "שמור שינויים" : "שמור לצוות הנמל"}
            </button>
          </div>
        </form>
      )}

      {/* Notched Reference-2 Roster Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {people.map((person) => {
          const swatch = SIGNAL_SWATCHES[person.color] ?? SIGNAL_SWATCHES.cobalt;
          const workCount = items.filter((item) =>
            item.creatorNames.some(
              (c) => c.toLowerCase() === person.name.toLowerCase()
            )
          ).length;

          return (
            <motion.div
              key={person.id}
              whileHover={{ y: -2 }}
              className="flex flex-col overflow-hidden rounded-[20px] border border-[var(--harbor-line)] bg-[var(--harbor-berth)] transition-shadow hover:shadow-[var(--shadow-berth)]"
            >
              {/* Notched Signal Header Tile */}
              <div
                style={{ backgroundColor: swatch.bg, color: swatch.ink }}
                className="notched-crate flex h-[146px] flex-col justify-between p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-extrabold leading-tight tracking-[-0.015em]">
                      {person.name}
                    </h3>
                    <p
                      style={{ color: swatch.mutedInk }}
                      className="mt-0.5 text-xs font-bold"
                    >
                      {person.role}
                    </p>
                  </div>
                  {person.externalUrl && (
                    <a
                      href={person.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`פתח קישור עבור ${person.name}`}
                      style={{ borderColor: swatch.pillBorder }}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border"
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </a>
                  )}
                </div>

                <div className="flex items-end justify-between">
                  <span
                    style={{ color: swatch.shapeInk }}
                    className="flex h-11 w-11 items-center justify-center"
                  >
                    <DockShape shape={person.shape} className="h-11 w-11" />
                  </span>
                  <button
                    type="button"
                    onClick={() => onFilterBayByCreator(person.name)}
                    style={{ borderColor: swatch.pillBorder }}
                    className="tabular-nums rounded-full border px-3 py-1 text-xs font-extrabold cursor-pointer"
                  >
                    {workCount} {workCount === 1 ? "עבודה" : "עבודות"} ←
                  </button>
                </div>
              </div>

              {/* Bio, Crates & Personal Tags */}
              <div className="flex flex-1 flex-col justify-between space-y-3 p-4">
                {person.bio && (
                  <p className="line-clamp-3 text-xs leading-relaxed text-[var(--harbor-ink-secondary)]">
                    {person.bio}
                  </p>
                )}

                <div className="space-y-2">
                  {person.crateIds.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {person.crateIds.map((cid) => {
                        const c = cratesById.get(cid);
                        if (!c) return null;
                        return (
                          <span
                            key={cid}
                            className="rounded-md bg-white/[0.07] px-2 py-0.5 text-[11px] font-semibold text-[var(--harbor-ink)]"
                          >
                            {c.name}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {person.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {person.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full border border-[var(--harbor-line)] px-2 py-0.5 text-[11px] text-[var(--harbor-ink-muted)]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-[var(--harbor-line)] pt-2.5">
                    <button
                      type="button"
                      onClick={() => openEditor(person)}
                      className="min-h-[36px] text-xs font-bold text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)] cursor-pointer"
                    >
                      עריכת פרטים ותגיות
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePerson(person.id)}
                      aria-label={`הסר את ${person.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--harbor-ink-muted)] hover:bg-[var(--status-danger)]/20 hover:text-[var(--status-danger)] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
