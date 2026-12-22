"use client";

import React, { useState } from "react";

/**
 * <img> that never paints the browser's broken-image icon: when a URL fails it moves on
 * to the next one, and once none are left it renders `fallback`.
 */
export function CargoImg({
  srcs,
  fallback = null,
  alt = "",
  ...rest
}: Omit<React.ComponentPropsWithoutRef<"img">, "src" | "srcSet" | "onError"> & {
  srcs: readonly string[];
  fallback?: React.ReactNode;
}) {
  const [failed, setFailed] = useState<readonly string[]>([]);
  const src = srcs.find((s) => !failed.includes(s));
  if (!src) return <>{fallback}</>;
  // no-referrer: many image hosts refuse requests that name another site as the referrer
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...rest}
      key={src}
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed((prev) => [...prev, src])}
    />
  );
}
