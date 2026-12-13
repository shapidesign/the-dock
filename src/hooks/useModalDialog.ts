"use client";

import { useEffect, useRef } from "react";

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
  "[contenteditable='true']",
].join(",");

function focusables(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => !el.closest("[inert]") && el.getClientRects().length > 0
  );
}

/** Dialogs stack: only the top one reacts to Escape and owns the Tab trap. */
const stack: HTMLElement[] = [];

/**
 * Makes `ref` behave as a real modal while `open`:
 * focus moves in, Tab is trapped, everything outside is inert,
 * Escape (anywhere on the page) closes it, and focus returns to the trigger.
 */
export function useModalDialog<T extends HTMLElement>(open: boolean, onClose: () => void) {
  const ref = useRef<T | null>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const root = ref.current;
    if (!root) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    stack.push(root);

    // Inert every sibling on the path from the dialog up to <body>
    const inerted: HTMLElement[] = [];
    let node: HTMLElement | null = root;
    while (node && node !== document.body) {
      const parent: HTMLElement | null = node.parentElement;
      if (!parent) break;
      for (const sib of Array.from(parent.children)) {
        if (sib === node || !(sib instanceof HTMLElement)) continue;
        if (sib.inert || sib.tagName === "SCRIPT" || sib.contains(root)) continue;
        // Leave live regions (toasts) reachable so undo still works, and keep the
        // dialog's own backdrop clickable so a click outside still closes it
        if (sib.matches("[role='status'], [aria-live], [data-modal-backdrop]")) continue;
        sib.inert = true;
        inerted.push(sib);
      }
      node = parent;
    }

    // Focus the first field, else the first control, else the dialog itself
    const raf = window.requestAnimationFrame(() => {
      if (root.contains(document.activeElement)) return;
      const preferred =
        root.querySelector<HTMLElement>("[autofocus], [data-autofocus]") ??
        focusables(root).find((el) => el.matches("input, textarea, select")) ??
        focusables(root)[0];
      if (preferred) preferred.focus({ preventScroll: true });
      else {
        if (!root.hasAttribute("tabindex")) root.setAttribute("tabindex", "-1");
        root.focus({ preventScroll: true });
      }
    });

    const onKey = (e: KeyboardEvent) => {
      if (stack.at(-1) !== root) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const list = focusables(root);
      if (list.length === 0) {
        e.preventDefault();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !root.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !root.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    // Capture phase so page-level Escape handlers (climb a level, clear search) never see it
    window.addEventListener("keydown", onKey, true);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey, true);
      const idx = stack.lastIndexOf(root);
      if (idx >= 0) stack.splice(idx, 1);
      for (const el of inerted) el.inert = false;
      if (trigger && trigger.isConnected && !trigger.closest("[inert]")) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [open]);

  return ref;
}

/** True while any modal from useModalDialog is open. */
export function isModalOpen() {
  return stack.length > 0;
}
