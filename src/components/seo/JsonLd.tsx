type JsonLdProps = {
  data: Record<string, unknown> | Array<Record<string, unknown>>;
};

/** JSON-LD สำหรับบอท — ฝังใน HTML จาก Server Component */
export function JsonLd({ data }: JsonLdProps) {
  const payload = Array.isArray(data)
    ? { "@context": "https://schema.org", "@graph": data }
    : data;

  return (
    <script
      type="application/ld+json"
      // JSON-LD ต้องเป็น string ใน script — ปลอดภัยเพราะเป็นข้อมูลที่เราสร้างเอง
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(payload).replace(/</g, "\\u003c"),
      }}
    />
  );
}
