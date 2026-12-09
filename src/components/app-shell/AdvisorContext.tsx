"use client";

import {
  createContext,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";

import { readLocalPreferences } from "@/lib/learner-preferences";
import type { AdvisorContext as AdvisorContextPayload } from "@/modules/advisor/service";

type AdvisorContextState = AdvisorContextPayload & {
  departmentTitle?: string;
};

type AdvisorActionsValue = {
  setAdvisorOverlay: (patch: Partial<AdvisorContextState>) => void;
  clearAdvisorOverlay: () => void;
  setAdvisorOpen: (open: boolean) => void;
};

type AdvisorStateValue = {
  context: AdvisorContextState;
  advisorOpen: boolean;
};

type AdvisorUiContextValue = AdvisorActionsValue & AdvisorStateValue;

const AdvisorActionsContext = createContext<AdvisorActionsValue | null>(null);
const AdvisorStateContext = createContext<AdvisorStateValue | null>(null);

function pathnameLabel(pathname: string): string {
  if (!pathname || pathname === "/") {
    return "หน้าแรก";
  }
  if (pathname.startsWith("/dashboard")) {
    return "วิเคราะห์ผลสอบ";
  }
  if (pathname.startsWith("/generate")) {
    return "ซ้อมสอบ / สร้างชุด";
  }
  if (pathname.match(/^\/exam\/[^/]+\/result/)) {
    return "ผลการสอบและเฉลย";
  }
  if (pathname.startsWith("/exam/")) {
    return "กำลังทำข้อสอบ";
  }
  if (pathname.startsWith("/review")) {
    return "ทวนข้อผิด";
  }
  if (pathname.startsWith("/agencies")) {
    return "รายการกรม";
  }
  return pathname;
}

function examPhaseFromPath(pathname: string): AdvisorContextState["examPhase"] {
  if (pathname.match(/^\/exam\/[^/]+\/result/)) {
    return "reviewing_result";
  }
  if (pathname.startsWith("/exam/")) {
    return "taking";
  }
  if (pathname.startsWith("/dashboard")) {
    return "dashboard";
  }
  return "other";
}

function patchEquals(
  prev: Partial<AdvisorContextState>,
  patch: Partial<AdvisorContextState>,
): boolean {
  for (const key of Object.keys(patch) as (keyof AdvisorContextState)[]) {
    if (prev[key] !== patch[key]) {
      return false;
    }
  }
  return true;
}

function AdvisorPathnameSync({
  onPathname,
}: {
  onPathname: (pathname: string) => void;
}) {
  const pathname = usePathname();
  useEffect(() => {
    onPathname(pathname);
  }, [pathname, onPathname]);
  return null;
}

export function AdvisorUiProvider({ children }: { children: ReactNode }) {
  const [pathname, setPathname] = useState("");
  const [prefDept, setPrefDept] = useState<string | undefined>();
  const [prefAttempt, setPrefAttempt] = useState<string | undefined>();
  const [prefScore, setPrefScore] = useState<number | undefined>();
  const [overlay, setOverlay] = useState<Partial<AdvisorContextState>>({});
  const [advisorOpen, setAdvisorOpen] = useState(false);

  useEffect(() => {
    const prefs = readLocalPreferences();
    setPrefDept(prefs.departmentCode);
    setPrefAttempt(prefs.inProgressAttemptId);
    setPrefScore(prefs.lastScorePercent);
  }, []);

  const baseContext = useMemo((): AdvisorContextState => {
    const attemptMatch = pathname.match(/^\/exam\/([^/]+)/);
    return {
      pathname,
      pageLabel: pathnameLabel(pathname),
      examPhase: examPhaseFromPath(pathname),
      departmentCode: prefDept,
      attemptId: attemptMatch?.[1] ?? prefAttempt,
      lastScorePercent: prefScore,
    };
  }, [pathname, prefDept, prefAttempt, prefScore]);

  const context = useMemo(
    () => ({ ...baseContext, ...overlay }),
    [baseContext, overlay],
  );

  const setAdvisorOverlay = useCallback((patch: Partial<AdvisorContextState>) => {
    setOverlay((prev) => {
      if (patchEquals(prev, patch)) {
        return prev;
      }
      return { ...prev, ...patch };
    });
  }, []);

  const clearAdvisorOverlay = useCallback(() => {
    setOverlay((prev) => (Object.keys(prev).length === 0 ? prev : {}));
  }, []);

  useEffect(() => {
    setOverlay({});
  }, [pathname]);

  useEffect(() => {
    function onPrefs() {
      const prefs = readLocalPreferences();
      setPrefDept(prefs.departmentCode);
      setPrefAttempt(prefs.inProgressAttemptId);
      setPrefScore(prefs.lastScorePercent);
      setOverlay((prev) => {
        const nextDept = prefs.departmentCode ?? prev.departmentCode;
        const nextScore = prefs.lastScorePercent ?? prev.lastScorePercent;
        if (
          prev.departmentCode === nextDept &&
          prev.lastScorePercent === nextScore
        ) {
          return prev;
        }
        return {
          ...prev,
          departmentCode: nextDept,
          lastScorePercent: nextScore,
        };
      });
    }
    window.addEventListener("civil-exam-prefs-changed", onPrefs);
    return () => window.removeEventListener("civil-exam-prefs-changed", onPrefs);
  }, []);

  const actions = useMemo(
    (): AdvisorActionsValue => ({
      setAdvisorOverlay,
      clearAdvisorOverlay,
      setAdvisorOpen,
    }),
    [setAdvisorOverlay, clearAdvisorOverlay],
  );

  const state = useMemo(
    (): AdvisorStateValue => ({
      context,
      advisorOpen,
    }),
    [context, advisorOpen],
  );

  return (
    <AdvisorActionsContext.Provider value={actions}>
      <AdvisorStateContext.Provider value={state}>
        <Suspense fallback={null}>
          <AdvisorPathnameSync onPathname={setPathname} />
        </Suspense>
        {children}
      </AdvisorStateContext.Provider>
    </AdvisorActionsContext.Provider>
  );
}

/** Actions เท่านั้น — ไม่ re-render เมื่อ overlay/context เปลี่ยน */
export function useAdvisorActions() {
  const ctx = useContext(AdvisorActionsContext);
  if (!ctx) {
    throw new Error("useAdvisorActions must be used within AdvisorUiProvider");
  }
  return ctx;
}

export function useAdvisorUi(): AdvisorUiContextValue {
  const actions = useContext(AdvisorActionsContext);
  const state = useContext(AdvisorStateContext);
  if (!actions || !state) {
    throw new Error("useAdvisorUi must be used within AdvisorUiProvider");
  }
  return {
    ...actions,
    ...state,
  };
}
