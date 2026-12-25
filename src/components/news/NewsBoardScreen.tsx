"use client";

import { useEffect, useMemo, useState } from "react";

import { NewsCard } from "@/components/news/NewsCard";
import { NewsFormModal } from "@/components/news/NewsFormModal";
import type { NewsCategory, NewsPost, NewsPostInput } from "@/types/news";

type FilterTab = "all" | NewsCategory;

const TABS: Array<{ key: FilterTab; label: string }> = [
  { key: "all", label: "ทั้งหมด" },
  { key: "pinned", label: "ปักหมุด" },
  { key: "exam_schedule", label: "กำหนดการสอบ" },
  { key: "announcement", label: "ข่าวสารประชาสัมพันธ์" },
];

export function NewsBoardScreen() {
  const [items, setItems] = useState<NewsPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [query, setQuery] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<NewsPost | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/news", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json()) as {
          items?: NewsPost[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || "ไม่สามารถโหลดกระดานข่าวสารได้");
        }
        return Array.isArray(data.items) ? data.items : [];
      })
      .then((loaded) => {
        if (active) {
          setItems(loaded);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "ไม่สามารถโหลดกระดานข่าวสารได้",
          );
        }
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

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (activeTab === "pinned" && !item.isPinned && item.category !== "pinned") {
        return false;
      }
      if (
        activeTab !== "all" &&
        activeTab !== "pinned" &&
        item.category !== activeTab
      ) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        item.title.toLowerCase().includes(q) ||
        (item.summary?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, activeTab, query]);

  async function handleSave(payload: NewsPostInput) {
    if (editingItem) {
      const res = await fetch(`/api/news/${editingItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { item?: NewsPost; error?: string };
      if (!res.ok || !data.item) {
        throw new Error(data.error || "ไม่สามารถแก้ไขข่าวสารได้");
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
        throw new Error(data.error || "ไม่สามารถเพิ่มข่าวสารได้");
      }
      setItems((prev) => [data.item!, ...prev]);
    }
  }

  async function handleDelete(item: NewsPost) {
    if (!window.confirm(`ต้องการลบข่าวสาร "${item.title}" ใช่หรือไม่?`)) {
      return;
    }
    setBusyId(item.id);
    setError(null);
    try {
      const res = await fetch(`/api/news/${item.id}`, { method: "DELETE" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "ไม่สามารถลบข่าวสารได้");
      }
      setItems((prev) => prev.filter((row) => row.id !== item.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "ไม่สามารถลบข่าวสารได้");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="news-board-page space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
            กระดานข่าวสารและประกาศล่าสุด
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            รวมประกาศรับสมัคร กำหนดการสอบ และลิงก์เอกสาร Google Drive (บันทึกบน Neon)
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingItem(null);
            setModalOpen(true);
          }}
          className="ed-btn-primary"
        >
          + เพิ่มข่าว / ประกาศ
        </button>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" className="flex flex-wrap gap-2">
          {TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.key)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                    : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-700"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="ค้นหาหัวข้อข่าวหรือประกาศ..."
          className="w-full rounded-full border border-slate-200 bg-white px-4 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none sm:w-64"
        />
      </div>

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
          กำลังโหลดกระดานข่าวสาร...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="ed-card space-y-3 p-10 text-center">
          <p className="text-base font-bold text-slate-800">
            ยังไม่มีข่าวสารหรือประกาศในหมวดนี้
          </p>
          <p className="text-xs text-slate-500">
            กดปุ่ม &ldquo;+ เพิ่มข่าว / ประกาศ&rdquo; เพื่อเพิ่มประกาศรับสมัครหรือกำหนดการสอบลงระบบ
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map((item) => (
            <NewsCard
              key={item.id}
              item={item}
              busy={busyId === item.id}
              onEdit={(target) => {
                setEditingItem(target);
                setModalOpen(true);
              }}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      <NewsFormModal
        key={editingItem?.id ?? (modalOpen ? "new-news" : "closed-news")}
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
