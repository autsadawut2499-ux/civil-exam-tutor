import { DEFAULT_MOCK_USER } from "@/lib/mock-user";

export function ProfileScreen() {
  return (
    <div className="profile-screen">
      <div className="profile-body">
        <div className="profile-avatar-wrap">
          <div className="profile-avatar-ring">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={DEFAULT_MOCK_USER.photoUrl}
              alt="รูปโปรไฟล์"
              className="profile-avatar-img"
            />
          </div>
        </div>

        <ul className="profile-info-list">
          <li className="profile-info-row">
            <span className="profile-info-icon profile-info-icon-blue" aria-hidden>
              <PersonIcon />
            </span>
            <p className="profile-info-text">
              <span className="profile-info-label">ชื่อ</span>
              <span className="profile-info-value">
                {DEFAULT_MOCK_USER.displayName}
              </span>
            </p>
          </li>
          <li className="profile-info-row">
            <span
              className="profile-info-icon profile-info-icon-purple"
              aria-hidden
            >
              <PinIcon />
            </span>
            <p className="profile-info-text">
              <span className="profile-info-label">ที่อยู่</span>
              <span className="profile-info-value">
                {DEFAULT_MOCK_USER.address}
              </span>
            </p>
          </li>
          <li className="profile-info-row">
            <span className="profile-info-icon profile-info-icon-blue" aria-hidden>
              <PhoneIcon />
            </span>
            <p className="profile-info-text">
              <span className="profile-info-label">เบอร์โทร</span>
              <span className="profile-info-value">{DEFAULT_MOCK_USER.phone}</span>
            </p>
          </li>
        </ul>

        <p className="profile-photo-hint">
          ใช้งานข้อสอบ ประวัติ และฟีเจอร์อื่นได้ทันที โดยไม่ต้องลงชื่อเข้าใช้
        </p>
      </div>
    </div>
  );
}

function PersonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="8" r="3.5" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M5 19.5c1.6-3.2 4-4.8 7-4.8s5.4 1.6 7 4.8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function PinIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M12 21s7-5.4 7-11a7 7 0 10-14 0c0 5.6 7 11 7 11z"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <circle cx="12" cy="10" r="2.2" fill="currentColor" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M7.5 3.5h3l1.2 4.2-1.8 1.2a12.5 12.5 0 005.2 5.2l1.2-1.8 4.2 1.2v3A2 2 0 0118.5 20 14.5 14.5 0 013.5 5a2 2 0 012-1.5h2z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}
