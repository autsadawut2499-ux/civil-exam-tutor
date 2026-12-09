import { Suspense } from "react";

import { ExamCreateCard } from "@/components/exam/ExamCreateCard";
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
  title: "สร้างและทำแบบทดสอบ",
  description:
    "สร้างข้อสอบนายช่างโยธาตามหน่วยงานราชการด้วย AI — ทำแบบทดสอบปรนัย บันทึกความคืบหน้า และส่งตรวจได้ในที่เดียว",
  path: "/exam",
});

export default function ExamEntryPage() {
  return (
    <>
      <JsonLd
        data={buildGraph([
          organizationSchema(),
          websiteSchema(),
          quizSchema({ path: "/exam" }),
          breadcrumbSchema([
            { name: "หน้าแรก", path: "/" },
            { name: "สร้างและทำแบบทดสอบ", path: "/exam" },
          ]),
        ])}
      />
      <Suspense
        fallback={
          <div className="exam-create-shell">
            <article className="exam-create-card note-card">
              <p className="exam-create-kicker">หน้าทำแบบทดสอบ</p>
              <h1 className="exam-create-title">กำลังโหลด…</h1>
            </article>
          </div>
        }
      >
        <ExamCreateCard />
      </Suspense>
    </>
  );
}
