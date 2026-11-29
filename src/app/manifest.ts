import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "The Dock — Personal Harbor & Inspiration Manifest",
    short_name: "The Dock",
    description:
      "Personal container terminal for visual works, nested crates, quotes, books, links, and favorite designers.",
    start_url: "/",
    display: "standalone",
    orientation: "any",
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
