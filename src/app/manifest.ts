import type { MetadataRoute } from "next";

/** Makes the site installable as an app on Windows and Android. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Creative Diesel",
    short_name: "Creative Diesel",
    description: "Customers, service schedules, quotations and products",
    start_url: "/customers",
    scope: "/",
    display: "standalone",
    background_color: "#023e8a",
    theme_color: "#023e8a",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Right-click (Windows) or long-press (Android) the app icon.
    shortcuts: [
      { name: "New Quotation", url: "/quotations/new" },
      { name: "Service Schedule", url: "/service" },
    ],
  };
}
