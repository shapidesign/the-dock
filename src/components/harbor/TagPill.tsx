import React from "react";
import { X } from "lucide-react";
import { SIGNAL_SWATCHES } from "@/lib/types";
import { tagColorKey } from "@/lib/dock-utils";

export function TagPill({
  tag,
  onClick,
  onRemove,
  active = true,
}: {
  tag: string;
  onClick?: () => void;
  onRemove?: () => void;
  active?: boolean;
}) {
  const sw = SIGNAL_SWATCHES[tagColorKey(tag)];
  const style = active
    ? { backgroundColor: sw.bg, color: sw.ink }
    : { boxShadow: `inset 0 0 0 1.5px ${sw.bg}`, color: sw.bg };
  const cls =
    "inline-flex min-h-[28px] items-center gap-1 rounded-full px-3 text-xs font-bold transition";

  if (onRemove) {
    return (
      <span style={style} className={cls}>
        <bdi>{tag}</bdi>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`הסר תגית ${tag}`}
          className="-me-1.5 flex h-6 w-6 items-center justify-center rounded-full hover:bg-black/15 cursor-pointer"
        >
          <X className="h-3 w-3" />
        </button>
      </span>
    );
  }
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        style={style}
        className={`${cls} cursor-pointer hover:brightness-110 active:scale-95`}
      >
        <bdi>{tag}</bdi>
      </button>
    );
  }
  return (
    <span style={style} className={cls}>
      <bdi>{tag}</bdi>
    </span>
  );
}
