"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";

import {
  AUTH_STATE_CHANGED_EVENT,
  notifyAuthChanged,
  type PublicAuthUser,
} from "@/lib/auth-client";
import { notifyApplicationsChanged } from "@/lib/applications-utils";
import { DEFAULT_MOCK_USER } from "@/lib/mock-user";

type AuthTab = "login" | "register";

const INPUT_CLASS =
  "w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20";

export function ProfileScreen() {
  const searchParams = useSearchParams();
  const initialMode: AuthTab =
    searchParams.get("mode") === "register" ? "register" : "login";

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<PublicAuthUser | null>(null);
  const [tab, setTab] = useState<AuthTab>(initialMode);

  // Login state
  const [loginPhone, setLoginPhone] = useState("");
  const [loginPin, setLoginPin] = useState("");

  // Register state
  const [regName, setRegName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPin, setRegPin] = useState("");
  const [regConfirmPin, setRegConfirmPin] = useState("");
  const [regAddress, setRegAddress] = useState("");

  // Edit profile state
  const [editName, setEditName] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editing, setEditing] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => res.json() as Promise<{ user?: PublicAuthUser | null }>)
      .then((data) => {
        if (!active) {
          return;
        }
        const loaded = data.user ?? null;
        setUser(loaded);
        if (loaded) {
          setEditName(loaded.displayName);
          setEditAddress(loaded.address ?? "");
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    function onAuthChanged() {
      fetch("/api/auth/me", { cache: "no-store" })
        .then((res) => res.json() as Promise<{ user?: PublicAuthUser | null }>)
        .then((data) => {
          if (!active) {
            return;
          }
          const loaded = data.user ?? null;
          setUser(loaded);
          if (loaded) {
            setEditName(loaded.displayName);
            setEditAddress(loaded.address ?? "");
          }
        })
        .catch(() => {
          /* ignore */
        });
    }

    window.addEventListener(AUTH_STATE_CHANGED_EVENT, onAuthChanged);
    return () => {
      active = false;
      window.removeEventListener(AUTH_STATE_CHANGED_EVENT, onAuthChanged);
    };
  }, []);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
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
      const data = (await res.json()) as {
        user?: PublicAuthUser;
        error?: string;
      };
      if (!res.ok || !data.user) {
        throw new Error(data.error || "เข้าสู่ระบบไม่สำเร็จ");
      }
      setUser(data.user);
      setEditName(data.user.displayName);
      setEditAddress(data.user.address ?? "");
      setLoginPin("");
      setNotice("เข้าสู่ระบบเรียบร้อยแล้ว — ระบบจะจำโปรไฟล์ของคุณไว้สำหรับการเข้าใช้งานครั้งถัดไป");
      notifyAuthChanged();
      notifyApplicationsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "เข้าสู่ระบบไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: regName,
          phone: regPhone,
          pin: regPin,
          confirmPin: regConfirmPin,
          address: regAddress,
        }),
      });
      const data = (await res.json()) as {
        user?: PublicAuthUser;
        error?: string;
      };
      if (!res.ok || !data.user) {
        throw new Error(data.error || "สร้างโปรไฟล์ไม่สำเร็จ");
      }
      setUser(data.user);
      setEditName(data.user.displayName);
      setEditAddress(data.user.address ?? "");
      setRegPin("");
      setRegConfirmPin("");
      setNotice("บันทึกโปรไฟล์ลง Neon และเข้าสู่ระบบเรียบร้อยแล้ว");
      notifyAuthChanged();
      notifyApplicationsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "สร้างโปรไฟล์ไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: editName,
          address: editAddress,
        }),
      });
      const data = (await res.json()) as {
        user?: PublicAuthUser;
        error?: string;
      };
      if (!res.ok || !data.user) {
        throw new Error(data.error || "อัปเดตโปรไฟล์ไม่สำเร็จ");
      }
      setUser(data.user);
      setEditing(false);
      setNotice("บันทึกการแก้ไขโปรไฟล์แล้ว");
      notifyAuthChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "อัปเดตโปรไฟล์ไม่สำเร็จ");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      setEditing(false);
      setNotice("ออกจากระบบแล้ว — กลับมาใช้งานในโหมดแขก (ข้อมูลโปรไฟล์ยังคงปลอดภัย)");
      notifyAuthChanged();
      notifyApplicationsChanged();
    } catch {
      setError("ไม่สามารถออกจากระบบได้");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="profile-screen">
      <div className="profile-body space-y-5">
        <div className="profile-avatar-wrap">
          <div className="profile-avatar-ring">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={user?.photoDataUrl || DEFAULT_MOCK_USER.photoUrl}
              alt="รูปโปรไฟล์"
              className="profile-avatar-img"
            />
          </div>
        </div>

        <div className="text-center">
          <span
            className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${
              user
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-slate-200 bg-slate-100 text-slate-700"
            }`}
          >
            {loading
              ? "กำลังตรวจสอบสถานะ..."
              : user
                ? "ล็อกอินแล้ว · บันทึกข้อมูลบน Neon"
                : "โหมดแขก · ไม่บังคับล็อกอิน"}
          </span>
        </div>

        {notice ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            {notice}
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
          >
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="ed-card p-6 text-center text-sm text-slate-500">
            กำลังโหลดข้อมูลโปรไฟล์...
          </div>
        ) : user ? (
          <div className="ed-card space-y-4 p-5">
            {editing ? (
              <form onSubmit={handleUpdateProfile} className="space-y-3">
                <div>
                  <label
                    htmlFor="edit-display-name"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    ชื่อโปรไฟล์
                  </label>
                  <input
                    id="edit-display-name"
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                {user.source === "civil_user_profiles" ? (
                  <div>
                    <label
                      htmlFor="edit-address"
                      className="mb-1 block text-xs font-bold text-slate-700"
                    >
                      ที่อยู่ (ไม่บังคับ)
                    </label>
                    <input
                      id="edit-address"
                      type="text"
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      placeholder="เช่น กรุงเทพมหานคร"
                      className={INPUT_CLASS}
                    />
                  </div>
                ) : null}
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setEditing(false)}
                    className="ed-btn-secondary"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="ed-btn-primary"
                  >
                    {submitting ? "กำลังบันทึก..." : "บันทึก"}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <ul className="profile-info-list">
                  <li className="profile-info-row">
                    <span
                      className="profile-info-icon profile-info-icon-blue"
                      aria-hidden
                    >
                      <PersonIcon />
                    </span>
                    <p className="profile-info-text">
                      <span className="profile-info-label">ชื่อโปรไฟล์</span>
                      <span className="profile-info-value">
                        {user.displayName}
                      </span>
                    </p>
                  </li>
                  <li className="profile-info-row">
                    <span
                      className="profile-info-icon profile-info-icon-blue"
                      aria-hidden
                    >
                      <PhoneIcon />
                    </span>
                    <p className="profile-info-text">
                      <span className="profile-info-label">เบอร์โทร (ใช้ล็อกอินด้วย PIN)</span>
                      <span className="profile-info-value">{user.phone}</span>
                    </p>
                  </li>
                  {user.address ? (
                    <li className="profile-info-row">
                      <span
                        className="profile-info-icon profile-info-icon-purple"
                        aria-hidden
                      >
                        <PinIcon />
                      </span>
                      <p className="profile-info-text">
                        <span className="profile-info-label">ที่อยู่</span>
                        <span className="profile-info-value">{user.address}</span>
                      </p>
                    </li>
                  ) : null}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEditName(user.displayName);
                      setEditAddress(user.address ?? "");
                      setEditing(true);
                    }}
                    className="ed-btn-secondary"
                  >
                    แก้ไขชื่อโปรไฟล์
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleLogout}
                    className="rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-100"
                  >
                    ออกจากระบบ (โหมดแขก)
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="ed-card space-y-4 p-5">
            <div className="space-y-1 text-center">
              <h1 className="text-base font-extrabold text-slate-900">
                โปรไฟล์ผู้ใช้งาน (ไม่บังคับล็อกอิน)
              </h1>
              <p className="text-xs text-slate-500">
                เข้าสู่ระบบด้วยเบอร์โทร + รหัส PIN 6 หลัก (รองรับผู้ใช้ PIN เดิม) หรือสร้างโปรไฟล์ใหม่เพื่อบันทึกข้อมูลลง Neon — หากไม่ล็อกอินสามารถใช้งานโหมดแขกได้ทันทีโดยไม่บันทึกลงระบบ
              </p>
            </div>

            <div
              role="tablist"
              className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === "login"}
                onClick={() => {
                  setTab("login");
                  setError(null);
                }}
                className={`rounded-lg py-2 text-xs font-bold transition ${
                  tab === "login"
                    ? "bg-white text-blue-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                ล็อกอินด้วย PIN
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "register"}
                onClick={() => {
                  setTab("register");
                  setError(null);
                }}
                className={`rounded-lg py-2 text-xs font-bold transition ${
                  tab === "register"
                    ? "bg-white text-blue-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                สร้างโปรไฟล์ใหม่
              </button>
            </div>

            {tab === "login" ? (
              <form onSubmit={handleLogin} className="space-y-3">
                <div>
                  <label
                    htmlFor="login-phone"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    เบอร์โทรศัพท์ 10 หลัก
                  </label>
                  <input
                    id="login-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={loginPhone}
                    onChange={(e) =>
                      setLoginPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                    }
                    placeholder="08XXXXXXXX"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label
                    htmlFor="login-pin"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    รหัส PIN 6 หลัก
                  </label>
                  <input
                    id="login-pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={loginPin}
                    onChange={(e) =>
                      setLoginPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="ตัวเลข 6 หลัก"
                    className={INPUT_CLASS}
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="ed-btn-primary w-full disabled:opacity-60"
                >
                  {submitting ? "กำลังตรวจสอบ..." : "ล็อกอิน"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3">
                <div>
                  <label
                    htmlFor="reg-name"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    ชื่อโปรไฟล์ <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="เช่น สมชาย ช่างโยธา"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-phone"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    เบอร์โทรศัพท์ 10 หลัก <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={regPhone}
                    onChange={(e) =>
                      setRegPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
                    }
                    placeholder="08XXXXXXXX"
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="reg-pin"
                      className="mb-1 block text-xs font-bold text-slate-700"
                    >
                      ตั้งรหัส PIN 6 หลัก <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="reg-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={regPin}
                      onChange={(e) =>
                        setRegPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      placeholder="ตัวเลข 6 หลัก"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="reg-confirm-pin"
                      className="mb-1 block text-xs font-bold text-slate-700"
                    >
                      ยืนยัน PIN 6 หลัก <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="reg-confirm-pin"
                      type="password"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={regConfirmPin}
                      onChange={(e) =>
                        setRegConfirmPin(
                          e.target.value.replace(/\D/g, "").slice(0, 6),
                        )
                      }
                      placeholder="กรอก PIN อีกครั้ง"
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="reg-address"
                    className="mb-1 block text-xs font-bold text-slate-700"
                  >
                    ที่อยู่ / จังหวัด (ไม่บังคับ)
                  </label>
                  <input
                    id="reg-address"
                    type="text"
                    value={regAddress}
                    onChange={(e) => setRegAddress(e.target.value)}
                    placeholder="เช่น ขอนแก่น"
                    className={INPUT_CLASS}
                  />
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="ed-btn-primary w-full disabled:opacity-60"
                >
                  {submitting ? "กำลังบันทึกโปรไฟล์..." : "บันทึกโปรไฟล์และเข้าสู่ระบบ"}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function PersonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M5 19.5c1.6-3.2 4-4.8 7-4.8s5.4 1.6 7 4.8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 21s7-5.4 7-11a7 7 0 10-14 0c0 5.6 7 11 7 11z"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <circle cx="12" cy="10" r="2.2" fill="currentColor" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M7.5 3.5h3l1.2 4.2-1.8 1.2a12.5 12.5 0 005.2 5.2l1.2-1.8 4.2 1.2v3A2 2 0 0118.5 20 14.5 14.5 0 013.5 5a2 2 0 012-1.5h2z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}
