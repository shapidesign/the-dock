"use client";

import React, { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Compass,
  Globe,
  MapPin,
  Maximize2,
  Minimize2,
  Route,
  Sparkles,
  X,
} from "lucide-react";
import type { CargoItem, CargoLocation } from "@/lib/types";
import { browserPreviewUrl } from "@/lib/image-processing";
import { fileBadge } from "@/lib/dock-utils";
import {
  MAP_H,
  MAP_W,
  aggregateWorldPorts,
  buildShippingRoutes,
  formatCoordsDMS,
  getWorldLandmassPaths,
  projectPoint,
  type WorldPort,
} from "@/lib/world-atlas";
import { LocationField } from "@/components/cargo/LocationField";
import { MOTION } from "@/components/harbor/motion";

type AtlasLens = "all" | "origin" | "found";

interface WorldPortsViewProps {
  items: CargoItem[];
  onClose: () => void;
  onInspectItem: (itemId: string) => void;
  onUpdateItem: (updated: CargoItem) => void;
  onFilterHarborByLocation: (locationLabel: string) => void;
}

const LENS_TABS: ReadonlyArray<{ id: AtlasLens; label: string }> = [
  { id: "all", label: "הכל" },
  { id: "origin", label: "איפה נוצר" },
  { id: "found", label: "איפה מצאתי" },
];

const LON_GRID = [-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150];
const LAT_GRID = [60, 30, 0, -30];

function portCountForLens(port: WorldPort, lens: AtlasLens): number {
  if (lens === "origin") return port.originItemIds.length;
  if (lens === "found") return port.foundItemIds.length;
  return port.allItemIds.length;
}

function portIdsForLens(port: WorldPort, lens: AtlasLens): string[] {
  if (lens === "origin") return port.originItemIds;
  if (lens === "found") return port.foundItemIds;
  return port.allItemIds;
}

export function WorldPortsView({
  items,
  onClose,
  onInspectItem,
  onUpdateItem,
  onFilterHarborByLocation,
}: WorldPortsViewProps) {
  const [lens, setLens] = useState<AtlasLens>("all");
  const [selectedPortKey, setSelectedPortKey] = useState<string | null>(null);
  const [hoveredPortKey, setHoveredPortKey] = useState<string | null>(null);
  const [zoomedToPort, setZoomedToPort] = useState(false);
  const [quickTagOpen, setQuickTagOpen] = useState(false);

  const landmasses = useMemo(() => getWorldLandmassPaths(), []);
  const allPorts = useMemo(() => aggregateWorldPorts(items), [items]);
  const routes = useMemo(() => buildShippingRoutes(items, allPorts), [allPorts, items]);

  const visiblePorts = useMemo(
    () => allPorts.filter((p) => portCountForLens(p, lens) > 0),
    [allPorts, lens]
  );

  const mapPorts = useMemo(
    () =>
      visiblePorts
        .filter((p): p is WorldPort & { lat: number; lng: number } => p.lat !== null && p.lng !== null)
        .map((p) => ({ ...p, ...projectPoint(p.lat, p.lng) })),
    [visiblePorts]
  );

  const activePort = useMemo(
    () => (selectedPortKey ? visiblePorts.find((p) => p.key === selectedPortKey) ?? null : null),
    [selectedPortKey, visiblePorts]
  );

  const activeMapPort = useMemo(
    () => (selectedPortKey ? mapPorts.find((p) => p.key === selectedPortKey) ?? null : null),
    [mapPorts, selectedPortKey]
  );

  const hoveredPort = useMemo(
    () => (hoveredPortKey ? visiblePorts.find((p) => p.key === hoveredPortKey) ?? null : null),
    [hoveredPortKey, visiblePorts]
  );

  const taggedItems = useMemo(() => {
    return items.filter((it) => {
      if (lens === "origin") return Boolean(it.originLocation?.label);
      if (lens === "found") return Boolean(it.foundLocation?.label);
      return Boolean(it.originLocation?.label || it.foundLocation?.label);
    });
  }, [items, lens]);

  const untaggedItems = useMemo(
    () => items.filter((it) => !it.originLocation?.label && !it.foundLocation?.label),
    [items]
  );

  const displayedItems = useMemo(() => {
    if (!activePort) return taggedItems;
    const idSet = new Set(portIdsForLens(activePort, lens));
    return items.filter((it) => idSet.has(it.id));
  }, [activePort, items, lens, taggedItems]);

  // Compute optional zoomed viewBox centered on selected port
  const chartViewBox = useMemo(() => {
    if (!zoomedToPort || !activeMapPort) {
      return `0 0 ${MAP_W} ${MAP_H}`;
    }
    const zw = 360;
    const zh = 166;
    const vx = Math.max(0, Math.min(MAP_W - zw, activeMapPort.x - zw / 2));
    const vy = Math.max(0, Math.min(MAP_H - zh, activeMapPort.y - zh / 2));
    return `${vx.toFixed(1)} ${vy.toFixed(1)} ${zw} ${zh}`;
  }, [activeMapPort, zoomedToPort]);

  const calloutPort = hoveredPort ?? activePort;
  const calloutCoords = calloutPort ? formatCoordsDMS(calloutPort.lat, calloutPort.lng) : null;

  const setItemLocation = (item: CargoItem, field: "originLocation" | "foundLocation", loc: CargoLocation | null) => {
    onUpdateItem({
      ...item,
      [field]: loc,
      updatedAt: Date.now(),
    });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Top Bar: Title, Telemetry, Lens Tabs, Quick Tagging & Close */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/12 bg-[var(--harbor-berth)] text-[var(--signal-buoy)]">
              <Globe className="h-5 w-5" />
            </span>
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[var(--harbor-ink)]">
                נמלי העולם
              </h1>
              <p
                dir="ltr"
                className="font-mono text-[11px] tabular-nums tracking-wider text-[var(--harbor-ink-muted)]"
              >
                WORLD PORTS · {visiblePorts.length} PORTS · {taggedItems.length} ITEMS · {routes.length} ROUTES
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Lens Segmented Control */}
          <div
            role="tablist"
            aria-label="תצוגת מיקומים"
            className="inline-flex rounded-full border border-white/10 bg-[var(--harbor-hull)] p-1"
          >
            {LENS_TABS.map((tab) => {
              const on = lens === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setLens(tab.id)}
                  className={`relative min-h-[36px] rounded-full px-3.5 text-xs font-extrabold transition cursor-pointer ${
                    on ? "text-[#090A0C]" : "text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)]"
                  }`}
                >
                  {on && (
                    <motion.span
                      layoutId="world-lens-pill"
                      transition={MOTION.press}
                      className="absolute inset-0 rounded-full bg-[var(--signal-buoy)]"
                    />
                  )}
                  <span className="relative flex items-center gap-1.5">
                    {tab.id === "origin" && <Compass className="h-3.5 w-3.5" />}
                    {tab.id === "found" && <MapPin className="h-3.5 w-3.5" />}
                    <span>{tab.label}</span>
                  </span>
                </button>
              );
            })}
          </div>

          {untaggedItems.length > 0 && (
            <button
              type="button"
              onClick={() => setQuickTagOpen((v) => !v)}
              aria-expanded={quickTagOpen}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition cursor-pointer ${
                quickTagOpen
                  ? "border-[var(--signal-buoy)] bg-[var(--signal-buoy)]/15 text-[var(--harbor-ink)]"
                  : "border-white/12 bg-white/6 text-[var(--harbor-ink-secondary)] hover:bg-white/12 hover:text-[var(--harbor-ink)]"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--signal-buoy)]" />
              <span>תיוג מהיר ({untaggedItems.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="סגור נמלי העולם"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-white/8 text-[var(--harbor-ink)] hover:bg-white/14 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Nocturnal Maritime World Chart */}
      <section
        aria-label="מפת השראה עולמית"
        className="relative overflow-hidden rounded-3xl border border-white/12 bg-[#0C131D] shadow-[var(--shadow-sheet)]"
      >
        {/* Top-End Map Controls (Zoom to Port / Reset) */}
        {activeMapPort && (
          <div className="absolute top-3 start-3 z-20 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoomedToPort((z) => !z)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/15 bg-[#090A0C]/85 px-3 text-xs font-bold text-[var(--harbor-ink)] backdrop-blur-md hover:bg-[#161A22] cursor-pointer"
            >
              {zoomedToPort ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              <span>{zoomedToPort ? "מפה מלאה" : "התמקד בנמל"}</span>
            </button>
          </div>
        )}

        <div dir="ltr">
          <svg
            viewBox={chartViewBox}
            className="block aspect-[1000/460] w-full select-none transition-all duration-300"
            role="img"
            aria-label="מפת נמלי העולם"
          >
          <defs>
            <radialGradient id="ocean-vignette" cx="50%" cy="48%" r="65%">
              <stop offset="0%" stopColor="#111C2B" />
              <stop offset="100%" stopColor="#090E16" />
            </radialGradient>
          </defs>

          {/* Deep Sea Surface */}
          <rect x={0} y={0} width={MAP_W} height={MAP_H} fill="url(#ocean-vignette)" />

          {/* Graticule Meridians & Parallels */}
          <g aria-hidden="true">
            {LON_GRID.map((lon) => {
              const { x } = projectPoint(0, lon);
              const prime = lon === 0;
              return (
                <g key={`lon-${lon}`}>
                  <line
                    x1={x}
                    y1={0}
                    x2={x}
                    y2={MAP_H}
                    stroke={prime ? "rgba(255,255,255,0.10)" : "rgba(255,255,255,0.04)"}
                    strokeDasharray={prime ? "3 4" : undefined}
                    strokeWidth={prime ? 0.9 : 0.6}
                  />
                  {lon % 60 === 0 && (
                    <text
                      x={x + 3}
                      y={MAP_H - 6}
                      fill="rgba(162,171,186,0.42)"
                      fontSize="8.5"
                      fontFamily="var(--font-mono), monospace"
                    >
                      {lon === 0 ? "0°" : `${Math.abs(lon)}°${lon > 0 ? "E" : "W"}`}
                    </text>
                  )}
                </g>
              );
            })}

            {LAT_GRID.map((lat) => {
              const { y } = projectPoint(lat, 0);
              const equator = lat === 0;
              return (
                <g key={`lat-${lat}`}>
                  <line
                    x1={0}
                    y1={y}
                    x2={MAP_W}
                    y2={y}
                    stroke={equator ? "rgba(255,255,255,0.11)" : "rgba(255,255,255,0.04)"}
                    strokeDasharray={equator ? "4 4" : undefined}
                    strokeWidth={equator ? 0.95 : 0.6}
                  />
                  <text
                    x={8}
                    y={y - 4}
                    fill="rgba(162,171,186,0.42)"
                    fontSize="8.5"
                    fontFamily="var(--font-mono), monospace"
                  >
                    {lat === 0 ? "0° EQ" : `${Math.abs(lat)}°${lat > 0 ? "N" : "S"}`}
                  </text>
                </g>
              );
            })}
          </g>

          {/* World Continents & Islands */}
          <g aria-hidden="true">
            {landmasses.map((d, idx) => (
              <path
                key={idx}
                d={d}
                fill="#172130"
                stroke="#2B394E"
                strokeWidth={0.9}
                strokeLinejoin="round"
              />
            ))}
          </g>

          {/* Curved Shipping Routes (Origin -> Found) */}
          {lens === "all" && routes.length > 0 && (
            <g aria-hidden="true">
              {routes.map((route) => {
                const highlighted =
                  !selectedPortKey ||
                  route.fromPortKey === selectedPortKey ||
                  route.toPortKey === selectedPortKey ||
                  route.fromPortKey === hoveredPortKey ||
                  route.toPortKey === hoveredPortKey;
                return (
                  <path
                    key={route.key}
                    d={route.pathD}
                    fill="none"
                    stroke={highlighted ? "#DBFA38" : "rgba(94, 200, 242, 0.35)"}
                    strokeOpacity={highlighted ? 0.78 : 0.25}
                    strokeWidth={highlighted ? Math.min(2.6, 1.2 + route.itemIds.length * 0.35) : 1.1}
                    strokeDasharray="4 4"
                    strokeLinecap="round"
                  />
                );
              })}
            </g>
          )}

          {/* Port Beacons */}
          {mapPorts.map((port) => {
            const { x, y } = port;
            const count = portCountForLens(port, lens);
            const selected = port.key === selectedPortKey;
            const hovered = port.key === hoveredPortKey;
            const hasOrigin = port.originItemIds.length > 0;
            const hasFound = port.foundItemIds.length > 0;

            const fill = selected
              ? "#DBFA38"
              : lens === "origin" || (hasOrigin && !hasFound)
              ? "#14B8A6"
              : lens === "found" || (!hasOrigin && hasFound)
              ? "#F96928"
              : "#5EC8F2";

            const radius = Math.min(13, 5.5 + Math.sqrt(count) * 2.1);

            return (
              <g
                key={port.key}
                role="button"
                tabIndex={0}
                aria-label={`${port.label} (${count})`}
                aria-pressed={selected}
                onClick={() => {
                  setSelectedPortKey((curr) => {
                    const next = curr === port.key ? null : port.key;
                    if (!next) setZoomedToPort(false);
                    return next;
                  });
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedPortKey((curr) => (curr === port.key ? null : port.key));
                  }
                }}
                onMouseEnter={() => setHoveredPortKey(port.key)}
                onMouseLeave={() => setHoveredPortKey((curr) => (curr === port.key ? null : curr))}
                className="cursor-pointer focus:outline-none"
              >
                {/* Invisible generous hit target */}
                <circle cx={x} cy={y} r={Math.max(15, radius + 6)} fill="transparent" />

                {/* Outer radar halo when selected or hovered */}
                {(selected || hovered) && (
                  <circle
                    cx={x}
                    cy={y}
                    r={radius + 6}
                    fill="none"
                    stroke={selected ? "#DBFA38" : fill}
                    strokeOpacity={selected ? 0.85 : 0.5}
                    strokeWidth={1.5}
                  />
                )}

                {/* Dual-role outer ring when port is both origin & discovery */}
                {lens === "all" && hasOrigin && hasFound && !selected && (
                  <circle
                    cx={x}
                    cy={y}
                    r={radius + 2.6}
                    fill="none"
                    stroke="#14B8A6"
                    strokeWidth={1.5}
                  />
                )}

                {/* Main Beacon */}
                <circle
                  cx={x}
                  cy={y}
                  r={radius}
                  fill={fill}
                  stroke="#090A0C"
                  strokeWidth={1.8}
                />

                {/* Count numeral inside larger beacons */}
                {count > 1 && (
                  <text
                    x={x}
                    y={y + 3}
                    textAnchor="middle"
                    fill="#090A0C"
                    fontSize="8.5"
                    fontWeight="800"
                    fontFamily="var(--font-mono), monospace"
                  >
                    {count}
                  </text>
                )}
              </g>
            );
          })}
          </svg>
        </div>

        {/* Chart Footer Legend + Live Telemetry Callout */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/8 bg-[#090C12]/90 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold text-[var(--harbor-ink-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#14B8A6]" />
              <span>איפה נוצר</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--signal-orange)]" />
              <span>איפה מצאתי</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full ring-2 ring-[#14B8A6] bg-[#5EC8F2]" />
              <span>גם וגם</span>
            </span>
            {routes.length > 0 && lens === "all" && (
              <span className="inline-flex items-center gap-1.5 text-[var(--harbor-ink-muted)]">
                <Route className="h-3.5 w-3.5 text-[var(--signal-buoy)]" />
                <span>נתיב מקור ← גילוי</span>
              </span>
            )}
          </div>

          {calloutPort ? (
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="font-extrabold text-[var(--harbor-ink)]">
                <bdi>{calloutPort.label}</bdi>
              </span>
              <span className="text-[var(--harbor-ink-secondary)]">
                נוצר: <strong className="tabular-nums text-[#14B8A6]">{calloutPort.originItemIds.length}</strong> · נמצא:{" "}
                <strong className="tabular-nums text-[var(--signal-orange)]">{calloutPort.foundItemIds.length}</strong>
              </span>
              {calloutCoords && (
                <span dir="ltr" className="font-mono text-[11px] tabular-nums text-[var(--harbor-ink-muted)]">
                  {calloutCoords}
                </span>
              )}
            </div>
          ) : (
            <span className="text-[11px] text-[var(--harbor-ink-muted)]">
              לחצו על נמל במפה לסינון ההשראה מאותו אזור
            </span>
          )}
        </div>
      </section>

      {/* Quick Tagging Drawer for Untagged Harbor Items */}
      {(quickTagOpen || allPorts.length === 0) && untaggedItems.length > 0 && (
        <section className="space-y-3 rounded-3xl border border-white/10 bg-[var(--harbor-hull)] p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-[var(--harbor-ink)]">
                {allPorts.length === 0
                  ? "התחילו למפות את ההשראה שלכם בעולם"
                  : "תיוג מיקום מהיר לפריטים בנמל"}
              </h2>
              <p className="text-xs text-[var(--harbor-ink-muted)]">
                שייכו איפה היצירה נולדה ואיפה נתקלתם בה — הנמל יופיע מיד על המפה
              </p>
            </div>
            {allPorts.length > 0 && (
              <button
                type="button"
                onClick={() => setQuickTagOpen(false)}
                className="min-h-[32px] rounded-full px-3 text-xs font-bold text-[var(--harbor-ink-secondary)] hover:bg-white/8 hover:text-[var(--harbor-ink)] cursor-pointer"
              >
                הסתר
              </button>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {untaggedItems.slice(0, 6).map((it) => {
              const thumb = browserPreviewUrl(it);
              return (
                <div
                  key={it.id}
                  className="space-y-3 rounded-2xl border border-white/8 bg-[var(--harbor-berth)] p-3"
                >
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onInspectItem(it.id)}
                      className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-black/40 cursor-pointer"
                    >
                      {thumb ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={thumb} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-[10px] font-bold text-[var(--harbor-ink-muted)]">
                          {fileBadge(it).ext}
                        </span>
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onInspectItem(it.id)}
                        className="block max-w-full truncate text-start text-sm font-bold text-[var(--harbor-ink)] hover:underline cursor-pointer"
                      >
                        <bdi>{it.title}</bdi>
                      </button>
                      {it.creatorNames.length > 0 && (
                        <div className="truncate text-xs text-[var(--harbor-ink-muted)]">
                          <bdi>{it.creatorNames.join(" · ")}</bdi>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <LocationField
                      label="איפה נוצר"
                      kind="origin"
                      value={it.originLocation ?? null}
                      items={items}
                      onChange={(loc) => setItemLocation(it, "originLocation", loc)}
                    />
                    <LocationField
                      label="איפה מצאתי"
                      kind="found"
                      value={it.foundLocation ?? null}
                      items={items}
                      onChange={(loc) => setItemLocation(it, "foundLocation", loc)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Port Chips Strip */}
      {visiblePorts.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedPortKey(null);
              setZoomedToPort(false);
            }}
            className={`min-h-[38px] rounded-full px-3.5 text-xs font-extrabold transition cursor-pointer ${
              !activePort
                ? "bg-[var(--signal-buoy)] text-[#090A0C]"
                : "border border-white/10 bg-[var(--harbor-berth)] text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)]"
            }`}
          >
            כל הנמלים ({taggedItems.length})
          </button>

          {visiblePorts.map((port) => {
            const on = activePort?.key === port.key;
            const count = portCountForLens(port, lens);
            return (
              <button
                key={port.key}
                type="button"
                onClick={() => {
                  setSelectedPortKey((curr) => {
                    const next = curr === port.key ? null : port.key;
                    if (!next) setZoomedToPort(false);
                    return next;
                  });
                }}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-full border px-3.5 text-xs font-bold transition cursor-pointer ${
                  on
                    ? "border-[var(--signal-buoy)] bg-[var(--signal-buoy)] text-[#090A0C]"
                    : "border-white/10 bg-[var(--harbor-berth)] text-[var(--harbor-ink)] hover:border-white/25"
                }`}
              >
                <bdi>{port.label}</bdi>
                <span
                  className={`tabular-nums rounded-full px-1.5 py-0.5 font-mono text-[10px] font-extrabold ${
                    on ? "bg-black/20 text-[#090A0C]" : "bg-white/10 text-[var(--harbor-ink-secondary)]"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Port Action Header */}
      {activePort && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[var(--harbor-berth)] px-4 py-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-[var(--harbor-ink)]">
                <bdi>{activePort.label}</bdi>
              </h2>
              {formatCoordsDMS(activePort.lat, activePort.lng) && (
                <span dir="ltr" className="font-mono text-xs tabular-nums text-[var(--harbor-ink-muted)]">
                  {formatCoordsDMS(activePort.lat, activePort.lng)}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--harbor-ink-secondary)]">
              נוצרו כאן: <strong className="tabular-nums text-[var(--harbor-ink)]">{activePort.originItemIds.length}</strong> · נמצאו כאן:{" "}
              <strong className="tabular-nums text-[var(--harbor-ink)]">{activePort.foundItemIds.length}</strong>
            </p>
          </div>

          <button
            type="button"
            onClick={() => onFilterHarborByLocation(activePort.label)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white/10 px-3.5 text-xs font-bold text-[var(--harbor-ink)] hover:bg-white/16 cursor-pointer"
          >
            <span>סנן ברציף</span>
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Visual Inspiration Grid */}
      {displayedItems.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {displayedItems.map((it) => {
            const thumb = browserPreviewUrl(it);
            const badge = fileBadge(it);
            return (
              <motion.button
                key={it.id}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onInspectItem(it.id)}
                className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[var(--harbor-berth)] text-start transition hover:border-white/25 cursor-pointer"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-black/40">
                  {thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={thumb}
                      alt={it.title}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                  ) : it.kind === "quote" ? (
                    <div
                      className="flex h-full w-full items-center justify-center p-3 text-center text-xs font-bold leading-snug text-[#0B0C0E]"
                      style={{ backgroundColor: it.dominantColors?.[0] ?? "#F96928" }}
                    >
                      <bdi className="line-clamp-4">{it.quoteText ?? it.title}</bdi>
                    </div>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#181E29]">
                      <span
                        className="rounded-md px-2.5 py-1 text-xs font-black uppercase text-[#090A0C]"
                        style={{ backgroundColor: badge.color }}
                      >
                        {badge.ext}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                  <div>
                    <div className="line-clamp-1 text-xs font-extrabold text-[var(--harbor-ink)]">
                      <bdi>{it.title}</bdi>
                    </div>
                    {it.creatorNames.length > 0 && (
                      <div className="mt-0.5 line-clamp-1 text-[11px] text-[var(--harbor-ink-muted)]">
                        <bdi>{it.creatorNames.join(" · ")}</bdi>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {it.originLocation?.label && (
                      <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#14B8A6]/35 bg-[#14B8A6]/12 px-2 py-0.5 text-[10px] font-bold text-[var(--harbor-ink)]">
                        <Compass className="h-2.5 w-2.5 shrink-0 text-[#14B8A6]" />
                        <bdi className="truncate">{it.originLocation.label.split(",")[0]}</bdi>
                      </span>
                    )}
                    {it.foundLocation?.label && (
                      <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-[var(--signal-orange)]/35 bg-[var(--signal-orange)]/12 px-2 py-0.5 text-[10px] font-bold text-[var(--harbor-ink)]">
                        <MapPin className="h-2.5 w-2.5 shrink-0 text-[var(--signal-orange)]" />
                        <bdi className="truncate">{it.foundLocation.label.split(",")[0]}</bdi>
                      </span>
                    )}
                  </div>
                </div>
              </motion.button>
            );
          })}
        </div>
      ) : (
        allPorts.length > 0 && (
          <div className="rounded-2xl border border-white/8 bg-[var(--harbor-berth)] py-12 text-center text-sm text-[var(--harbor-ink-muted)]">
            אין עדיין פריטים מתויגים בתצוגה הזו
          </div>
        )
      )}
    </div>
  );
}
