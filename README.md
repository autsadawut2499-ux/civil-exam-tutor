# ติวข้อสอบนายช่างโยธา (PWA)

โปรเจกต์แยกอิสระ สำหรับสร้างคลังข้อสอบจาก JSON ผ่าน Gemini เก็บใน Neon ทำชุดสูงสุด 200 ข้อแบบส่งครบก่อนเฉลย และแยกรายวิชาไม่ปนกัน

## ตั้งค่า

1. สร้าง Neon database บนเว็บ
2. คัดลอก `.env.example` → `.env.local` แล้วใส่ `DATABASE_URL`, `GEMINI_API_KEY`
3. รัน migration: `npm run db:push` (หรือ `npm run db:migrate` หลัง generate)
4. `npm run dev`

## สคริปต์

| คำสั่ง | ใช้ทำอะไร |
|--------|-----------|
| `npm run dev` | พัฒนา |
| `npm run build` | build production |
| `npm run db:push` | สร้าง/อัปเดตตารางบน Neon |

## โครงสร้างหลัก

- `content/civil/` — JSON เนื้อหาต้นฉบับ (1 วิชาต่อไฟล์)
- `src/modules/generation` — Gemini → บันทึกข้อสอบลง Neon อัตโนมัติ
- `src/modules/exam` — ทำข้อสอบ / ส่งชุด / ให้คะแนน (ไม่เฉลยระหว่างทำ)
- `src/modules/review` — คิวข้อผิดแยกตามวิชา
- `src/app/sw.ts` + `manifest.ts` — PWA

## หมวดวิชาชีพงานโยธา (10 รายวิชา)

ตอนนี้เปิดเฉพาะ track `professional-civil` — **ยังไม่รวมกฎหมายหรือระเบียบราชการ**

| ลำดับ | slug | ชื่อวิชา |
|------:|------|----------|
| 1 | `mechanics-materials` | กลศาสตร์วิศวกรรม / กลศาสตร์วัสดุ |
| 2 | `construction-surveying` | การสำรวจก่อสร้าง |
| 3 | `construction-drawing` | การเขียนแบบและอ่านแบบก่อสร้าง |
| 4 | `materials-concrete-technology` | วัสดุก่อสร้างและคอนกรีตเทคโนโลยี |
| 5 | `structural-design` | การออกแบบโครงสร้าง (ค.ส.ล. / เหล็ก / ไม้) |
| 6 | `soil-mechanics-foundations` | ปฐพีกลศาสตร์และงานฐานราก |
| 7 | `construction-methods` | เทคนิคและวิธีการก่อสร้าง |
| 8 | `construction-quality-control` | การควบคุมงานก่อสร้าง |
| 9 | `quantity-estimating` | การถอดแบบและประมาณราคา |
| 10 | `construction-safety` | ความปลอดภัยในการทำงานก่อสร้าง |

หลังตั้งค่า Neon: `npm run db:push` แล้ว `npm run db:seed-professional`

## แนวทางการออกข้อสอบ (ต่อกรม)

เก็บแยกกรมใน Neon — **ห้ามปนข้ามกรม** ยังไม่สร้างข้อสอบอัตโนมัติ

| ตาราง | บทบาท |
|--------|--------|
| `agency_exam_guideline_revisions` | รุ่นแนวทางต่อกรม (`draft` / `published` / `archived`) |
| `agency_exam_guideline_sections` | หัวข้อย่อย — เพิ่ม/แก้ทีละส่วนได้ |

- ดูความพร้อมทุกกรม: `GET /api/exam-guidelines/readiness`
- ดู/บันทึกกรมหนึ่ง: `GET|POST /api/agencies/{slug}/exam-guidelines`
- ตัวอย่างไฟล์: [`content/exam-guidelines/example-agency-guideline.json`](content/exam-guidelines/example-agency-guideline.json)
- CLI: `npm run db:upsert-guideline -- content/exam-guidelines/your-file.json`

## คลังคู่มือข้อสอบ (exam_guide_banks)

นำเข้าจาก `Documents\exam_bank` แยกกลุ่มชัดเจน ไม่ปนวิชา:

| กลุ่ม | ไฟล์ |
|--------|------|
| `professional_trade` | วิชาก่อสร้าง/ช่าง/งบประมาณ 9 ไฟล์ |
| `law_regulations` | กฎหมาย/ระเบียบ/พัสดุ 3 ไฟล์ (ใช้ร่วมหลายกรมภายหลัง) |
| `agency_specific` | อัยการ (`oag`) 2 ไฟล์ พ.ร.บ. ฝ่ายอัยการ |

```bash
npm run db:import-exam-bank
# หรือระบุโฟลเดอร์: npx tsx scripts/import-exam-bank.ts "C:\path\to\exam_bank"
```

สำเนาไฟล์เก็บใน `content/exam-bank/imported/` · API: `GET /api/exam-banks`

## หน่วยงานระดับกรม (28 หน่วย)

เตรียมตำแหน่ง **นายช่างโยธา** และช่องว่างกฎหมาย/ระเบียบ 3 ช่องต่อกรม (`agency_laws`, `agency_regulations`, `exam_criteria`) — **ไม่ใส่เนื้อหา** จนกว่าจะป้อนจริง

| ตาราง | บทบาท |
|--------|--------|
| `agencies` | รายชื่อกรม (ดู catalog ใน `src/modules/agencies/catalog.ts`) |
| `agency_exam_positions` | ตำแหน่งสอบต่อกรม (`foreman-civil`, สถานะ `vacant`) |
| `agency_regulation_slots` | ช่องกฎหมาย/ระเบียบต่อกรม (`payload` ว่าง) |

คลังข้อสอบวิชาชีพ: `questions.agency_id IS NULL`  
ข้อสอบ/ชุดเฉพาะกรม: ตั้ง `agency_id` เมื่อป้อนข้อมูล — ห้ามปนกรมในชุดเดียว

```bash
npm run db:seed-agencies
# หรือ
npm run db:seed
```

หน้า UI: `/agencies` · API: `GET /api/agencies`

## สคีมา Neon (สรุป)

- `curriculum_tracks` — หมวดหลัก (ตอนนี้ `professional-civil`)
- `subjects` — รายวิชาใน track + `sort_order`
- `questions` — คลังข้อ (`image_url`, `svg_code`, `subject_id`)
- `question_sets` / `question_set_items` — ชุดสอบต่อวิชา
- `exam_attempts` / `attempt_answers` — ประวัติทำข้อสอบ
- `wrong_question_items` — คิวข้อผิดแยก `subject_id` สำหรับทวน

## กฎรายวิชา

- ทุก `questions` และ `question_sets` ผูก `subject_id` ใน track เดียวกัน
- ชุดสอบตรวจว่าไม่มีข้อจากวิชาอื่นปนก่อนเริ่มทำ
- JSON สร้างข้อสอบต้องใช้ `subject.slug` จาก 10 วิชาข้างต้นเท่านั้น