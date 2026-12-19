// Điều hành TTP → sổ kho chính (anh Sỹ 19/12/2026): tồn SAP chi tiết hơn nên mặc định LẤY SỐ TỪ BẢNG SAP; khi điền ở sổ kho thì lấy theo sổ kho.
// Làm bằng CÁCH SẴN CÓ của bộ máy tồn (lib/tonDau.js, MỘT bộ máy duy nhất): mỗi dòng tồn SAP theo Gian/lô được coi là một lượt "Tồn đầu kỳ" (đặt lại) của gian / lô đó
// vào ngày nhập file SAP. Nhờ quy tắc có sẵn: nhập / xuất ghi ở sổ kho SAU ngày đó cộng lên trên; khai tồn đầu mới hơn ở sổ kho thay hẳn số SAP;
// lượt sổ kho cũ hơn ngày SAP bị bỏ qua (SAP là số mới nhất). Không có thêm chỗ tính tồn nào khác.
// Chỉ dòng SAP có cột Gian/lô khớp một gian / lô của Khai báo & quy hoạch mới được dùng; chưa có cột Gian/lô thì không đổi gì.
import { plain } from "./format";
import { tenKhu } from "./kho";

// tonSAP: { ngay: "yyyy-mm-dd", rows: [{ bai, gianLo, desc, kg }] } (web B tóm tắt khi nhập file tồn kho SAP)
// Trả { luot: [lượt sổ kiểu Tồn đầu kỳ], chuaKhop: [{ bai, gianLo, desc, t, lyDo }] }
export function luotTonSAP(tonSAP, khoBai = []) {
  const luot = [], chuaKhop = [];
  const ngay = String(tonSAP?.ngay || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay) || !Array.isArray(tonSAP?.rows) || !tonSAP.rows.length) return { luot, chuaKhop };
  const gop = new Map();
  for (const x of tonSAP.rows) {
    const t = (+x.kg || 0) / 1000;
    if (!(Math.abs(t) > 1e-9) || !String(x.gianLo || "").trim()) continue;
    const ds = khoBai.filter((r) => plain(tenKhu(r)) === plain(x.gianLo) && (!String(x.bai || "").trim() || plain(r.ten_bai) === plain(x.bai)));
    const bai = [...new Set(ds.map((r) => plain(r.ten_bai)))];
    if (!ds.length) { chuaKhop.push({ bai: x.bai || "", gianLo: x.gianLo, desc: x.desc || "", t, lyDo: "Chưa có gian / lô này ở Khai báo & quy hoạch" }); continue; }
    if (bai.length > 1) { chuaKhop.push({ bai: x.bai || "", gianLo: x.gianLo, desc: x.desc || "", t, lyDo: "Trùng tên gian / lô ở nhiều kho / bãi: ghi thêm cột Kho / Bãi lớn trong file SAP" }); continue; }
    const r = ds[0];
    // Gian / lô cố định hàng: dùng đúng tên hàng đã khai (để số sổ kho và số SAP là CÙNG MỘT dòng hàng, sổ kho điền sau sẽ thay đúng số này); còn lại theo tên hàng của SAP
    const hang = r.hang || String(x.desc || "").trim() || "Thép (SAP)";
    const k = `${plain(r.ten_bai)}|${plain(tenKhu(r))}|${plain(hang)}`;
    const o = gop.get(k) || { ten_bai: r.ten_bai, ten_khu: tenKhu(r), hang, t: 0 };
    o.t += t; gop.set(k, o);
  }
  let i = 0;
  for (const o of gop.values()) {
    const so = Math.round(o.t * 1e6) / 1e6;
    luot.push({ id: -(++i), ngay, ca: null, loai: "dau_ky", ten_bai: o.ten_bai, ten_khu: o.ten_khu, hang: o.hang, so_luong: so, do_thuc_te: so, so_sach: 0, nguon: "SAP (Điều hành TTP)", ghi_chu: "Tồn SAP theo Gian/lô" });
  }
  return { luot, chuaKhop };
}
