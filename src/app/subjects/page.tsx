import { SubjectsPanel } from "@/components/SubjectsPanel";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildPageMetadata } from "@/lib/seo/metadata";
import {
  breadcrumbSchema,
  buildGraph,
  collectionPageSchema,
  organizationSchema,
  websiteSchema,
} from "@/lib/seo/schema";

export const metadata = buildPageMetadata({
  title: "รายวิชา",
  description:
    "รายวิชาและชุดข้อสอบสำหรับเตรียมสอบนายช่างโยธา — เลือกวิชาเพื่อซ้อมและทบทวน",
  path: "/subjects",
});

export default function SubjectsPage() {
  return (
    <>
      <JsonLd
        data={buildGraph([
          organizationSchema(),
          websiteSchema(),
          collectionPageSchema({
            name: "รายวิชาเตรียมสอบนายช่างโยธา",
            description: "รวมรายวิชาและชุดข้อสอบสำหรับซ้อมสอบนายช่างโยธา",
            path: "/subjects",
          }),
          breadcrumbSchema([
            { name: "หน้าแรก", path: "/" },
            { name: "รายวิชา", path: "/subjects" },
          ]),
        ])}
      />
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold text-slate-900">รายวิชา</h1>
        <SubjectsPanel />
      </div>
    </>
  );
}
