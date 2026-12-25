import { Suspense } from "react";

import { HomeAgencySelect } from "@/components/home/HomeAgencySelect";
import { HomeSeoSection } from "@/components/seo/HomeSeoSection";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildPageMetadata } from "@/lib/seo/metadata";
import {
  breadcrumbSchema,
  buildGraph,
  courseSchema,
  faqPageSchema,
  HOME_FAQS,
  organizationSchema,
  websiteSchema,
} from "@/lib/seo/schema";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE } from "@/lib/seo/site";

export const metadata = buildPageMetadata({
  title: `${SITE_NAME} | ${SITE_TAGLINE}`,
  description: SITE_DESCRIPTION,
  path: "/",
  absoluteTitle: true,
});

export default function HomePage() {
  return (
    <>
      <JsonLd
        data={buildGraph([
          organizationSchema(),
          websiteSchema(),
          courseSchema({
            name: `คอร์สเตรียมสอบนายช่างโยธา · ${SITE_NAME}`,
            path: "/",
          }),
          faqPageSchema(HOME_FAQS),
          breadcrumbSchema([{ name: "หน้าแรก", path: "/" }]),
        ])}
      />
      <div className="home-page">
        <Suspense
          fallback={
            <div className="py-12 text-center text-sm text-slate-500">
              กำลังโหลดศูนย์รวมข้อสอบนายช่างโยธา...
            </div>
          }
        >
          <HomeAgencySelect />
        </Suspense>
        <HomeSeoSection />
      </div>
    </>
  );
}
