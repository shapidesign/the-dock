import { ImageResponse } from "next/og";
import { ShipMark } from "./icon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// iOS applies its own rounded mask, so the art stays full-bleed.
export default function AppleIcon() {
  return new ImageResponse(<ShipMark rounded={false} />, { ...size });
}
