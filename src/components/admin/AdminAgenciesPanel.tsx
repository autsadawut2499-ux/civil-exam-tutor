"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";

import type { CustomAgency } from "@/types/custom-agency";

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20";

async function resizeImageToDataUrl(file: File): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
    throw new Error("รองรับเฉพาะไฟล์รูป JPG, PNG หรือ WebP");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("ขนาดไฟล์รูปต้องไม่เกิน 5 MB");
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("ไม่สามารถอ่านไฟล์รูปภาพได้"));
      el.src = objectUrl;
    });
    const size = 256;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("เบราว์เซอร์ไม่รองรับการย่อรูปภาพ");
    }
    const minSide = Math.min(img.width, img.height);
    const sx = (img.width - minSide) / 2;
    const sy = (img.height - minSide) / 2;
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
    return canvas.toDataURL("image/webp", 0.86);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function AdminAgenciesPanel() {
  const router = useRouter();
  const [items, setItems] = useState<CustomAgency[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [examTopics, setExamTopics] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/custom-agencies", { cache: "no-store" })
      .then(async (res) => {
        const data = (await res.json()) as {
          items?: CustomAgency[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error || "ไม่สามารถโหลดการ์ดหน่วยงานได้");
        }
        return Array.isArray(data.items) ? data.items : [];
      })
      .then((loaded) => {
        if (active) {
          setItems(loaded);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : "ไม่สามารถโหลดการ์ดหน่วยงานได้",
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

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setImageDataUrl(null);
    setImageUrlInput("");
    setExamTopics("");
  }

  function startEdit(item: CustomAgency) {
    setEditingId(item.id);
    setTitle(item.title);
    setImageDataUrl(item.imageDataUrl);
    setImageUrlInput(
      item.imageDataUrl && item.imageDataUrl.startsWith("http")
        ? item.imageDataUrl
        : "",
    );
    setExamTopics(item.examTopics);
    setError(null);
    setSuccess(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    setError(null);
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setImageDataUrl(dataUrl);
      setImageUrlInput("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ไม่สามารถอัปโหลดรูปภาพได้",
      );
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!title.trim()) {
      setError("กรุณาระบุชื่อการ์ด / ชื่อหน่วยงาน");
      return;
    }
    if (!examTopics.trim()) {
      setError("กรุณาระบุแนวข้อสอบ / หัวข้อสอบอย่างน้อย 1 หัวข้อ");
      return;
    }

    const finalImage = imageUrlInput.trim() || imageDataUrl || null;
    setSaving(true);
    try {
      if (editingId) {
        const res = await fetch(`/api/custom-agencies/${editingId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            imageDataUrl: finalImage,
            examTopics: examTopics.trim(),
          }),
        });
        const data = (await res.json()) as {
          item?: CustomAgency;
          error?: string;
        };
        if (!res.ok || !data.item) {
          throw new Error(data.error || "ไม่สามารถแก้ไขการ์ดหน่วยงานได้");
        }
        setItems((prev) =>
          prev.map((row) => (row.id === data.item!.id ? data.item! : row)),
        );
        setSuccess("บันทึกการแก้ไขการ์ดหน่วยงานเรียบร้อยแล้ว");
      } else {
        const res = await fetch("/api/custom-agencies", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            imageDataUrl: finalImage,
            examTopics: examTopics.trim(),
          }),
        });
        const data = (await res.json()) as {
          item?: CustomAgency;
          error?: string;
        };
        if (!res.ok || !data.item) {
          throw new Error(data.error || "ไม่สามารถสร้างการ์ดหน่วยงานได้");
        }
        setItems((prev) => [data.item!, ...prev]);
        setSuccess("สร้างการ์ดหน่วยงานใหม่ลงฐานข้อมูล Neon เรียบร้อยแล้ว");
      }
      resetForm();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ไม่สามารถบันทึกการ์ดหน่วยงานได้",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(item: CustomAgency) {
    if (!window.confirm(`ต้องการลบการ์ดหน่วยงาน "${item.title}" ใช่หรือไม่?`)) {
      return;
    }
    setBusyId(item.id);
    setError(null);
    setSuccess(null);
    try {
      const res = await fetch(`/api/custom-agencies/${item.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "ไม่สามารถลบการ์ดหน่วยงานได้");
      }
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      if (editingId === item.id) {
        resetForm();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "ไม่สามารถลบการ์ดหน่วยงานได้",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleAdminLogout() {
    await fetch("/api/admin/logout", { method: "POST" }).catch(() => null);
    router.push("/admin/login?next=/admin/agencies");
    router.refresh();
  }

  const previewSrc = imageUrlInput.trim() || imageDataUrl;

  return (
    <div className="news-board-page space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/news"
            className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-bold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
          >
            จัดการข่าวสารและประกาศสอบ
          </Link>
          <Link
            href="/admin/agencies"
            className="rounded-full bg-blue-700 px-3.5 py-1.5 text-xs font-bold text-white"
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
            href="/"
            className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-50"
          >
            ดูหน้าแรก ↗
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

      <header>
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
          ห้องแอดมิน: สร้างและจัดการการ์ดหน่วยงานเอง
        </h1>
        <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
          เพิ่มรูปภาพ ชื่อหน่วยงาน และแนวข้อสอบ/หัวข้อสอบลง Neon — เชื่อมต่อกับหน้าแรก, หน้าทำข้อสอบ, AI ออกข้อสอบ และ dropdown ทั้งระบบอัตโนมัติ
        </p>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </div>
      ) : null}

      {success ? (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
        >
          {success}
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-slate-900">
            {editingId ? "แก้ไขการ์ดหน่วยงาน" : "+ สร้างการ์ดหน่วยงานใหม่"}
          </h2>
          {editingId ? (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-bold text-slate-500 hover:text-slate-800"
            >
              ยกเลิกการแก้ไข
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label
              htmlFor="custom-agency-title"
              className="block text-xs font-bold text-slate-700"
            >
              ชื่อการ์ด / ชื่อหน่วยงาน <span className="text-rose-600">*</span>
            </label>
            <input
              id="custom-agency-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น กรมสรรพสามิต หรือ กรมการพัฒนาชุมชน"
              className={INPUT_CLASS}
            />
          </div>

          <div className="space-y-2">
            <label
              htmlFor="custom-agency-image-file"
              className="block text-xs font-bold text-slate-700"
            >
              รูปภาพการ์ด (อัปโหลดไฟล์ JPG/PNG/WebP หรือวางลิงก์ URL)
            </label>
            <div className="flex items-center gap-3">
              {previewSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewSrc}
                  alt="ตัวอย่างรูปการ์ด"
                  className="h-12 w-12 shrink-0 rounded-full border border-slate-200 object-cover"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-dashed border-slate-300 bg-slate-50 text-[11px] font-bold text-slate-400">
                  รูปตรา
                </div>
              )}
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <label
                  htmlFor="custom-agency-image-file"
                  className="cursor-pointer rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
                >
                  อัปโหลดรูปภาพ
                </label>
                <input
                  id="custom-agency-image-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {previewSrc ? (
                  <button
                    type="button"
                    onClick={() => {
                      setImageDataUrl(null);
                      setImageUrlInput("");
                    }}
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                  >
                    ลบรูป
                  </button>
                ) : null}
              </div>
            </div>
            <input
              type="url"
              value={imageUrlInput}
              onChange={(e) => setImageUrlInput(e.target.value)}
              placeholder="หรือวาง URL รูปภาพ https://..."
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="custom-agency-topics"
            className="block text-xs font-bold text-slate-700"
          >
            แนวข้อสอบ / หัวข้อสอบ (พิมพ์ 1 หัวข้อต่อ 1 บรรทัด — ส่งให้ AI ออกข้อสอบอัตโนมัติ){" "}
            <span className="text-rose-600">*</span>
          </label>
          <textarea
            id="custom-agency-topics"
            rows={5}
            required
            value={examTopics}
            onChange={(e) => setExamTopics(e.target.value)}
            placeholder={
              "ความรู้เกี่ยวกับหน่วยงานและภารกิจหลัก\nการสำรวจและเขียนแบบวิศวกรรมโยธา\nการประมาณราคาก่อสร้างและถอดแบบ (BOQ)\nการควบคุมงานก่อสร้าง คอนกรีต และวัสดุวิศวกรรม\nพ.ร.บ. การจัดซื้อจัดจ้างและการบริหารพัสดุภาครัฐ พ.ศ. 2560"
            }
            className={INPUT_CLASS}
          />
        </div>

        <div className="flex justify-end gap-2">
          {editingId ? (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              ยกเลิก
            </button>
          ) : null}
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-blue-700 px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-blue-800 disabled:opacity-60 sm:text-sm"
          >
            {saving
              ? "กำลังบันทึก..."
              : editingId
                ? "บันทึกการแก้ไข"
                : "+ สร้างการ์ดหน่วยงาน"}
          </button>
        </div>
      </form>

      <section className="space-y-3">
        <h2 className="text-base font-extrabold text-slate-900">
          การ์ดหน่วยงานที่สร้างเองทั้งหมด ({items.length})
        </h2>

        {loading ? (
          <div className="ed-card p-8 text-center text-sm text-slate-500">
            กำลังโหลดรายการการ์ดหน่วยงาน...
          </div>
        ) : items.length === 0 ? (
          <div className="ed-card p-8 text-center text-sm text-slate-500">
            ยังไม่มีการ์ดหน่วยงานที่สร้างเอง กรอกฟอร์มด้านบนเพื่อสร้างการ์ดแรกได้เลยครับ
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const topicLines = item.examTopics
                .split(/\r?\n/)
                .map((s) => s.trim())
                .filter(Boolean);
              const isBusy = busyId === item.id;
              return (
                <article
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                >
                  <div>
                    <div className="flex items-start gap-3">
                      {item.imageDataUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.imageDataUrl}
                          alt={item.title}
                          className="h-12 w-12 shrink-0 rounded-full border border-slate-200 object-cover"
                        />
                      ) : (
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-extrabold text-blue-700">
                          {item.title.slice(0, 2)}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-extrabold text-slate-900">
                          {item.title}
                        </h3>
                        <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                          {topicLines.length} หัวข้อสอบ • slug: {item.slug}
                        </p>
                      </div>
                    </div>

                    <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-slate-600">
                      {topicLines.slice(0, 4).map((line, idx) => (
                        <li key={idx} className="line-clamp-1">
                          {line}
                        </li>
                      ))}
                      {topicLines.length > 4 ? (
                        <li className="list-none text-[11px] font-semibold text-blue-700">
                          + อีก {topicLines.length - 4} หัวข้อ
                        </li>
                      ) : null}
                    </ul>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <Link
                      href={`/exam?agency=${encodeURIComponent(item.slug)}`}
                      className="text-xs font-bold text-blue-700 hover:underline"
                    >
                      ทดสอบออกข้อสอบ ↗
                    </Link>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => startEdit(item)}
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
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
