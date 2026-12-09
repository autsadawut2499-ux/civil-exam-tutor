import { AdvisorScreen } from "@/components/advisor/AdvisorScreen";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildPageMetadata } from "@/lib/seo/metadata";
import {
  breadcrumbSchema,
  buildGraph,
  organizationSchema,
  serviceSchema,
  websiteSchema,
} from "@/lib/seo/schema";

export const metadata = buildPageMetadata({
  title: "AI ที่ปรึกษาสอบ",
  description:
    "ถาม AI ที่ปรึกษาเกี่ยวกับแนวข้อสอบนายช่างโยธา กฎหมาย การคำนวณ และจุดอ่อนที่ควรทบทวนก่อนสอบ",
  path: "/advisor",
});

export default function AdvisorPage() {
  return (
    <>
      <JsonLd
        data={buildGraph([
          organizationSchema(),
          websiteSchema(),
          serviceSchema({
            name: "AI ที่ปรึกษาเตรียมสอบนายช่างโยธา",
            description:
              "บริการให้คำปรึกษาด้วย AI สำหรับผู้เตรียมสอบนายช่างโยธา ทั้งแนวข้อสอบ กฎหมาย และคำนวณ",
            path: "/advisor",
            serviceType: "AI tutoring service",
          }),
          breadcrumbSchema([
            { name: "หน้าแรก", path: "/" },
            { name: "AI ที่ปรึกษา", path: "/advisor" },
          ]),
        ])}
      />
      <h1 className="sr-only">AI ที่ปรึกษาเตรียมสอบนายช่างโยธา</h1>
      <AdvisorScreen />
    </>
  );
}
