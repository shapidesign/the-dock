"use client";

import { useEffect, useState, type RefObject } from "react";

const TEXT_INPUT = "input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=range]):not([type=color]):not([type=file]), textarea, select, [contenteditable='true']";

function isTyping(): boolean {
  const el = document.activeElement;
  return el instanceof HTMLElement && el.matches(TEXT_INPUT);
}

/**
 * Keeps a fixed bottom bar glued to the bottom of what the person actually sees.
 * iOS (especially home-screen apps) can leave the layout viewport short after the
 * keyboard closes, so `bottom: 0` ends up mid-screen. We measure the visual viewport
 * and shift the bar by the difference, and report while the keyboard is up so the
 * bar can step aside instead of riding on top of it.
 */
export function useBottomPin<T extends HTMLElement>(ref: RefObject<T | null>, active = true): boolean {
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    const el = ref.current;
    const vv = window.visualViewport;
    if (!el || !active) return;

    let raf = 0;
    const sync = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const t = isTyping();
        setTyping(t);
        if (!vv || t || Math.abs(vv.scale - 1) > 0.01) {
          el.style.transform = "";
          return;
        }
        const layoutBottom = document.documentElement.clientHeight || window.innerHeight;
        const visualBottom = vv.offsetTop + vv.height;
        const shift = Math.round(visualBottom - layoutBottom);
        el.style.transform = Math.abs(shift) > 1 ? `translateY(${shift}px)` : "";
      });
    };

    // After the keyboard closes iOS sometimes needs a nudge to restore its viewport.
    const onFocusOut = () => {
      window.setTimeout(() => {
        if (!isTyping()) window.scrollTo(window.scrollX, window.scrollY);
        sync();
      }, 120);
      window.setTimeout(sync, 450);
    };

    sync();
    vv?.addEventListener("resize", sync);
    vv?.addEventListener("scroll", sync);
    window.addEventListener("resize", sync);
    window.addEventListener("orientationchange", sync);
    window.addEventListener("pageshow", sync);
    document.addEventListener("focusin", sync);
    document.addEventListener("focusout", onFocusOut);
    document.addEventListener("visibilitychange", sync);
    return () => {
      cancelAnimationFrame(raf);
      vv?.removeEventListener("resize", sync);
      vv?.removeEventListener("scroll", sync);
      window.removeEventListener("resize", sync);
      window.removeEventListener("orientationchange", sync);
      window.removeEventListener("pageshow", sync);
      document.removeEventListener("focusin", sync);
      document.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("visibilitychange", sync);
      el.style.transform = "";
    };
  }, [ref, active]);

  return typing;
}
