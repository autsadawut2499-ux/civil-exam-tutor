"use client";

import { SESSION_COOKIE, SESSION_HEADER } from "@/lib/session-constants";

const STORAGE_KEY = "civil-exam-session-id";
const COOKIE_MAX_AGE_SEC = 60 * 60 * 24 * 400;

function setSessionCookie(id: string) {
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  document.cookie = `${SESSION_COOKIE}=${encodeURIComponent(id)}; path=/; max-age=${COOKIE_MAX_AGE_SEC}; SameSite=Lax${secure}`;
}

export function getOrCreateSessionId(): string {
  if (typeof window === "undefined") {
    return "";
  }
  const existing = localStorage.getItem(STORAGE_KEY);
  if (existing) {
    setSessionCookie(existing);
    return existing;
  }
  const id = crypto.randomUUID();
  localStorage.setItem(STORAGE_KEY, id);
  setSessionCookie(id);
  return id;
}

export function sessionHeaders(): HeadersInit {
  return {
    [SESSION_HEADER]: getOrCreateSessionId(),
    "Content-Type": "application/json",
  };
}