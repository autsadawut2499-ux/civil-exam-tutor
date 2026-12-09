# PWA และการโฮสต์

## ข้อกำหนดพื้นฐาน

| รายการ | เหตุผล |
|--------|--------|
| **HTTPS** | จำเป็นสำหรับ Service Worker และการติดตั้ง PWA (localhost ยกเว้นได้ตอนพัฒนา) |
| **ส่งไฟล์ static** | `/icons/*`, `/manifest.webmanifest`, `/serwist/sw.js` ต้องเข้าถึงได้โดยไม่ redirect ผิด |
| **Header แคช SW** | แนะนำ `Cache-Control: no-cache` หรือ `max-age=0` สำหรับ `sw.js` เพื่อให้อัปเดต SW ได้ทัน |

## ไอคอน

- ปัจจุบันใช้ SVG ที่ `public/icons/icon-192.svg` และ `icon-512.svg`
- **iOS รุ่นเก่า** อาจต้องการ PNG 180×180 สำหรับ `apple-touch-icon` — เพิ่ม `public/icons/icon-180.png` แล้วอัปเดต `metadata.icons.apple` ใน `src/app/layout.tsx`

## Service Worker (Serwist)

- ต้นฉบับ: `src/app/sw.ts` → build เป็น `/serwist/sw.js`
- **ไม่แคช** `/api/*` (NetworkOnly) — ข้อสอบและประวัติดึงสดจากเซิร์ฟเวอร์
- หน้าเอกสารแคชตาม `defaultCache` + fallback `/~offline`

## ติดตั้งแอป

- Android / Chrome desktop: แบนเนอร์ `beforeinstallprompt` ในหน้าแอป
- iOS Safari: Share → Add to Home Screen (คำแนะนำในแบนเนอร์)

## ผู้ใช้และประวัติ

- `localStorage`: session id, user key (`#` 12 ตัว), preferences
- Cookie: `civil_exam_session` (สำรอง session)
- Neon: `learner_profiles`, `exam_attempts`, `wrong_question_items` ผูก `anonymous_session_id`

## Vercel / Node

- ใช้ `next build` + `next start` ตามปกติ
- ตั้ง `GEMINI_API_KEY`, `DATABASE_URL` ใน env
- หลัง deploy ทดสอบ Lighthouse PWA และติดตั้งจาก Chrome DevTools → Application → Manifest