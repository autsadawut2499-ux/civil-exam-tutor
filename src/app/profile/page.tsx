import { ProfileScreen } from "@/components/profile/ProfileScreen";
import { buildPageMetadata } from "@/lib/seo/metadata";

export const metadata = buildPageMetadata({
  title: "โปรไฟล์",
  description: "โปรไฟล์ผู้ใช้งานในศูนย์รวมข้อสอบนายช่างโยธา",
  path: "/profile",
  noIndex: true,
});

export default function ProfilePage() {
  return <ProfileScreen />;
}
