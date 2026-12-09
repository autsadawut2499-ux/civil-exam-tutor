"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

const PIN_LENGTH = 6;

export function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/admin";
  const [digits, setDigits] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const submittingRef = useRef(false);
  const digitsRef = useRef(digits);
  digitsRef.current = digits;

  const clearPin = useCallback(() => {
    setDigits([]);
    submittingRef.current = false;
  }, []);

  const verifyPin = useCallback(
    async (pin: string) => {
      if (submittingRef.current) {
        return;
      }
      submittingRef.current = true;
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/admin/login", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: pin }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(
            typeof data.error === "string"
              ? data.error
              : "รหัส PIN ไม่ถูกต้อง",
          );
          clearPin();
          setLoading(false);
          return;
        }
        router.replace(next.startsWith("/admin") ? next : "/admin");
        router.refresh();
      } catch {
        setError("เชื่อมต่อไม่สำเร็จ กรุณาลองใหม่");
        clearPin();
        setLoading(false);
      }
    },
    [clearPin, next, router],
  );

  const pushDigit = useCallback(
    (digit: string) => {
      if (loading || submittingRef.current) {
        return;
      }
      setError(null);
      setDigits((prev) => {
        if (prev.length >= PIN_LENGTH) {
          return prev;
        }
        const nextDigits = [...prev, digit];
        if (nextDigits.length === PIN_LENGTH) {
          void verifyPin(nextDigits.join(""));
        }
        return nextDigits;
      });
    },
    [loading, verifyPin],
  );

  const backspace = useCallback(() => {
    if (loading || submittingRef.current) {
      return;
    }
    setError(null);
    setDigits((prev) => prev.slice(0, -1));
  }, [loading]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        pushDigit(event.key);
        return;
      }
      if (event.key === "Backspace") {
        event.preventDefault();
        backspace();
        return;
      }
      if (event.key === "Escape" || event.key === "Delete") {
        event.preventDefault();
        clearPin();
        setError(null);
        return;
      }
      if (event.key === "Enter" && digitsRef.current.length === PIN_LENGTH) {
        event.preventDefault();
        void verifyPin(digitsRef.current.join(""));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [backspace, clearPin, pushDigit, verifyPin]);

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "clear", "0", "del"] as const;

  return (
    <div className="admin-pin-shell note-card">
      <p className="note-label">แอดมิน</p>
      <h1 className="admin-pin-title">ปลดล็อกด้วย PIN</h1>
      <p className="admin-pin-lead">
        กรอกรหัส 6 หลัก — กดตัวเลขบนหน้าจอหรือพิมพ์จากคีย์บอร์ด
      </p>

      <div
        className="admin-pin-slots"
        role="group"
        aria-label={`รหัส PIN ${digits.length} จาก ${PIN_LENGTH} หลัก`}
      >
        {Array.from({ length: PIN_LENGTH }, (_, index) => {
          const filled = index < digits.length;
          const active = index === digits.length && !loading;
          return (
            <span
              key={index}
              className={`admin-pin-slot${filled ? " is-filled" : ""}${
                active ? " is-active" : ""
              }`}
              aria-hidden
            >
              {filled ? "•" : ""}
            </span>
          );
        })}
      </div>

      {error ? (
        <p className="admin-pin-error" role="alert">
          {error}
        </p>
      ) : (
        <p className="admin-pin-status" aria-live="polite">
          {loading ? "กำลังตรวจสอบ…" : "กรอกครบ 6 หลักแล้วระบบจะตรวจให้อัตโนมัติ"}
        </p>
      )}

      <div className="admin-pin-pad" role="group" aria-label="แป้นตัวเลข PIN">
        {keys.map((key) => {
          if (key === "clear") {
            return (
              <button
                key={key}
                type="button"
                className="admin-pin-key admin-pin-key-action"
                onClick={() => {
                  clearPin();
                  setError(null);
                }}
                disabled={loading}
              >
                ล้าง
              </button>
            );
          }
          if (key === "del") {
            return (
              <button
                key={key}
                type="button"
                className="admin-pin-key admin-pin-key-action"
                onClick={backspace}
                disabled={loading || digits.length === 0}
                aria-label="ลบตัวเลขล่าสุด"
              >
                ⌫
              </button>
            );
          }
          return (
            <button
              key={key}
              type="button"
              className="admin-pin-key"
              onClick={() => pushDigit(key)}
              disabled={loading || digits.length >= PIN_LENGTH}
            >
              {key}
            </button>
          );
        })}
      </div>

      <Link href="/" className="admin-pin-home">
        กลับหน้าแรก
      </Link>
    </div>
  );
}
