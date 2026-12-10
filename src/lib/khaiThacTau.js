// Khối lượng khai thác theo TÀU (anh Sỹ 09/12/2026, SQL 33): bảng Tên tàu · Nội dung (nhập / xuất) · Nhóm hàng · Bến · Khối lượng (kg) của một tháng chốt khối lượng.
// Biểu đồ "Cơ cấu sản lượng theo đơn vị Cảng" lấy số ở đây (cảng theo cột "Cảng trực thuộc" của bến), không còn lấy khối lượng chuyến tàu trên Linetime.
import { plain } from "./format";
import { thangTrongKy } from "./ky";

// "Nhập" / "Xuất" (không phân biệt dấu, hoa thường; chấp nhận "Hàng nhập", "N", "X") -> "nhap" | "xuat" | null
export function docNoiDung(s) {
  const t = plain(String(s ?? "")).trim();
  if (/^(n|nhap)\b/.test(t) || /\bnhap\b/.test(t)) return "nhap";
  if (/^(x|xuat)\b/.test(t) || /\bxuat\b/.test(t)) return "xuat";
  return null;
}
export const tenNoiDung = (nd) => (nd === "xuat" ? "Xuất" : nd === "nhap" ? "Nhập" : "");

// Chữ ở cột Bến (VD "8", "B08", "6CTH", "TL") -> mã bến trong Danh mục, hoặc null nếu không có bến nào khớp.
// Khớp theo thứ tự: mã bến · tên khác của bến (cột Tên khác, VD "1", "B1") · số đơn thuần -> "B" + số 2 chữ số (8 -> B08)
export function maBen(raw, berths) {
  const t = String(raw ?? "").trim();
  if (!t) return null;
  const ds = berths || [], k = plain(t);
  const theoMa = ds.find((b) => plain(String(b.ma)) === k);
  if (theoMa) return String(theoMa.ma);
  if (/^\d{1,2}$/.test(t)) {
    const m = `B${t.padStart(2, "0")}`, b = ds.find((x) => String(x.ma) === m);
    if (b) return m;
  }
  const khac = (b) => (Array.isArray(b.ten_khac) ? b.ten_khac : String(b.ten_khac ?? "").split(/[,;]/)).map((x) => plain(String(x))).filter(Boolean);
  const theoTen = ds.find((b) => khac(b).includes(k));
  return theoTen ? String(theoTen.ma) : null;
}

// Số kg đọc từ ô nhập ("3919101", "3.919.101", "3,919,101" đều được); trả null nếu không hợp lệ
export function docKg(v, docSo) {
  const n = typeof v === "number" ? v : docSo(v);
  return n != null && Number.isFinite(n) && n >= 0 ? n : null;
}

// Gom theo cảng cho biểu đồ cơ cấu: rows = các dòng khai_thac_tau của các tháng trong kỳ; cang(dòng) -> tên cảng (dùng cangCuaChuyen: đọc dòng.ben_ma);
// tyLe: Map tháng -> phần của tháng nằm trong kỳ (kỳ tuần chỉ lấy một phần của tháng; tháng / quý / năm là 1). huong "" = cả hai; loaiLoc = nhóm hàng ("" = mọi nhóm).
// Trả { ds: [{ ten, tong (tấn), loai: Map nhóm hàng -> tấn }], dsLoai: [nhóm hàng có trong kỳ] }; khối lượng đổi từ kg sang tấn.
export function tongTheoCang(rows, cang, { huong = "", loaiLoc = "", tyLe = null, khongCang = "(chưa khai báo)" } = {}) {
  const m = new Map(), loais = new Set();
  for (const r of rows || []) {
    const ty = tyLe ? tyLe.get(r.thang) ?? 0 : 1;
    if (!(ty > 0) || (huong && r.noi_dung !== huong)) continue;
    const loai = String(r.nhom_hang ?? "").trim() || "(chưa ghi)";
    loais.add(loai);
    if (loaiLoc && plain(loai) !== plain(loaiLoc)) continue;
    const t = ((+r.khoi_luong_kg || 0) / 1000) * ty;
    if (!(t > 0)) continue;
    const ten = cang(r), o = m.get(ten) || { ten, tong: 0, loai: new Map() };
    o.tong += t; o.loai.set(loai, (o.loai.get(loai) || 0) + t);
    m.set(ten, o);
  }
  return {
    ds: [...m.values()].sort((a, b) => (a.ten === khongCang) - (b.ten === khongCang) || b.tong - a.tong),
    dsLoai: [...loais].sort((a, b) => a.localeCompare(b, "vi")),
  };
}

// Các tháng giao với kỳ [tu, den): { thangs: ["2026-12"], tyLe: Map }
export function thangCuaKy(tu, den) {
  const ds = thangTrongKy(tu, den);
  return { thangs: ds.map((x) => x.thang), tyLe: new Map(ds.map((x) => [x.thang, x.tyLe])) };
}
