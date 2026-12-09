import { HistoryScreen } from "@/components/history/HistoryScreen";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata = buildPageMetadata({
  title: "ประวัติการสอบ",
  description: "ประวัติการทำข้อสอบและผลคะแนนของผู้ใช้ในศูนย์รวมข้อสอบนายช่างโยธา",
  path: "/history",
  noIndex: true,
});

export default function HistoryPage() {
  return <HistoryScreen />;
}
