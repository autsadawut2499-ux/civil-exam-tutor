import type { ReadinessBand } from "@/modules/analytics/labels";
import type { SyllabusCategoryValue } from "@/modules/exam/question-meta";

export type CategoryAccuracyRow = {
  category: SyllabusCategoryValue;
  label: string;
  attempted: number;
  correct: number;
  accuracyPercent: number | null;
};

export type TrendPoint = {
  attemptId: string;
  submittedAt: string;
  scorePercent: number;
  departmentCode: string | null;
  departmentTitle: string | null;
};

export type TopicMasteryRow = {
  syllabusItemId: number;
  title: string;
  category: SyllabusCategoryValue | null;
  attempted: number;
  correct: number;
  accuracyPercent: number | null;
  pendingRetry: number;
  status: "mastered" | "review" | "urgent";
};

export type SlowWrongSpot = {
  questionId: string;
  syllabusItemId: number | null;
  topicTitle: string | null;
  timeSpentSec: number;
  category: SyllabusCategoryValue | null;
};

export type AnalyticsDashboardPayload = {
  sessionId: string;
  agency: { id: string; slug: string; title: string } | null;
  readinessScore: number;
  readinessBand: ReadinessBand;
  readinessLabel: string;
  accuracyPercent: number | null;
  syllabusCoveragePercent: number | null;
  pendingRetryCount: number;
  avgTimePerQuestionSec: number | null;
  trendDelta: number | null;
  categoryAccuracy: CategoryAccuracyRow[];
  trend: TrendPoint[];
  topicMastery: TopicMasteryRow[];
  slowWrongSpots: SlowWrongSpot[];
};

export type SmartDrillResult =
  | {
      mode: "existing_set";
      attemptId: string;
      setId: string;
      questionCount: number;
      agencySlug: string;
      focusTopics: number[];
    }
  | {
      mode: "generate";
      agencySlug: string;
      retryTopics: number[];
      syllabusCategories?: SyllabusCategoryValue[];
      questionCount: number;
      reason: string;
    };