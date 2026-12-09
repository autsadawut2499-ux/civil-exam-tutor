import { HOME_FAQS } from "@/lib/seo/schema";
import { ORGANIZATION, SITE_NAME, SITE_TAGLINE } from "@/lib/seo/site";

/** เนื้อหา E-E-A-T / FAQ ที่บอทอ่านได้บนหน้าแรก — ไม่เปลี่ยนโครงกริดหน่วยงาน */
export function HomeSeoSection() {
  return (
    <section className="home-seo-section" aria-labelledby="home-seo-heading">
      <h2 id="home-seo-heading" className="home-seo-title">
        เตรียมสอบนายช่างโยธาครบวงจร
      </h2>
      <p className="home-seo-lead">
        {SITE_TAGLINE} เลือกหน่วยงานด้านบนเพื่อเริ่มสร้างข้อสอบ
        หรือใช้เมนูคลิปติว เครื่องคิดเลข และ AI ที่ปรึกษาได้ทันที
      </p>

      <div className="home-seo-grid">
        <article className="home-seo-card">
          <h3 className="home-seo-card-title">แนวข้อสอบตามหน่วยงาน</h3>
          <p className="home-seo-card-text">
            สร้างชุดสอบปรนัยตามแนวทางของหน่วยงานราชการที่เกี่ยวข้องกับสายช่างโยธา
          </p>
        </article>
        <article className="home-seo-card">
          <h3 className="home-seo-card-title">กฎหมาย · คำนวณ · คลิปติว</h3>
          <p className="home-seo-card-text">
            ซ้อมเนื้อหาที่ออกบ่อย พร้อมเครื่องคิดเลขในแอปและคลิปวิดีโอแยกตามหน่วยงาน
          </p>
        </article>
        <article className="home-seo-card">
          <h3 className="home-seo-card-title">AI ที่ปรึกษา</h3>
          <p className="home-seo-card-text">
            ถามข้อสงสัยระหว่างเตรียมสอบได้ต่อเนื่อง เพื่อทบทวนจุดอ่อนก่อนลงสนามจริง
          </p>
        </article>
      </div>

      <div className="home-seo-faq">
        <h2 className="home-seo-faq-title">คำถามที่พบบ่อย</h2>
        <dl className="home-seo-faq-list">
          {HOME_FAQS.map((faq) => (
            <div key={faq.question} className="home-seo-faq-item">
              <dt>
                <h3 className="home-seo-faq-q">{faq.question}</h3>
              </dt>
              <dd className="home-seo-faq-a">{faq.answer}</dd>
            </div>
          ))}
        </dl>
      </div>

      <p className="home-seo-org">
        {SITE_NAME} พัฒนาโดย{" "}
        <strong>{ORGANIZATION.name}</strong> — {ORGANIZATION.description}
      </p>
    </section>
  );
}
