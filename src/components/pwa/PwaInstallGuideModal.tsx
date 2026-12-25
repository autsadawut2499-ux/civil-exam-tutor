"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";

export function PwaInstallGuideModal({
  open,
  isIos,
  isInAppBrowser = false,
  onClose,
}: {
  open: boolean;
  isIos: boolean;
  isInAppBrowser?: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-guide-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-blue-700">ติดตั้งแอป (PWA)</p>
            <h2
              id="pwa-install-guide-title"
              className="mt-0.5 text-lg font-extrabold text-slate-900"
            >
              วิธีติดตั้งแอปลงเครื่อง
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            ✕
          </button>
        </div>

        {isInAppBrowser ? (
          <div className="mt-4 space-y-2.5 text-sm text-slate-700">
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
              ตอนนี้คุณเปิดเว็บผ่านเบราว์เซอร์ภายในแอป (เช่น LINE / Facebook)
              ซึ่งไม่รองรับการติดตั้ง PWA โดยตรง
            </p>
            <p className="rounded-xl bg-slate-50 p-3">
              กรุณากดปุ่มเมนู (<strong>⋮</strong> หรือ <strong>⋯</strong>) แล้วเลือก{" "}
              <strong>&ldquo;เปิดในเบราว์เซอร์&rdquo;</strong> (Chrome สำหรับ Android หรือ Safari สำหรับ iOS) จากนั้นกดปุ่มติดตั้งแอปอีกครั้ง
            </p>
          </div>
        ) : isIos ? (
          <ol className="mt-4 space-y-2.5 text-sm text-slate-700">
            <li className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-700 text-xs font-bold text-white">
                1
              </span>
              <span>
                เปิดเว็บนี้ด้วย <strong>Safari</strong> แล้วแตะปุ่ม{" "}
                <strong>แชร์ (Share)</strong> ไอคอนสี่เหลี่ยมมีลูกศรชี้ขึ้นที่แถบด้านล่าง
              </span>
            </li>
            <li className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-700 text-xs font-bold text-white">
                2
              </span>
              <span>
                เลื่อนลงแล้วเลือก{" "}
                <strong>&ldquo;เพิ่มไปยังหน้าจอโฮม&rdquo; (Add to Home Screen)</strong>
              </span>
            </li>
            <li className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-700 text-xs font-bold text-white">
                3
              </span>
              <span>
                แตะ <strong>&ldquo;เพิ่ม&rdquo; (Add)</strong> มุมขวาบนเพื่อติดตั้งแอปลงหน้าจอโฮม
              </span>
            </li>
          </ol>
        ) : (
          <div className="mt-4 space-y-2.5 text-sm text-slate-700">
            <p className="rounded-xl bg-slate-50 p-3">
              <strong>บนมือถือ Android (Chrome):</strong> แตะเมนู <strong>⋮</strong> มุมขวาบน
              แล้วเลือก <strong>&ldquo;ติดตั้งแอป&rdquo;</strong> หรือ{" "}
              <strong>&ldquo;เพิ่มลงในหน้าจอหลัก&rdquo;</strong>
            </p>
            <p className="rounded-xl bg-slate-50 p-3">
              <strong>บนคอมพิวเตอร์ (Chrome / Edge):</strong> คลิกไอคอนติดตั้งที่ด้านขวาของแถบ URL
              หรือเปิดเมนู <strong>⋮</strong> → <strong>&ldquo;ติดตั้งแอป&rdquo;</strong>
            </p>
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          {!isIos && !isInAppBrowser ? (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
            >
              รีเฟรชเพื่อลองใหม่
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-800"
          >
            เข้าใจแล้ว
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
