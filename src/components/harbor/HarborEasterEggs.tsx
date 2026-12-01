"use client";

import React, { useEffect, useEffectEvent, useRef, useState } from "react";
import { AnimatePresence, motion, useAnimate } from "motion/react";
import { X } from "lucide-react";
import { useSwellRide } from "@/lib/sea";
import { playTune, squawk, squeak } from "@/lib/harbor-sound";

/* ------------------------------------------------------------------ */
/* Easter eggs: seagull thief, rubber ducks, message in a bottle,      */
/* Konami fireworks. All pause on hidden tabs and reduced motion.      */
/* ------------------------------------------------------------------ */

type Egg = { key: number; kind: "ducks" | "bottle" | "gull"; top: number; dir: 1 | -1 };

const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];

const FALLBACK_NOTES = [
  "פחות, אבל טוב יותר. — דיטר ראמס",
  "העיצוב הוא לא רק איך שזה נראה. העיצוב הוא איך שזה עובד. — סטיב ג'ובס",
  "צורה הולכת אחרי פונקציה. — לואיס סאליבן",
  "האלוהים נמצא בפרטים. — מיס ון דר רוהה",
  "לפעמים צריך לאבד את הנמל כדי למצוא את הים.",
];

const prefersReduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const EGG_FIRST_DELAY_MS = 3 * 60_000;
const EGG_MIN_GAP_MS = 4 * 60_000;
const EGG_JITTER_MS = 4.5 * 60_000;

export function HarborEasterEggs({ quotes }: { quotes: string[] }) {
  const [egg, setEgg] = useState<Egg | null>(null);
  const [seenCount, setSeenCount] = useState(0);
  const [retry, setRetry] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [fireworks, setFireworks] = useState(0);

  useEffect(() => {
    if (egg) return;
    const delay =
      retry > 0
        ? 60_000 + Math.random() * 60_000
        : (seenCount === 0 ? EGG_FIRST_DELAY_MS : EGG_MIN_GAP_MS) + Math.random() * EGG_JITTER_MS;
    const id = window.setTimeout(() => {
      if (document.hidden || prefersReduced()) return setRetry((n) => n + 1);
      setRetry(0);
      setSeenCount((n) => n + 1);
      const r = Math.random();
      const hasParcels = Boolean(document.querySelector("[data-parcel]"));
      const kind: Egg["kind"] = hasParcels && r < 0.2 ? "gull" : r < 0.6 ? "ducks" : "bottle";
      setEgg({
        key: Date.now(),
        kind,
        top: 45 + Math.random() * 40,
        dir: Math.random() < 0.5 ? 1 : -1,
      });
    }, delay);
    return () => window.clearTimeout(id);
  }, [egg, retry, seenCount]);

  useEffect(() => {
    let pos = 0;
    const onKey = (e: KeyboardEvent) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      pos = key === KONAMI[pos] ? pos + 1 : key === KONAMI[0] ? 1 : 0;
      if (pos === KONAMI.length) {
        pos = 0;
        playTune();
        if (!prefersReduced()) setFireworks(Date.now());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const done = () => setEgg(null);
  const openBottle = () => {
    const pool = quotes.length > 0 ? quotes : FALLBACK_NOTES;
    setNote(pool[Math.floor(Math.random() * pool.length)]);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-[15] overflow-hidden">
      {egg?.kind === "ducks" && <Drifter key={egg.key} egg={egg} seconds={28} onDone={done}><Ducks /></Drifter>}
      {egg?.kind === "bottle" && (
        <Drifter key={egg.key} egg={egg} seconds={34} onDone={done} onTap={openBottle} label="בקבוק עם פתק">
          <Bottle />
        </Drifter>
      )}
      {egg?.kind === "gull" && <Seagull key={egg.key} onDone={done} />}
      {fireworks > 0 && <Fireworks key={fireworks} onDone={() => setFireworks(0)} />}
      <AnimatePresence>
        {note && (
          <motion.div
            role="dialog"
            aria-label="פתק מבקבוק"
            initial={{ opacity: 0, y: 30, rotate: -3 }}
            animate={{ opacity: 1, y: 0, rotate: -1.5 }}
            exit={{ opacity: 0, y: 20 }}
            className="pointer-events-auto absolute bottom-10 left-1/2 w-[min(88vw,360px)] -translate-x-1/2 rounded-md bg-[#efe3c4] p-5 pe-10 text-[#3b2f1c] shadow-[0_24px_50px_-16px_rgba(0,0,0,0.9)]"
          >
            <button
              type="button"
              onClick={() => setNote(null)}
              aria-label="סגור פתק"
              className="absolute end-2 top-2 flex h-8 w-8 items-center justify-center rounded-full hover:bg-black/10 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <p className="text-xs font-bold opacity-60">נמצא בבקבוק:</p>
            <p dir="auto" className="mt-1.5 font-serif text-base leading-relaxed">{note}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Floats something across the sea, riding the shared swell. */
function Drifter({
  egg,
  seconds,
  onDone,
  onTap,
  label,
  children,
}: {
  egg: Egg;
  seconds: number;
  onDone: () => void;
  onTap?: () => void;
  label?: string;
  children: React.ReactNode;
}) {
  const ride = useRef<HTMLDivElement>(null);
  useSwellRide(ride, { measureEvery: 2, gain: 1.6 });
  const [from, to] = egg.dir === 1 ? ["-25vw", "110vw"] : ["110vw", "-25vw"];
  return (
    <motion.div
      className="absolute left-0"
      style={{ top: `${egg.top}%` }}
      initial={{ x: from }}
      animate={{ x: to }}
      transition={{ duration: seconds, ease: "linear" }}
      onAnimationComplete={onDone}
    >
      <div ref={ride} style={{ transformOrigin: "50% 85%" }}>
        {onTap ? (
          <button type="button" onClick={onTap} aria-label={label} className="pointer-events-auto cursor-pointer">
            {children}
          </button>
        ) : (
          children
        )}
      </div>
    </motion.div>
  );
}

function Ducks() {
  const [hop, setHop] = useState<number | null>(null);
  const count = useState(() => 3 + Math.floor(Math.random() * 3))[0];
  return (
    <div className="flex items-end gap-3">
      {Array.from({ length: count }, (_, i) => (
        <motion.button
          key={i}
          type="button"
          aria-label="ברווזון גומי"
          onClick={() => {
            squeak();
            setHop(i);
          }}
          animate={hop === i ? { y: [0, -14, 0], rotate: [0, -12, 0] } : { y: 0 }}
          transition={{ duration: 0.4 }}
          onAnimationComplete={() => setHop(null)}
          className="pointer-events-auto cursor-pointer"
          style={{ scale: i === 0 ? 1 : 0.72 }}
        >
          <svg viewBox="0 0 32 26" className="h-7 w-9 drop-shadow-[0_3px_3px_rgba(0,0,0,0.5)]">
            <path d="M3 15 Q4 24 16 24 Q28 24 29 15 Q22 17 17 15 Q12 13 3 15 Z" fill="#F7C93E" />
            <circle cx="22" cy="9" r="6" fill="#F7C93E" />
            <path d="M27 9 L32 10.5 L27 12 Z" fill="#F96928" />
            <circle cx="23.5" cy="7.5" r="1.1" fill="#0B0E14" />
            <path d="M8 16 Q13 13 18 17" stroke="#E0A92A" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </svg>
        </motion.button>
      ))}
    </div>
  );
}

function Bottle() {
  return (
    <svg viewBox="0 0 44 18" className="h-5 w-12 -rotate-6 drop-shadow-[0_3px_3px_rgba(0,0,0,0.5)]">
      <path d="M2 5 Q2 2 6 2 H28 Q32 2 34 5 H40 V13 H34 Q32 16 28 16 H6 Q2 16 2 13 Z" fill="rgba(120,190,150,0.75)" />
      <rect x="40" y="6" width="4" height="6" rx="1" fill="#A0703F" />
      <rect x="8" y="6" width="16" height="6" rx="1" fill="#efe3c4" />
      <path d="M6 5 H26" stroke="rgba(255,255,255,0.5)" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Seagull: swoops onto a visible parcel, carries it off, brings it    */
/* back. Tapping the gull makes it drop the parcel early.              */
/* ------------------------------------------------------------------ */

function Seagull({ onDone }: { onDone: () => void }) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const [carrying, setCarrying] = useState(false);
  const giveBack = useRef<() => void>(() => {});
  const finish = useEffectEvent(onDone);

  useEffect(() => {
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const visible = [...document.querySelectorAll<HTMLElement>("[data-parcel]")].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.top > 80 && r.bottom < vh - 20 && r.width > 0;
    });
    const target = visible[Math.floor(Math.random() * visible.length)];
    if (!target) {
      finish();
      return;
    }
    let live = true;
    let hidden = false;
    const restore = () => {
      if (hidden) target.style.visibility = "";
      hidden = false;
      setCarrying(false);
    };
    giveBack.current = restore;
    const r = target.getBoundingClientRect();
    const tx = r.left + r.width / 2 - 24;
    const ty = r.top + r.height / 2 - 30;
    const offX = tx > vw / 2 ? -120 : vw + 60;
    const farX = vw - offX - 60;

    void (async () => {
      await animate(scope.current, { x: [offX, tx], y: [ty - 160, ty] }, { duration: 1.6, ease: [0.3, 0, 0.3, 1] });
      if (!live) return;
      squawk();
      target.style.visibility = "hidden";
      hidden = true;
      setCarrying(true);
      await animate(scope.current, { x: farX, y: ty - 220 }, { duration: 2.2, ease: "easeIn" });
      if (!live) return;
      if (hidden) {
        await new Promise((res) => window.setTimeout(res, 1800));
        if (!live) return;
        await animate(scope.current, { x: tx, y: ty }, { duration: 1.8, ease: [0.3, 0, 0.3, 1] });
        if (!live) return;
        restore();
      }
      await animate(scope.current, { x: offX, y: ty - 260 }, { duration: 1.6, ease: "easeIn" });
      if (live) finish();
    })();
    return () => {
      live = false;
      restore();
    };
  }, [animate, scope]);

  return (
    <motion.div ref={scope} className="absolute left-0 top-0" initial={{ x: -200, y: -200 }}>
      <button
        type="button"
        aria-label="שחף"
        onClick={() => {
          squawk();
          giveBack.current();
        }}
        className="pointer-events-auto relative block cursor-pointer"
      >
        <motion.svg
          viewBox="0 0 48 28"
          className="h-7 w-12 drop-shadow-[0_6px_6px_rgba(0,0,0,0.5)]"
          animate={{ scaleY: [1, 0.55, 1] }}
          transition={{ duration: 0.5, repeat: Infinity, ease: "easeInOut" }}
        >
          <path d="M2 10 Q12 2 22 12 Q26 8 30 12 Q38 2 46 10 Q36 8 30 16 H22 Q12 8 2 10 Z" fill="#eef2f6" />
          <ellipse cx="26" cy="15" rx="7" ry="3.5" fill="#f8fafc" />
          <path d="M32 14 L37 15 L32 16.5 Z" fill="#F7C93E" />
          <circle cx="30.5" cy="13.6" r="0.8" fill="#0B0E14" />
        </motion.svg>
        {carrying && (
          <span className="absolute left-1/2 top-[22px] h-4 w-5 -translate-x-1/2 rounded-[3px] bg-[#C2826B] ring-1 ring-black/30" />
        )}
      </button>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Konami fireworks: a few bursts of signal-colored sparks             */
/* ------------------------------------------------------------------ */

const SPARK_COLORS = ["#DBFA38", "#FF6B5E", "#6878F6", "#4FB6A0", "#F7C93E", "#F96928"];

function Fireworks({ onDone }: { onDone: () => void }) {
  const finish = useEffectEvent(onDone);
  const [bursts] = useState(() =>
    Array.from({ length: 6 }, (_, b) => ({
      x: 12 + Math.random() * 76,
      y: 14 + Math.random() * 40,
      delay: b * 0.38,
      color: SPARK_COLORS[b % SPARK_COLORS.length],
    }))
  );
  useEffect(() => {
    const id = window.setTimeout(() => finish(), 4200);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <>
      {bursts.map((b, i) => (
        <div key={i} className="absolute" style={{ left: `${b.x}%`, top: `${b.y}%` }}>
          {Array.from({ length: 14 }, (_, s) => {
            const a = (s / 14) * Math.PI * 2;
            const d = 70 + (s % 3) * 18;
            return (
              <motion.span
                key={s}
                className="absolute h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: b.color, boxShadow: `0 0 8px ${b.color}` }}
                initial={{ x: 0, y: 0, opacity: 0, scale: 0.6 }}
                animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d + 30, opacity: [0, 1, 1, 0], scale: [0.6, 1.2, 0.9, 0.4] }}
                transition={{ duration: 1.5, delay: b.delay, ease: [0.1, 0.7, 0.3, 1] }}
              />
            );
          })}
        </div>
      ))}
    </>
  );
}
