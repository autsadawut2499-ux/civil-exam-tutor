import { ReviewPanel } from "@/components/ReviewPanel";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata = buildPageMetadata({
  title: "ทวนข้อผิด",
  description: "ทบทวนข้อที่ตอบผิดจากการสอบนายช่างโยธาเพื่อเสริมจุดอ่อน",
  path: "/review",
  noIndex: true,
});

export default function ReviewPage() {
  return (
    <div className="space-y-4">
      <ReviewPanel />
    </div>
  );
}
