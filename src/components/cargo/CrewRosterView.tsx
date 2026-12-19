"use client";

import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import { ArrowUpRight, Building2, Plus, Trash2, UserPlus } from "lucide-react";
import {
  SIGNAL_COLOR_KEYS,
  SIGNAL_SWATCHES,
  type CargoItem,
  type Crate,
  type DockShapeKey,
  type Person,
  type SignalColorKey,
} from "@/lib/types";
import { countLabel, rankSuggestedCreators } from "@/lib/dock-utils";
import { DOCK_SHAPE_KEYS, DockShape } from "@/components/shapes/DockShapes";
import { CreatorTypeahead } from "@/components/cargo/CreatorTypeahead";
import { TagField, TagPill } from "@/components/harbor/TagPill";

type CrewKind = "studio" | "designer";
type CrewFilter = "all" | CrewKind;

const STUDIO_RE = /סטודיו|studio/i;
const STUDIO_PREFIX = "סטודיו";
const DESIGNER_ROLE = "מעצב";

/** The crew is a list of loved studios and designers. The kind lives in
 *  `role` (a studio's role always mentions סטודיו), so no schema change. */
export function crewKindOf(role: string): CrewKind {
  return STUDIO_RE.test(role) ? "studio" : "designer";
}

function roleForSave(kind: CrewKind, field: string): string {
  const clean = field.trim();
  if (kind === "studio") {
    if (!clean) return STUDIO_PREFIX;
    return STUDIO_RE.test(clean) ? clean : `${STUDIO_PREFIX} · ${clean}`;
  }
  const stripped = clean.replace(/^(סטודיו|studio)\s*[·\-–:]?\s*/i, "").trim();
  return stripped || DESIGNER_ROLE;
}

/** What goes in the "field" input when editing: the role minus the studio prefix. */
function fieldFromRole(role: string): string {
  if (role === STUDIO_PREFIX || role === DESIGNER_ROLE) return "";
  return role.replace(/^סטודיו\s*·\s*/, "");
}

function newCrewMember(
  n: number,
  name: string,
  role?: string,
  url?: string,
  wikidataId?: string
): Person {
  const now = Date.now();
  return {
    id: `person-${now}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    role: roleForSave(crewKindOf(role ?? ""), role ?? ""),
    bio: null,
    externalUrl: url ?? null,
    wikidataId: wikidataId ?? null,
    color: SIGNAL_COLOR_KEYS[n % SIGNAL_COLOR_KEYS.length],
    shape: DOCK_SHAPE_KEYS[(n + 2) % DOCK_SHAPE_KEYS.length],
    tags: [],
    crateIds: [],
    createdAt: now,
    updatedAt: now,
  };
}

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
  const [filter, setFilter] = useState<CrewFilter>("all");
  const [kind, setKind] = useState<CrewKind>("designer");

  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [bio, setBio] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [wikidataId, setWikidataId] = useState<string | null>(null);
  const [color, setColor] = useState<SignalColorKey>("cobalt");
  const [shape, setShape] = useState<DockShapeKey>("spark");
  const [tags, setTags] = useState<string[]>([]);
  const [crateIds, setCrateIds] = useState<string[]>([]);

  const openEditor = (person?: Person, newKind: CrewKind = "designer") => {
    if (person) {
      setEditing(person);
      setCreating(false);
      setKind(crewKindOf(person.role));
      setName(person.name);
      setRole(fieldFromRole(person.role));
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
      setKind(newKind);
      setName("");
      setRole("");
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const now = Date.now();
    const record: Person = {
      id: editing?.id ?? `person-${now}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      role: roleForSave(kind, role),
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

  const studioCount = people.filter((p) => crewKindOf(p.role) === "studio").length;
  const designerCount = people.length - studioCount;
  const shown =
    filter === "all" ? people : people.filter((p) => crewKindOf(p.role) === filter);

  // Names already credited on cargo but not yet in the crew: one tap adds them.
  const fromCargo = useMemo(
    () =>
      rankSuggestedCreators({
        items,
        people,
        selectedNames: [],
        excludeRoster: true,
        limit: 10,
      }).filter((s) => !s.inRoster),
    [items, people]
  );

  const quickAdd = (sugName: string, sugRole?: string, url?: string, wikidataId?: string) =>
    onSavePerson(newCrewMember(people.length, sugName, sugRole, url, wikidataId));

  const filterTabs: { key: CrewFilter; label: string; count: number }[] = [
    { key: "all", label: "הכל", count: people.length },
    { key: "studio", label: "סטודיואים", count: studioCount },
    { key: "designer", label: "מעצבים", count: designerCount },
  ];

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[var(--harbor-ink)]">
            צוות
          </h2>
          <p className="mt-1 text-sm text-[var(--harbor-ink-secondary)]">
            סטודיואים ומעצבים שאני אוהב
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => openEditor(undefined, "studio")}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-hull)] px-4 text-sm font-extrabold text-[var(--harbor-ink)] hover:bg-white/8 cursor-pointer"
          >
            <Building2 className="h-4 w-4" />
            <span>סטודיו</span>
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => openEditor(undefined, "designer")}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--signal-buoy)] px-4 text-sm font-extrabold text-[#090A0C] hover:brightness-105 cursor-pointer"
          >
            <UserPlus className="h-4 w-4" />
            <span>מעצב</span>
          </motion.button>
        </div>
      </div>

      {people.length > 0 && (
        <div role="tablist" aria-label="סינון צוות" className="flex flex-wrap gap-1.5">
          {filterTabs.map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.key)}
                className={`min-h-[40px] rounded-full px-4 text-sm font-bold transition cursor-pointer ${
                  active
                    ? "bg-[var(--harbor-ink)] text-[var(--harbor-bg)]"
                    : "border border-[var(--harbor-line)] text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)]"
                }`}
              >
                {tab.label} <span className="tabular-nums opacity-70">{tab.count}</span>
              </button>
            );
          })}
        </div>
      )}

      {people.length === 0 && !creating && (
        <div className="rounded-2xl border border-dashed border-[var(--harbor-line-strong)] p-6 text-center">
          <p className="text-base font-bold text-[var(--harbor-ink)]">הרשימה עוד ריקה</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--harbor-ink-secondary)]">
            הוסף סטודיואים ומעצבים שאתה אוהב. כל כרטיס מראה כמה עבודות שלהם יש בנמל, ולחיצה עליו מסננת את הנמל לפיהם.
          </p>
        </div>
      )}

      {fromCargo.length > 0 && !creating && !editing && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--harbor-ink-secondary)]">
            כבר מופיעים במטען שלך
          </p>
          <div className="flex flex-wrap gap-1.5">
            {fromCargo.map((sug) => (
              <button
                key={sug.name}
                type="button"
                onClick={() => quickAdd(sug.name, sug.role, sug.externalUrl, sug.wikidataId)}
                aria-label={`הוסף את ${sug.name} לצוות`}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-[var(--harbor-line)] bg-[var(--harbor-hull)] px-3 text-sm font-semibold text-[var(--harbor-ink)] hover:border-[var(--signal-buoy)] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{sug.name}</span>
                <span className="tabular-nums text-xs text-[var(--harbor-ink-muted)]">{sug.count}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Inline Add / Edit Designer Drawer */}
      {(creating || editing) && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-hull)] p-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[var(--harbor-ink)]">
              {editing ? `עריכת ${editing.name}` : kind === "studio" ? "סטודיו חדש" : "מעצב חדש"}
            </h3>
            <button
              type="button"
              onClick={closeEditor}
              className="min-h-[36px] rounded-lg px-2.5 text-xs font-semibold text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)] cursor-pointer"
            >
              ביטול
            </button>
          </div>

          <div role="radiogroup" aria-label="סוג" className="inline-flex rounded-xl border border-[var(--harbor-line-strong)] p-1">
            {(
              [
                { key: "studio", label: "סטודיו" },
                { key: "designer", label: "מעצב" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                role="radio"
                aria-checked={kind === opt.key}
                onClick={() => setKind(opt.key)}
                className={`min-h-[36px] rounded-lg px-4 text-sm font-bold cursor-pointer ${
                  kind === opt.key
                    ? "bg-[var(--signal-buoy)] text-[#090A0C]"
                    : "text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {!editing && (
            <CreatorTypeahead
              label="חיפוש או בחירה מתוך המטען"
              placeholder="שם יוצר"
              savedPeople={people}
              items={items}
              crateIds={crateIds}
              tags={tags}
              excludeRoster
              selectedNames={name ? [name] : []}
              onAddCreator={(sug) => {
                setName(sug.name);
                if (sug.role) {
                  setKind(crewKindOf(sug.role));
                  setRole(fieldFromRole(sug.role));
                }
                if (sug.externalUrl) setExternalUrl(sug.externalUrl);
                if (sug.wikidataId) setWikidataId(sug.wikidataId);
              }}
              onRemoveCreator={() => setName("")}
            />
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="person-name-input"
                className="block text-xs font-semibold text-[var(--harbor-ink-secondary)]"
              >
                שם
              </label>
              <input
                id="person-name-input"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={kind === "studio" ? "Pentagram" : "Dieter Rams"}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-bg)] px-3.5 text-sm text-[var(--harbor-ink)]"
              />
            </div>

            <div>
              <label
                htmlFor="person-role-input"
                className="block text-xs font-semibold text-[var(--harbor-ink-secondary)]"
              >
                תחום
              </label>
              <input
                id="person-role-input"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder={kind === "studio" ? "מיתוג, טיפוגרפיה" : "מעצב תעשייתי"}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[var(--harbor-line-strong)] bg-[var(--harbor-bg)] px-3.5 text-sm text-[var(--harbor-ink)]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="person-link-input"
                className="block text-xs font-semibold text-[var(--harbor-ink-secondary)]"
              >
                קישור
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

            <TagField
              id="person-tags-input"
              label="תגיות"
              tags={tags}
              onChange={setTags}
              items={items}
              people={people}
              crateIds={crateIds}
              creatorNames={name.trim() ? [name.trim()] : []}
            />
          </div>

          <div>
            <label
              htmlFor="person-bio-input"
              className="block text-xs font-semibold text-[var(--harbor-ink-secondary)]"
            >
              הערות
            </label>
            <textarea
              id="person-bio-input"
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder=""
              className="mt-1.5 w-full rounded-xl border border-[var(--harbor-line)] bg-[var(--harbor-bg)] p-3 text-sm text-[var(--harbor-ink)]"
            />
          </div>

          {/* Crates + Card Color */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="block text-xs font-semibold text-[var(--harbor-ink-secondary)]">
                שיבוץ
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
              <span className="block text-xs font-semibold text-[var(--harbor-ink-secondary)]">
                צבע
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
              שמור
            </button>
          </div>
        </form>
      )}

      {/* Notched Reference-2 Roster Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {shown.map((person) => {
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
                    <p className="mt-0.5 text-xs font-semibold">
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
                      className="hit-44 relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border"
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
                    className="tabular-nums rounded-full border px-3 py-1 text-xs font-bold cursor-pointer"
                  >
                    {countLabel(workCount, "עבודה", "עבודות", "f")} ←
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
                            className="rounded-md bg-white/[0.07] px-2 py-0.5 text-xs font-semibold text-[var(--harbor-ink)]"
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
                        <TagPill key={tag} tag={tag} />
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-[var(--harbor-line)] pt-2.5">
                    <button
                      type="button"
                      onClick={() => openEditor(person)}
                      className="min-h-[36px] text-xs font-semibold text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)] cursor-pointer"
                    >
                      ערוך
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
