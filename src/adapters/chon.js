// NƠI DUY NHẤT quyết định dùng adapter nào: ?demo (dữ liệu giả trong trình duyệt) hoặc Supabase. Đổi nhà cung cấp = sửa tại đây (và viết adapter mới).
// Hai store (Cảng / Kho / Danh mục và Thiết bị cơ giới) lấy api từ đây; giao diện không bao giờ import adapter trực tiếp.
import { DEMO } from "../config";
import { makeSupabaseApi } from "./supabase";
import { makeThietBiApi } from "./supabase/thietBi";
import { makeDemoApi } from "./demo/nap";

export const taoApiChinh = () => (DEMO ? makeDemoApi() : makeSupabaseApi());
export async function taoApiThietBi() { return DEMO ? (await import("./demo/thietBi")).demoApi() : makeThietBiApi(); }
