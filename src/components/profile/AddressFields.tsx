"use client";

type AddressValue = {
  houseNo: string;
  village: string;
  subdistrict: string;
  district: string;
  province: string;
};

type Props = {
  value: AddressValue;
  onChange: (next: AddressValue) => void;
  idPrefix?: string;
};

export function AddressFields({ value, onChange, idPrefix = "addr" }: Props) {
  function setField<K extends keyof AddressValue>(key: K, next: string) {
    onChange({ ...value, [key]: next });
  }

  return (
    <fieldset className="profile-address-fieldset">
      <legend className="profile-address-legend">ที่อยู่</legend>
      <div className="profile-address-grid">
        <label className="profile-field" htmlFor={`${idPrefix}-houseNo`}>
          <span className="profile-field-label">เลขที่</span>
          <input
            id={`${idPrefix}-houseNo`}
            type="text"
            autoComplete="address-line1"
            placeholder="เช่น 99/1"
            value={value.houseNo}
            onChange={(e) => setField("houseNo", e.target.value)}
            className="profile-field-input"
          />
        </label>

        <label className="profile-field" htmlFor={`${idPrefix}-village`}>
          <span className="profile-field-label">หมู่บ้าน</span>
          <input
            id={`${idPrefix}-village`}
            type="text"
            autoComplete="address-line2"
            placeholder="เช่น บ้านสวนทอง"
            value={value.village}
            onChange={(e) => setField("village", e.target.value)}
            className="profile-field-input"
          />
        </label>

        <label className="profile-field" htmlFor={`${idPrefix}-subdistrict`}>
          <span className="profile-field-label">ตำบล</span>
          <input
            id={`${idPrefix}-subdistrict`}
            type="text"
            autoComplete="address-level3"
            placeholder="ชื่อตำบล"
            value={value.subdistrict}
            onChange={(e) => setField("subdistrict", e.target.value)}
            className="profile-field-input"
          />
        </label>

        <label className="profile-field" htmlFor={`${idPrefix}-district`}>
          <span className="profile-field-label">อำเภอ</span>
          <input
            id={`${idPrefix}-district`}
            type="text"
            autoComplete="address-level2"
            placeholder="ชื่ออำเภอ"
            value={value.district}
            onChange={(e) => setField("district", e.target.value)}
            className="profile-field-input"
          />
        </label>

        <label
          className="profile-field profile-address-span-full"
          htmlFor={`${idPrefix}-province`}
        >
          <span className="profile-field-label">จังหวัด</span>
          <input
            id={`${idPrefix}-province`}
            type="text"
            autoComplete="address-level1"
            placeholder="ชื่อจังหวัด"
            value={value.province}
            onChange={(e) => setField("province", e.target.value)}
            className="profile-field-input"
          />
        </label>
      </div>
    </fieldset>
  );
}
