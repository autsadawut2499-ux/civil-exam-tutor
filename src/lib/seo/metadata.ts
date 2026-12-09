import type { Metadata } from "next";

import {
  absoluteUrl,
  DEFAULT_OG_IMAGE,
  SITE_DESCRIPTION,
  SITE_NAME,
} from "@/lib/seo/site";

export type PageSeoInput = {
  title: string;
  description?: string;
  /** path เริ่มด้วย / เช่น /exam */
  path: string;
  /** ใช้ title ตรงๆ โดยไม่ต่อ template */
  absoluteTitle?: boolean;
  noIndex?: boolean;
  ogImage?: string;
};

export function buildPageMetadata({
  title,
  description = SITE_DESCRIPTION,
  path,
  absoluteTitle = false,
  noIndex = false,
  ogImage = DEFAULT_OG_IMAGE,
}: PageSeoInput): Metadata {
  const canonical = absoluteUrl(path);
  const ogImageUrl = absoluteUrl(ogImage);
  const fullTitle = absoluteTitle ? title : title;

  return {
    title: absoluteTitle
      ? { absolute: fullTitle }
      : fullTitle,
    description,
    alternates: {
      canonical,
    },
    openGraph: {
      type: "website",
      locale: "th_TH",
      url: canonical,
      siteName: SITE_NAME,
      title: absoluteTitle ? fullTitle : `${fullTitle} · ${SITE_NAME}`,
      description,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 1200,
          alt: SITE_NAME,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: absoluteTitle ? fullTitle : `${fullTitle} · ${SITE_NAME}`,
      description,
      images: [ogImageUrl],
    },
    robots: noIndex
      ? {
          index: false,
          follow: false,
          googleBot: { index: false, follow: false },
        }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        },
  };
}
