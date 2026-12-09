"use client";

import { useEffect, useId, useRef, useState } from "react";

import { AddressFields } from "@/components/profile/AddressFields";
import {
  EMPTY_PROFILE,
  isProfileComplete,
  normalizeProfile,
  PROFILE_CHANGED_EVENT,
  readImageAsDataUrl,
  readLocalProfile,
  type LocalProfile,
} from "@/lib/profile-local";
import {
  loadProfileFromDatabase,
  saveProfileToDatabase,
} from "@/lib/profile-sync";

/** Dev bypass: allow free navigation without completing profile first */
const SKIP_PROFILE_GATE =
  process.env.NODE_ENV === "development" ||
  process.env.NEXT_PUBLIC_SKIP_PROFILE_GATE === "1";

export function ProfileSetupGate() {
  const [ready, setReady] = useState(false);
  const [required, setRequired] = useState(false);
  const [draft, setDraft] = useState<LocalProfile>(EMPTY_PROFILE);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (SKIP_PROFILE_GATE) {
      setReady(true);
      setRequired(false);
      document.body.classList.remove("profile-setup-required");
      return;
    }

    let cancelled = false;

    function syncFromStorage(profile?: LocalProfile) {
      if (cancelled) {
        return;
      }
      const next = normalizeProfile(profile ?? readLocalProfile());
      const complete = isProfileComplete(next);
      setDraft(complete ? next : { ...EMPTY_PROFILE, ...next });
      setRequired(!complete);
      setReady(true);
    }

    syncFromStorage();
    void loadProfileFromDatabase()
      .then((fromDb) => {
        if (fromDb) {
          syncFromStorage(fromDb);
        }
      })
      .catch(() => {
        /* keep local */
      });

    function onChanged() {
      syncFromStorage();
    }

    window.addEventListener(PROFILE_CHANGED_EVENT, onChanged);
    window.addEventListener("storage", onChanged);
    return () => {
      cancelled = true;
      window.removeEventListener(PROFILE_CHANGED_EVENT, onChanged);
      window.removeEventListener("storage", onChanged);
    };
  }, []);

  useEffect(() => {
    if (SKIP_PROFILE_GATE || !required) {
      document.body.classList.remove("profile-setup-required");
      return;
    }
    document.body.classList.add("profile-setup-required");
    return () => document.body.classList.remove("profile-setup-required");
  }, [required]);

  async function onPhoto(file: File | null) {
    if (!file) {
      return;
    }
    if (!file.type.startsWith("image/")) {
      setError("กรุณาเลือกไฟล์รูปภาพ");
      return;
    }
    try {
      const photoDataUrl = await readImageAsDataUrl(file);
      setDraft((prev) => normalizeProfile({ ...prev, photoDataUrl }));
      setError(null);
    } catch {
      setError("อัปโหลดรูปไม่สำเร็จ กรุณาลองใหม่");
    }
  }

  async function save() {
    const next = normalizeProfile(draft, { trim: true });
    if (!isProfileComplete(next)) {
      setError("กรุณากรอกชื่อ ที่อยู่ครบทุกช่อง เบอร์โทร และอัปโหลดรูป");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await saveProfileToDatabase(next);
      setRequired(false);
    } catch {
      setError("บันทึกลงฐานข้อมูลไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setSaving(false);
    }
  }

  if (SKIP_PROFILE_GATE || !ready || !required) {
    return null;
  }

  const avatarSrc =
    draft.photoDataUrl || "/brand/profile-avatar-default.jpg";
  const canSave = isProfileComplete(draft);

  return (
    <div
      className="profile-setup-gate"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="profile-setup-card">
        <header className="profile-setup-header">
          <p className="profile-setup-kicker">เริ่มต้นใช้งาน</p>
          <h2 id={titleId} className="profile-setup-title">
            กรอกโปรไฟล์ให้ครบก่อนเข้าใช้แอป
          </h2>
          <p className="profile-setup-lead">
            กรอกชื่อ ที่อยู่แยกช่อง เบอร์โทร และอัปโหลดรูป — ระบบจะบันทึกลงฐานข้อมูล
          </p>
        </header>

        <div className="profile-setup-photo">
          <div className="profile-setup-avatar-ring">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={avatarSrc}
              alt="ตัวอย่างรูปโปรไฟล์"
              className="profile-setup-avatar-img"
            />
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="profile-setup-file-input"
            onChange={(e) => void onPhoto(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            className="profile-setup-photo-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            {draft.photoDataUrl ? "เปลี่ยนรูปโปรไฟล์" : "อัปโหลดรูปโปรไฟล์"}
          </button>
          <p className="profile-setup-photo-hint">
            แตะปุ่มเพื่อเลือกรูปจากเครื่องหรือถ่ายใหม่
          </p>
        </div>

        <div className="profile-setup-fields">
          <label className="profile-setup-field">
            <span className="profile-setup-label">ชื่อ</span>
            <input
              type="text"
              autoComplete="name"
              placeholder="เช่น สมชาย รักดี"
              value={draft.name}
              onChange={(e) =>
                setDraft((prev) =>
                  normalizeProfile({ ...prev, name: e.target.value }),
                )
              }
              className="profile-setup-input"
            />
          </label>

          <AddressFields
            idPrefix="setup"
            value={{
              houseNo: draft.houseNo,
              village: draft.village,
              subdistrict: draft.subdistrict,
              district: draft.district,
              province: draft.province,
            }}
            onChange={(address) =>
              setDraft((prev) => normalizeProfile({ ...prev, ...address }))
            }
          />

          <label className="profile-setup-field">
            <span className="profile-setup-label">เบอร์โทร</span>
            <input
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="08x-xxx-xxxx"
              value={draft.phone}
              onChange={(e) =>
                setDraft((prev) =>
                  normalizeProfile({ ...prev, phone: e.target.value }),
                )
              }
              className="profile-setup-input"
            />
          </label>
        </div>

        {error ? (
          <p className="profile-setup-error" role="alert">
            {error}
          </p>
        ) : null}

        <button
          type="button"
          className="profile-setup-submit"
          disabled={!canSave || saving}
          onClick={() => void save()}
        >
          {saving ? "กำลังบันทึก…" : "บันทึกแล้วเริ่มใช้งาน"}
        </button>
      </div>
    </div>
  );
}
