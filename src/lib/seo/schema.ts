import {
  absoluteUrl,
  DEFAULT_LOGO,
  ORGANIZATION,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TAGLINE,
} from "@/lib/seo/site";

export type BreadcrumbItem = {
  name: string;
  path: string;
};

export type FaqItem = {
  question: string;
  answer: string;
};

function orgId() {
  return `${absoluteUrl("/")}#organization`;
}

function websiteId() {
  return `${absoluteUrl("/")}#website`;
}

export function organizationSchema() {
  return {
    "@type": "Organization",
    "@id": orgId(),
    name: ORGANIZATION.name,
    legalName: ORGANIZATION.legalName,
    description: ORGANIZATION.description,
    url: absoluteUrl("/"),
    logo: {
      "@type": "ImageObject",
      url: absoluteUrl(DEFAULT_LOGO),
    },
    brand: {
      "@type": "Brand",
      name: SITE_NAME,
    },
  };
}

export function websiteSchema() {
  return {
    "@type": "WebSite",
    "@id": websiteId(),
    name: SITE_NAME,
    alternateName: SITE_TAGLINE,
    url: absoluteUrl("/"),
    description: SITE_DESCRIPTION,
    inLanguage: "th-TH",
    publisher: { "@id": orgId() },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${absoluteUrl("/exam")}?agency={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function faqPageSchema(faqs: FaqItem[]) {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

/** หน้าสร้าง/ทำข้อสอบเตรียมสอบ */
export function quizSchema(input?: {
  name?: string;
  description?: string;
  path?: string;
}) {
  return {
    "@type": "Quiz",
    name: input?.name ?? `แบบทดสอบเตรียมสอบนายช่างโยธา · ${SITE_NAME}`,
    description:
      input?.description ??
      "สร้างชุดข้อสอบปรนัยตามแนวทางหน่วยงานราชการด้วย AI สำหรับเตรียมสอบนายช่างโยธา",
    url: absoluteUrl(input?.path ?? "/exam"),
    educationalLevel: "Professional certification preparation",
    inLanguage: "th-TH",
    learningResourceType: "Practice quiz",
    provider: { "@id": orgId() },
    isAccessibleForFree: true,
  };
}

export function courseSchema(input?: {
  name?: string;
  description?: string;
  path?: string;
}) {
  return {
    "@type": "Course",
    name: input?.name ?? `คอร์สเตรียมสอบนายช่างโยธา · ${SITE_NAME}`,
    description:
      input?.description ??
      "เส้นทางการเตรียมสอบนายช่างโยธาครบวงจร: แนวข้อสอบตามกรม กฎหมาย คำนวณ คลิปติว และ AI ที่ปรึกษา",
    url: absoluteUrl(input?.path ?? "/"),
    provider: {
      "@type": "Organization",
      "@id": orgId(),
      name: ORGANIZATION.name,
    },
    inLanguage: "th-TH",
    isAccessibleForFree: true,
  };
}

export function serviceSchema(input: {
  name: string;
  description: string;
  path: string;
  serviceType?: string;
}) {
  return {
    "@type": "Service",
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    serviceType: input.serviceType ?? "Educational service",
    provider: { "@id": orgId() },
    areaServed: "TH",
    availableLanguage: "th",
  };
}

export function collectionPageSchema(input: {
  name: string;
  description: string;
  path: string;
}) {
  return {
    "@type": "CollectionPage",
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    isPartOf: { "@id": websiteId() },
    about: {
      "@type": "Thing",
      name: "การสอบนายช่างโยธา",
    },
  };
}

export function webApplicationSchema(input: {
  name: string;
  description: string;
  path: string;
  applicationCategory?: string;
}) {
  return {
    "@type": "WebApplication",
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    applicationCategory: input.applicationCategory ?? "EducationalApplication",
    operatingSystem: "Any",
    browserRequirements: "Requires JavaScript",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "THB",
    },
    provider: { "@id": orgId() },
  };
}

export function webPageSchema(input: {
  name: string;
  description: string;
  path: string;
}) {
  return {
    "@type": "WebPage",
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    isPartOf: { "@id": websiteId() },
    about: {
      "@type": "Thing",
      name: "การสอบนายช่างโยธา",
    },
    inLanguage: "th-TH",
  };
}

export function buildGraph(
  nodes: Array<Record<string, unknown>>,
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@graph": nodes,
  };
}

export const HOME_FAQS: FaqItem[] = [
  {
    question: "ศูนย์รวมข้อสอบนายช่างโยธาคืออะไร?",
    answer:
      "เป็นเว็บแอปเตรียมสอบนายช่างโยธาโดย Dechasawat Group ครอบคลุมการสร้างข้อสอบตามหน่วยงานราชการ การซ้อมกฎหมายและคำนวณ คลิปติว และ AI ที่ปรึกษาในที่เดียว",
  },
  {
    question: "สร้างข้อสอบตามหน่วยงานได้อย่างไร?",
    answer:
      "เลือกหน่วยงานจากหน้าแรก ระบบจะดึงแนวทาง/รายวิชาของหน่วยงานนั้น แล้วให้ AI สร้างข้อสอบปรนัยสำหรับซ้อมก่อนสอบจริง",
  },
  {
    question: "มีคลิปติวและเครื่องคิดเลขไหม?",
    answer:
      "มีหน้าคลิปวิดีโอแยกตามหน่วยงาน และมีเครื่องคิดเลขวิทยาศาสตร์ในแอปสำหรับซ้อมส่วนคำนวณ",
  },
  {
    question: "ใครเป็นผู้พัฒนาเว็บนี้?",
    answer:
      "พัฒนาโดย Dechasawat Group เพื่อสนับสนุนผู้เตรียมสอบนายช่างโยธาให้เข้าถึงแนวข้อสอบและสื่อติวได้อย่างเป็นระบบ",
  },
];
