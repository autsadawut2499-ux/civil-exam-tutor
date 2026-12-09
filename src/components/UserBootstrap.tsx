"use client";

import { useEffect, useState } from "react";

import { bootstrapLearner } from "@/lib/sync-preferences";
import { ensureUserActivityReady } from "@/lib/user-activity-store";
import type { LearnerBootstrapResponse } from "@/types/learner";

export function UserBootstrap() {
  const [profile, setProfile] = useState<LearnerBootstrapResponse | null>(null);

  useEffect(() => {
    ensureUserActivityReady();
    void (async () => {
      const data = await bootstrapLearner();
      if (data) {
        setProfile(data as LearnerBootstrapResponse);
        window.dispatchEvent(
          new CustomEvent("civil-exam-learner-ready", { detail: data }),
        );
      }
    })();
  }, []);

  if (!profile) {
    return null;
  }

  return (
    <div className="sr-only" aria-live="polite">
      รหัสผู้ใช้ {profile.userKey}
    </div>
  );
}