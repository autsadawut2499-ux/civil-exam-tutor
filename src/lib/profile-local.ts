export type LocalProfile = {
  name: string;
  phone: string;
  photoDataUrl: string;
  houseNo: string;
  village: string;
  subdistrict: string;
  district: string;
  province: string;
  /** บรรทัดที่อยู่รวม — สร้างจากช่องย่อยเสมอ ไม่เก็บ null */
  address: string;
};

export const PROFILE_STORAGE_KEY = "civil-exam-profile-v4";
const LEGACY_PROFILE_STORAGE_KEYS = [
  "civil-exam-profile-v1",
  "civil-exam-profile-v2",
  "civil-exam-profile-v3",
] as const;
export const PROFILE_CHANGED_EVENT = "civil-exam-profile-changed";

export const EMPTY_PROFILE: LocalProfile = {
  name: "",
  phone: "",
  photoDataUrl: "",
  houseNo: "",
  village: "",
  subdistrict: "",
  district: "",
  province: "",
  address: "",
};

function asText(value: unknown): string {
  if (typeof value !== "string") {
    return "";
  }
  return value;
}

export function formatAddressLine(parts: {
  houseNo?: string;
  village?: string;
  subdistrict?: string;
  district?: string;
  province?: string;
}): string {
  const houseNo = asText(parts.houseNo).trim();
  const village = asText(parts.village).trim();
  const subdistrict = asText(parts.subdistrict).trim();
  const district = asText(parts.district).trim();
  const province = asText(parts.province).trim();

  const chunks: string[] = [];
  if (houseNo) {
    chunks.push(`เลขที่ ${houseNo}`);
  }
  if (village) {
    chunks.push(`หมู่บ้าน${village}`);
  }
  if (subdistrict) {
    chunks.push(`ต.${subdistrict}`);
  }
  if (district) {
    chunks.push(`อ.${district}`);
  }
  if (province) {
    chunks.push(`จ.${province}`);
  }
  return chunks.join(" ");
}

export function normalizeProfile(
  raw: Partial<LocalProfile> | null | undefined,
): LocalProfile {
  const houseNo = asText(raw?.houseNo).trim();
  const village = asText(raw?.village).trim();
  const subdistrict = asText(raw?.subdistrict).trim();
  const district = asText(raw?.district).trim();
  const province = asText(raw?.province).trim();

  let addressParts = {
    houseNo,
    village,
    subdistrict,
    district,
    province,
  };

  /* migrate legacy single-line address into province if structured fields empty */
  const legacyAddress = asText(raw?.address).trim();
  if (
    legacyAddress &&
    !houseNo &&
    !village &&
    !subdistrict &&
    !district &&
    !province
  ) {
    addressParts = {
      houseNo: "",
      village: "",
      subdistrict: "",
      district: "",
      province: legacyAddress,
    };
  }

  return {
    name: asText(raw?.name).trim(),
    phone: asText(raw?.phone).trim(),
    photoDataUrl: asText(raw?.photoDataUrl).trim(),
    ...addressParts,
    address: formatAddressLine(addressParts),
  };
}

export function isProfileComplete(
  profile: LocalProfile | null | undefined,
): boolean {
  if (!profile) {
    return false;
  }
  const p = normalizeProfile(profile);
  return (
    p.name.length > 0 &&
    p.phone.length > 0 &&
    p.photoDataUrl.length > 0 &&
    p.houseNo.length > 0 &&
    p.village.length > 0 &&
    p.subdistrict.length > 0 &&
    p.district.length > 0 &&
    p.province.length > 0
  );
}

export function readLocalProfile(): LocalProfile {
  if (typeof window === "undefined") {
    return { ...EMPTY_PROFILE };
  }
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      return normalizeProfile(JSON.parse(raw) as Partial<LocalProfile>);
    }

    for (const legacyKey of LEGACY_PROFILE_STORAGE_KEYS) {
      const legacyRaw = localStorage.getItem(legacyKey);
      if (!legacyRaw) {
        continue;
      }
      const legacy = normalizeProfile(
        JSON.parse(legacyRaw) as Partial<LocalProfile>,
      );
      localStorage.removeItem(legacyKey);
      if (isProfileComplete(legacy)) {
        writeLocalProfile(legacy);
        return legacy;
      }
    }

    return { ...EMPTY_PROFILE };
  } catch {
    return { ...EMPTY_PROFILE };
  }
}

export function writeLocalProfile(profile: LocalProfile): LocalProfile {
  const next = normalizeProfile(profile);
  localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
  for (const legacyKey of LEGACY_PROFILE_STORAGE_KEYS) {
    localStorage.removeItem(legacyKey);
  }
  window.dispatchEvent(
    new CustomEvent(PROFILE_CHANGED_EVENT, { detail: next }),
  );
  return next;
}

export function clearLocalProfileDrafts(): void {
  if (typeof window === "undefined") {
    return;
  }
  localStorage.removeItem(PROFILE_STORAGE_KEY);
  for (const legacyKey of LEGACY_PROFILE_STORAGE_KEYS) {
    localStorage.removeItem(legacyKey);
  }
  window.dispatchEvent(
    new CustomEvent(PROFILE_CHANGED_EVENT, { detail: { ...EMPTY_PROFILE } }),
  );
}

/** Resize large photos so localStorage / DB stays usable on mobile. */
export function readImageAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("อ่านรูปไม่สำเร็จ"));
    reader.onload = () => {
      const raw = String(reader.result ?? "");
      if (!raw.startsWith("data:image/")) {
        reject(new Error("ไฟล์ไม่ใช่รูปภาพ"));
        return;
      }
      if (file.size <= 900_000) {
        resolve(raw);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxSide = 960;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(raw);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => reject(new Error("โหลดรูปไม่สำเร็จ"));
      img.src = raw;
    };
    reader.readAsDataURL(file);
  });
}
