"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring } from "motion/react";
import { CraneTrolleySvg } from "@/components/shapes/DockShapes";

interface GantryCraneDropzoneProps {
  activeCrateName: string | null;
  onDropFiles: (files: File[]) => void;
}

export function GantryCraneDropzone({
  activeCrateName,
  onDropFiles,
}: GantryCraneDropzoneProps) {
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const dragDepth = useRef(0);
  const rawX = useMotionValue(0);
  const smoothX = useSpring(rawX, { stiffness: 320, damping: 32, mass: 0.6 });

  useEffect(() => {
    const hasFiles = (e: DragEvent) => {
      if (!e.dataTransfer) return false;
      const types = Array.from(e.dataTransfer.types);
      return types.includes("Files") && !types.includes("application/x-dock-cargo");
    };

    const onDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth.current += 1;
      rawX.set(
        Math.max(80, Math.min(window.innerWidth - 80, e.clientX)) -
          window.innerWidth / 2
      );
      setIsDraggingFile(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
      rawX.set(
        Math.max(80, Math.min(window.innerWidth - 80, e.clientX)) -
          window.innerWidth / 2
      );
    };

    const onDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) {
        setIsDraggingFile(false);
      }
    };

    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth.current = 0;
      setIsDraggingFile(false);
      const files = Array.from(e.dataTransfer?.files ?? []).filter((f) =>
        f.type.startsWith("image/")
      );
      if (files.length > 0) {
        onDropFiles(files);
      }
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [onDropFiles, rawX]);

  return (
    <AnimatePresence>
      {isDraggingFile && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="pointer-events-none fixed inset-0 z-[120] flex flex-col items-center justify-start bg-[#090A0C]/88 backdrop-blur-md"
          role="status"
          aria-live="polite"
        >
          {/* Top Structural Gantry Girder */}
          <div className="relative h-6 w-full border-b-2 border-[var(--signal-buoy)] bg-[#14171F]">
            <div className="h-full w-full quay-hazard" />
          </div>

          {/* Cursor-Tracking Trolley & Spreader Hook (dir="ltr" so X tracks viewport coordinates accurately) */}
          <div dir="ltr" className="flex w-full justify-center">
            <motion.div
              style={{ x: smoothX }}
              className="-mt-1 flex flex-col items-center"
            >
              <CraneTrolleySvg className="h-24 w-28" />
            </motion.div>
          </div>

          {/* Drop Berth Container Frame */}
          <motion.div
            initial={{ scale: 0.96, y: 8 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.97, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="mt-4 flex max-w-md flex-col items-center rounded-2xl border-2 border-dashed border-[var(--signal-buoy)] bg-[#111318]/96 px-8 py-7 text-center shadow-[var(--shadow-sheet)] corrugated-ribs"
          >
            <p className="text-xl font-extrabold tracking-tight text-[var(--harbor-ink)]">
              שחרר לפריקת המטען ברציף
            </p>
            <p className="mt-1 text-xs font-medium text-[var(--harbor-ink-muted)]">
              Release to Berth High-Resolution Cargo
            </p>
            <p className="mt-2 text-sm text-[var(--harbor-ink-secondary)]">
              {activeCrateName
                ? `פריקה ישירה לתוך המכולה "${activeCrateName}" באיכות מקור מלאה.`
                : "שמירה באיכות מקור מלאה, חילוץ פלטת צבעים ואינדוקס קרבה חזותי."}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
