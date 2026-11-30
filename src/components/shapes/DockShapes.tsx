import React from "react";
import type { DockShapeKey } from "@/lib/types";

export const DOCK_SHAPE_LABELS: Record<DockShapeKey, string> = {
  container: "מכולה",
  asterisk: "כוכבית",
  books: "ספרים",
  clover: "תלתן",
  "arrow-ne": "חץ למעלה",
  "arrow-se": "חץ למטה",
  mic: "מיקרופון",
  camera: "מצלמה",
  arch: "קשת",
  sunburst: "שמש",
  peaks: "פסגות",
  goblet: "גביע",
  lotus: "לוטוס",
  anchor: "עוגן",
  compass: "מצפן",
  prism: "פריזמה",
};

export const DOCK_SHAPE_KEYS: DockShapeKey[] = [
  "container",
  "asterisk",
  "books",
  "clover",
  "arrow-ne",
  "arrow-se",
  "mic",
  "camera",
  "arch",
  "sunburst",
  "peaks",
  "goblet",
  "lotus",
  "anchor",
  "compass",
  "prism",
];

interface DockShapeProps {
  shape: DockShapeKey;
  className?: string;
}

/**
 * Chunky flat geometric silhouettes inspired by coolshap.es, shapes.gallery,
 * and the two reference boards. Rendered in `currentColor` for crisp contrast.
 */
export function DockShape({ shape, className = "w-9 h-9" }: DockShapeProps) {
  switch (shape) {
    case "asterisk":
      return (
        <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" className={className}>
          <rect x="19.5" y="4" width="9" height="40" rx="4.5" />
          <rect x="19.5" y="4" width="9" height="40" rx="4.5" transform="rotate(60 24 24)" />
          <rect x="19.5" y="4" width="9" height="40" rx="4.5" transform="rotate(120 24 24)" />
        </svg>
      );
    case "books":
      return (
        <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" className={className}>
          <rect x="6" y="9" width="9" height="33" rx="4.5" />
          <rect x="17" y="9" width="9" height="33" rx="4.5" />
          <path d="M27.8 11.2a4.5 4.5 0 0 1 5.8-2.5l.4.15a4.5 4.5 0 0 1 2.5 5.8l-8.4 22.8a4.5 4.5 0 0 1-5.8 2.5l-.4-.15a4.5 4.5 0 0 1-2.5-5.8l8.4-22.8Z" transform="translate(8 -1)" />
        </svg>
      );
    case "clover":
      return (
        <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M14 6c4.5 0 6.5 4 10 4s5.5-4 10-4a8 8 0 0 1 8 8c0 4.5-4 6.5-4 10s4 5.5 4 10a8 8 0 0 1-8 8c-4.5 0-6.5-4-10-4s-5.5 4-10 4a8 8 0 0 1-8-8c0-4.5 4-6.5 4-10s-4-5.5-4-10a8 8 0 0 1 8-8Z" />
        </svg>
      );
    case "arrow-ne":
      return (
        <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="8.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M12 36L36 12" />
          <path d="M16 12H36V32" />
        </svg>
      );
    case "arrow-se":
      return (
        <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="8.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
          <path d="M12 12L36 36" />
          <path d="M36 16V36H16" />
        </svg>
      );
    case "mic":
      return (
        <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" className={className}>
          <rect x="16.5" y="5" width="15" height="23" rx="7.5" />
          <path d="M10 22a2 2 0 0 1 4 0 10 10 0 0 0 20 0 2 2 0 1 1 4 0c0 7.07-5.22 12.92-12 13.86V40h5a2 2 0 1 1 0 4H17a2 2 0 1 1 0-4h5v-4.14C15.22 34.92 10 29.07 10 22Z" />
        </svg>
      );
    case "camera":
      return (
        <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" className={className}>
          <rect x="5" y="12" width="26" height="24" rx="6" />
          <path d="M33 20.5 42.2 14a2.2 2.2 0 0 1 3.5 1.8v16.4a2.2 2.2 0 0 1-3.5 1.8L33 27.5v-7Z" />
        </svg>
      );
    case "arch":
      return (
        <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M24 6 6 17v25h11V25l7 9 7-9v17h11V17L24 6Z" />
        </svg>
      );
    case "sunburst":
      return (
        <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" className={className}>
          <circle cx="24" cy="24" r="9.5" />
          <rect x="21.5" y="3" width="5" height="7" rx="2.5" />
          <rect x="21.5" y="38" width="5" height="7" rx="2.5" />
          <rect x="3" y="21.5" width="7" height="5" rx="2.5" />
          <rect x="38" y="21.5" width="7" height="5" rx="2.5" />
          <rect x="21.5" y="3" width="5" height="7" rx="2.5" transform="rotate(45 24 24)" />
          <rect x="21.5" y="38" width="5" height="7" rx="2.5" transform="rotate(45 24 24)" />
          <rect x="3" y="21.5" width="7" height="5" rx="2.5" transform="rotate(45 24 24)" />
          <rect x="38" y="21.5" width="7" height="5" rx="2.5" transform="rotate(45 24 24)" />
        </svg>
      );
    case "peaks":
      return (
        <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M17 11 4 39h24L17 11Zm14 7-7.5 16.5L26 39h18L31 18Z" />
        </svg>
      );
    case "goblet":
      return (
        <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M11 7h26v10c0 7.18-5.82 13-13 13S11 24.18 11 17V7Zm10 25h6v6h8v4H13v-4h8v-6Z" />
        </svg>
      );
    case "lotus":
      return (
        <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M24 7c5 6.5 7.5 13 7.5 19.5S28.5 38 24 41c-4.5-3-7.5-8-7.5-14.5S19 13.5 24 7Z" />
          <path d="M9 19c6.5 1.5 11.5 6.5 13 13.5-6.5 1-12-2.5-14-8.5-.7-2-.3-3.7 1-5Z" />
          <path d="M39 19c-6.5 1.5-11.5 6.5-13 13.5 6.5 1 12-2.5 14-8.5.7-2 .3-3.7-1-5Z" />
        </svg>
      );
    case "anchor":
      return (
        <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M24 6a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11Zm-3 10h6v5h7v4h-7v11.2c4.8-.9 8.6-4.7 9.5-9.5h4.2C39.6 34.8 32.6 41 24 41S8.4 34.8 7.3 26.7h4.2c.9 4.8 4.7 8.6 9.5 9.5V25h-7v-4h7v-5Z" />
        </svg>
      );
    case "compass":
      return (
        <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" className={className}>
          <path d="m24 4 4.8 11.4L41 11l-6.4 10.8L44 28l-11.8 2.8L35 43l-11-6.8L13 43l2.8-12.2L4 28l9.4-6.2L7 11l12.2 4.4L24 4Z" />
        </svg>
      );
    case "prism":
      return (
        <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" className={className}>
          <path d="M8 8h32v32H8V8Zm6 6v20h8l12-12v-8H14Zm10 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" fillRule="evenodd" />
        </svg>
      );
    case "container":
    default:
      return (
        <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" className={className}>
          <path
            fillRule="evenodd"
            d="M5 11a4 4 0 0 1 4-4h30a4 4 0 0 1 4 4v26a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V11Zm7 4a2 2 0 0 1 2 2v14a2 2 0 1 1-4 0V17a2 2 0 0 1 2-2Zm8 0a2 2 0 0 1 2 2v14a2 2 0 1 1-4 0V17a2 2 0 0 1 2-2Zm8 0a2 2 0 0 1 2 2v14a2 2 0 1 1-4 0V17a2 2 0 0 1 2-2Zm8 0a2 2 0 0 1 2 2v14a2 2 0 1 1-4 0V17a2 2 0 0 1 2-2Z"
          />
        </svg>
      );
  }
}

export function DockShapePicker({
  value,
  onChange,
  accentColor,
}: {
  value: DockShapeKey;
  onChange: (next: DockShapeKey) => void;
  accentColor?: string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="סמל">
      {DOCK_SHAPE_KEYS.map((key) => {
        const active = value === key;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={DOCK_SHAPE_LABELS[key]}
            title={DOCK_SHAPE_LABELS[key]}
            onClick={() => onChange(key)}
            style={active && accentColor ? { backgroundColor: accentColor, color: "#090A0C" } : undefined}
            className={`flex h-7 w-7 items-center justify-center rounded-lg transition cursor-pointer ${
              active
                ? "scale-105 bg-[var(--signal-buoy)] text-[#090A0C] ring-2 ring-white ring-offset-1 ring-offset-[#151a23]"
                : "bg-white/6 text-[var(--harbor-ink-secondary)] hover:bg-white/14 hover:text-[var(--harbor-ink)]"
            }`}
          >
            <DockShape shape={key} className="h-4 w-4" />
          </button>
        );
      })}
    </div>
  );
}

export function ContainerShipSvg({ className = "w-14 h-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 44" fill="none" aria-hidden="true" className={className}>
      {/* Stacked Cargo Containers */}
      <rect x="16" y="13" width="14" height="9" rx="2" fill="#F96928" />
      <rect x="32" y="13" width="14" height="9" rx="2" fill="#DBFA38" />
      <rect x="48" y="13" width="14" height="9" rx="2" fill="#6878F6" />
      <rect x="24" y="4" width="14" height="8" rx="2" fill="#1DB936" />
      <rect x="40" y="4" width="14" height="8" rx="2" fill="#FAF675" />
      {/* Bridge House */}
      <path d="M66 7h12a2 2 0 0 1 2 2v13H66V7Z" fill="#F4F5F7" />
      <rect x="69" y="10" width="8" height="3" rx="1" fill="#090A0C" />
      {/* Vessel Hull */}
      <path d="M6 23h82l-7 13H15L6 23Z" fill="#F4F5F7" />
      <circle cx="21" cy="28.5" r="2" fill="#090A0C" />
      <circle cx="29" cy="28.5" r="2" fill="#090A0C" />
    </svg>
  );
}

export function CraneTrolleySvg({ className = "w-28 h-24" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 100" fill="none" aria-hidden="true" className={className}>
      {/* Trolley Carriage */}
      <rect x="34" y="4" width="52" height="14" rx="4" fill="#DBFA38" />
      <circle cx="43" cy="18" r="4" fill="#F4F5F7" />
      <circle cx="77" cy="18" r="4" fill="#F4F5F7" />
      {/* Steel Hoist Cables */}
      <line x1="46" y1="18" x2="46" y2="54" stroke="#F4F5F7" strokeWidth="2.5" strokeDasharray="4 2" />
      <line x1="74" y1="18" x2="74" y2="54" stroke="#F4F5F7" strokeWidth="2.5" strokeDasharray="4 2" />
      {/* Spreader Beam & Twistlocks */}
      <rect x="20" y="54" width="80" height="10" rx="3" fill="#F96928" />
      <path d="M24 64v10l6-4M96 64v10l-6-4" stroke="#DBFA38" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
