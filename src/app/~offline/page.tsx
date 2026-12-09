import type { ReactNode } from "react";

import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata = buildPageMetadata({
  title: "ออฟไลน์",
  description: "หน้าแจ้งสถานะออฟไลน์ของศูนย์รวมข้อสอบนายช่างโยธา",
  path: "/~offline",
  noIndex: true,
});

export default function OfflinePage() {
  return (
    <Panel>
      <h1 className="text-xl font-semibold">ออฟไลน์</h1>
      <p className="mt-2 text-sm text-slate-600">
        หน้าที่เคยเปิดไว้ในขณะออนไลน์อาจยังใช้งานได้
        โปรดเชื่อมต่ออินเทอร์เน็ตเพื่อส่งชุดข้อสอบหรือสร้างข้อสอบใหม่
      </p>
    </Panel>
  );
}

function Panel({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6">
      {children}
    </div>
  );
}
