"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { AgencySealIcon } from "@/components/home/AgencySealIcon";
import {
  HOME_AGENCY_OPTIONS,
  type HomeAgencyOption,
} from "@/components/home/agency-home-options";
import { writeLocalPreferences } from "@/lib/learner-preferences";

export function HomeAgencySelect() {
  const router = useRouter();

  useEffect(() => {
    document.body.classList.add("home-landing-active");
    return () => {
      document.body.classList.remove("home-landing-active");
    };
  }, []);

  useEffect(() => {
    router.prefetch("/exam");
  }, [router]);

  return (
    <div className="home-landing">
      <header className="home-landing-hero">
        <Image
          src="/brand/logo-ai.jpg"
          alt="โลโก้ ศูนย์รวมข้อสอบนายช่างโยธา"
          width={120}
          height={120}
          className="home-landing-logo"
          priority
        />
        <h1 className="home-landing-title">ศูนย์รวมข้อสอบนายช่างโยธา</h1>
      </header>

      <section
        aria-label="เลือกหน่วยงานราชการ"
        className="home-agency-section"
      >
        <h2 className="sr-only">เลือกหน่วยงานราชการเพื่อสร้างข้อสอบ</h2>
        <div className="home-agency-grid">
          {HOME_AGENCY_OPTIONS.map((option) => (
            <AgencyCard key={option.id} option={option} />
          ))}
        </div>
      </section>
    </div>
  );
}

function AgencyCard({ option }: { option: HomeAgencyOption }) {
  const href = `/exam?agency=${encodeURIComponent(option.slug)}`;

  return (
    <Link
      href={href}
      prefetch
      onClick={() => {
        writeLocalPreferences({
          departmentCode: option.slug,
          generateMode: "agency",
        });
      }}
      className="home-agency-card tap-target"
    >
      <AgencySealIcon optionId={option.id} accent={option.accent} />
      <span className="home-agency-card-title">{option.title}</span>
    </Link>
  );
}
