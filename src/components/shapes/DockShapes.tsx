import React from "react";
import type { DockShapeKey } from "@/lib/types";

type PickableShape = Exclude<DockShapeKey, keyof typeof RETIRED>;

/** Retired picks map to the closest current icon so stored ships keep a symbol */
const RETIRED = {
  asterisk: "spark",
  sunburst: "spark",
  clover: "shapes",
  prism: "shapes",
  "arrow-ne": "compass",
  "arrow-se": "compass",
  goblet: "cube",
  lotus: "peaks",
} as const satisfies Partial<Record<DockShapeKey, DockShapeKey>>;

function resolveShape(shape: DockShapeKey): PickableShape {
  return (RETIRED as Partial<Record<DockShapeKey, PickableShape>>)[shape] ?? (shape as PickableShape);
}

export const DOCK_SHAPE_LABELS: Record<PickableShape, string> = {
  container: "מכולה",
  spark: "רעיון",
  shapes: "צורות",
  type: "טיפוגרפיה",
  palette: "צבע",
  camera: "וידאו",
  photo: "צילום",
  mic: "אודיו",
  books: "קריאה",
  quote: "ציטוט",
  pen: "איור",
  layout: "ממשק",
  arch: "אדריכלות",
  peaks: "טבע",
  cube: "מוצר",
  heart: "אהבתי",
  anchor: "עוגן",
  compass: "כיוון",
};

export const DOCK_SHAPE_KEYS = Object.keys(DOCK_SHAPE_LABELS) as PickableShape[];

interface DockShapeProps {
  shape: DockShapeKey;
  className?: string;
}

/**
 * Chunky flat silhouettes, one per kind of inspiration. Rendered in `currentColor`.
 */
export function DockShape({ shape, className = "w-9 h-9" }: DockShapeProps) {
  const svg = (children: React.ReactNode) => (
    <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true" className={className}>
      {children}
    </svg>
  );
  switch (resolveShape(shape)) {
    case "spark":
      return svg(
        <>
          <path d="M22 4c1.6 9.2 5.8 13.4 15 15-9.2 1.6-13.4 5.8-15 15-1.6-9.2-5.8-13.4-15-15 9.2-1.6 13.4-5.8 15-15Z" />
          <path d="M37 30c.8 4 2.6 5.8 6.5 6.5-3.9.8-5.7 2.6-6.5 6.5-.8-3.9-2.6-5.7-6.5-6.5 3.9-.7 5.7-2.5 6.5-6.5Z" />
        </>
      );
    case "shapes":
      return svg(
        <>
          <circle cx="15" cy="15" r="9" />
          <rect x="27" y="6" width="17" height="17" rx="3" />
          <path d="M24 26.5 36 44H12l12-17.5Z" />
        </>
      );
    case "type":
      return svg(<path d="M7 7h34v11h-6v-4h-7.5v24H32v5H16v-5h4.5V14H13v4H7V7Z" />);
    case "palette":
      return svg(
        <path
          fillRule="evenodd"
          d="M24 5C13 5 4.5 12.8 4.5 22.5 4.5 32.6 13 42 23 42c3 0 4.6-1.6 4.6-3.8 0-1-.4-1.8-1-2.6-.6-.8-1-1.6-1-2.6 0-2.2 1.8-4 4-4h4.8c6.4 0 11.1-4.2 11.1-10C45.5 11.4 36 5 24 5Zm-12 18a3.2 3.2 0 1 0 6.4 0 3.2 3.2 0 1 0-6.4 0Zm6.5-9a3.2 3.2 0 1 0 6.4 0 3.2 3.2 0 1 0-6.4 0Zm10 1a3.2 3.2 0 1 0 6.4 0 3.2 3.2 0 1 0-6.4 0Z"
        />
      );
    case "camera":
      return svg(
        <>
          <rect x="5" y="12" width="26" height="24" rx="6" />
          <path d="M33 20.5 42.2 14a2.2 2.2 0 0 1 3.5 1.8v16.4a2.2 2.2 0 0 1-3.5 1.8L33 27.5v-7Z" />
        </>
      );
    case "photo":
      return svg(
        <path
          fillRule="evenodd"
          d="M17 8.5 19.5 5h9L31 8.5h7a5 5 0 0 1 5 5V36a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V13.5a5 5 0 0 1 5-5h7Zm-1 16a8 8 0 1 0 16 0 8 8 0 1 0-16 0Z"
        />
      );
    case "mic":
      return svg(
        <>
          <rect x="16.5" y="5" width="15" height="23" rx="7.5" />
          <path d="M10 22a2 2 0 0 1 4 0 10 10 0 0 0 20 0 2 2 0 1 1 4 0c0 7.07-5.22 12.92-12 13.86V40h5a2 2 0 1 1 0 4H17a2 2 0 1 1 0-4h5v-4.14C15.22 34.92 10 29.07 10 22Z" />
        </>
      );
    case "books":
      return svg(
        <>
          <rect x="6" y="9" width="9" height="33" rx="4.5" />
          <rect x="17" y="9" width="9" height="33" rx="4.5" />
          <path d="M27.8 11.2a4.5 4.5 0 0 1 5.8-2.5l.4.15a4.5 4.5 0 0 1 2.5 5.8l-8.4 22.8a4.5 4.5 0 0 1-5.8 2.5l-.4-.15a4.5 4.5 0 0 1-2.5-5.8l8.4-22.8Z" transform="translate(8 -1)" />
        </>
      );
    case "quote":
      return svg(
        <path d="M5 26c0-9 4.6-14.6 12.4-17l1.8 4C14.6 15 13 18 13 21.5h7V38H5V26Zm22 0c0-9 4.6-14.6 12.4-17l1.8 4C36.6 15 35 18 35 21.5h7V38H27V26Z" />
      );
    case "pen":
      return svg(
        <>
          <path d="M31.5 6.5a3.5 3.5 0 0 1 5 0l5 5a3.5 3.5 0 0 1 0 5L18 40l-12 2.5L8.5 30.5 31.5 6.5Z" />
          <rect x="24" y="40" width="18" height="4" rx="2" />
        </>
      );
    case "layout":
      return svg(
        <path
          fillRule="evenodd"
          d="M5 10a4 4 0 0 1 4-4h30a4 4 0 0 1 4 4v28a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V10Zm5 7v20h13V17H10Zm17 0v8.5h11V17H27Zm0 11.5V37h11v-8.5H27Z"
        />
      );
    case "arch":
      return svg(<path d="M24 4 5 14v4h38v-4L24 4ZM8 21h6v16H8V21Zm13 0h6v16h-6V21Zm13 0h6v16h-6V21ZM5 39h38v5H5v-5Z" />);
    case "peaks":
      return svg(
        <>
          <circle cx="36" cy="10" r="5" />
          <path d="M17 13 4 41h24L17 13Zm14 7-7.5 16.5L26 41h18L31 20Z" />
        </>
      );
    case "cube":
      return svg(
        <>
          <path d="M24 4.5 41.5 14 24 23.5 6.5 14 24 4.5Z" />
          <path d="M5 17.5 22.5 27v17L5 34.5v-17Z" opacity="0.72" />
          <path d="M43 17.5 25.5 27v17L43 34.5v-17Z" opacity="0.45" />
        </>
      );
    case "heart":
      return svg(
        <path d="M24 42S5 31.5 5 18.5C5 12 10 7 16.3 7c3.4 0 6 1.6 7.7 4.1C25.7 8.6 28.3 7 31.7 7 38 7 43 12 43 18.5 43 31.5 24 42 24 42Z" />
      );
    case "anchor":
      return svg(
        <path d="M24 6a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11Zm-3 10h6v5h7v4h-7v11.2c4.8-.9 8.6-4.7 9.5-9.5h4.2C39.6 34.8 32.6 41 24 41S8.4 34.8 7.3 26.7h4.2c.9 4.8 4.7 8.6 9.5 9.5V25h-7v-4h7v-5Z" />
      );
    case "compass":
      return svg(
        <>
          <path fillRule="evenodd" d="M24 4a20 20 0 1 1 0 40 20 20 0 0 1 0-40Zm0 5a15 15 0 1 0 0 30 15 15 0 0 0 0-30Z" />
          <path d="M32 16 27 27 16 32l5-11 11-5Z" />
        </>
      );
    case "container":
    default:
      return svg(
        <path
          fillRule="evenodd"
          d="M5 11a4 4 0 0 1 4-4h30a4 4 0 0 1 4 4v26a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V11Zm7 4a2 2 0 0 1 2 2v14a2 2 0 1 1-4 0V17a2 2 0 0 1 2-2Zm8 0a2 2 0 0 1 2 2v14a2 2 0 1 1-4 0V17a2 2 0 0 1 2-2Zm8 0a2 2 0 0 1 2 2v14a2 2 0 1 1-4 0V17a2 2 0 0 1 2-2Zm8 0a2 2 0 0 1 2 2v14a2 2 0 1 1-4 0V17a2 2 0 0 1 2-2Z"
        />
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
  const current = resolveShape(value);
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="סמל">
      {DOCK_SHAPE_KEYS.map((key) => {
        const active = current === key;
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
