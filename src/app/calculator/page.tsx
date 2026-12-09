import { CalculatorScreen } from "@/components/calculator/CalculatorScreen";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildPageMetadata } from "@/lib/seo/metadata";
import {
  breadcrumbSchema,
  buildGraph,
  organizationSchema,
  webApplicationSchema,
  websiteSchema,
} from "@/lib/seo/schema";

export const metadata = buildPageMetadata({
  title: "เครื่องคิดเลขวิทยาศาสตร์",
  description:
    "เครื่องคิดเลขวิทยาศาสตร์ในแอปสำหรับซ้อมส่วนคำนวณข้อสอบนายช่างโยธา — ใช้งานฟรีบนมือถือและเดสก์ท็อป",
  path: "/calculator",
});

export default function CalculatorPage() {
  return (
    <>
      <JsonLd
        data={buildGraph([
          organizationSchema(),
          websiteSchema(),
          webApplicationSchema({
            name: "เครื่องคิดเลขวิทยาศาสตร์สำหรับสอบนายช่างโยธา",
            description:
              "เครื่องคิดเลขในเว็บแอป ช่วยซ้อมการคำนวณขณะเตรียมสอบนายช่างโยธา",
            path: "/calculator",
            applicationCategory: "UtilitiesApplication",
          }),
          breadcrumbSchema([
            { name: "หน้าแรก", path: "/" },
            { name: "เครื่องคิดเลข", path: "/calculator" },
          ]),
        ])}
      />
      <h1 className="sr-only">เครื่องคิดเลขวิทยาศาสตร์สำหรับสอบนายช่างโยธา</h1>
      <CalculatorScreen />
    </>
  );
}
