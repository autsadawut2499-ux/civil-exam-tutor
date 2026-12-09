import { MediaScreen } from "@/components/media/MediaScreen";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildPageMetadata } from "@/lib/seo/metadata";
import {
  breadcrumbSchema,
  buildGraph,
  collectionPageSchema,
  organizationSchema,
  serviceSchema,
  websiteSchema,
} from "@/lib/seo/schema";

export const metadata = buildPageMetadata({
  title: "คลิปวิดีโอติวสอบ",
  description:
    "รวมคลิปติวนายช่างโยธาแยกตามหน่วยงานราชการ — เลือกกรมแล้วดูวิดีโอเตรียมสอบได้ทันที",
  path: "/media",
});

export default function MediaPage() {
  return (
    <>
      <JsonLd
        data={buildGraph([
          organizationSchema(),
          websiteSchema(),
          collectionPageSchema({
            name: "คลิปวิดีโอติวสอบนายช่างโยธา",
            description:
              "คลังคลิปติวแยกตามหน่วยงานราชการสำหรับผู้เตรียมสอบนายช่างโยธา",
            path: "/media",
          }),
          serviceSchema({
            name: "คลิปติวสอบนายช่างโยธา",
            description:
              "บริการสื่อวิดีโอเตรียมสอบตามหน่วยงาน สำหรับทบทวนแนวข้อสอบและเนื้อหาสำคัญ",
            path: "/media",
            serviceType: "Educational video library",
          }),
          breadcrumbSchema([
            { name: "หน้าแรก", path: "/" },
            { name: "คลิปวิดีโอ", path: "/media" },
          ]),
        ])}
      />
      <MediaScreen />
    </>
  );
}
