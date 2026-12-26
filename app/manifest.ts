import type { MetadataRoute } from "next";
import { APP_DESCRIPTION } from "@/lib/constants";

/** The name and picture a phone uses when Schoolio is put on its home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Schoolio",
    short_name: "Schoolio",
    description: APP_DESCRIPTION,
    lang: "id",
    start_url: "/dashboard",
    display: "browser",
    background_color: "#f9bd5b",
    theme_color: "#f9bd5b",
    icons: [
      { src: "/icons/schoolio-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/schoolio-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/schoolio-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
