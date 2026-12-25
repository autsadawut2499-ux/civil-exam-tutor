"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { NewsFormModal } from "@/components/news/NewsFormModal";
import {
  formatThaiBuddhistDate,
  sanitizeExternalUrl,
} from "@/lib/applications-utils";
import { resolveNewsStatus } from "@/lib/news-utils";
import {
  NEWS_STATUS_LABELS,
  type NewsPost,
  type NewsPostInput,
} from "@/types/news";

export function AdminNewsPanel() {
  const router = useRouter();
  const [items, setItems] = useState<NewsPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<NewsPost | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/news", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json()) as {
          items?: NewsPost[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || "ไม่สามารถโหลดรายการข่าวสารได้");
        }
        return Array.isArray(data.items) ? data.items : [];
      })
      .then((loaded) => {
        if (!active) {
          return;
        }
        setNow(new Date());
        setItems(loaded);
        setError(null);
      })
      .catch((err) => {
        if (!active) {
          return;
        }
        setNow(new Date());
        setError(
          err instanceof Error ? err.message : "ไม่สามารถโหลดรายการข่าวสารได้",
        );
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(payload: NewsPostInput) {
    if (editingItem) {
      const res = await fetch(`/api/news/${editingItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { item?: NewsPost; error?: string };
      if (!res.ok || !data.item) {
        throw new Error(data.error || "ไม่สามารถแก้ไขประกาศข่าวได้");
      }
      setItems((prev) =>
        prev.map((row) => (row.id === data.item!.id ? data.item! : row)),
      );
    } else {
      const res = await fetch("/api/news", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { item?: NewsPost; error?: string };
      if (!res.ok || !data.item) {
        throw new Error(data.error || "ไม่สามารถเพิ่มประกาศข่าวได้");
      }
      setItems((prev) => [data.item!, ...prev]);
    }
  }

  async function handleTogglePin(item: NewsPost) {
    setBusyId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/news/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPinned: !item.isPinned }),
      });
      const data = (await res.json()) as { item?: NewsPost; error?: string };
      if (!res.ok || !data.item) {
        throw new Error(data.error || "ไม่สามารถเปลี่ยนสถานะปักหมุดได้");
      }
      setItems((prev) =>
        prev
          .map((row) => (row.id === data.item!.id ? data.item! : row))
          .sort((a, b) => Number(b.isPinned) - Number(a.isPinned)),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ไม่สามารถเปลี่ยนสถานะปักหมุดได้",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: NewsPost) {
    if (
      !window.confirm(
        `ต้องการลบประกาศ "${item.agencyName || item.title}" ใช่หรือไม่?`,
      )
    ) {
      return;
    }
    setBusyId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/news/${item.id}`, { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "ไม่สามารถลบประกาศข่าวได้");
      }
      setItems((prev) => prev.filter((row) => row.id !== item.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "ไม่สามารถลบประกาศข่าวได้");
    } finally {
      setBusyId(null);
    }
  }

  async function handleAdminLogout() {
    await fetch("/api/admin/logout", { method: "POST" }).catch(() => null);
    router.push("/admin/login?next=/admin/news");
    router.refresh();
  }

  return (
    <div className="news-board-page space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/news"
            className="rounded-full bg-blue-700 px-3.5 py-1.5 text-xs font-bold text-white"
          >
            จัดการข่าวสารและประกาศสอบ
          </Link>
          <Link
            href="/admin/agencies"
            className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
          >
            จัดการการ์ดหน่วยงาน
          </Link>
          <Link
            href="/admin"
            className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
          >
            จัดการวิดีโอ
          </Link>
          <Link
            href="/news"
            className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-50"
          >
            ดูหน้ากระดานข่าวสาธารณะ ↗
          </Link>
        </div>

        <button
          type="button"
          onClick={handleAdminLogout}
          className="rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
        >
          ออกจากระบบแอดมิน
        </button>
      </div>

      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
            ห้องแอดมิน: จัดการกระดานข่าวสารและประกาศสอบ
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            เพิ่ม แก้ไข ลบ และปักหมุดประกาศข่าวลงฐานข้อมูล Neon (จำกัดสิทธิ์เฉพาะแอดมิน)
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingItem(null);
            setModalOpen(true);
          }}
          className="rounded-full bg-blue-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-blue-800 sm:text-sm"
        >
          + เพิ่มประกาศข่าว
        </button>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="ed-card p-8 text-center text-sm text-slate-500">
          กำลังโหลดรายการประกาศข่าว...
        </div>
      ) : items.length === 0 ? (
        <div className="ed-card space-y-3 p-10 text-center">
          <p className="text-base font-bold text-slate-800">
            ยังไม่มีประกาศข่าวในระบบ
          </p>
          <p className="text-xs text-slate-500">
            กดปุ่ม &ldquo;+ เพิ่มประกาศข่าว&rdquo; เพื่อสร้างประกาศแรกลง Neon
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                  <th className="px-4 py-3 whitespace-nowrap">ปักหมุด / สถานะ</th>
                  <th className="px-4 py-3 whitespace-nowrap">หน่วยงาน / ตำแหน่ง</th>
                  <th className="px-4 py-3 whitespace-nowrap">จำนวนที่รับ</th>
                  <th className="px-4 py-3 whitespace-nowrap">วันปิดรับ / วันสอบ</th>
                  <th className="px-4 py-3 whitespace-nowrap">ลิงก์ประกาศ</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => {
                  const resolved = resolveNewsStatus(item, now);
                  const safeUrl = sanitizeExternalUrl(item.driveUrl);
                  const isBusy = busyId === item.id;
                  return (
                    <tr key={item.id} className="align-middle hover:bg-slate-50/70">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                              resolved.effectiveStatus === "closed"
                                ? "border-rose-200 bg-rose-50 text-rose-700"
                                : resolved.effectiveStatus === "open"
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : "border-blue-200 bg-blue-50 text-blue-700"
                            }`}
                          >
                            {item.isPinned ? "ปักหมุด • " : ""}
                            {NEWS_STATUS_LABELS[resolved.effectiveStatus]}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleTogglePin(item)}
                            className="text-[11px] font-bold text-blue-700 hover:underline disabled:opacity-50"
                          >
                            {item.isPinned ? "ยกเลิกปักหมุด" : "ปักหมุดไว้บนสุด"}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-extrabold text-slate-900">
                          {item.agencyName || item.title}
                        </p>
                        {item.position ? (
                          <p className="text-xs text-slate-500">{item.position}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 font-bold whitespace-nowrap text-slate-800">
                        {item.openings || "—"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="text-xs font-bold text-slate-800">
                          {resolved.primaryDateText}
                        </p>
                        {resolved.countdownText ? (
                          <p className="text-[11px] font-semibold text-blue-700">
                            {resolved.countdownText}
                          </p>
                        ) : null}
                        {item.publishedDate ? (
                          <p className="text-[11px] text-slate-400">
                            ประกาศ: {formatThaiBuddhistDate(item.publishedDate)}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {safeUrl ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs font-bold text-blue-700 hover:underline"
                          >
                            {item.linkLabel || "ดูประกาศ"} ↗
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setEditingItem(item);
                              setModalOpen(true);
                            }}
                            className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
                          >
                            แก้ไข
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(item)}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                          >
                            ลบ
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <NewsFormModal
        key={editingItem?.id ?? (modalOpen ? "admin-new-news" : "admin-closed")}
        open={modalOpen}
        initialItem={editingItem}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        onSave={handleSave}
      />
    </div>
  );
}
