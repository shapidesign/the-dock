import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export function ShipMark({ rounded }: { rounded: boolean }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: "#090A0C",
        borderRadius: rounded ? "22%" : 0,
      }}
    >
      <svg width="100%" height="100%" viewBox="0 0 512 512">
        <rect x="146" y="88" width="28" height="44" rx="6" fill="#DBFA38" />
        <rect x="122" y="124" width="76" height="140" rx="12" fill="#F4F5F7" />
        <rect x="138" y="146" width="44" height="20" rx="5" fill="#090A0C" />
        <rect x="212" y="180" width="58" height="80" rx="8" fill="#DBFA38" />
        <rect x="278" y="180" width="58" height="80" rx="8" fill="#6878F6" />
        <rect x="344" y="180" width="58" height="80" rx="8" fill="#C6BAFF" />
        <path d="M56 268 H456 L402 368 H112 Z" fill="#F96928" />
        <path
          d="M72 418 q 23 -20 46 0 t 46 0 t 46 0 t 46 0 t 46 0 t 46 0 t 46 0 t 46 0"
          fill="none"
          stroke="#6878F6"
          strokeWidth="18"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

export default function Icon() {
  return new ImageResponse(<ShipMark rounded />, { ...size });
}
