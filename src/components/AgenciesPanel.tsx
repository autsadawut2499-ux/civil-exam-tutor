"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type AgencyRow = {
  id: string;
  slug: string;
  title: string;
  groupLabel: string | null;
  sortOrder: number;
  positionStatus: string;
  questionCount: number;
  setCount: number;
  vacantSlots: number;
};

export function AgenciesPanel() {
  const [agencies, setAgencies] = useState<AgencyRow[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const response = await fetch("/api/agencies");
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "โหลดหน่วยงานไม่สำเร็จ");
        return;
      }
      setAgencies(data.agencies ?? []);
    })();
  }, []);

  if (error) {
    return <p className="text-red-700">{error}</p>;
  }

  if (agencies.length === 0) {
    return (
      <p className="text-slate-600">
        ยังไม่ได้เตรียมโครงสร้างกรม — รัน{" "}
        <code className="rounded bg-slate-200 px-1">npm run db:seed-agencies</code>
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        เตรียมตำแหน่ง <strong>นายช่างโยธา</strong> และช่องกฎหมาย/ระเบียบต่อกรม
        (ยังว่าง — ป้อนทีหลัง) คลังข้อสอบวิชาชีพใช้ร่วมได้ผ่าน{" "}
        <code className="text-xs">agency_id = null</code>
      </p>
      <ul className="space-y-2">
        {agencies.map((agency) => (
          <li
            key={agency.id}
            className="rounded-xl border border-slate-200 bg-white p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                {agency.groupLabel ? (
                  <p className="text-xs text-sky-800">{agency.groupLabel}</p>
                ) : null}
                <h2 className="font-semibold text-slate-900">{agency.title}</h2>
                <p className="mt-1 text-xs text-slate-500">{agency.slug}</p>
              </div>
              <span className="rounded-full bg-amber-50 px-2 py-1 text-xs text-amber-900">
                ตำแหน่ง: {agency.positionStatus}
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-600">
              ข้อสอบเฉพาะกรม {agency.questionCount} · ชุด {agency.setCount} ·
              ช่องระเบียบว่าง {agency.vacantSlots}/3
            </p>
            <p className="mt-3 flex flex-wrap gap-2">
              <Link
                href={`/agencies/${agency.slug}`}
                className="note-btn-primary text-xs"
              >
                เมนูกรม
              </Link>
              <Link
                href={`/agencies/${agency.slug}?tab=videos`}
                className="note-btn-outline text-xs"
              >
                ไฟล์วิดีโอ
              </Link>
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}