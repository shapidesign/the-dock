"use client";

import { useEffect } from "react";
import { classifyClipboardText } from "@/lib/dock-utils";

interface UseGlobalCargoIntakeOptions {
  onPasteFiles: (files: File[]) => void;
  onPasteLink: (url: string) => void;
  onPasteQuote: (text: string) => void;
}

export function useGlobalCargoIntake({
  onPasteFiles,
  onPasteLink,
  onPasteQuote,
}: UseGlobalCargoIntakeOptions) {
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const clipboard = e.clipboardData;
      if (!clipboard) return;

      // 1. Pasted files (screenshots, copied web images, Finder copy)
      const files = Array.from(clipboard.files);
      if (files.length > 0) {
        e.preventDefault();
        onPasteFiles(files);
        return;
      }

      // 2. Check pasted URL or Quote text
      const rawText = clipboard.getData("text/plain");
      const classified = classifyClipboardText(rawText);
      if (!classified) return;

      e.preventDefault();
      if (classified.kind === "link") {
        onPasteLink(classified.url);
      } else if (classified.text.length >= 4) {
        onPasteQuote(classified.text);
      }
    };

    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [onPasteFiles, onPasteLink, onPasteQuote]);
}
