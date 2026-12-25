"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

import { ApplicationFormModal } from "@/components/applications/ApplicationFormModal";
import { AUTH_STATE_CHANGED_EVENT } from "@/lib/auth-client";
import {
  APPLICATION_STATUS_LABELS,
  EXAM_STATUS_LABELS,
  formatThaiBuddhistDate,
  getApplicationAlerts,
  getRegistrationStatus,
  matchesApplicationFilter,
  notifyApplicationsChanged,
  sanitizeExternalUrl,
} from "@/lib/applications-utils";
import type {
  ApplicationFilterTab,
  ApplicationStatus,
  ExamApplication,
  ExamApplicationInput,
  ExamResultStatus,
  RegistrationPhase,
} from "@/types/application";

const FILTER_TABS: Array<{ key: ApplicationFilterTab; label: string }> = [
  { key: "all", label: "ทั้งหมด" },
  { key: "open", label: "เปิดรับสมัคร" },
  { key: "applied", label: "สมัครแล้ว" },
  { key: "closed", label: "ปิดรับแล้ว" },
];

function registrationBadgeClass(phase: RegistrationPhase, daysRemaining: number | null) {
  if (phase === "closed") {
    return "bg-slate-100 text-slate-600 border-slate-200";
  }
  if (phase === "upcoming") {
    return "bg-sky-50 text-sky-700 border-sky-200";
  }
  if (phase === "open") {
    if (daysRemaining !== null && daysRemaining <= 3) {
      return "bg-amber-50 text-amber-800 border-amber-300";
    }
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  return "bg-slate-50 text-slate-500 border-slate-200";
}

function examStatusSelectClass(status: ExamResultStatus) {
  if (status === "passed") {
    return "border-emerald-300 bg-emerald-50 text-emerald-800";
  }
  if (status === "failed") {
    return "border-rose-300 bg-rose-50 text-rose-800";
  }
  return "border-slate-300 bg-white text-slate-700";
}

function appStatusSelectClass(status: ApplicationStatus) {
  if (status === "applied") {
    return "border-blue-300 bg-blue-50 text-blue-800";
  }
  return "border-slate-300 bg-white text-slate-700";
}

function ExternalLinkButton({
  href,
  label,
  tone = "default",
}: {
  href: string | null;
  label: string;
  tone?: "default" | "drive" | "map";
}) {
  const safeHref = sanitizeExternalUrl(href);
  if (!safeHref) {
    return null;
  }
  const toneClass =
    tone === "drive"
      ? "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
      : tone === "map"
        ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
        : "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100";

  return (
    <a
      href={safeHref}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${toneClass}`}
    >
      <span>{label}</span>
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden>
        <path
          d="M14 5h5v5M10 14L19 5M19 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </a>
  );
}

export function ApplicationsScreen() {
  const [items, setItems] = useState<ExamApplication[]>([]);
  const [authenticated, setAuthenticated] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ApplicationFilterTab>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ExamApplication | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [now, setNow] = useState<Date | null>(null);

  const loadItems = useCallback(async () => {
    try {
      const response = await fetch("/api/applications", { cache: "no-store" });
      const data = (await response.json()) as {
        items?: ExamApplication[];
        authenticated?: boolean;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error || "ไม่สามารถโหลดข้อมูลการสมัครสอบได้");
      }
      setAuthenticated(Boolean(data.authenticated));
      setError(null);
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "ไม่สามารถโหลดข้อมูลการสมัครสอบได้",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    function fetchAndApply() {
      fetch("/api/applications", { cache: "no-store" })
        .then(async (response) => {
          const data = (await response.json()) as {
            items?: ExamApplication[];
            authenticated?: boolean;
            error?: string;
          };
          if (!response.ok) {
            throw new Error(data.error || "ไม่สามารถโหลดข้อมูลการสมัครสอบได้");
          }
          return {
            items: Array.isArray(data.items) ? data.items : [],
            authenticated: Boolean(data.authenticated),
          };
        })
        .then((loaded) => {
          if (!active) {
            return;
          }
          setNow(new Date());
          setAuthenticated(loaded.authenticated);
          setError(null);
          setItems(loaded.items);
        })
        .catch((err) => {
          if (!active) {
            return;
          }
          setNow(new Date());
          setError(
            err instanceof Error
              ? err.message
              : "ไม่สามารถโหลดข้อมูลการสมัครสอบได้",
          );
        })
        .finally(() => {
          if (active) {
            setLoading(false);
          }
        });
    }
    fetchAndApply();
    window.addEventListener(AUTH_STATE_CHANGED_EVENT, fetchAndApply);
    return () => {
      active = false;
      window.removeEventListener(AUTH_STATE_CHANGED_EVENT, fetchAndApply);
    };
  }, []);

  const tabCounts = useMemo(() => {
    if (!now) {
      return { all: items.length, open: 0, applied: 0, closed: 0 };
    }
    return {
      all: items.length,
      open: items.filter((item) => matchesApplicationFilter(item, "open", now))
        .length,
      applied: items.filter((item) =>
        matchesApplicationFilter(item, "applied", now),
      ).length,
      closed: items.filter((item) =>
        matchesApplicationFilter(item, "closed", now),
      ).length,
    };
  }, [items, now]);

  const filteredItems = useMemo(() => {
    if (!now) {
      return items;
    }
    return items.filter((item) =>
      matchesApplicationFilter(item, activeTab, now),
    );
  }, [items, activeTab, now]);

  const alerts = useMemo(
    () => (now ? getApplicationAlerts(items, now) : []),
    [items, now],
  );

  function openCreateModal() {
    setEditingItem(null);
    setModalOpen(true);
  }

  function openEditModal(item: ExamApplication) {
    setEditingItem(item);
    setModalOpen(true);
  }

  async function handleSave(payload: ExamApplicationInput) {
    if (!authenticated) {
      const stamp = new Date().toISOString();
      if (editingItem) {
        const updated: ExamApplication = {
          ...editingItem,
          agencyName: payload.agencyName,
          position: payload.position,
          documentUrl: sanitizeExternalUrl(payload.documentUrl),
          announcementUrl: sanitizeExternalUrl(payload.announcementUrl),
          salary: payload.salary ?? null,
          openings: payload.openings ?? null,
          openDate: payload.openDate ?? null,
          closeDate: payload.closeDate ?? null,
          applicationStatus: payload.applicationStatus,
          announcementListDate: payload.announcementListDate ?? null,
          eligibleListUrl: sanitizeExternalUrl(payload.eligibleListUrl),
          writtenExamDate: payload.writtenExamDate ?? null,
          interviewDate: payload.interviewDate ?? null,
          examLocation: payload.examLocation ?? null,
          examStatus: payload.examStatus,
          examMapUrl: sanitizeExternalUrl(payload.examMapUrl),
          notes: payload.notes ?? null,
          updatedAt: stamp,
        };
        setItems((prev) =>
          prev.map((row) => (row.id === updated.id ? updated : row)),
        );
      } else {
        const guestItem: ExamApplication = {
          id: `guest-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          agencyName: payload.agencyName,
          position: payload.position,
          documentUrl: sanitizeExternalUrl(payload.documentUrl),
          announcementUrl: sanitizeExternalUrl(payload.announcementUrl),
          salary: payload.salary ?? null,
          openings: payload.openings ?? null,
          openDate: payload.openDate ?? null,
          closeDate: payload.closeDate ?? null,
          applicationStatus: payload.applicationStatus,
          announcementListDate: payload.announcementListDate ?? null,
          eligibleListUrl: sanitizeExternalUrl(payload.eligibleListUrl),
          writtenExamDate: payload.writtenExamDate ?? null,
          interviewDate: payload.interviewDate ?? null,
          examLocation: payload.examLocation ?? null,
          examStatus: payload.examStatus,
          examMapUrl: sanitizeExternalUrl(payload.examMapUrl),
          notes: payload.notes ?? null,
          createdAt: stamp,
          updatedAt: stamp,
        };
        setItems((prev) => [guestItem, ...prev]);
      }
      return;
    }

    if (editingItem) {
      const response = await fetch(`/api/applications/${editingItem.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        item?: ExamApplication;
        error?: string;
      };
      if (!response.ok || !data.item) {
        throw new Error(data.error || "ไม่สามารถบันทึกการแก้ไขได้");
      }
      setItems((prev) =>
        prev.map((row) => (row.id === data.item!.id ? data.item! : row)),
      );
    } else {
      const response = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        item?: ExamApplication;
        error?: string;
      };
      if (!response.ok || !data.item) {
        throw new Error(data.error || "ไม่สามารถเพิ่มรายการได้");
      }
      setItems((prev) => [data.item!, ...prev]);
    }
    notifyApplicationsChanged();
  }

  async function handleInlineStatusChange(
    id: string,
    patch: Partial<Pick<ExamApplicationInput, "applicationStatus" | "examStatus">>,
  ) {
    if (!authenticated) {
      setItems((prev) =>
        prev.map((row) => (row.id === id ? { ...row, ...patch } : row)),
      );
      return;
    }

    const previous = items;
    setBusyId(id);
    setError(null);
    setItems((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
    try {
      const response = await fetch(`/api/applications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await response.json()) as {
        item?: ExamApplication;
        error?: string;
      };
      if (!response.ok || !data.item) {
        throw new Error(data.error || "อัปเดตสถานะไม่สำเร็จ");
      }
      setItems((prev) =>
        prev.map((row) => (row.id === id ? data.item! : row)),
      );
      notifyApplicationsChanged();
    } catch (err) {
      setItems(previous);
      setError(
        err instanceof Error ? err.message : "อัปเดตสถานะไม่สำเร็จ",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: ExamApplication) {
    const confirmed = window.confirm(
      `ต้องการลบรายการ "${item.agencyName} — ${item.position}" ใช่หรือไม่?`,
    );
    if (!confirmed) {
      return;
    }
    if (!authenticated) {
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      return;
    }
    setBusyId(item.id);
    setError(null);
    try {
      const response = await fetch(`/api/applications/${item.id}`, {
        method: "DELETE",
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(data.error || "ลบรายการไม่สำเร็จ");
      }
      setItems((prev) => prev.filter((row) => row.id !== item.id));
      notifyApplicationsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "ลบรายการไม่สำเร็จ");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="applications-page space-y-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            สถานะการสมัครสอบ
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            ติดตามกำหนดการเปิด-ปิดรับสมัคร วันสอบ สถานที่สอบ และลิงก์เอกสารสำคัญในที่เดียว
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="ed-btn-primary self-start sm:self-auto"
        >
          + เพิ่มรายการ
        </button>
      </header>

      {!loading && !authenticated ? (
        <section
          aria-label="สถานะโหมดแขก"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700 sm:text-sm"
        >
          <span>
            <strong className="font-bold text-slate-900">โหมดแขก:</strong>{" "}
            ทดลองใช้งานได้ปกติโดยไม่บันทึกลงระบบ และแยกข้อมูลจากบัญชีที่ล็อกอิน
          </span>
          <Link
            href="/profile?mode=login"
            className="rounded-full bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-blue-700"
          >
            ล็อกอิน / สร้างโปรไฟล์
          </Link>
        </section>
      ) : null}

      {alerts.length > 0 ? (
        <section
          aria-label="การแจ้งเตือนกำหนดการใกล้ถึง"
          className="rounded-xl border border-amber-300 bg-amber-50/90 p-4 shadow-xs"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-600 px-1.5 text-xs font-bold text-white">
              {alerts.length}
            </span>
            <span>แจ้งเตือนกำหนดการใกล้ถึง</span>
          </div>
          <ul className="mt-2 space-y-1.5 text-xs text-amber-900 sm:text-sm">
            {alerts.map((alert) => (
              <li key={alert.id} className="flex flex-wrap items-baseline gap-x-2">
                <span className="font-bold">
                  {alert.agencyName} ({alert.position}):
                </span>
                <span>{alert.message}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div
        role="tablist"
        aria-label="ตัวกรองสถานะการสมัครสอบ"
        className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xs"
      >
        {FILTER_TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.key)}
              className={`ed-tab cursor-pointer ${active ? "ed-tab-active" : ""}`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                  active
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {tabCounts[tab.key]}
              </span>
            </button>
          );
        })}
      </div>

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={loadItems}
            className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            ลองโหลดใหม่
          </button>
        </div>
      ) : null}

      {loading ? (
        <div className="ed-card p-8 text-center text-sm text-slate-500">
          กำลังโหลดรายการสมัครสอบ...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="ed-card p-8 text-center">
          <p className="text-base font-bold text-slate-800">
            {items.length === 0
              ? "ยังไม่มีรายการสมัครสอบ"
              : "ไม่พบรายการในหมวดตัวกรองนี้"}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {items.length === 0
              ? "กดปุ่ม “+ เพิ่มรายการ” เพื่อเริ่มบันทึกหน่วยงานที่สนใจสมัครสอบ"
              : "ลองเปลี่ยนแท็บตัวกรอง หรือเพิ่มรายการใหม่"}
          </p>
          {items.length === 0 ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="ed-btn-primary mt-4"
            >
              + เพิ่มรายการแรก
            </button>
          ) : null}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                    <th className="px-4 py-3">หน่วยงาน / ตำแหน่ง</th>
                    <th className="px-3 py-3">รับสมัคร & นับถอยหลัง</th>
                    <th className="px-3 py-3">สถานะปัจจุบัน</th>
                    <th className="px-3 py-3">กำหนดการสอบ & สถานที่</th>
                    <th className="px-3 py-3">สถานะการสอบ</th>
                    <th className="px-3 py-3">ลิงก์ & เอกสาร</th>
                    <th className="px-3 py-3 text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredItems.map((item) => {
                    const reg = getRegistrationStatus(
                      item.openDate,
                      item.closeDate,
                      now ?? undefined,
                    );
                    const isBusy = busyId === item.id;
                    return (
                      <tr
                        key={item.id}
                        className="align-top transition hover:bg-slate-50/70"
                      >
                        <td className="max-w-[230px] px-4 py-3.5">
                          <div className="font-bold text-slate-900">
                            {item.agencyName}
                          </div>
                          <div className="mt-0.5 text-xs font-medium text-slate-700">
                            {item.position}
                          </div>
                          <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500">
                            {item.salary ? (
                              <span>เงินเดือน: {item.salary}</span>
                            ) : null}
                            {item.openings ? (
                              <span>รับ: {item.openings}</span>
                            ) : null}
                          </div>
                          {item.notes ? (
                            <p className="mt-1.5 line-clamp-2 text-xs text-slate-500">
                              หมายเหตุ: {item.notes}
                            </p>
                          ) : null}
                        </td>

                        <td className="whitespace-nowrap px-3 py-3.5">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${registrationBadgeClass(
                              reg.phase,
                              reg.daysRemaining,
                            )}`}
                          >
                            {reg.label}
                          </span>
                          <div className="mt-1.5 space-y-0.5 text-xs text-slate-600">
                            <div>
                              เปิด:{" "}
                              <span className="font-medium text-slate-800">
                                {formatThaiBuddhistDate(item.openDate)}
                              </span>
                            </div>
                            <div>
                              ปิด:{" "}
                              <span className="font-medium text-slate-800">
                                {formatThaiBuddhistDate(item.closeDate)}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-3 py-3.5">
                          <select
                            aria-label={`สถานะปัจจุบันของ ${item.agencyName}`}
                            disabled={isBusy}
                            value={item.applicationStatus}
                            onChange={(e) =>
                              handleInlineStatusChange(item.id, {
                                applicationStatus: e.target
                                  .value as ApplicationStatus,
                              })
                            }
                            className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600/20 ${appStatusSelectClass(
                              item.applicationStatus,
                            )}`}
                          >
                            {(
                              Object.keys(
                                APPLICATION_STATUS_LABELS,
                              ) as ApplicationStatus[]
                            ).map((key) => (
                              <option key={key} value={key}>
                                {APPLICATION_STATUS_LABELS[key]}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="max-w-[220px] px-3 py-3.5 text-xs text-slate-600">
                          <div className="space-y-1">
                            <div>
                              ประกาศรายชื่อ:{" "}
                              <span className="font-medium text-slate-800">
                                {formatThaiBuddhistDate(
                                  item.announcementListDate,
                                )}
                              </span>
                            </div>
                            <div>
                              สอบข้อเขียน:{" "}
                              <span className="font-medium text-slate-800">
                                {formatThaiBuddhistDate(item.writtenExamDate)}
                              </span>
                            </div>
                            <div>
                              สอบสัมภาษณ์:{" "}
                              <span className="font-medium text-slate-800">
                                {formatThaiBuddhistDate(item.interviewDate)}
                              </span>
                            </div>
                            {item.examLocation ? (
                              <div className="pt-0.5 text-slate-700">
                                สถานที่: {item.examLocation}
                              </div>
                            ) : null}
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-3 py-3.5">
                          <select
                            aria-label={`สถานะการสอบของ ${item.agencyName}`}
                            disabled={isBusy}
                            value={item.examStatus}
                            onChange={(e) =>
                              handleInlineStatusChange(item.id, {
                                examStatus: e.target.value as ExamResultStatus,
                              })
                            }
                            className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-600/20 ${examStatusSelectClass(
                              item.examStatus,
                            )}`}
                          >
                            {(
                              Object.keys(
                                EXAM_STATUS_LABELS,
                              ) as ExamResultStatus[]
                            ).map((key) => (
                              <option key={key} value={key}>
                                {EXAM_STATUS_LABELS[key]}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="max-w-[210px] px-3 py-3.5">
                          <div className="flex flex-wrap gap-1.5">
                            <ExternalLinkButton
                              href={item.documentUrl}
                              label="เปิดคลังเอกสาร"
                            />
                            <ExternalLinkButton
                              href={item.announcementUrl}
                              label="เปิดประกาศ"
                            />
                            <ExternalLinkButton
                              href={item.eligibleListUrl}
                              label="รายชื่อผู้มีสิทธิ์สอบ"
                              tone="drive"
                            />
                            <ExternalLinkButton
                              href={item.examMapUrl}
                              label="เปิดแผนที่นำทาง"
                              tone="map"
                            />
                            {!sanitizeExternalUrl(item.documentUrl) &&
                            !sanitizeExternalUrl(item.announcementUrl) &&
                            !sanitizeExternalUrl(item.eligibleListUrl) &&
                            !sanitizeExternalUrl(item.examMapUrl) ? (
                              <span className="text-xs text-slate-400">-</span>
                            ) : null}
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-3 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => openEditModal(item)}
                              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                            >
                              แก้ไข
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDelete(item)}
                              className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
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

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filteredItems.map((item) => {
              const reg = getRegistrationStatus(
                item.openDate,
                item.closeDate,
                now ?? undefined,
              );
              const isBusy = busyId === item.id;
              return (
                <article key={item.id} className="ed-card space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-base font-extrabold text-slate-900">
                        {item.agencyName}
                      </h2>
                      <p className="text-sm font-medium text-slate-700">
                        {item.position}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${registrationBadgeClass(
                        reg.phase,
                        reg.daysRemaining,
                      )}`}
                    >
                      {reg.label}
                    </span>
                  </div>

                  {item.salary || item.openings ? (
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                      {item.salary ? <span>เงินเดือน: {item.salary}</span> : null}
                      {item.openings ? (
                        <span>จำนวนที่รับ: {item.openings}</span>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-2.5 text-xs">
                    <div>
                      <span className="text-slate-500">เปิดรับสมัคร</span>
                      <div className="font-semibold text-slate-800">
                        {formatThaiBuddhistDate(item.openDate)}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-500">ปิดรับสมัคร</span>
                      <div className="font-semibold text-slate-800">
                        {formatThaiBuddhistDate(item.closeDate)}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-500">ประกาศรายชื่อ</span>
                      <div className="font-semibold text-slate-800">
                        {formatThaiBuddhistDate(item.announcementListDate)}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-500">สอบข้อเขียน</span>
                      <div className="font-semibold text-slate-800">
                        {formatThaiBuddhistDate(item.writtenExamDate)}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-500">สอบสัมภาษณ์</span>
                      <div className="font-semibold text-slate-800">
                        {formatThaiBuddhistDate(item.interviewDate)}
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-500">สถานที่สอบ</span>
                      <div className="font-semibold text-slate-800">
                        {item.examLocation || "-"}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                        สถานะปัจจุบัน
                      </label>
                      <select
                        disabled={isBusy}
                        value={item.applicationStatus}
                        onChange={(e) =>
                          handleInlineStatusChange(item.id, {
                            applicationStatus: e.target
                              .value as ApplicationStatus,
                          })
                        }
                        className={`w-full rounded-lg border px-2.5 py-2 text-xs font-semibold ${appStatusSelectClass(
                          item.applicationStatus,
                        )}`}
                      >
                        {(
                          Object.keys(
                            APPLICATION_STATUS_LABELS,
                          ) as ApplicationStatus[]
                        ).map((key) => (
                          <option key={key} value={key}>
                            {APPLICATION_STATUS_LABELS[key]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-500">
                        สถานะการสอบ
                      </label>
                      <select
                        disabled={isBusy}
                        value={item.examStatus}
                        onChange={(e) =>
                          handleInlineStatusChange(item.id, {
                            examStatus: e.target.value as ExamResultStatus,
                          })
                        }
                        className={`w-full rounded-lg border px-2.5 py-2 text-xs font-semibold ${examStatusSelectClass(
                          item.examStatus,
                        )}`}
                      >
                        {(
                          Object.keys(EXAM_STATUS_LABELS) as ExamResultStatus[]
                        ).map((key) => (
                          <option key={key} value={key}>
                            {EXAM_STATUS_LABELS[key]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {sanitizeExternalUrl(item.documentUrl) ||
                  sanitizeExternalUrl(item.announcementUrl) ||
                  sanitizeExternalUrl(item.eligibleListUrl) ||
                  sanitizeExternalUrl(item.examMapUrl) ? (
                    <div className="flex flex-wrap gap-1.5">
                      <ExternalLinkButton
                        href={item.documentUrl}
                        label="เปิดคลังเอกสาร"
                      />
                      <ExternalLinkButton
                        href={item.announcementUrl}
                        label="เปิดประกาศ"
                      />
                      <ExternalLinkButton
                        href={item.eligibleListUrl}
                        label="รายชื่อผู้มีสิทธิ์สอบ"
                        tone="drive"
                      />
                      <ExternalLinkButton
                        href={item.examMapUrl}
                        label="เปิดแผนที่นำทาง"
                        tone="map"
                      />
                    </div>
                  ) : null}

                  {item.notes ? (
                    <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                      <span className="font-semibold text-slate-700">
                        หมายเหตุ:
                      </span>{" "}
                      {item.notes}
                    </p>
                  ) : null}

                  <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-2.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openEditModal(item)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      แก้ไข
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(item)}
                      className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700"
                    >
                      ลบ
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {modalOpen ? (
        <ApplicationFormModal
          key={editingItem?.id ?? "new"}
          editing={editingItem}
          onClose={() => setModalOpen(false)}
          onSubmit={handleSave}
        />
      ) : null}
    </div>
  );
}
