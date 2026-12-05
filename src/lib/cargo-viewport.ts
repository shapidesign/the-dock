/** Keep fixed cargo sheets above the soft keyboard without interfering with pinch zoom. */
export function trackCargoViewport(
  viewport: Pick<VisualViewport, "addEventListener" | "removeEventListener" | "height" | "offsetTop" | "scale">,
  style: Pick<CSSStyleDeclaration, "setProperty" | "removeProperty">,
) {
  const top = "--cargo-viewport-top";
  const height = "--cargo-viewport-height";
  const clear = () => {
    style.removeProperty(top);
    style.removeProperty(height);
  };
  const sync = () => {
    if (viewport.scale !== 1) return clear();
    style.setProperty(top, `${viewport.offsetTop}px`);
    style.setProperty(height, `${viewport.height}px`);
  };
  sync();
  viewport.addEventListener("resize", sync);
  viewport.addEventListener("scroll", sync);
  return () => {
    viewport.removeEventListener("resize", sync);
    viewport.removeEventListener("scroll", sync);
    clear();
  };
}
