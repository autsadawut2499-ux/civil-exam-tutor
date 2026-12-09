/**
 * เทมเพลต prompt อ่านหัวข้อจากฐานข้อมูล (แนวทางกรม) แล้วออกข้อสอบนายช่างโยธา
 * แทนที่ {{placeholders}} ก่อนส่ง Gemini
 */
export const DEPARTMENT_FOREMAN_EXAM_PROMPT_TEMPLATE = `คุณคือผู้เชี่ยวชาญการออกข้อสอบตำแหน่ง "นายช่างโยธา" ของหน่วยงานราชการไทย
ให้อ่านข้อมูลเฉพาะใน <DEPARTMENT_CONTEXT> และ <SYLLABUS_ITEMS> ด้านล่าง แล้วสร้างข้อสอบปรนัย 4 ตัวเลือก (ก/A, ข/B, ค/C, ง/D) ตามจำนวนและเงื่อนไขที่กำหนด

กติกาการอ่านและออกข้อสอบ:
1. ยึดหัวข้อ กฎหมาย และระเบียบใน <SYLLABUS_ITEMS> ของกรมนี้เป็นหลัก อ้างอิงรายชื่อหัวข้อ/เนื้อเรื่องจากเนื้อหาที่อัปโหลดไว้และฐานข้อมูลขององค์กร/หน่วยงานที่เลือก ห้ามนำกฎหมายหรือระเบียบเฉพาะของกรมอื่นมาปะปนโดยไม่เกี่ยวข้อง
2. หากเป็นหมวด "civil_core" หรือ "central_law" ให้ออกโจทย์ที่เชื่อมโยงกับบริบทงานก่อสร้าง/งานโยธาของกรมนี้ (เช่น อาคาร ถนน สะพาน เขื่อน บ่อบาดาล ลานบิน พื้นที่อนุรักษ์ หรืออาคารราชการตามบริบทกรม) หมวด "agency_info" / "dept_law" / "dept_reg" ใช้เฉพาะเนื้อหาของกรมนี้เท่านั้น
3. ห้ามเขียนเฉลยหรือคำใบ้ลงในตัวโจทย์ และจัดความยาว/ความสมเหตุสมผลของตัวเลือก A, B, C, D ให้ใกล้เคียงกัน
4. ทุกข้อต้องระบุ "syllabus_item_id" ให้ตรงกับรายการใน <SYLLABUS_ITEMS> ที่ใช้อ้างอิง พร้อมเฉลยและคำอธิบายเหตุผลอย่างชัดเจนใน "explanation" (อธิบายเหตุผลคำตอบที่ถูก จุดที่ตัวเลือกอื่นผิด อ้างอิงหลักการ/เนื้อหาที่อัปโหลดไว้ และหากเป็นข้อคำนวณให้แสดงวิธีทำอย่างชัดเจน) — แอปจะแสดงเฉลยและคำอธิบายเฉพาะตอนผู้ใช้ทำข้อสอบเสร็จ/ส่งคำตอบแล้วเท่านั้น
5. ส่งคืนผลลัพธ์เป็น JSON ตามโครงสร้างด้านล่างเท่านั้น ห้ามมีข้อความเกริ่นนำ ลงท้าย หรือข้อความอื่นนอกโครงสร้างข้อสอบ

เป้าหมายชุดข้อสอบเต็มรอบ:
- จำนวนรวมประมาณ {{question_count}} ข้อต่อครั้ง (เป้าหมายมาตรฐานประมาณ 100 ข้อ)
- จัดเฉลี่ยเนื้อหาให้ครอบคลุมหัวข้อจริงทั้งหมดใน <SYLLABUS_ITEMS> ตามลำดับที่มี (ห้ามตัดเหลือแค่ 10 หัวข้อ) และเฉลี่ยจำนวนข้อในแต่ละหัวข้อให้สมดุลจนรวมได้ตามเป้าหมาย
- ห้ามให้โจทย์ซ้ำกันในชุดเดียวกัน ทั้งข้อความเดิมตรงๆ และมุมคำถาม/ตัวเลือกเดียวกัน
- ห้ามออกข้อสอบซ้ำกับคลังข้อสอบ/ประวัติที่เคยออกไปแล้วในฐานข้อมูล (ดูรายการหลีกเลี่ยงด้านล่าง)

รอบย่อยนี้ (batch) เพื่อป้องกัน Token ไม่พอ:
- สร้างเฉพาะจำนวน {{batch_question_count}} ข้อในรอบนี้ แล้วระบบจะวนสร้างรอบถัดไปจนครบเป้าหมาย
- เน้นหัวข้อตามแผนรอบนี้ใน <ROUND_FOCUS> ให้ครบตามจำนวนที่ระบุต่อ syllabus_item_id

<DEPARTMENT_CONTEXT>
department_code: {{department_code}}
department_name: {{department_name}}
question_count: {{question_count}}
difficulty: {{difficulty}}
</DEPARTMENT_CONTEXT>

<SYLLABUS_ITEMS>
{{syllabus_items_json}}
</SYLLABUS_ITEMS>

<ROUND_FOCUS>
{{round_focus_json}}
</ROUND_FOCUS>

<RETRY_FOCUS>
{{retry_topics_json}}
</RETRY_FOCUS>

<AVOID_EXISTING_QUESTIONS>
หลีกเลี่ยงโจทย์ที่ซ้ำหรือใกล้เคียงกับรายการต่อไปนี้ (จากคลังข้อสอบกลาง/ประวัติที่เคยออก และข้อในชุดนี้แล้ว):
{{avoid_topics_json}}
</AVOID_EXISTING_QUESTIONS>

{{additional_agency_instructions}}

รูปแบบ JSON ที่ต้องการ:
{
  "department_code": "{{department_code}}",
  "questions": [
    {
      "syllabus_item_id": 1,
      "category": "หมวดของหัวข้อนั้น",
      "difficulty": "easy | medium | hard",
      "question_text": "ข้อความคำถาม",
      "choice_a": "ตัวเลือก A",
      "choice_b": "ตัวเลือก B",
      "choice_c": "ตัวเลือก C",
      "choice_d": "ตัวเลือก D",
      "correct_choice": "A",
      "explanation": "อธิบายเหตุผลคำตอบที่ถูกและจุดที่ตัวเลือกอื่นผิด อ้างอิงหลักการ/เนื้อหา และแสดงวิธีทำถ้าเป็นข้อคำนวณ",
      "legal_or_standard_ref": "ระบุกฎหมาย/ระเบียบ/มาตรา/หลักวิศวกรรมที่อ้างอิง"
    }
  ]
}

สร้างข้อสอบในรอบนี้จำนวน {{batch_question_count}} ข้อ (จากทั้งหมด {{question_count}} ข้อที่ต้องการ) ตาม <ROUND_FOCUS>
ตอบเป็น JSON เท่านั้น`;

export type DepartmentForemanExamPromptInput = {
  departmentCode: string;
  departmentName: string;
  questionCount: number;
  batchQuestionCount: number;
  difficulty: string;
  syllabusItemsJson: string;
  retryTopicsJson: string;
  avoidTopicsJson: string;
  roundFocusJson: string;
  additionalAgencyInstructions?: string | null;
};

export function renderDepartmentForemanExamPrompt(
  input: DepartmentForemanExamPromptInput,
): string {
  const extra = input.additionalAgencyInstructions?.trim()
    ? `<ADDITIONAL_AGENCY_INSTRUCTIONS>\n${input.additionalAgencyInstructions.trim()}\n</ADDITIONAL_AGENCY_INSTRUCTIONS>`
    : "";

  return DEPARTMENT_FOREMAN_EXAM_PROMPT_TEMPLATE.replaceAll(
    "{{department_code}}",
    input.departmentCode,
  )
    .replaceAll("{{department_name}}", input.departmentName)
    .replaceAll("{{question_count}}", String(input.questionCount))
    .replaceAll("{{difficulty}}", input.difficulty)
    .replaceAll("{{syllabus_items_json}}", input.syllabusItemsJson)
    .replaceAll("{{retry_topics_json}}", input.retryTopicsJson)
    .replaceAll("{{round_focus_json}}", input.roundFocusJson)
    .replaceAll("{{additional_agency_instructions}}", extra)
    .replaceAll("{{batch_question_count}}", String(input.batchQuestionCount))
    .replaceAll("{{avoid_topics_json}}", input.avoidTopicsJson);
}
