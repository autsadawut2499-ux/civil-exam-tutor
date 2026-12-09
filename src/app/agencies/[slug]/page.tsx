import { Suspense } from "react";

import { AgencyHub } from "@/components/agencies/AgencyHub";
import { HOME_AGENCY_OPTIONS } from "@/components/home/agency-home-options";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildPageMetadata } from "@/lib/seo/metadata";
import {
  breadcrumbSchema,
  buildGraph,
  organizationSchema,
  quizSchema,
  serviceSchema,
  websiteSchema,
} from "@/lib/seo/schema";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export const instant = false;

function agencyTitle(slug: string) {
  return (
    HOME_AGENCY_OPTIONS.find((a) => a.slug === slug)?.title ?? slug
  );
}

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const title = agencyTitle(slug);
  return buildPageMetadata({
    title: `เตรียมสอบ · ${title}`,
    description: `แนวทางซ้อมสอบนายช่างโยธาสำหรับ${title} — สร้างข้อสอบ ดูคลิปติว และทบทวนเนื้อหาตามหน่วยงาน`,
    path: `/agencies/${slug}`,
  });
}

async function AgencyDetailContent({ params }: PageProps) {
  const { slug } = await params;
  const title = agencyTitle(slug);
  return (
    <>
      <JsonLd
        data={buildGraph([
          organizationSchema(),
          websiteSchema(),
          quizSchema({
            name: `แบบทดสอบเตรียมสอบ · ${title}`,
            description: `สร้างและซ้อมข้อสอบนายช่างโยธาตามแนวทางของ${title}`,
            path: `/agencies/${slug}`,
          }),
          serviceSchema({
            name: `ศูนย์เตรียมสอบ · ${title}`,
            description: `บริการเตรียมสอบนายช่างโยธาสำหรับ${title}`,
            path: `/agencies/${slug}`,
          }),
          breadcrumbSchema([
            { name: "หน้าแรก", path: "/" },
            { name: "หน่วยงาน", path: "/agencies" },
            { name: title, path: `/agencies/${slug}` },
          ]),
        ])}
      />
      <AgencyHub slug={slug} />
    </>
  );
}

export default function AgencyDetailPage({ params }: PageProps) {
  return (
    <Suspense fallback={<p className="text-sm text-slate-600">กำลังโหลด…</p>}>
      <AgencyDetailContent params={params} />
    </Suspense>
  );
}
