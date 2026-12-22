"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ArrowLeft,
  Compass,
  Crosshair,
  Globe,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Route,
  Sparkles,
  X,
} from "lucide-react";
import type { CargoItem, CargoLocation } from "@/lib/types";
import { previewCandidates } from "@/lib/image-processing";
import { fileBadge, countLabel } from "@/lib/dock-utils";
import {
  DEFAULT_MAP_VIEWPORT,
  MAP_H,
  MAP_REGION_PRESETS,
  MAP_W,
  MAX_MAP_ZOOM,
  MIN_MAP_ZOOM,
  aggregateWorldPorts,
  buildShippingRoutes,
  clampMapViewport,
  formatCoordsDMS,
  getWorldLandmassPaths,
  isPointInViewport,
  panMapByFraction,
  projectPoint,
  unprojectPoint,
  zoomMapAroundPoint,
  type ClampedMapViewport,
  type MapViewport,
  type WorldPort,
} from "@/lib/world-atlas";
import { CargoImg } from "@/components/cargo/CargoImg";
import { LocationField } from "@/components/cargo/LocationField";
import { MOTION } from "@/components/harbor/motion";

type AtlasLens = "all" | "origin" | "found";

interface HiResWorldChart {
  landPath: string;
  borderPath: string;
}

// Module-level cache so reopening World Ports never re-fetches /world-50m.json
let cachedHiResChart: HiResWorldChart | null = null;
let hiResChartPromise: Promise<HiResWorldChart | null> | null = null;

function loadHiResWorldChart(): Promise<HiResWorldChart | null> {
  if (cachedHiResChart) return Promise.resolve(cachedHiResChart);
  if (!hiResChartPromise) {
    hiResChartPromise = fetch("/world-50m.json")
      .then((res) => (res.ok ? (res.json() as Promise<HiResWorldChart>) : null))
      .then((data) => {
        if (data?.landPath) cachedHiResChart = data;
        return cachedHiResChart;
      })
      .catch(() => null);
  }
  return hiResChartPromise;
}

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

function formatDegreeLabel(deg: number, pos: string, neg: string, eqLabel: string): string {
  if (Math.abs(deg) < 1e-6) return eqLabel;
  const abs = Math.abs(deg);
  const whole = Math.floor(abs + 1e-6);
  const remMin = Math.round((abs - whole) * 60);
  const dir = deg > 0 ? pos : neg;
  if (remMin === 0 || remMin === 60) {
    return `${remMin === 60 ? whole + 1 : whole}°${dir}`;
  }
  return `${whole}°${String(remMin).padStart(2, "0")}'${dir}`;
}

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
  const [quickTagOpen, setQuickTagOpen] = useState(false);

  // Interactive zoom & pan state
  const [viewport, setViewport] = useState<ClampedMapViewport>(() => clampMapViewport(DEFAULT_MAP_VIEWPORT));
  const [scopeToSection, setScopeToSection] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [cursorGeo, setCursorGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [hiResChart, setHiResChart] = useState<HiResWorldChart | null>(() => cachedHiResChart);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const viewportRef = useRef<ClampedMapViewport>(viewport);
  const flyRafRef = useRef<number | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const dragOriginRef = useRef<{ x: number; y: number; lastX: number; lastY: number; started: boolean } | null>(null);
  const pinchRef = useRef<{ dist: number; midX: number; midY: number } | null>(null);
  const justDraggedRef = useRef(false);

  useEffect(() => {
    viewportRef.current = viewport;
  }, [viewport]);

  useEffect(() => {
    if (hiResChart) return;
    let cancelled = false;
    void loadHiResWorldChart().then((data) => {
      if (!cancelled && data) setHiResChart(data);
    });
    return () => {
      cancelled = true;
    };
  }, [hiResChart]);

  useEffect(() => {
    return () => {
      if (flyRafRef.current !== null) cancelAnimationFrame(flyRafRef.current);
    };
  }, []);

  const stopFly = useCallback(() => {
    if (flyRafRef.current !== null) {
      cancelAnimationFrame(flyRafRef.current);
      flyRafRef.current = null;
    }
  }, []);

  const applyImmediateViewport = useCallback(
    (next: MapViewport) => {
      stopFly();
      const clamped = clampMapViewport(next);
      viewportRef.current = clamped;
      setViewport(clamped);
    },
    [stopFly]
  );

  const flyToViewport = useCallback(
    (target: MapViewport) => {
      stopFly();
      const dest = clampMapViewport(target);
      const start = viewportRef.current;
      if (
        typeof window === "undefined" ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
        (Math.abs(start.zoom - dest.zoom) < 0.02 &&
          Math.hypot(start.cx - dest.cx, start.cy - dest.cy) < 0.5)
      ) {
        viewportRef.current = dest;
        setViewport(dest);
        return;
      }

      const lnZ0 = Math.log(start.zoom);
      const lnZ1 = Math.log(dest.zoom);
      const duration = 240;
      const t0 = performance.now();

      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / duration);
        const ease = 1 - (1 - p) ** 3;
        const z = Math.exp(lnZ0 + (lnZ1 - lnZ0) * ease);
        const cx = start.cx + (dest.cx - start.cx) * ease;
        const cy = start.cy + (dest.cy - start.cy) * ease;
        const frame = clampMapViewport({ zoom: z, cx, cy });
        viewportRef.current = frame;
        setViewport(frame);
        if (p < 1) {
          flyRafRef.current = requestAnimationFrame(step);
        } else {
          flyRafRef.current = null;
        }
      };
      flyRafRef.current = requestAnimationFrame(step);
    },
    [stopFly]
  );

  // Non-passive wheel / trackpad pinch zoom anchored at pointer position
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      const cur = viewportRef.current;
      // When already at 1x full-world view, allow plain downward scroll to reach the inspiration grid below
      if (cur.zoom <= 1.001 && e.deltaY > 0 && !e.ctrlKey) return;
      e.preventDefault();
      stopFly();
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const normX = (e.clientX - rect.left) / rect.width;
      const normY = (e.clientY - rect.top) / rect.height;
      const dy = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY;
      const sensitivity = e.ctrlKey ? 0.01 : 0.0024;
      const factor = Math.exp(-dy * sensitivity);
      const next = zoomMapAroundPoint(cur, cur.zoom * factor, normX, normY);
      viewportRef.current = next;
      setViewport(next);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [stopFly]);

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

  const isZoomed = viewport.zoom > 1.08;

  const portsInSection = useMemo(
    () => mapPorts.filter((p) => isPointInViewport(p.x, p.y, viewport, 12)),
    [mapPorts, viewport]
  );

  // Order pins so hovered/selected beacons & labels always paint cleanly above neighbors
  const orderedMapPorts = useMemo(() => {
    return [...mapPorts].sort((a, b) => {
      const rank = (k: string) => (k === selectedPortKey ? 2 : k === hoveredPortKey ? 1 : 0);
      return rank(a.key) - rank(b.key);
    });
  }, [hoveredPortKey, mapPorts, selectedPortKey]);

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

  const sectionItems = useMemo(() => {
    if (!isZoomed) return taggedItems;
    const idSet = new Set<string>();
    for (const p of portsInSection) {
      for (const id of portIdsForLens(p, lens)) idSet.add(id);
    }
    return items.filter((it) => idSet.has(it.id));
  }, [isZoomed, items, lens, portsInSection, taggedItems]);

  const untaggedItems = useMemo(
    () => items.filter((it) => !it.originLocation?.label && !it.foundLocation?.label),
    [items]
  );

  const filteringBySection = isZoomed && scopeToSection && !activePort;

  const displayedItems = useMemo(() => {
    if (activePort) {
      const idSet = new Set(portIdsForLens(activePort, lens));
      return items.filter((it) => idSet.has(it.id));
    }
    if (filteringBySection) return sectionItems;
    return taggedItems;
  }, [activePort, filteringBySection, items, lens, sectionItems, taggedItems]);

  const displayedPortsInStrip = useMemo(() => {
    if (!isZoomed || !scopeToSection) return visiblePorts;
    const inViewKeys = new Set(portsInSection.map((p) => p.key));
    if (selectedPortKey) inViewKeys.add(selectedPortKey);
    return visiblePorts.filter((p) => inViewKeys.has(p.key));
  }, [isZoomed, portsInSection, scopeToSection, selectedPortKey, visiblePorts]);

  // Adaptive graticule lines for current zoom & viewport (down to 0.25° = 15' at metro zoom)
  const graticule = useMemo(() => {
    const step =
      viewport.zoom >= 90
        ? 0.25
        : viewport.zoom >= 40
        ? 0.5
        : viewport.zoom >= 16
        ? 1
        : viewport.zoom >= 6
        ? 5
        : viewport.zoom >= 2.5
        ? 10
        : 30;
    const labelEvery = viewport.zoom < 2.5 ? 2 : 1;
    const topLeft = unprojectPoint(viewport.vx, viewport.vy);
    const bottomRight = unprojectPoint(viewport.vx + viewport.vw, viewport.vy + viewport.vh);

    const startLonIdx = Math.max(Math.ceil(-180 / step), Math.floor(topLeft.lng / step));
    const endLonIdx = Math.min(Math.floor(180 / step), Math.ceil(bottomRight.lng / step));
    const lons: Array<{ val: number; showLabel: boolean }> = [];
    for (let idx = startLonIdx; idx <= endLonIdx; idx += 1) {
      const lon = Number((idx * step).toFixed(4));
      if (lon > -180 && lon < 180) {
        lons.push({ val: lon, showLabel: idx % labelEvery === 0 });
      }
    }

    const startLatIdx = Math.max(Math.ceil(-60 / step), Math.floor(bottomRight.lat / step));
    const endLatIdx = Math.min(Math.floor(82 / step), Math.ceil(topLeft.lat / step));
    const lats: Array<{ val: number; showLabel: boolean }> = [];
    for (let idx = startLatIdx; idx <= endLatIdx; idx += 1) {
      const lat = Number((idx * step).toFixed(4));
      if (lat > -60 && lat < 82) {
        lats.push({ val: lat, showLabel: idx % labelEvery === 0 });
      }
    }

    return { lons, lats };
  }, [viewport.vh, viewport.vw, viewport.vx, viewport.vy, viewport.zoom]);

  const u = 1 / viewport.zoom;
  const chartViewBox = `${viewport.vx.toFixed(4)} ${viewport.vy.toFixed(4)} ${viewport.vw.toFixed(4)} ${viewport.vh.toFixed(4)}`;

  const calloutPort = hoveredPort ?? activePort;
  const calloutCoords = calloutPort ? formatCoordsDMS(calloutPort.lat, calloutPort.lng) : null;
  const centerGeo = useMemo(() => unprojectPoint(viewport.cx, viewport.cy), [viewport.cx, viewport.cy]);
  const liveTelemetryCoords = formatCoordsDMS(
    (cursorGeo ?? centerGeo).lat,
    (cursorGeo ?? centerGeo).lng
  );

  const setItemLocation = (item: CargoItem, field: "originLocation" | "foundLocation", loc: CargoLocation | null) => {
    onUpdateItem({
      ...item,
      [field]: loc,
      updatedAt: Date.now(),
    });
  };

  // Pointer pan & 2-finger touch pinch handlers
  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    stopFly();
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      dragOriginRef.current = {
        x: e.clientX,
        y: e.clientY,
        lastX: e.clientX,
        lastY: e.clientY,
        started: false,
      };
      pinchRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const [a, b] = [...pointersRef.current.values()];
      pinchRef.current = {
        dist: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)),
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
      };
      dragOriginRef.current = null;
      justDraggedRef.current = true;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const cur = viewportRef.current;
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;
    setCursorGeo(unprojectPoint(cur.vx + normX * cur.vw, cur.vy + normY * cur.vh));

    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size >= 2 && pinchRef.current) {
      const [a, b] = [...pointersRef.current.values()];
      const nextDist = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      const nextMidX = (a.x + b.x) / 2;
      const nextMidY = (a.y + b.y) / 2;
      const midNormX = (nextMidX - rect.left) / rect.width;
      const midNormY = (nextMidY - rect.top) / rect.height;
      const zoomed = zoomMapAroundPoint(
        cur,
        cur.zoom * (nextDist / pinchRef.current.dist),
        midNormX,
        midNormY
      );
      const panned = panMapByFraction(
        zoomed,
        (nextMidX - pinchRef.current.midX) / rect.width,
        (nextMidY - pinchRef.current.midY) / rect.height
      );
      pinchRef.current = { dist: nextDist, midX: nextMidX, midY: nextMidY };
      applyImmediateViewport(panned);
      return;
    }

    const drag = dragOriginRef.current;
    if (!drag) return;
    if (!drag.started) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
      drag.started = true;
      justDraggedRef.current = true;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
    }

    const dx = e.clientX - drag.lastX;
    const dy = e.clientY - drag.lastY;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    applyImmediateViewport(panMapByFraction(cur, dx / rect.width, dy / rect.height));
  };

  const handlePointerEnd = (e: React.PointerEvent<SVGSVGElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size === 1) {
      const [rem] = [...pointersRef.current.values()];
      dragOriginRef.current = {
        x: rem.x,
        y: rem.y,
        lastX: rem.x,
        lastY: rem.y,
        started: true,
      };
      pinchRef.current = null;
    } else if (pointersRef.current.size === 0) {
      dragOriginRef.current = null;
      pinchRef.current = null;
      setIsDragging(false);
      if (justDraggedRef.current) {
        requestAnimationFrame(() => {
          justDraggedRef.current = false;
        });
      }
    }
  };

  const handleMapDoubleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (justDraggedRef.current) return;
    if (e.target instanceof Element && e.target.closest("[data-port-pin]")) return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;
    const cur = viewportRef.current;
    flyToViewport(zoomMapAroundPoint(cur, Math.min(MAX_MAP_ZOOM, cur.zoom * 2.2), normX, normY));
  };

  const handleMapKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (e.target !== e.currentTarget) return;
    const cur = viewportRef.current;
    if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      flyToViewport(zoomMapAroundPoint(cur, cur.zoom * 1.6));
    } else if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      flyToViewport(zoomMapAroundPoint(cur, cur.zoom / 1.6));
    } else if (e.key === "0") {
      e.preventDefault();
      flyToViewport(DEFAULT_MAP_VIEWPORT);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      flyToViewport(panMapByFraction(cur, 0.18, 0));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      flyToViewport(panMapByFraction(cur, -0.18, 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      flyToViewport(panMapByFraction(cur, 0, 0.18));
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      flyToViewport(panMapByFraction(cur, 0, -0.18));
    }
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
              <h2 className="text-2xl font-extrabold tracking-tight text-[var(--harbor-ink)]">
                נמלי העולם
              </h2>
              <p className="text-xs tabular-nums text-[var(--harbor-ink-muted)]">
                {countLabel(visiblePorts.length, "נמל", "נמלים")} · {countLabel(taggedItems.length, "פריט", "פריטים")} ·{" "}
                {countLabel(routes.length, "מסלול", "מסלולים")}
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
                  className={`relative min-h-[36px] rounded-full px-3.5 text-xs font-bold transition cursor-pointer ${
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
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition cursor-pointer ${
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
        {/* Top Chart Bar: Region Quick-Jump Pills + Zoom & Focus Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 bg-[#090C12]/90 px-3 py-2">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="מעבר מהיר לאזור במפה">
            {MAP_REGION_PRESETS.map((region) => {
              const target = clampMapViewport(region.viewport);
              const active =
                region.id === "world"
                  ? !isZoomed
                  : Math.abs(viewport.zoom - target.zoom) / target.zoom < 0.25 &&
                    Math.hypot(viewport.cx - target.cx, viewport.cy - target.cy) < 22 / target.zoom;
              return (
                <button
                  key={region.id}
                  type="button"
                  onClick={() => flyToViewport(region.viewport)}
                  className={`min-h-[30px] rounded-full px-2.5 text-xs font-semibold transition cursor-pointer ${
                    active
                      ? "bg-[var(--signal-buoy)] text-[#090A0C]"
                      : "border border-white/10 bg-white/[0.04] text-[var(--harbor-ink-secondary)] hover:border-white/22 hover:text-[var(--harbor-ink)]"
                  }`}
                >
                  {region.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            {activeMapPort && (
              <button
                type="button"
                onClick={() =>
                  flyToViewport({
                    zoom: Math.min(MAX_MAP_ZOOM, Math.max(24, viewport.zoom < 20 ? 28 : viewport.zoom * 2.2)),
                    cx: activeMapPort.x,
                    cy: activeMapPort.y,
                  })
                }
                className="inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-white/14 bg-white/[0.06] px-2.5 text-xs font-semibold text-[var(--harbor-ink)] hover:bg-white/12 cursor-pointer"
              >
                <Crosshair className="h-3 w-3 text-[var(--signal-buoy)]" />
                <span>התמקד בנמל</span>
              </button>
            )}

            {isZoomed && (
              <button
                type="button"
                onClick={() => flyToViewport(DEFAULT_MAP_VIEWPORT)}
                className="inline-flex min-h-[30px] items-center gap-1 rounded-full border border-white/14 bg-white/[0.06] px-2.5 text-xs font-semibold text-[var(--harbor-ink-secondary)] hover:bg-white/12 hover:text-[var(--harbor-ink)] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>מפה מלאה</span>
              </button>
            )}

            <div
              dir="ltr"
              className="inline-flex items-center rounded-full border border-white/12 bg-[#0B0F17] p-0.5"
              role="group"
              aria-label="בקרת זום"
            >
              <button
                type="button"
                aria-label="הקטן מפה"
                disabled={viewport.zoom <= MIN_MAP_ZOOM + 0.01}
                onClick={() => flyToViewport(zoomMapAroundPoint(viewport, viewport.zoom / 1.65))}
                className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--harbor-ink)] hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  flyToViewport(
                    isZoomed ? DEFAULT_MAP_VIEWPORT : zoomMapAroundPoint(viewport, 2.5)
                  )
                }
                title={isZoomed ? "איפוס ל־1×" : "הגדל מפה"}
                className="min-w-[44px] px-1.5 text-center font-mono text-[11px] font-bold tabular-nums text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)] cursor-pointer"
              >
                {viewport.zoom >= 10 ? `${Math.round(viewport.zoom)}×` : `${viewport.zoom.toFixed(1)}×`}
              </button>
              <button
                type="button"
                aria-label="הגדל מפה"
                disabled={viewport.zoom >= MAX_MAP_ZOOM - 0.05}
                onClick={() => flyToViewport(zoomMapAroundPoint(viewport, viewport.zoom * 1.65))}
                className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--harbor-ink)] hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div dir="ltr" className="relative">
          <svg
            ref={svgRef}
            viewBox={chartViewBox}
            tabIndex={0}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onMouseLeave={() => setCursorGeo(null)}
            onDoubleClick={handleMapDoubleClick}
            onKeyDown={handleMapKeyDown}
            className={`block aspect-[1000/460] w-full touch-none select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--signal-buoy)] ${
              isDragging ? "cursor-grabbing" : "cursor-grab"
            }`}
            role="application"
            aria-label="מפת נמלי העולם — גלגלת להגדלה וגרירה להזזת המפה"
          >
            <defs>
              <radialGradient id="ocean-vignette" cx="50%" cy="48%" r="65%">
                <stop offset="0%" stopColor="#111C2B" />
                <stop offset="100%" stopColor="#090E16" />
              </radialGradient>
            </defs>

            {/* Deep Sea Surface */}
            <rect x={0} y={0} width={MAP_W} height={MAP_H} fill="url(#ocean-vignette)" />

            {/* Adaptive Graticule Meridians & Parallels */}
            <g aria-hidden="true">
              {graticule.lons.map(({ val: lon, showLabel }) => {
                const { x } = projectPoint(0, lon);
                const prime = Math.abs(lon) < 1e-6;
                return (
                  <g key={`lon-${lon}`}>
                    <line
                      x1={x}
                      y1={0}
                      x2={x}
                      y2={MAP_H}
                      stroke={prime ? "rgba(255,255,255,0.11)" : "rgba(255,255,255,0.045)"}
                      strokeDasharray={prime ? "4 4" : undefined}
                      strokeWidth={prime ? 0.95 : 0.6}
                      vectorEffect="non-scaling-stroke"
                    />
                    {showLabel && (
                      <text
                        x={x + 3 * u}
                        y={viewport.vy + viewport.vh - 6 * u}
                        fill="rgba(162,171,186,0.46)"
                        fontSize={8.5 * u}
                        fontFamily="var(--font-mono), monospace"
                      >
                        {formatDegreeLabel(lon, "E", "W", "0°")}
                      </text>
                    )}
                  </g>
                );
              })}

              {graticule.lats.map(({ val: lat, showLabel }) => {
                const { y } = projectPoint(lat, 0);
                const equator = Math.abs(lat) < 1e-6;
                return (
                  <g key={`lat-${lat}`}>
                    <line
                      x1={0}
                      y1={y}
                      x2={MAP_W}
                      y2={y}
                      stroke={equator ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.045)"}
                      strokeDasharray={equator ? "4 4" : undefined}
                      strokeWidth={equator ? 0.95 : 0.6}
                      vectorEffect="non-scaling-stroke"
                    />
                    {showLabel && (
                      <text
                        x={viewport.vx + 8 * u}
                        y={y - 4 * u}
                        fill="rgba(162,171,186,0.46)"
                        fontSize={8.5 * u}
                        fontFamily="var(--font-mono), monospace"
                      >
                        {formatDegreeLabel(lat, "N", "S", "0° EQ")}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>

            {/* World Continents, Islands & Country Borders (1:50m crisp vector detail on zoom) */}
            <g aria-hidden="true">
              {hiResChart ? (
                <>
                  <path
                    d={hiResChart.landPath}
                    fill="#172130"
                    stroke="#2F4058"
                    strokeWidth={0.95}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={hiResChart.borderPath}
                    fill="none"
                    stroke={viewport.zoom >= 2.2 ? "rgba(180, 198, 224, 0.22)" : "rgba(180, 198, 224, 0.10)"}
                    strokeWidth={0.75}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </>
              ) : (
                landmasses.map((d, idx) => (
                  <path
                    key={idx}
                    d={d}
                    fill="#172130"
                    stroke="#2B394E"
                    strokeWidth={0.9}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                ))
              )}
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
                      strokeWidth={(highlighted ? Math.min(2.6, 1.2 + route.itemIds.length * 0.35) : 1.1) * u}
                      strokeDasharray={`${4 * u} ${4 * u}`}
                      strokeLinecap="round"
                    />
                  );
                })}
              </g>
            )}

            {/* Scale-Invariant Port Beacons & Zoomed City Labels */}
            {orderedMapPorts.map((port) => {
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

              const baseRadius = Math.min(13, 5.5 + Math.sqrt(count) * 2.1);
              const radius = baseRadius * u;
              const showCityLabel = viewport.zoom >= 2.2 || selected || hovered;
              const shortName = port.label.split(",")[0]?.trim() || port.label;

              return (
                <g
                  key={port.key}
                  data-port-pin
                  role="button"
                  tabIndex={0}
                  aria-label={`${port.label} (${count})`}
                  aria-pressed={selected}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (justDraggedRef.current) return;
                    setSelectedPortKey((curr) => (curr === port.key ? null : port.key));
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (justDraggedRef.current) return;
                    setSelectedPortKey(port.key);
                    flyToViewport({
                      zoom: Math.min(MAX_MAP_ZOOM, Math.max(10, viewport.zoom * 2)),
                      cx: x,
                      cy: y,
                    });
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      e.stopPropagation();
                      setSelectedPortKey((curr) => (curr === port.key ? null : port.key));
                    }
                  }}
                  onMouseEnter={() => setHoveredPortKey(port.key)}
                  onMouseLeave={() => setHoveredPortKey((curr) => (curr === port.key ? null : curr))}
                  className="cursor-pointer focus:outline-none"
                >
                  {/* Generous screen-space hit target */}
                  <circle cx={x} cy={y} r={Math.max(15, baseRadius + 6) * u} fill="transparent" />

                  {/* Outer radar halo when selected or hovered */}
                  {(selected || hovered) && (
                    <circle
                      cx={x}
                      cy={y}
                      r={(baseRadius + 6) * u}
                      fill="none"
                      stroke={selected ? "#DBFA38" : fill}
                      strokeOpacity={selected ? 0.85 : 0.5}
                      strokeWidth={1.5 * u}
                    />
                  )}

                  {/* Dual-role outer ring when port is both origin & discovery */}
                  {lens === "all" && hasOrigin && hasFound && !selected && (
                    <circle
                      cx={x}
                      cy={y}
                      r={(baseRadius + 2.6) * u}
                      fill="none"
                      stroke="#14B8A6"
                      strokeWidth={1.5 * u}
                    />
                  )}

                  {/* Main Beacon */}
                  <circle
                    cx={x}
                    cy={y}
                    r={radius}
                    fill={fill}
                    stroke="#090A0C"
                    strokeWidth={1.8 * u}
                  />

                  {/* Count numeral inside larger beacons */}
                  {count > 1 && (
                    <text
                      x={x}
                      y={y + 3 * u}
                      textAnchor="middle"
                      fill="#090A0C"
                      fontSize={8.5 * u}
                      fontWeight="800"
                      fontFamily="var(--font-mono), monospace"
                    >
                      {count}
                    </text>
                  )}

                  {/* On-chart port label when zoomed in or focused */}
                  {showCityLabel && (
                    <text
                      x={x}
                      y={y + (baseRadius + 11.5) * u}
                      textAnchor="middle"
                      direction="rtl"
                      fill={selected ? "#DBFA38" : "#F4F5F7"}
                      stroke="#090E16"
                      strokeWidth={3.4 * u}
                      strokeLinejoin="round"
                      paintOrder="stroke"
                      fontSize={10 * u}
                      fontWeight="700"
                      className="pointer-events-none"
                    >
                      {shortName}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Chart Footer Legend + Live Telemetry Callout */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/8 bg-[#090C12]/90 px-4 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-[var(--harbor-ink-secondary)]">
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
            <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--harbor-ink-muted)]">
              <span>גלגלו או צבטו לזום · גררו להזזת המפה · לחיצה כפולה להתמקדות</span>
              {liveTelemetryCoords && (
                <span dir="ltr" className="font-mono tabular-nums text-[var(--harbor-ink-secondary)]">
                  {liveTelemetryCoords}
                </span>
              )}
            </div>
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
                className="min-h-[32px] rounded-full px-3 text-xs font-semibold text-[var(--harbor-ink-secondary)] hover:bg-white/8 hover:text-[var(--harbor-ink)] cursor-pointer"
              >
                הסתר
              </button>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {untaggedItems.slice(0, 6).map((it) => {
              const thumbs = previewCandidates(it);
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
                      <CargoImg
                        srcs={thumbs}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                        fallback={
                          <span className="flex h-full w-full items-center justify-center text-xs font-semibold text-[var(--harbor-ink-muted)]">
                            {fileBadge(it).ext}
                          </span>
                        }
                      />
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

      {/* Port Chips Strip (with live zoomed-section scoping) */}
      {visiblePorts.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {isZoomed && (
            <button
              type="button"
              onClick={() => {
                setSelectedPortKey(null);
                setScopeToSection(true);
              }}
              className={`min-h-[38px] rounded-full px-3.5 text-xs font-bold transition cursor-pointer ${
                !activePort && scopeToSection
                  ? "bg-[var(--signal-buoy)] text-[#090A0C]"
                  : "border border-white/10 bg-[var(--harbor-berth)] text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)]"
              }`}
            >
              באזור המפה (<span className="tabular-nums">{sectionItems.length}</span>)
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setSelectedPortKey(null);
              if (isZoomed) setScopeToSection(false);
            }}
            className={`min-h-[38px] rounded-full px-3.5 text-xs font-bold transition cursor-pointer ${
              !activePort && (!isZoomed || !scopeToSection)
                ? "bg-[var(--signal-buoy)] text-[#090A0C]"
                : "border border-white/10 bg-[var(--harbor-berth)] text-[var(--harbor-ink-secondary)] hover:text-[var(--harbor-ink)]"
            }`}
          >
            כל הנמלים (<span className="tabular-nums">{taggedItems.length}</span>)
          </button>

          {displayedPortsInStrip.map((port) => {
            const on = activePort?.key === port.key;
            const count = portCountForLens(port, lens);
            return (
              <button
                key={port.key}
                type="button"
                onClick={() => {
                  const next = selectedPortKey === port.key ? null : port.key;
                  setSelectedPortKey(next);
                  if (next && port.lat !== null && port.lng !== null && isZoomed) {
                    const pt = projectPoint(port.lat, port.lng);
                    if (!isPointInViewport(pt.x, pt.y, viewport, -16)) {
                      flyToViewport({ zoom: viewport.zoom, cx: pt.x, cy: pt.y });
                    }
                  }
                }}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-full border px-3.5 text-xs font-semibold transition cursor-pointer ${
                  on
                    ? "border-[var(--signal-buoy)] bg-[var(--signal-buoy)] text-[#090A0C]"
                    : "border-white/10 bg-[var(--harbor-berth)] text-[var(--harbor-ink)] hover:border-white/25"
                }`}
              >
                <bdi>{port.label}</bdi>
                <span
                  className={`tabular-nums rounded-full px-1.5 py-0.5 font-mono text-[11px] font-extrabold ${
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

          <div className="flex items-center gap-2">
            {activeMapPort && (
              <button
                type="button"
                onClick={() =>
                  flyToViewport({
                    zoom: Math.min(MAX_MAP_ZOOM, Math.max(28, viewport.zoom * 2.2)),
                    cx: activeMapPort.x,
                    cy: activeMapPort.y,
                  })
                }
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white/8 px-3.5 text-xs font-semibold text-[var(--harbor-ink)] hover:bg-white/14 cursor-pointer"
              >
                <Crosshair className="h-3.5 w-3.5 text-[var(--signal-buoy)]" />
                <span>זום לנמל</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onFilterHarborByLocation(activePort.label)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white/10 px-3.5 text-xs font-semibold text-[var(--harbor-ink)] hover:bg-white/16 cursor-pointer"
            >
              <span>סנן ברציף</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Visual Inspiration Grid */}
      {displayedItems.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {displayedItems.map((it) => {
            const thumbs = previewCandidates(it);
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
                  <CargoImg
                    srcs={thumbs}
                    alt={it.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    fallback={
                      it.kind === "quote" ? (
                        <div
                          className="flex h-full w-full items-center justify-center p-3 text-center text-xs font-semibold leading-snug text-[#0B0C0E]"
                          style={{ backgroundColor: it.dominantColors?.[0] ?? "#F96928" }}
                        >
                          <bdi className="line-clamp-4">{it.quoteText ?? it.title}</bdi>
                        </div>
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-[#181E29]">
                          <span
                            className="rounded-md px-2.5 py-1 text-xs font-bold uppercase text-[#090A0C]"
                            style={{ backgroundColor: badge.color }}
                          >
                            {badge.ext}
                          </span>
                        </div>
                      )
                    }
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                  <div>
                    <div className="line-clamp-1 text-xs font-bold text-[var(--harbor-ink)]">
                      <bdi>{it.title}</bdi>
                    </div>
                    {it.creatorNames.length > 0 && (
                      <div className="mt-0.5 line-clamp-1 text-xs text-[var(--harbor-ink-muted)]">
                        <bdi>{it.creatorNames.join(" · ")}</bdi>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {it.originLocation?.label && (
                      <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-[#14B8A6]/35 bg-[#14B8A6]/12 px-2 py-0.5 text-xs font-semibold text-[var(--harbor-ink)]">
                        <Compass className="h-2.5 w-2.5 shrink-0 text-[#14B8A6]" />
                        <bdi className="truncate">{it.originLocation.label.split(",")[0]}</bdi>
                      </span>
                    )}
                    {it.foundLocation?.label && (
                      <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-[var(--signal-orange)]/35 bg-[var(--signal-orange)]/12 px-2 py-0.5 text-xs font-semibold text-[var(--harbor-ink)]">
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
          <div className="space-y-3 rounded-2xl border border-white/8 bg-[var(--harbor-berth)] py-10 text-center text-sm text-[var(--harbor-ink-muted)]">
            <p>
              {filteringBySection
                ? "אין נמלים מתויגים בחלק הזה של המפה"
                : "אין עדיין פריטים מתויגים בתצוגה הזו"}
            </p>
            {filteringBySection && (
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => flyToViewport(DEFAULT_MAP_VIEWPORT)}
                  className="min-h-[34px] rounded-full bg-[var(--signal-buoy)] px-3.5 text-xs font-bold text-[#090A0C] cursor-pointer"
                >
                  חזרה למפה המלאה
                </button>
                <button
                  type="button"
                  onClick={() => setScopeToSection(false)}
                  className="min-h-[34px] rounded-full border border-white/12 bg-white/6 px-3.5 text-xs font-semibold text-[var(--harbor-ink)] hover:bg-white/12 cursor-pointer"
                >
                  הצג מכל העולם ({taggedItems.length})
                </button>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}
