// Đường bộ NHẬP / XUẤT (anh Sỹ 16/12/2026 gộp từ web HRC; 17/12/2026 thêm hướng nhập, SQL 36 + 37): hàng nhập / xuất bằng xe, không qua cảng.
//   • Kế hoạch THEO THÁNG (bảng ke_hoach_duong_bo) nằm chung bảng với mục tiêu cảng ở Kế hoạch dài hạn › Kế hoạch nhập hàng / xuất hàng (cột Đường bộ);
//   • Sản lượng THEO NGÀY (bảng xuat_duong_bo) nhập ở Sản lượng thực tế › tab Đường bộ nhập/xuất, theo các nhóm hàng có trong kế hoạch.
// Mỗi dòng có hướng "nhap" | "xuat"; dòng cũ (chưa có cột huong) là xuất. Số này KHÔNG cộng vào sản lượng qua cảng và không đổi biểu đồ nào có sẵn.
import { plain } from "./format";

export const HUONG_DB = [["nhap", "Nhập"], ["xuat", "Xuất"]];
export const huongCua = (r) => (r?.huong === "nhap" ? "nhap" : "xuat");
export const tenHuongDB = (h) => (h === "nhap" ? "nhập" : "xuất");
export const khoaNhomDB = (s) => plain(s).replace(/[^a-z0-9]+/g, " ").trim() || "(trong)";

// Cộng theo nhóm hàng (không phân biệt hoa thường / dấu) các dòng của một hướng: Map(khóa nhóm -> { nhom, tan }); nhom = chữ của dòng gặp đầu tiên
export function tongTheoNhomDB(rows, huong, tenTruong = "nhom_hang") {
  const m = new Map();
  for (const r of rows || []) {
    if (huongCua(r) !== huong) continue;
    const t = +r.tan; if (!Number.isFinite(t)) continue;
    const k = khoaNhomDB(r[tenTruong]), o = m.get(k) || { nhom: String(r[tenTruong] ?? "").trim() || "(chưa ghi nhóm)", tan: 0 };
    o.tan += t; m.set(k, o);
  }
  return m;
}

// Dán nhanh sản lượng thực tế: mỗi dòng "Ngày · Hướng (Nhập / Xuất) · Nhóm hàng · Tấn" (dòng tiêu đề được bỏ qua) -> { ok: [{ ngay, huong, nhom, tan }], loi }; chỉ ngày thuộc tháng
// docNgay(ô) trả yyyy-mm-dd hoặc null, docTan(ô) trả số hoặc null
export const docHuongDB = (s) => { const t = plain(s); return /^(nh|n$)/.test(t) ? "nhap" : /^(xu|x$)/.test(t) ? "xuat" : null; };
export function docBangDuongBo(bang, docNgay, docTan, thang) {
  const ok = [], loi = [];
  for (const r of bang) {
    const o = r.map((x) => String(x ?? "").trim()).filter((x) => x !== ""); if (!o.length) continue;
    const ngay = docNgay(o[0]);
    if (!ngay) { if (/\d/.test(o[0])) loi.push(`Ngày "${o[0]}" không đọc được`); continue; } // dòng tiêu đề (không có số) bỏ qua
    if (o.length < 4) { loi.push(`${o[0]}: cần đủ 4 cột Ngày, Hướng, Nhóm hàng, Tấn`); continue; }
    const huong = docHuongDB(o[1]), tan = docTan(o[3]), tag = `Ngày ${ngay.slice(8)}/${ngay.slice(5, 7)}`;
    if (ngay.slice(0, 7) !== thang) { loi.push(`${tag} ngoài tháng ${thang.slice(5)}/${thang.slice(0, 4)}`); continue; }
    if (!huong) { loi.push(`${tag}: hướng "${o[1]}" phải là Nhập hoặc Xuất`); continue; }
    if (tan == null || !(tan >= 0)) { loi.push(`${tag}: số tấn "${o[3]}" không hợp lệ`); continue; }
    ok.push({ ngay, huong, nhom: o[2], tan });
  }
  return { ok, loi };
}
