import type { MetadataRoute } from "next";

/** Web App Manifest for installable PWA (Chrome, Edge, Android; iOS uses apple-web-app metadata). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ForgeStock — Inventory & Materials",
    short_name: "ForgeStock",
    description:
      "Real-time inventory and material tracking for engineering teams. Reduce shortages, cut delays, and replace spreadsheet chaos.",
    start_url: "/login",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui", "browser"],
    orientation: "any",
    background_color: "#09090b",
    theme_color: "#09090b",
    categories: ["business", "productivity"],
    icons: [
      {
        src: "/api/pwa-icon?s=192",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/api/pwa-icon?s=512",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
