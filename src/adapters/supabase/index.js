// Adapter Supabase của web Cảng / Kho / Danh mục / Phân quyền: ghép các phần theo miền thành MỘT đối tượng api phẳng (giữ nguyên tên hàm cũ).
// Cùng tên miền với web Thiết bị cơ giới nên phiên đăng nhập (lưu trong trình duyệt) dùng chung. Hợp đồng: src/ports/hopDong.js.
import { supabase } from "./client";
import { taoPhien } from "./phien";
import { taoTaiDuLieu } from "./taiDuLieu";
import { taoCang } from "./cang";
import { taoSanLuong } from "./sanLuong";
import { taoKho } from "./kho";
import { taoDanhMuc } from "./danhMuc";
import { taoPhanQuyen } from "./phanQuyen";
import { taoDongBo } from "./dongBo";

export function makeSupabaseApi() {
  const sb = supabase();
  const now = () => new Date().toISOString();
  const ctx = { sb, now };
  return { ...taoPhien(ctx), ...taoTaiDuLieu(ctx), ...taoCang(ctx), ...taoSanLuong(ctx), ...taoKho(ctx), ...taoDanhMuc(ctx), ...taoPhanQuyen(ctx), ...taoDongBo(ctx) };
}
