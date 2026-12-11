"use client";

import { useEffect, useRef, useState } from "react";

import { PhoneTenDigitInput } from "@/components/profile/PhoneTenDigitInput";
import { PinSixDigitInput } from "@/components/profile/PinSixDigitInput";
import { sessionHeaders } from "@/lib/client-session";
import {
  clearLocalProfileDrafts,
  readImageAsDataUrl,
} from "@/lib/profile-local";

export const AUTH_CHANGED_EVENT = "civil-exam-auth-changed";

export type AuthAccountUser = {
  id: string;
  displayName: string;
  phone: string;
  photoDataUrl?: string | null;
  createdAt: string;
};

type Props = {
  onAuthChanged?: (user: AuthAccountUser | null) => void;
};

export function AuthAccountPanel({ onAuthChanged }: Props) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<AuthAccountUser | null>(null);
  const [tab, setTab] = useState<"register" | "login">("register");

  // Create Profile form state
  const [displayName, setDisplayName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPin, setRegPin] = useState("");
  const [regConfirmPin, setRegConfirmPin] = useState("");
  const [regPhoto, setRegPhoto] = useState("");
  const photoInputRef = useRef<HTMLInputElement>(null);

  // Sign In form state
  const [loginPhone, setLoginPhone] = useState("");
  const [loginPin, setLoginPin] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handlePhotoPick(file: File | null) {
    if (!file) {
      return;
    }
    if (!file.type.startsWith("image/")) {
      setError("กรุณาเลือกไฟล์รูปภาพเท่านั้น");
      return;
    }
    try {
      const dataUrl = await readImageAsDataUrl(file);
      setRegPhoto(dataUrl);
      setError(null);
    } catch {
      setError("อัปโหลดรูปไม่สำเร็จ กรุณาลองใหม่");
    }
  }

  function broadcastAuth(nextUser: AuthAccountUser | null) {
    window.dispatchEvent(
      new CustomEvent(AUTH_CHANGED_EVENT, { detail: { user: nextUser } }),
    );
  }

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authenticated?: boolean; user?: AuthAccountUser | null } | null) => {
        if (cancelled) {
          return;
        }
        const nextUser = data?.authenticated && data.user ? data.user : null;
        setUser(nextUser);
        setLoading(false);
        onAuthChanged?.(nextUser);
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmedName = displayName.trim();
    if (!trimmedName) {
      setError("กรุณากรอกชื่อโปรไฟล์ / ชื่อที่แสดง");
      return;
    }
    if (!/^0\d{9}$/.test(regPhone)) {
      setError("กรุณากรอกเบอร์โทรศัพท์ให้ครบ 10 หลัก และขึ้นต้นด้วยเลข 0");
      return;
    }
    if (!/^\d{6}$/.test(regPin) || !/^\d{6}$/.test(regConfirmPin)) {
      setError("กรุณากรอกรหัส PIN เป็นตัวเลขครบ 6 หลักทั้ง 2 ช่อง");
      return;
    }
    if (regPin !== regConfirmPin) {
      setError("รหัส PIN ทั้ง 2 ช่องไม่ตรงกัน กรุณาตรวจสอบอีกครั้ง");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: sessionHeaders(),
        body: JSON.stringify({
          displayName: trimmedName,
          phone: regPhone,
          pin: regPin,
          confirmPin: regConfirmPin,
          photoDataUrl: regPhoto || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: AuthAccountUser;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setError(data.error ?? "สร้างโปรไฟล์ไม่สำเร็จ กรุณาลองใหม่");
        return;
      }

      setUser(data.user);
      setRegPin("");
      setRegConfirmPin("");
      setSuccess("สร้างโปรไฟล์และผูกประวัติการสอบเดิมเรียบร้อยแล้ว");
      broadcastAuth(data.user);
      onAuthChanged?.(data.user);
    } catch {
      setError("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!/^0\d{9}$/.test(loginPhone)) {
      setError("กรุณากรอกเบอร์โทรศัพท์ให้ครบ 10 หลัก และขึ้นต้นด้วยเลข 0");
      return;
    }
    if (!/^\d{6}$/.test(loginPin)) {
      setError("กรุณากรอกรหัส PIN ตัวเลขให้ครบ 6 หลัก");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: loginPhone,
          pin: loginPin,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: AuthAccountUser;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setError(data.error ?? "ลงชื่อเข้าใช้ไม่สำเร็จ");
        return;
      }

      setUser(data.user);
      setLoginPin("");
      setSuccess("ลงชื่อเข้าใช้สำเร็จ · ซิงก์ประวัติสอบและชุดทำค้างแล้ว");
      broadcastAuth(data.user);
      onAuthChanged?.(data.user);
    } catch {
      setError("เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      clearLocalProfileDrafts();
      setUser(null);
      setTab("login");
      setSuccess("ออกจากระบบเรียบร้อยแล้ว");
      broadcastAuth(null);
      onAuthChanged?.(null);
    } catch {
      setError("ออกจากระบบไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <section className="auth-panel" aria-busy="true">
        <p className="auth-panel-loading">กำลังตรวจสอบบัญชีผู้ใช้งาน…</p>
      </section>
    );
  }

  if (user) {
    return (
      <section className="auth-panel auth-panel-signed-in">
        <div className="auth-signed-header">
          <span className="auth-signed-badge">
            ลงชื่อเข้าใช้แล้ว · ซิงก์ข้ามอุปกรณ์
          </span>
        </div>
        <div className="auth-signed-body">
          <p className="auth-signed-name">{user.displayName}</p>
          <p className="auth-signed-phone">เบอร์โทร: {user.phone}</p>
          <p className="auth-signed-hint">
            ประวัติการสอบ ชุดที่ทำค้าง และข้อผิดสะสมผูกกับบัญชีนี้แล้ว —
            ใช้เบอร์โทรและ PIN 6 หลักนี้ลงชื่อเข้าใช้บนเครื่องอื่นได้ทันที
          </p>
        </div>
        {success ? (
          <p className="auth-msg auth-msg-ok" role="status">
            {success}
          </p>
        ) : null}
        {error ? (
          <p className="auth-msg auth-msg-err" role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="button"
          className="auth-logout-btn tap-target"
          disabled={submitting}
          onClick={() => void handleLogout()}
        >
          {submitting ? "กำลังออกจากระบบ…" : "ออกจากระบบ"}
        </button>
      </section>
    );
  }

  return (
    <section className="auth-panel" aria-label="บัญชีผู้ใช้งานข้ามอุปกรณ์">
      <div className="auth-panel-head">
        <h2 className="auth-panel-title">บัญชีผู้ใช้งาน (ซิงก์ข้ามอุปกรณ์)</h2>
        <p className="auth-panel-sub">
          สร้างโปรไฟล์ด้วยเบอร์โทร 10 หลัก + PIN 6 หลัก
          เพื่อเก็บประวัติสอบและใช้งานต่อได้ทั้งคอมและมือถือ/PWA
        </p>
      </div>

      <div className="auth-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "register"}
          className={`auth-tab-btn ${tab === "register" ? "is-active" : ""}`}
          onClick={() => {
            setTab("register");
            setError(null);
            setSuccess(null);
          }}
        >
          สร้างโปรไฟล์
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "login"}
          className={`auth-tab-btn ${tab === "login" ? "is-active" : ""}`}
          onClick={() => {
            setTab("login");
            setError(null);
            setSuccess(null);
          }}
        >
          ลงชื่อเข้าใช้
        </button>
      </div>

      {tab === "register" ? (
        <form className="auth-form" onSubmit={(e) => void handleRegister(e)}>
          <div className="auth-avatar-row">
            <div className="auth-avatar-circle">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={regPhoto || "/brand/profile-avatar-default.jpg"}
                alt="ตัวอย่างรูปโปรไฟล์"
                className="auth-avatar-img"
              />
            </div>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => void handlePhotoPick(e.target.files?.[0] ?? null)}
            />
            <button
              type="button"
              className="auth-avatar-btn"
              disabled={submitting}
              onClick={() => photoInputRef.current?.click()}
            >
              {regPhoto ? "เปลี่ยนรูปโปรไฟล์" : "อัปโหลดรูปโปรไฟล์"}
            </button>
          </div>

          <label className="auth-field">
            <span className="auth-field-label">ชื่อโปรไฟล์ / ชื่อที่แสดง</span>
            <input
              type="text"
              autoComplete="name"
              placeholder="เช่น สมชาย ช่างโยธา"
              value={displayName}
              disabled={submitting}
              onChange={(e) => setDisplayName(e.target.value)}
              className="auth-text-input"
            />
          </label>

          <div className="auth-field">
            <span className="auth-field-label">
              เบอร์โทรศัพท์ (10 หลัก ขึ้นต้นด้วย 0)
            </span>
            <PhoneTenDigitInput
              idPrefix="reg-phone"
              value={regPhone}
              onChange={setRegPhone}
              disabled={submitting}
            />
          </div>

          <div className="auth-field">
            <span className="auth-field-label">รหัส PIN 6 หลัก (ตัวเลข 0-9)</span>
            <PinSixDigitInput
              idPrefix="reg-pin"
              value={regPin}
              onChange={setRegPin}
              disabled={submitting}
              ariaLabel="กำหนดรหัส PIN 6 หลัก"
            />
          </div>

          <div className="auth-field">
            <span className="auth-field-label">ยืนยันรหัส PIN 6 หลัก</span>
            <PinSixDigitInput
              idPrefix="reg-confirm-pin"
              value={regConfirmPin}
              onChange={setRegConfirmPin}
              disabled={submitting}
              ariaLabel="ยืนยันรหัส PIN 6 หลัก"
            />
          </div>

          {error ? (
            <p className="auth-msg auth-msg-err" role="alert">
              {error}
            </p>
          ) : null}
          {success ? (
            <p className="auth-msg auth-msg-ok" role="status">
              {success}
            </p>
          ) : null}

          <button
            type="submit"
            className="auth-submit-btn tap-target"
            disabled={submitting}
          >
            {submitting ? "กำลังสร้างโปรไฟล์…" : "สร้างโปรไฟล์"}
          </button>
        </form>
      ) : (
        <form className="auth-form" onSubmit={(e) => void handleLogin(e)}>
          <div className="auth-field">
            <span className="auth-field-label">
              เบอร์โทรศัพท์ (10 หลัก ขึ้นต้นด้วย 0)
            </span>
            <PhoneTenDigitInput
              idPrefix="login-phone"
              value={loginPhone}
              onChange={setLoginPhone}
              disabled={submitting}
            />
          </div>

          <div className="auth-field">
            <span className="auth-field-label">รหัส PIN 6 หลัก</span>
            <PinSixDigitInput
              idPrefix="login-pin"
              value={loginPin}
              onChange={setLoginPin}
              disabled={submitting}
              ariaLabel="กรอกรหัส PIN 6 หลัก"
            />
          </div>

          {error ? (
            <p className="auth-msg auth-msg-err" role="alert">
              {error}
            </p>
          ) : null}
          {success ? (
            <p className="auth-msg auth-msg-ok" role="status">
              {success}
            </p>
          ) : null}

          <button
            type="submit"
            className="auth-submit-btn tap-target"
            disabled={submitting}
          >
            {submitting ? "กำลังตรวจสอบ…" : "ลงชื่อเข้าใช้"}
          </button>
        </form>
      )}
    </section>
  );
}
