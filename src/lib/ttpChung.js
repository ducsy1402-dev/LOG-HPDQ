// Điều hành TTP ↔ web chính: số liệu DÙNG CHUNG (anh Sỹ 19/12/2026). Hàm thuần nhận `api` để kiểm thử được.
//  · Đường biển của TTP = sản lượng thực tế cảng (hướng xuất, nhóm hàng NHOM_TTP); kế hoạch tháng = mục tiêu cảng xuất.
//  · Đường bộ của TTP = Đường bộ nhập / xuất của web chính (hướng xuất, nhóm hàng NHOM_TTP); kế hoạch tháng = kế hoạch đường bộ.
//  · Sức chứa = tổng sức chứa khả dụng các gian / lô kho hàng kiện.
// Số đường bộ trong file xuất bán của TTP được ghi sang web chính, CHỈ cho ngày (và kế hoạch tháng) web chính chưa có: số đã nhập ở web chính được giữ.
import { plain } from "./format";

export const NHOM_TTP = "Thép thành phẩm"; // anh Sỹ chốt 19/12/2026
const ngay10 = (x) => String(x).slice(0, 10);
const cong = (o, k, v) => { o[k] = (o[k] || 0) + (+v || 0); };

export async function docChungTTP(api, thang, kho) {
  const [cang, bo] = await Promise.all([api.docSanLuongThang("cang", thang).catch(() => null), api.docDuongBo([thang]).catch(() => null)]);
  const la = (r, h, cot) => r.huong === h && plain(r[cot]) === plain(NHOM_TTP);
  const cangXuat = {}, boXuat = {};
  for (const r of cang?.thucTe || []) if (la(r, "xuat", "loai_hang")) cong(cangXuat, ngay10(r.ngay), r.tan);
  for (const r of bo?.ngay || []) if (la(r, "xuat", "nhom_hang")) cong(boXuat, ngay10(r.ngay), r.tan);
  const kh = (rows, cot, loc) => { const x = (rows || []).filter(loc).reduce((s, r) => s + (+r.tan || 0), 0); return x > 0 ? x : null; };
  const sucChua = (kho?.dong || []).filter((d) => d.loai === "thanh_pham").reduce((s, d) => s + (+d.sucChua || 0), 0);
  return {
    nhom: NHOM_TTP,
    cangXuat, boXuat,
    cangKH: kh(cang?.mucTieu, "loai_hang", (r) => la(r, "xuat", "loai_hang")),
    boKH: kh(bo?.kh, "nhom_hang", (r) => r.thang === thang && la(r, "xuat", "nhom_hang")),
    sucChua: sucChua > 0 ? sucChua : null,
  };
}

// x: { thang, ngay: { "yyyy-mm-dd": tấn }, kh: tấn | null } → { ghi, giuNguyen, kh: "ghi" | "giu" | null }
export async function luuDuongBoTTP(api, { thang, ngay = {}, kh = null }) {
  const cu = await api.docDuongBo([thang]);
  if (!cu) throw new Error("Chưa chạy SQL 36 / 37 nên chưa ghi được đường bộ sang web chính");
  if (!cu.coHuong) throw new Error("Cần chạy SQL 37 để ghi đường bộ nhập / xuất sang web chính");
  const co = new Set(cu.ngay.filter((r) => r.huong === "xuat" && plain(r.nhom_hang) === plain(NHOM_TTP) && +r.tan > 0).map((r) => ngay10(r.ngay)));
  const ghi = Object.entries(ngay).filter(([d, t]) => !co.has(d) && +t > 0).map(([d, t]) => ({ ngay: d, nhom_hang: NHOM_TTP, huong: "xuat", tan: +t }));
  const khCo = cu.kh.some((r) => r.thang === thang && r.huong === "xuat" && plain(r.nhom_hang) === plain(NHOM_TTP) && +r.tan > 0);
  const khGhi = kh != null && !khCo && +kh > 0 ? [{ thang, nhom_hang: NHOM_TTP, huong: "xuat", tan: +kh }] : [];
  if (ghi.length || khGhi.length) await api.saveDuongBo({ ghi, kh: khGhi });
  return { ghi: ghi.length, giuNguyen: Object.keys(ngay).length - ghi.length, kh: khGhi.length ? "ghi" : kh != null ? "giu" : null };
}
