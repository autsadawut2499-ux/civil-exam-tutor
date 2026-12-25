export type ApplicationStatus = "applied" | "not_applied";

export type ExamResultStatus = "pending" | "passed" | "failed";

export type ApplicationFilterTab = "all" | "open" | "applied" | "closed";

export type ExamApplication = {
  id: string;
  agencyName: string;
  position: string;
  documentUrl: string | null;
  announcementUrl: string | null;
  salary: string | null;
  openings: string | null;
  openDate: string | null;
  closeDate: string | null;
  applicationStatus: ApplicationStatus;
  announcementListDate: string | null;
  eligibleListUrl: string | null;
  writtenExamDate: string | null;
  interviewDate: string | null;
  examLocation: string | null;
  examStatus: ExamResultStatus;
  examMapUrl: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ExamApplicationInput = {
  agencyName: string;
  position: string;
  documentUrl?: string | null;
  announcementUrl?: string | null;
  salary?: string | null;
  openings?: string | null;
  openDate?: string | null;
  closeDate?: string | null;
  applicationStatus: ApplicationStatus;
  announcementListDate?: string | null;
  eligibleListUrl?: string | null;
  writtenExamDate?: string | null;
  interviewDate?: string | null;
  examLocation?: string | null;
  examStatus: ExamResultStatus;
  examMapUrl?: string | null;
  notes?: string | null;
};

export type RegistrationPhase = "upcoming" | "open" | "closed" | "unknown";

export type RegistrationStatusInfo = {
  phase: RegistrationPhase;
  label: string;
  daysRemaining: number | null;
  daysUntilOpen: number | null;
};

export type ApplicationAlertKind =
  | "closing_soon"
  | "written_exam_soon"
  | "announcement_soon";

export type ApplicationAlert = {
  id: string;
  applicationId: string;
  agencyName: string;
  position: string;
  kind: ApplicationAlertKind;
  daysUntil: number;
  date: string;
  message: string;
};
