import { Suspense } from "react";

import { GenerateForm } from "@/components/GenerateForm";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildPageMetadata } from "@/lib/seo/metadata";
import {
  breadcrumbSchema,
  buildGraph,
  organizationSchema,
  quizSchema,
  websiteSchema,
} from "@/lib/seo/schema";

export const metadata = buildPageMetadata({
  title: "สร้างชุดข้อสอบด้วย AI",
  description:
    "สร้างชุดข้อสอบนายช่างโยธาด้วย Gemini ตามแนวทาง Syllabus ของกรมที่เลือก — กำหนดจำนวนข้อและระดับความยากได้",
  path: "/generate",
});

export default function GeneratePage() {
  return (
    <>
      <JsonLd
        data={buildGraph([
          organizationSchema(),
          websiteSchema(),
          quizSchema({
            name: "สร้างชุดข้อสอบนายช่างโยธาด้วย AI",
            path: "/generate",
          }),
          breadcrumbSchema([
            { name: "หน้าแรก", path: "/" },
            { name: "สร้างชุดข้อสอบ", path: "/generate" },
          ]),
        ])}
      />
      <div className="space-y-4">
        <div className="note-card p-4 md:p-5">
          <p className="note-label">สร้างชุดข้อสอบ</p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">ซ้อมตามกรม</h1>
          <p className="mt-2 text-sm text-[var(--note-muted)]">
            เลือกกรมและจำนวนข้อ — ระบบออกแบบตามแนวทาง Syllabus ของกรมนั้น
          </p>
        </div>
        <Suspense fallback={<p className="text-sm text-slate-600">กำลังโหลดฟอร์ม…</p>}>
          <GenerateForm />
        </Suspense>
      </div>
    </>
  );
}
