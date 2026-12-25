"use client";

export function PwaInstallGuideModal({
  open,
  isIos,
  onClose,
}: {
  open: boolean;
  isIos: boolean;
  onClose: () => void;
}) {
  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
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

        {isIos ? (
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
              <strong>บนคอมพิวเตอร์ (Chrome / Edge):</strong> คลิกไอคอนติดตั้ง (หน้าจอมีลูกศรลง)
              ที่ด้านขวาของแถบ URL หรือเปิดเมนู <strong>⋮</strong> แล้วเลือก{" "}
              <strong>&ldquo;ติดตั้งแอป&rdquo; (Install app)</strong>
            </p>
            <p className="rounded-xl bg-slate-50 p-3">
              <strong>บน Android (Chrome):</strong> แตะเมนู <strong>⋮</strong> มุมขวาบน แล้วเลือก{" "}
              <strong>&ldquo;ติดตั้งแอป&rdquo;</strong> หรือ{" "}
              <strong>&ldquo;เพิ่มลงในหน้าจอหลัก&rdquo;</strong>
            </p>
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white transition hover:bg-blue-800"
          >
            เข้าใจแล้ว
          </button>
        </div>
      </div>
    </div>
  );
}
