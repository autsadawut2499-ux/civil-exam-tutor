import type { MetadataRoute } from "next";

import { HOME_AGENCY_OPTIONS } from "@/components/home/agency-home-options";
import { absoluteUrl } from "@/lib/seo/site";

const STATIC_ROUTES: Array<{
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
}> = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/exam", changeFrequency: "weekly", priority: 0.95 },
  { path: "/media", changeFrequency: "weekly", priority: 0.9 },
  { path: "/calculator", changeFrequency: "monthly", priority: 0.75 },
  { path: "/advisor", changeFrequency: "monthly", priority: 0.8 },
  { path: "/generate", changeFrequency: "monthly", priority: 0.7 },
  { path: "/agencies", changeFrequency: "weekly", priority: 0.85 },
  { path: "/subjects", changeFrequency: "weekly", priority: 0.7 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: absoluteUrl(route.path),
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const agencyEntries: MetadataRoute.Sitemap = HOME_AGENCY_OPTIONS.map(
    (agency) => ({
      url: absoluteUrl(`/agencies/${agency.slug}`),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.8,
    }),
  );

  return [...staticEntries, ...agencyEntries];
}
