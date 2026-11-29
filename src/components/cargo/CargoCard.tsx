"use client";

import React from "react";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  BookOpen,
  Container,
  Download,
  Quote,
  Radar,
} from "lucide-react";
import { SIGNAL_SWATCHES, type CargoItem, type Crate } from "@/lib/types";
import { DockShape } from "@/components/shapes/DockShapes";

const KIND_LABELS: Record<CargoItem["kind"], { he: string; en: string }> = {
  image: { he: "תמונה", en: "IMG" },
  quote: { he: "ציטוט", en: "QTE" },
  book: { he: "ספר", en: "BOK" },
  link: { he: "קישור", en: "LNK" },
};

interface CargoCardProps {
  item: CargoItem;
  cratesById: Map<string, Crate>;
  selected?: boolean;
  onSelect: (item: CargoItem) => void;
  onOpenStowModal: (item: CargoItem) => void;
  onDownload: (item: CargoItem) => void;
  onFindSimilar: (item: CargoItem) => void;
  onFilterByTag: (tag: string) => void;
  onFilterByCreator: (creator: string) => void;
}

export function CargoCard({
  item,
  cratesById,
  selected = false,
  onSelect,
  onOpenStowModal,
  onDownload,
  onFindSimilar,
  onFilterByTag,
  onFilterByCreator,
}: CargoCardProps) {
  const firstCrate = item.crateIds
    .map((id) => cratesById.get(id))
    .find(Boolean);
  const accentSwatch = firstCrate
    ? SIGNAL_SWATCHES[firstCrate.color]
    : SIGNAL_SWATCHES.orange;

  const hasDownloadableImage = Boolean(
    item.downloadUrl || item.thumbUrl || item.linkMeta?.previewImage
  );

  const aspectRatio =
    item.width && item.height && item.width > 0 && item.height > 0
      ? `${item.width} / ${item.height}`
      : "4 / 3";

  const serialCode = `ZIMU·${item.id.slice(-4).toUpperCase()}`;
  const kindMeta = KIND_LABELS[item.kind];

  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      draggable
      onDragStart={(e) => {
        const de = e as unknown as React.DragEvent;
        if (de.dataTransfer) {
          de.dataTransfer.setData("application/x-dock-cargo", item.id);
          de.dataTransfer.effectAllowed = "copy";
        }
      }}
      className={`group relative mb-4 break-inside-avoid overflow-hidden rounded-[18px] border bg-[var(--harbor-berth)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-berth)] ${
        selected
          ? "border-[var(--signal-buoy)] ring-2 ring-[var(--signal-buoy)]/50"
          : "border-[var(--harbor-line)] hover:border-[var(--harbor-line-strong)]"
      }`}
    >
      {/* Top ISO Shipping Container Corrugated Header Rail */}
      <div className="flex items-center justify-between border-b border-[var(--harbor-line)] bg-[#10131A] px-3 py-1.5 corrugated-ribs">
        <div className="flex items-center gap-1.5">
          <span
            style={{ backgroundColor: accentSwatch.bg }}
            className="h-2 w-2 rounded-xs"
          />
          <span className="text-[11px] font-bold text-[var(--harbor-ink-secondary)]">
            {kindMeta.he}
          </span>
          <span
            dir="ltr"
            className="font-mono text-[10px] text-[var(--harbor-ink-muted)] tabular-nums"
          >
            {serialCode}
          </span>
        </div>

        {/* Quick Port Tools (Proximity, Download Original, External Link) */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onFindSimilar(item);
            }}
            title="חיפוש קרבה: הצע עבודות דומות · Proximity Search"
            aria-label={`מצא עבודות דומות ל־${item.title}`}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--harbor-ink-secondary)] hover:bg-[var(--signal-buoy)] hover:text-[#090A0C] transition cursor-pointer"
          >
            <Radar className="h-3.5 w-3.5" />
          </button>

          {hasDownloadableImage && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onDownload(item);
              }}
              title="הורד תמונה מקורית באיכות מלאה · Download Original"
              aria-label={`הורד תמונה מקורית עבור ${item.title}`}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--harbor-ink-secondary)] hover:bg-[var(--signal-buoy)] hover:text-[#090A0C] transition cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
          )}

          {item.sourceUrl && (
            <a
              href={item.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              title="פתח קישור מקור · Open Source"
              aria-label={`פתח קישור חיצוני עבור ${item.title}`}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--harbor-ink-secondary)] hover:bg-[var(--signal-buoy)] hover:text-[#090A0C] transition"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>

      {/* Primary Visual / Typographic Surface */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelect(item)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect(item);
          }
        }}
        aria-label={`פתח מפרט מטען עבור ${item.title}`}
        className="w-full text-start cursor-pointer"
      >
        {item.kind === "image" && (item.thumbUrl || item.downloadUrl) && (
          <div
            style={{ aspectRatio }}
            className="relative w-full overflow-hidden bg-[#0D1016]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.thumbUrl || item.downloadUrl || ""}
              alt={item.title}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          </div>
        )}

        {item.kind === "quote" && (
          <div className="relative bg-[#131720] p-5 pt-6">
            <Quote
              style={{ color: accentSwatch.bg }}
              className="mb-3 h-6 w-6 opacity-90"
            />
            <blockquote className="text-[16px] font-semibold leading-[1.55] tracking-[-0.01em] text-[var(--harbor-ink)]">
              &ldquo;{item.quoteText || item.title}&rdquo;
            </blockquote>
          </div>
        )}

        {item.kind === "book" && (
          <div className="flex gap-4 bg-[#131720] p-4">
            {item.bookMeta?.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={item.bookMeta.coverUrl}
                alt={`כריכת ${item.title}`}
                loading="lazy"
                className="h-28 w-20 shrink-0 rounded-lg object-cover border border-white/10"
              />
            ) : (
              <div
                style={{
                  backgroundColor: accentSwatch.bg,
                  color: accentSwatch.ink,
                }}
                className="flex h-28 w-20 shrink-0 flex-col justify-between rounded-lg p-2.5"
              >
                <BookOpen className="h-4 w-4" />
                <DockShape
                  shape={firstCrate?.shape ?? "books"}
                  className="h-7 w-7"
                />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h3 className="line-clamp-2 text-base font-extrabold leading-snug text-[var(--harbor-ink)]">
                {item.title}
              </h3>
              <p className="mt-1 text-xs font-medium text-[var(--harbor-ink-secondary)]">
                {item.bookMeta?.author || item.creatorNames[0] || "מהדורת ספר · Book"}
              </p>
              {item.bookMeta?.year && (
                <span
                  dir="ltr"
                  className="tabular-nums mt-2 inline-block rounded-md border border-[var(--harbor-line)] px-2 py-0.5 font-mono text-[11px] text-[var(--harbor-ink-muted)]"
                >
                  {item.bookMeta.year}
                </span>
              )}
            </div>
          </div>
        )}

        {item.kind === "link" && (
          <div>
            {item.linkMeta?.previewImage && (
              <div className="aspect-[16/9] w-full overflow-hidden bg-[#0E1015]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.linkMeta.previewImage}
                  alt={item.title}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <div className="bg-[#131720] p-4">
              <span
                dir="ltr"
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--harbor-line)] bg-[var(--harbor-berth)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--harbor-ink-secondary)]"
              >
                {item.linkMeta?.siteName || "Web Link"}
              </span>
              <h3 className="mt-2 line-clamp-2 text-[15px] font-bold leading-snug text-[var(--harbor-ink)]">
                <bdi>{item.title}</bdi>
              </h3>
              {item.linkMeta?.excerpt && (
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--harbor-ink-secondary)]">
                  <bdi>{item.linkMeta.excerpt}</bdi>
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Cargo Footer Manifest + Prominent "הוסף למכולה" Action */}
      <div className="space-y-2.5 border-t border-[var(--harbor-line)] p-3.5">
        <div className="flex items-start justify-between gap-2">
          {item.kind !== "book" && item.kind !== "link" ? (
            <button
              type="button"
              onClick={() => onSelect(item)}
              className="min-w-0 flex-1 text-start cursor-pointer"
            >
              <h3 className="truncate text-sm font-bold text-[var(--harbor-ink)]">
                {item.title}
              </h3>
            </button>
          ) : (
            <span className="flex-1" />
          )}

          {item.synthetic && (
            <span
              title="מטען הדגמה — לחץ ׳נקה דמו׳ בסרגל הצד להסרה"
              className="shrink-0 rounded-md border border-[var(--harbor-line)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--harbor-ink-muted)]"
            >
              DEMO
            </span>
          )}
        </div>

        {/* Creator + Crate Badges + Dominant Palette Swatches */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {item.creatorNames.map((creator) => (
              <button
                key={creator}
                type="button"
                onClick={() => onFilterByCreator(creator)}
                className="rounded-md bg-white/[0.06] px-2 py-0.5 text-xs font-semibold text-[var(--harbor-ink-secondary)] hover:bg-white/12 hover:text-[var(--harbor-ink)] cursor-pointer"
              >
                {creator}
              </button>
            ))}
            {firstCrate && (
              <span
                style={{
                  backgroundColor: accentSwatch.bg,
                  color: accentSwatch.ink,
                }}
                className="rounded-md px-2 py-0.5 text-[11px] font-extrabold"
              >
                {firstCrate.name}
              </span>
            )}
          </div>

          {item.dominantColors && item.dominantColors.length > 0 && (
            <div className="flex items-center gap-1" aria-label="צבעים דומיננטיים">
              {item.dominantColors.slice(0, 4).map((hex, i) => (
                <span
                  key={`${hex}-${i}`}
                  style={{ backgroundColor: hex }}
                  title={hex}
                  className="h-3 w-3 rounded-full border border-white/20"
                />
              ))}
            </div>
          )}
        </div>

        {/* Personal Tags + Quick "הוסף למכולה" Button */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex flex-wrap gap-1">
            {item.tags.slice(0, 3).map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => onFilterByTag(tag)}
                className="rounded-full border border-[var(--harbor-line)] px-2 py-0.5 text-[11px] font-medium text-[var(--harbor-ink-muted)] hover:border-[var(--harbor-line-strong)] hover:text-[var(--harbor-ink)] cursor-pointer"
              >
                #{tag}
              </button>
            ))}
            {item.tags.length > 3 && (
              <span className="px-1 text-[11px] text-[var(--harbor-ink-muted)] tabular-nums">
                +{item.tags.length - 3}
              </span>
            )}
          </div>

          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            onClick={(e) => {
              e.stopPropagation();
              onOpenStowModal(item);
            }}
            className="inline-flex min-h-[30px] items-center gap-1 rounded-lg border border-[var(--harbor-line-strong)] bg-[#10141C] px-2.5 py-1 text-[11px] font-bold text-[var(--harbor-ink)] hover:border-[var(--signal-buoy)] hover:bg-[var(--signal-buoy)] hover:text-[#090A0C] transition cursor-pointer"
          >
            <Container className="h-3 w-3" />
            <span>הוסף למכולה</span>
          </motion.button>
        </div>
      </div>
    </motion.article>
  );
}
