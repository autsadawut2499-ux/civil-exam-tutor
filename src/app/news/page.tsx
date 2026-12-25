import { Suspense } from "react";

import { NewsBoardScreen } from "@/components/news/NewsBoardScreen";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata = buildPageMetadata({
  title: "กระดานข่าวสารและประกาศล่าสุด",
  description:
    "กระดานข่าวสาร ประกาศรับสมัคร กำหนดการสอบ และลิงก์เอกสารสำหรับผู้เตรียมสอบนายช่างโยธา",
  path: "/news",
});

export default function NewsPage() {
  return (
    <Suspense
      fallback={
        <div className="ed-card p-8 text-center text-sm text-slate-500">
          กำลังโหลดกระดานข่าวสาร...
        </div>
      }
    >
      <NewsBoardScreen />
    </Suspense>
  );
}
