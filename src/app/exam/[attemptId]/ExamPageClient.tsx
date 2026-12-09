"use client";

import { useParams } from "next/navigation";

import { ExamPlayer } from "@/components/ExamPlayer";

export function ExamPageClient() {
  const params = useParams<{ attemptId: string }>();
  return <ExamPlayer attemptId={params.attemptId} />;
}