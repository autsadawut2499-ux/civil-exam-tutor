"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { AgencyVideosSection } from "@/components/videos/AgencyVideosSection";

type Tab = "overview" | "videos" | "practice";

type AgencyMeta = {
  slug: string;
  title: string;
  groupLabel: string | null;
  questionCount: number;
  setCount: number;
};

export function AgencyHub({ slug }: { slug: string }) {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as Tab) ?? "overview";
  const [tab, setTab] = useState<Tab>(initialTab);
  const [agency, setAgency] = useState<AgencyMeta | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = searchParams.get("tab");
    if (t === "videos" || t === "practice" || t === "overview") {
      setTab(t);
    }
  }, [searchParams]);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/agencies");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "โหลดกรมไม่สำเร็จ");
        return;
      }
      const row = (data.agencies ?? []).find(
        (a: { slug: string }) => a.slug === slug,
      );
      if (!row) {
        setError("ไม่พบกรมนี้");
        return;
      }
      setAgency({
        slug: row.slug,
        title: row.title,
        groupLabel: row.groupLabel,
        questionCount: row.questionCount,
        setCount: row.setCount,
      });
    })();
  }, [slug]);

  if (error) {
    return <p className="text-rose-700">{error}</p>;
  }

  if (!agency) {
    return <p className="text-slate-600">กำลังโหลดเมนูกรม…</p>;
  }

  return (
    <div className="space-y-4">
      <header className="note-card p-4 md:p-5">
        <Link
          href="/agencies"
          className="text-xs font-medium text-[var(--brand-blue)]"
        >
          ← รายการกรม
        </Link>
        {agency.groupLabel ? (
          <p className="note-label mt-2">{agency.groupLabel}</p>
        ) : null}
        <h1 className="text-2xl font-bold text-slate-900">{agency.title}</h1>
        <p className="mt-1 text-sm text-[var(--note-muted)]">
          ข้อสอบเฉพาะกรม {agency.questionCount} · ชุด {agency.setCount}
        </p>
      </header>

      <nav
        className="note-card flex flex-wrap gap-1 p-2"
        aria-label="เมนูกรม"
      >
        <TabButton
          active={tab === "overview"}
          onClick={() => setTab("overview")}
        >
          ภาพรวม
        </TabButton>
        <TabButton active={tab === "videos"} onClick={() => setTab("videos")}>
          ไฟล์วิดีโอ
        </TabButton>
        <TabButton
          active={tab === "practice"}
          onClick={() => setTab("practice")}
        >
          ซ้อมสอบ
        </TabButton>
      </nav>

      {tab === "overview" ? (
        <section className="note-card space-y-3 p-4 md:p-5 text-sm text-slate-700">
          <p>
            ศูนย์กลางติวสำหรับ <strong>{agency.title}</strong> — เลือก{" "}
            <strong>ไฟล์วิดีโอ</strong> เพื่อดูคลิปติวของกรมนี้เท่านั้น หรือ{" "}
            <strong>ซ้อมสอบ</strong> เพื่อสร้างชุดข้อสอบตามแนวทางกรม
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => setTab("videos")}
              className="note-btn-outline"
            >
              เปิดไฟล์วิดีโอ
            </button>
            <Link
              href={`/generate?agency=${encodeURIComponent(slug)}`}
              className="note-btn-primary text-center"
            >
              สร้างชุดซ้อมสอบ
            </Link>
          </div>
        </section>
      ) : null}

      {tab === "videos" ? (
        <section>
          <h2 className="note-label mb-2 px-1">วิดีโอ — {agency.title}</h2>
          <AgencyVideosSection
            agencySlug={slug}
            agencyTitle={agency.title}
          />
        </section>
      ) : null}

      {tab === "practice" ? (
        <section className="note-card p-4 md:p-5">
          <h2 className="font-semibold text-slate-900">ซ้อมสอบตามกรม</h2>
          <p className="mt-2 text-sm text-[var(--note-muted)]">
            สร้างชุดข้อสอบด้วย AI ตาม Syllabus ของ {agency.title}
          </p>
          <Link
            href={`/generate?agency=${encodeURIComponent(slug)}`}
            className="note-btn-primary mt-4 inline-flex"
          >
            ไปหน้าสร้างชุดข้อสอบ
          </Link>
        </section>
      ) : null}
    </div>
  );
}

function TabButton({
  children,
  active,
  onClick,
}: {
  children: ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`note-tab ${active ? "note-tab-active" : ""}`}
    >
      {children}
    </button>
  );
}