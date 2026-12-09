import type { Metadata } from "next";
import { Suspense } from "react";

import { buildPageMetadata } from "@/lib/seo/metadata";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  breadcrumbSchema,
  buildGraph,
  organizationSchema,
  quizSchema,
  websiteSchema,
} from "@/lib/seo/schema";

import { SubjectPageClient } from "./SubjectPageClient";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export const instant = false;

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug } = await params;
  return buildPageMetadata({
    title: `วิชา · ${slug}`,
    description: `ชุดข้อสอบและรายละเอียดวิชา ${slug} สำหรับเตรียมสอบนายช่างโยธา`,
    path: `/subjects/${slug}`,
  });
}

async function SubjectSeo({ params }: PageProps) {
  const { slug } = await params;
  return (
    <JsonLd
      data={buildGraph([
        organizationSchema(),
        websiteSchema(),
        quizSchema({
          name: `ชุดข้อสอบวิชา ${slug}`,
          path: `/subjects/${slug}`,
        }),
        breadcrumbSchema([
          { name: "หน้าแรก", path: "/" },
          { name: "รายวิชา", path: "/subjects" },
          { name: slug, path: `/subjects/${slug}` },
        ]),
      ])}
    />
  );
}

export default function SubjectDetailPage({ params }: PageProps) {
  return (
    <>
      <Suspense fallback={null}>
        <SubjectSeo params={params} />
      </Suspense>
      <Suspense fallback={<p className="text-slate-600">กำลังโหลดวิชา…</p>}>
        <SubjectPageClient />
      </Suspense>
    </>
  );
}
