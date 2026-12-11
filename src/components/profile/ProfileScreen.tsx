"use client";

import { useEffect, useRef, useState } from "react";

import { AddressFields } from "@/components/profile/AddressFields";
import {
  AuthAccountPanel,
  type AuthAccountUser,
} from "@/components/profile/AuthAccountPanel";
import { PhoneTenDigitInput } from "@/components/profile/PhoneTenDigitInput";
import {
  EMPTY_PROFILE,
  formatAddressLine,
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

export function ProfileScreen() {
  const [authUser, setAuthUser] = useState<AuthAccountUser | null>(null);
  const [profile, setProfile] = useState<LocalProfile>(EMPTY_PROFILE);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.body.classList.add("profile-screen-active");
    return () => document.body.classList.remove("profile-screen-active");
  }, []);

  useEffect(() => {
    let cancelled = false;

    function applyProfile(next: LocalProfile) {
      if (cancelled) {
        return;
      }
      const normalized = normalizeProfile(next);
      setProfile(normalized);
      setEditing(!isProfileComplete(normalized));
      setReady(true);
    }

    function syncFromStorage() {
      applyProfile(readLocalProfile());
    }

    syncFromStorage();
    void loadProfileFromDatabase()
      .then((fromDb) => {
        if (fromDb) {
          applyProfile(fromDb);
        }
      })
      .catch(() => {
        /* keep local */
      });

    window.addEventListener(PROFILE_CHANGED_EVENT, syncFromStorage);
    window.addEventListener("storage", syncFromStorage);
    return () => {
      cancelled = true;
      window.removeEventListener(PROFILE_CHANGED_EVENT, syncFromStorage);
      window.removeEventListener("storage", syncFromStorage);
    };
  }, []);

  const complete = isProfileComplete(profile);

  async function handleAuthChanged(nextUser: AuthAccountUser | null) {
    setAuthUser(nextUser);
    if (!nextUser) {
      setProfile(EMPTY_PROFILE);
      setEditing(false);
      return;
    }
    try {
      const fromDb = await loadProfileFromDatabase();
      if (fromDb) {
        const merged = normalizeProfile(
          {
            ...fromDb,
            name: fromDb.name || nextUser.displayName,
            phone: fromDb.phone || nextUser.phone,
          },
          { trim: true },
        );
        setProfile(merged);
        setEditing(false);
      } else {
        setProfile((prev) =>
          normalizeProfile(
            {
              ...prev,
              name: prev.name || nextUser.displayName,
              phone: nextUser.phone,
            },
            { trim: true },
          ),
        );
        setEditing(false);
      }
    } catch {
      /* ignore */
    }
  }

  async function save() {
    const next = normalizeProfile(profile, { trim: true });
    if (!isProfileComplete(next)) {
      setError("กรุณากรอกชื่อ ที่อยู่ครบทุกช่อง เบอร์โทร และอัปโหลดรูป");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const savedProfile = await saveProfileToDatabase(next);
      setProfile(savedProfile);
      setSaved(true);
      setEditing(false);
      window.setTimeout(() => setSaved(false), 1600);
    } catch {
      setError("บันทึกลงฐานข้อมูลไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setSaving(false);
    }
  }

  async function onPhoto(file: File | null) {
    if (!file) {
      return;
    }
    try {
      const photoDataUrl = await readImageAsDataUrl(file);
      setProfile((p) => normalizeProfile({ ...p, photoDataUrl }));
      setError(null);
    } catch {
      setError("อัปโหลดรูปไม่สำเร็จ กรุณาลองใหม่");
    }
  }

  const avatarSrc = profile.photoDataUrl || "/brand/profile-avatar-default.jpg";
  const addressLine =
    profile.address ||
    formatAddressLine(profile) ||
    "—";

  if (!ready) {
    return <div className="profile-screen" aria-busy="true" />;
  }

  return (
    <div className={`profile-screen ${editing ? "is-editing" : ""}`}>
      <div className="profile-body">
        <AuthAccountPanel onAuthChanged={(u) => void handleAuthChanged(u)} />

        {authUser ? (
          <>
            <div className="profile-avatar-wrap">
          <div className="profile-avatar-ring">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={avatarSrc}
              alt="รูปโปรไฟล์"
              className="profile-avatar-img"
            />
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="profile-file-input"
            onChange={(e) => void onPhoto(e.target.files?.[0] ?? null)}
            tabIndex={editing ? 0 : -1}
          />
          {editing ? (
            <>
              <button
                type="button"
                className="profile-photo-upload-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                {profile.photoDataUrl
                  ? "เปลี่ยนรูปโปรไฟล์"
                  : "อัปโหลดรูปโปรไฟล์"}
              </button>
              <p className="profile-photo-hint">
                แตะปุ่มเพื่อเลือกรูปจากเครื่องหรือถ่ายใหม่
              </p>
            </>
          ) : null}
        </div>

        {!editing ? (
          <ul className="profile-info-list">
            <li className="profile-info-row">
              <span className="profile-info-icon profile-info-icon-blue" aria-hidden>
                <PersonIcon />
              </span>
              <p className="profile-info-text">
                <span className="profile-info-label">ชื่อ</span>
                <span className="profile-info-value">{profile.name || "—"}</span>
              </p>
            </li>
            <li className="profile-info-row">
              <span
                className="profile-info-icon profile-info-icon-purple"
                aria-hidden
              >
                <PinIcon />
              </span>
              <p className="profile-info-text">
                <span className="profile-info-label">ที่อยู่</span>
                <span className="profile-info-value">{addressLine}</span>
              </p>
            </li>
            <li className="profile-info-row">
              <span className="profile-info-icon profile-info-icon-blue" aria-hidden>
                <PhoneIcon />
              </span>
              <p className="profile-info-text">
                <span className="profile-info-label">เบอร์โทร</span>
                <span className="profile-info-value">{profile.phone || "—"}</span>
              </p>
            </li>
          </ul>
        ) : (
          <div className="profile-edit-form">
            <label className="profile-field">
              <span className="profile-field-label">ชื่อ</span>
              <input
                value={profile.name}
                placeholder="เช่น สมชาย รักดี"
                autoComplete="name"
                onChange={(e) =>
                  setProfile((p) =>
                    normalizeProfile({ ...p, name: e.target.value }),
                  )
                }
                className="profile-field-input"
              />
            </label>

            <AddressFields
              idPrefix="profile"
              value={{
                houseNo: profile.houseNo,
                village: profile.village,
                subdistrict: profile.subdistrict,
                district: profile.district,
                province: profile.province,
              }}
              onChange={(address) =>
                setProfile((p) => normalizeProfile({ ...p, ...address }))
              }
            />

            <div className="profile-field">
              <span className="profile-field-label">
                เบอร์โทร (10 หลัก ขึ้นต้นด้วย 0)
              </span>
              <PhoneTenDigitInput
                idPrefix="profile-phone"
                value={profile.phone}
                onChange={(digits) =>
                  setProfile((p) =>
                    normalizeProfile({ ...p, phone: digits }),
                  )
                }
              />
            </div>
          </div>
        )}

        {error ? (
          <p className="profile-edit-error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="profile-actions">
          {!editing ? (
            <button
              type="button"
              className="profile-edit-btn"
              onClick={() => {
                setError(null);
                setEditing(true);
              }}
            >
              แก้ไขโปรไฟล์
            </button>
          ) : (
            <div className="profile-action-row">
              {complete ? (
                <button
                  type="button"
                  className="profile-cancel-btn"
                  onClick={() => {
                    setProfile(readLocalProfile());
                    setError(null);
                    setEditing(false);
                  }}
                >
                  ยกเลิก
                </button>
              ) : null}
              <button
                type="button"
                className="profile-save-btn"
                disabled={saving}
                onClick={() => void save()}
              >
                {saving
                  ? "กำลังบันทึก…"
                  : saved
                    ? "บันทึกแล้ว"
                    : complete
                      ? "บันทึก"
                      : "บันทึกแล้วเริ่มใช้งาน"}
              </button>
            </div>
          )}
        </div>
          </>
        ) : null}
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
