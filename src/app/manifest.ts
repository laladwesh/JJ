import type { MetadataRoute } from "next";
import { BASE_PATH } from "@/lib/site";
export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "John Jose", short_name: "J. Jose", description: "Professor John Jose, Department of Computer Science and Engineering, IIT Guwahati.",
    start_url: `${BASE_PATH}/`, scope: `${BASE_PATH}/`, display: "browser", lang: "en-IN",
    theme_color: "#FFFFFF", background_color: "#FFFFFF",
    icons: [
      { src: `${BASE_PATH}/icon-192.png`, sizes: "192x192", type: "image/png" },
      { src: `${BASE_PATH}/icon-512.png`, sizes: "512x512", type: "image/png" },
      { src: `${BASE_PATH}/icon-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
