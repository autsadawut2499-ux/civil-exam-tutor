import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "ศูนย์รวมข้อสอบนายช่างโยธา",
    short_name: "ข้อสอบโยธา",
    description:
      "ติวข้อสอบนายช่างโยธาแยกตามกรม ส่งครบก่อนเฉลย บันทึกประวัติและข้อผิด",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "browser"],
    background_color: "#f1f5f9",
    theme_color: "#0c4a6e",
    orientation: "any",
    lang: "th",
    categories: ["education"],
    prefer_related_applications: false,
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}