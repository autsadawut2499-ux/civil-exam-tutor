# แนวทางการออกข้อสอบ (ต่อกรม)

โฟลเดอร์นี้เก็บ **ไฟล์ต้นฉบับ** ที่คุณส่งทีละกรม (ถ้าต้องการ archive ใน repo)  
ข้อมูลจริงอยู่ใน Neon ตาราง `agency_exam_guideline_revisions` + `agency_exam_guideline_sections`

## กฎ

- **หนึ่งกรมต่อหนึ่งชุดแนวทาง** — ห้ามปนข้ามกรม
- อัปเดตได้: แก้ใน `draft` หรือสร้าง `revision` ใหม่แล้ว `publish`
- ยัง **ไม่** ใช้สร้างข้อสอบอัตโนมัติในรอบนี้

## ตัวอย่าง JSON ส่งเข้าระบบ

ดู [`example-agency-guideline.json`](example-agency-guideline.json)

```bash
npx tsx scripts/upsert-agency-exam-guideline.ts content/exam-guidelines/your-file.json
```

หรือ `POST /api/agencies/{slug}/exam-guidelines`