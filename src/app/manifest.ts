import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "הנמל",
    short_name: "הנמל",
    description:
      "נמל השראה אישי",
    lang: "he",
    dir: "rtl",
    start_url: "/",
    display: "standalone",
    orientation: "any",
    // Android: puts The Dock in the system share sheet; shares land on /add
    share_target: {
      action: "/add",
      method: "GET",
      params: { title: "title", text: "text", url: "url" },
    },
    background_color: "#090A0C",
    theme_color: "#090A0C",
    icons: [
      {
        src: "/icon?size=192",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon?size=512",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
