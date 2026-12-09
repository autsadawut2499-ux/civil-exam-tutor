"use client";

import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";

import { YouTubeEmbed } from "@/components/videos/YouTubeEmbed";

type VideoRow = {
  id: string;
  title: string;
  category: string | null;
  embedUrl: string;
};

type Props = {
  agencySlug: string;
  agencyTitle?: string;
};

export function AgencyVideosSection({ agencySlug, agencyTitle }: Props) {
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    setLoading(true);
    setError(null);
    void (async () => {
      const res = await fetch(
        `/api/agencies/${encodeURIComponent(agencySlug)}/videos`,
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "โหลดวิดีโอไม่สำเร็จ");
        setLoading(false);
        return;
      }
      setVideos(data.videos ?? []);
      setLoading(false);
    })();
  }, [agencySlug]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const v of videos) {
      if (v.category) {
        set.add(v.category);
      }
    }
    return Array.from(set).sort();
  }, [videos]);

  const filtered =
    filter === "all"
      ? videos
      : videos.filter((v) => v.category === filter);

  if (loading) {
    return <p className="text-sm text-slate-600">กำลังโหลดคลิปติวของกรม…</p>;
  }

  if (error) {
    return <p className="text-sm text-rose-700">{error}</p>;
  }

  if (videos.length === 0) {
    return (
      <VideoPanel>
        <p className="text-sm text-[var(--note-muted)]">
          {agencyTitle
            ? `ยังไม่มีวิดีโอสำหรับ${agencyTitle}`
            : "ยังไม่มีวิดีโอสำหรับกรมนี้"}{" "}
          — แอดมินสามารถเพิ่มจากเมนูเข้าสู่ระบบแอดมิน
        </p>
      </VideoPanel>
    );
  }

  return (
    <VideoPanel>
      {categories.length > 0 ? (
        <div className="mb-4 flex flex-wrap gap-2">
          <Chip active={filter === "all"} onClick={() => setFilter("all")}>
            ทั้งหมด
          </Chip>
          {categories.map((c) => (
            <Chip key={c} active={filter === c} onClick={() => setFilter(c)}>
              {c}
            </Chip>
          ))}
        </div>
      ) : null}
      <ul className="space-y-6">
        {filtered.map((v) => (
          <li key={v.id}>
            {v.category ? <p className="note-label mb-1">{v.category}</p> : null}
            <h3 className="text-base font-semibold text-slate-900">{v.title}</h3>
            <div className="mt-3">
              <YouTubeEmbed embedUrl={v.embedUrl} title={v.title} />
            </div>
          </li>
        ))}
      </ul>
    </VideoPanel>
  );
}

function VideoPanel({ children }: { children: ReactNode }) {
  return <div className="note-card p-4 md:p-5">{children}</div>;
}

function Chip({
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
      className={`rounded-full border px-3 py-1 text-xs font-semibold ${
        active
          ? "border-[var(--brand-blue)] bg-[var(--brand-blue-soft)] text-[var(--brand-blue)]"
          : "border-[var(--note-border)] bg-white text-slate-600"
      }`}
    >
      {children}
    </button>
  );
}