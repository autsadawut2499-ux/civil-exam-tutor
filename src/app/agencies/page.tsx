import { AgenciesPanel } from "@/components/AgenciesPanel";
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
  title: "หน่วยงานระดับกรม",
  description:
    "รายการหน่วยงานราชการสำหรับเตรียมสอบนายช่างโยธา — เลือกกรมเพื่อดูแนวทาง ซ้อมสอบ และคลิปติว",
  path: "/agencies",
});

export default function AgenciesPage() {
  return (
    <>
      <JsonLd
        data={buildGraph([
          organizationSchema(),
          websiteSchema(),
          collectionPageSchema({
            name: "หน่วยงานระดับกรมสำหรับสอบนายช่างโยธา",
            description:
              "รายการกรมและหน่วยงานที่เกี่ยวข้องกับการสอบนายช่างโยธา",
            path: "/agencies",
          }),
          breadcrumbSchema([
            { name: "หน้าแรก", path: "/" },
            { name: "หน่วยงาน", path: "/agencies" },
          ]),
        ])}
      />
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold text-slate-900">
          หน่วยงานระดับกรม
        </h1>
        <AgenciesPanel />
      </div>
    </>
  );
}
