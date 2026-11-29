import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px",
          background: "#090A0C",
          borderRadius: "112px",
          border: "16px solid #222732",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            width: "100%",
          }}
        >
          <div
            style={{
              width: "164px",
              height: "164px",
              borderRadius: "36px",
              background: "#F96928",
            }}
          />
          <div
            style={{
              width: "164px",
              height: "164px",
              borderRadius: "999px",
              background: "#DBFA38",
            }}
          />
        </div>
        <div
          style={{
            width: "100%",
            height: "168px",
            borderRadius: "36px",
            background: "#6878F6",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 36px",
          }}
        >
          <div style={{ width: "28px", height: "96px", background: "#090A0C", borderRadius: "10px" }} />
          <div style={{ width: "28px", height: "96px", background: "#090A0C", borderRadius: "10px" }} />
          <div style={{ width: "28px", height: "96px", background: "#090A0C", borderRadius: "10px" }} />
          <div style={{ width: "28px", height: "96px", background: "#090A0C", borderRadius: "10px" }} />
        </div>
      </div>
    ),
    { ...size }
  );
}
