"use client";

import { useParams } from "next/navigation";

import { ResultReview } from "@/components/ResultReview";

export function ResultPageClient() {
  const params = useParams<{ attemptId: string }>();
  return <ResultReview attemptId={params.attemptId} />;
}