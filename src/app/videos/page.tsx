import { redirect } from "next/navigation";

/** เส้นทางเก่า — ส่งต่อไปหน้าคลิปวิดีโอหลัก */
export default function VideosRedirectPage() {
  redirect("/media");
}
