"use client";

import { useParams } from "next/navigation";

import { SubjectSetsPanel } from "@/components/SubjectSetsPanel";

export function SubjectPageClient() {
  const params = useParams<{ slug: string }>();
  return <SubjectSetsPanel subjectSlug={params.slug} />;
}