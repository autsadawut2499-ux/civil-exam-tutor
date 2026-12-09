"use client";

import {
  getOrCreateUserKey,
  readLocalPreferences,
  writeLocalPreferences,
} from "@/lib/learner-preferences";
import { getOrCreateSessionId, sessionHeaders } from "@/lib/client-session";
import type { LearnerPreferences } from "@/types/learner";

export async function patchLearnerPreferences(patch: LearnerPreferences) {
  writeLocalPreferences(patch);
  await fetch("/api/me", {
    method: "PATCH",
    headers: sessionHeaders(),
    body: JSON.stringify(patch),
  });
}

export async function bootstrapLearner() {
  getOrCreateSessionId();
  const userKey = getOrCreateUserKey();
  const preferences = readLocalPreferences();
  const response = await fetch("/api/me", {
    method: "POST",
    headers: sessionHeaders(),
    body: JSON.stringify({ userKey, preferences }),
  });
  if (!response.ok) {
    return null;
  }
  const data = await response.json();
  if (data.preferences) {
    writeLocalPreferences(data.preferences as LearnerPreferences);
  }
  return data;
}