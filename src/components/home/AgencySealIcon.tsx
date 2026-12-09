import Image from "next/image";

type Props = {
  optionId: string;
  accent: string;
  className?: string;
};

const SEAL_IDS = new Set([
  "oag",
  "fine-arts",
  "doa",
  "doasc",
  "doae",
  "dpd",
  "doh",
  "drr",
  "rid",
  "lands",
  "dnr",
  "dgr",
  "dmr",
  "dede",
  "marine",
  "caat",
  "dola",
  "bma",
  "corrections",
  "djop",
  "mod-ps",
  "moph-ps",
  "dnpp",
  "royal-forest",
]);

/** ตราหน่วยงานแบบวงกลม — ใช้ไฟล์ที่วาดเลียนแบบจากต้นแบบหน้าแรก */
export function AgencySealIcon({ optionId, accent, className }: Props) {
  const common = className ?? "home-agency-seal";

  if (SEAL_IDS.has(optionId)) {
    return (
      <Image
        src={`/brand/agency-seals/${optionId}.webp`}
        alt=""
        width={96}
        height={96}
        className={common}
        unoptimized
      />
    );
  }

  /* fallback สั้น ๆ หากมีหน่วยงานใหม่ที่ยังไม่มีไฟล์ตรา */
  return (
    <svg viewBox="0 0 72 72" className={common} aria-hidden>
      <circle cx="36" cy="36" r="34" fill={accent} />
      <circle
        cx="36"
        cy="36"
        r="28"
        fill="none"
        stroke="#fde68a"
        strokeWidth="2.5"
        opacity="0.9"
      />
      <circle cx="36" cy="36" r="22" fill="#fff" opacity="0.94" />
      <path
        d="M36 18l3.5 9.5H50l-8 5.8 3 9.7L36 37.5 27 43l3-9.7-8-5.8h10.5L36 18z"
        fill={accent}
      />
    </svg>
  );
}
