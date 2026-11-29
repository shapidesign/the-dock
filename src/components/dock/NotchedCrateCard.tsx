"use client";

import React, { useState } from "react";
import { motion } from "motion/react";
import { SIGNAL_SWATCHES, type Crate } from "@/lib/types";
import { DockShape, ForkliftSvg } from "@/components/shapes/DockShapes";

interface NotchedCrateCardProps {
  crate: Crate;
  itemCount: number;
  subcrateCount?: number;
  active?: boolean;
  compact?: boolean;
  onSelect: (crateId: string) => void;
  onDropCargo?: (crateId: string, cargoId: string) => void;
}

export function NotchedCrateCard({
  crate,
  itemCount,
  subcrateCount = 0,
  active = false,
  compact = false,
  onSelect,
  onDropCargo,
}: NotchedCrateCardProps) {
  const swatch = SIGNAL_SWATCHES[crate.color] ?? SIGNAL_SWATCHES.orange;
  const [dragOver, setDragOver] = useState(false);
  const [justStowed, setJustStowed] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    if (!onDropCargo) return;
    if (e.dataTransfer.types.includes("application/x-dock-cargo")) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      if (!dragOver) setDragOver(true);
    }
  };

  const handleDragLeave = () => setDragOver(false);

  const handleDrop = (e: React.DragEvent) => {
    setDragOver(false);
    const cargoId = e.dataTransfer.getData("application/x-dock-cargo");
    if (cargoId && onDropCargo) {
      e.preventDefault();
      onDropCargo(crate.id, cargoId);
      setJustStowed(true);
      window.setTimeout(() => setJustStowed(false), 550);
    }
  };

  return (
    <motion.button
      type="button"
      onClick={() => onSelect(crate.id)}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.96 }}
      animate={
        justStowed
          ? { scale: [1, 1.05, 1], y: [0, -4, 0] }
          : dragOver
          ? { scale: 1.03, y: -3 }
          : { scale: 1, y: 0 }
      }
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      aria-pressed={active}
      aria-label={`פתח מכולה ${crate.name}, ${itemCount} פריטים`}
      style={{
        backgroundColor: swatch.bg,
        color: swatch.ink,
      }}
      className={`notched-crate group relative flex shrink-0 flex-col justify-between rounded-[16px] text-start transition-shadow select-none cursor-pointer ${
        compact
          ? "h-[124px] w-[148px] p-3.5"
          : "h-[150px] w-full sm:w-[184px] p-4"
      } ${
        active
          ? "ring-2 ring-[var(--harbor-ink)] ring-offset-2 ring-offset-[var(--harbor-bg)]"
          : "hover:brightness-105"
      }`}
    >
      {/* Top Row: Bold Crate Title + Optional Sub-crate Badge */}
      <div className="flex items-start justify-between gap-1.5">
        <span className="line-clamp-2 text-[14.5px] font-extrabold leading-[1.2] tracking-[-0.015em]">
          <bdi>{crate.name}</bdi>
        </span>
        {subcrateCount > 0 && (
          <span
            dir="ltr"
            style={{
              borderColor: swatch.pillBorder,
              color: swatch.mutedInk,
            }}
            className="tabular-nums shrink-0 rounded-full border px-1.5 py-0.5 font-mono text-[10px] font-semibold"
            title={`${subcrateCount} תת־מכולות`}
          >
            +{subcrateCount}
          </span>
        )}
      </div>

      {/* Bottom Row: Bold Duotone Silhouette (or Forklift on DragOver) + Pill Count */}
      <div className="flex items-end justify-between gap-2">
        <div
          style={{ color: swatch.shapeInk }}
          className="relative flex h-11 w-11 items-center justify-center"
        >
          {dragOver || justStowed ? (
            <motion.div
              initial={{ x: 8, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ duration: 0.16 }}
            >
              <ForkliftSvg className="h-10 w-10" />
            </motion.div>
          ) : (
            <DockShape
              shape={crate.shape}
              className={
                compact
                  ? "h-9 w-9"
                  : "h-11 w-11 transition-transform duration-200 group-hover:scale-110"
              }
            />
          )}
        </div>

        <span
          style={{
            borderColor: swatch.pillBorder,
          }}
          className="tabular-nums rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold tracking-tight"
        >
          {dragOver ? "העמס" : `${itemCount} פריטים`}
        </span>
      </div>
    </motion.button>
  );
}
