"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { parseYouTubeInput } from "@/modules/videos/youtube";

type AdminVideo = {
  id: string;
  title: string;
  category: string | null;
  youtubeVideoId: string;
  embedUrl: string;
  sourceInput: string | null;
  sortOrder?: number;
  isPublished: boolean;
  createdAt: string;
  agencySlug: string;
  agencyTitle: string;
};

type AgencyOption = { slug: string; title: string };

type DraftRow = {
  key: string;
  title: string;
  category: string;
  youtubeInput: string;
};

function newDraftRow(): DraftRow {
  return {
    key:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: "",
    category: "",
    youtubeInput: "",
  };
}

export function AdminVideosPanel() {
  const [videos, setVideos] = useState<AdminVideo[]>([]);
  const [agencies, setAgencies] = useState<AgencyOption[]>([]);
  const [agencySlug, setAgencySlug] = useState("");
  const [filterAgency, setFilterAgency] = useState("all");
  const [drafts, setDrafts] = useState<DraftRow[]>(() => [newDraftRow()]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/admin/videos", { credentials: "include" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "โหลดไม่สำเร็จ");
      setLoading(false);
      return;
    }
    setVideos(data.videos ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
    void (async () => {
      const res = await fetch("/api/agencies");
      if (res.ok) {
        const data = await res.json();
        const list = (data.agencies ?? []).map(
          (a: { slug: string; title: string }) => ({
            slug: a.slug,
            title: a.title,
          }),
        );
        setAgencies(list);
        if (list[0]?.slug) {
          setAgencySlug((prev) => prev || list[0].slug);
        }
      }
    })();
  }, [load]);

  const visibleVideos = useMemo(() => {
    const list =
      filterAgency === "all"
        ? videos
        : videos.filter((v) => v.agencySlug === filterAgency);
    return [...list].sort((a, b) => {
      const agencyCmp = a.agencyTitle.localeCompare(b.agencyTitle, "th");
      if (agencyCmp !== 0) return agencyCmp;
      const orderA = a.sortOrder ?? 0;
      const orderB = b.sortOrder ?? 0;
      if (orderA !== orderB) return orderA - orderB;
      return a.title.localeCompare(b.title, "th");
    });
  }, [videos, filterAgency]);

  const videosByAgency = useMemo(() => {
    const map = new Map<
      string,
      { agencyTitle: string; agencySlug: string; items: AdminVideo[] }
    >();
    for (const v of visibleVideos) {
      const cur = map.get(v.agencySlug);
      if (cur) {
        cur.items.push(v);
      } else {
        map.set(v.agencySlug, {
          agencySlug: v.agencySlug,
          agencyTitle: v.agencyTitle,
          items: [v],
        });
      }
    }
    return [...map.values()];
  }, [visibleVideos]);

  function updateDraft(key: string, patch: Partial<DraftRow>) {
    setDrafts((prev) =>
      prev.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  function addDraftRow() {
    setDrafts((prev) => [...prev, newDraftRow()]);
  }

  function removeDraftRow(key: string) {
    setDrafts((prev) => {
      if (prev.length <= 1) {
        return [newDraftRow()];
      }
      return prev.filter((row) => row.key !== key);
    });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!agencySlug) {
      setError("เลือกหน่วยงานก่อนบันทึก");
      return;
    }

    const prepared = drafts
      .map((row, index) => ({
        index: index + 1,
        title: row.title.trim(),
        category: row.category.trim() || null,
        youtubeInput: row.youtubeInput.trim(),
      }))
      .filter((row) => row.title || row.youtubeInput || row.category);

    if (prepared.length === 0) {
      setError("กรอกอย่างน้อย 1 คลิป");
      return;
    }

    const invalid = prepared.find(
      (row) =>
        !row.title || !row.youtubeInput || !parseYouTubeInput(row.youtubeInput),
    );
    if (invalid) {
      setError(
        `แถว ${invalid.index}: กรอกชื่อคลิปและลิงก์ YouTube ให้ถูกต้อง`,
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/videos", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agencySlug,
          videos: prepared.map((row) => ({
            title: row.title,
            category: row.category,
            youtubeInput: row.youtubeInput,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "บันทึกไม่สำเร็จ");
        return;
      }

      const createdCount = Number(data.createdCount ?? data.videos?.length ?? 0);
      const partialErrors = Array.isArray(data.errors) ? data.errors : [];
      setDrafts([newDraftRow()]);
      setMessage(
        partialErrors.length > 0
          ? `บันทึกแล้ว ${createdCount} คลิป — บางแถวมีปัญหา: ${partialErrors.join(" · ")}`
          : `บันทึกแล้ว ${createdCount} คลิป — ระบบแปลงเป็น embed ให้อัตโนมัติ`,
      );
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    if (!confirm("ลบคลิปวิดีโอนี้?")) {
      return;
    }
    const res = await fetch(`/api/admin/videos/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "ลบไม่สำเร็จ");
      return;
    }
    await load();
  }

  async function togglePublish(id: string, isPublished: boolean) {
    const res = await fetch(`/api/admin/videos/${id}`, {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished }),
    });
    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "อัปเดตไม่สำเร็จ");
      return;
    }
    await load();
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST", credentials: "include" });
    window.location.href = "/admin/login";
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="note-label">จัดการเนื้อหา</p>
          <h1 className="text-2xl font-bold text-slate-900">คลิปวิดีโอ YouTube</h1>
          <p className="mt-1 text-sm text-slate-600">
            กรอกชื่อคลิป แล้ววางลิงก์ YouTube ธรรมดา — ระบบแปลงเป็น embed
            ให้อัตโนมัติ (ไม่แสดงตัวเล่นในหน้าแอดมิน)
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/media" className="note-btn-outline text-sm">
            เปิดหน้าคลิปวิดีโอ
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className="note-btn-outline text-sm"
          >
            ล็อกหน้าแอดมิน
          </button>
        </div>
      </header>

      <form
        onSubmit={(e) => void save(e)}
        className="note-card space-y-4 p-4 md:p-5"
      >
        <h2 className="font-semibold text-slate-900">เพิ่มคลิปวิดีโอ</h2>

        <label className="block text-sm">
          ชื่อหน่วยงาน
          <select
            required
            value={agencySlug}
            onChange={(e) => setAgencySlug(e.target.value)}
            className="mt-1 w-full rounded-md border border-[var(--note-border-strong)] px-3 py-2"
          >
            <option value="">— เลือกหน่วยงาน —</option>
            {agencies.map((a) => (
              <option key={a.slug} value={a.slug}>
                {a.title}
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-3">
          {drafts.map((row, index) => {
            const parsed = parseYouTubeInput(row.youtubeInput);
            return (
              <fieldset key={row.key} className="admin-video-draft">
                <legend className="admin-video-draft-legend">
                  คลิปที่ {index + 1}
                </legend>
                <div className="admin-video-draft-actions">
                  <button
                    type="button"
                    className="admin-video-draft-remove"
                    onClick={() => removeDraftRow(row.key)}
                    aria-label={`ลบแถวคลิปที่ ${index + 1}`}
                  >
                    ลบแถว
                  </button>
                </div>
                <label className="block text-sm">
                  ชื่อคลิปวิดีโอ
                  <input
                    value={row.title}
                    onChange={(e) =>
                      updateDraft(row.key, { title: e.target.value })
                    }
                    className="mt-1 w-full rounded-md border border-[var(--note-border-strong)] px-3 py-2"
                    placeholder="เช่น การออกแบบผิวทางชนบท"
                  />
                </label>
                <label className="mt-2 block text-sm">
                  รายละเอียด / หมวดหมู่ (ไม่บังคับ)
                  <input
                    value={row.category}
                    onChange={(e) =>
                      updateDraft(row.key, { category: e.target.value })
                    }
                    className="mt-1 w-full rounded-md border border-[var(--note-border-strong)] px-3 py-2"
                    placeholder="เช่น วิชาโยธา / กฎหมายกลาง"
                  />
                </label>
                <label className="mt-2 block text-sm">
                  ลิงก์ YouTube
                  <input
                    value={row.youtubeInput}
                    onChange={(e) =>
                      updateDraft(row.key, { youtubeInput: e.target.value })
                    }
                    className="mt-1 w-full rounded-md border border-[var(--note-border-strong)] px-3 py-2 text-sm"
                    placeholder="วางลิงก์ เช่น https://www.youtube.com/watch?v=… หรือ https://youtu.be/…"
                    inputMode="url"
                    autoComplete="off"
                  />
                </label>
                {parsed ? (
                  <p className="admin-video-embed-ok" role="status">
                    พร้อมฝังอัตโนมัติ · ID {parsed.videoId}
                  </p>
                ) : row.youtubeInput.trim() ? (
                  <p className="mt-2 text-sm text-amber-700">
                    ยังแปลงลิงก์ไม่ได้ — วางลิงก์ YouTube ธรรมดาอีกครั้ง
                  </p>
                ) : null}
              </fieldset>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="admin-video-add-btn tap-target"
            onClick={addDraftRow}
          >
            <span aria-hidden>+</span>
            เพิ่มคลิป
          </button>
          <button
            type="submit"
            className="note-btn-primary"
            disabled={saving}
          >
            {saving
              ? "กำลังบันทึก…"
              : `บันทึก ${drafts.length} แถวของหน่วยงานนี้`}
          </button>
        </div>

        {error ? <p className="text-sm text-rose-700">{error}</p> : null}
        {message ? <p className="text-sm text-emerald-700">{message}</p> : null}
      </form>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-slate-900">
            รายการคลิปวิดีโอ
            {!loading ? ` (${visibleVideos.length})` : ""}
          </h2>
          <label className="text-sm text-slate-600">
            กรองหน่วยงาน{" "}
            <select
              value={filterAgency}
              onChange={(e) => setFilterAgency(e.target.value)}
              className="ml-1 rounded-md border border-[var(--note-border-strong)] px-2 py-1"
            >
              <option value="all">ทั้งหมด</option>
              {agencies.map((a) => (
                <option key={a.slug} value={a.slug}>
                  {a.title}
                </option>
              ))}
            </select>
          </label>
        </div>
        {loading ? (
          <p className="text-sm text-slate-600">กำลังโหลด…</p>
        ) : videosByAgency.length === 0 ? (
          <p className="text-sm text-[var(--note-muted)]">ยังไม่มีรายการ</p>
        ) : (
          <div className="space-y-6">
            {videosByAgency.map((group) => (
              <div key={group.agencySlug} className="space-y-3">
                <h3 className="text-sm font-extrabold text-slate-800">
                  {group.agencyTitle}
                  <span className="ml-2 font-semibold text-slate-500">
                    {group.items.length} คลิป
                  </span>
                </h3>
                <ul className="space-y-3">
                  {group.items.map((v, index) => (
                    <li key={v.id} className="note-card p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="note-label">
                            คลิปที่ {index + 1}
                            {v.category ? ` · ${v.category}` : ""}
                            {!v.isPublished ? " · ซ่อนอยู่" : ""}
                          </p>
                          <p className="font-semibold text-slate-900">{v.title}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            Video ID:{" "}
                            <span className="font-mono">{v.youtubeVideoId}</span>
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void togglePublish(v.id, !v.isPublished)
                            }
                            className="note-btn-outline text-xs"
                          >
                            {v.isPublished ? "ซ่อนบนเว็บ" : "เผยแพร่"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void remove(v.id)}
                            className="rounded-md border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-800"
                          >
                            ลบ
                          </button>
                        </div>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Link
                          href="/media"
                          className="text-xs font-semibold text-[var(--brand-blue)] underline"
                        >
                          เปิดหน้าคลิปวิดีโอ
                        </Link>
                        <Link
                          href={`/agencies/${v.agencySlug}?tab=videos`}
                          className="text-xs font-semibold text-[var(--brand-blue)] underline"
                        >
                          ดูบนหน้ากรม
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
