export type PublicAuthUser = {
  id: string;
  displayName: string;
  phone: string;
  address: string | null;
  photoDataUrl: string | null;
  source: "civil_user_profiles" | "legacy_users";
  createdAt: string;
};

export const AUTH_STATE_CHANGED_EVENT = "civil-exam-auth-changed";

export function notifyAuthChanged() {
  if (typeof window === "undefined") {
    return;
  }
  window.dispatchEvent(new CustomEvent(AUTH_STATE_CHANGED_EVENT));
}
