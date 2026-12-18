// Điều hành kho bãi CTH (anh Sỹ 17/12/2026): hàm thuần cho hai phần gộp từ web CTH của đồng nghiệp: CCDC và Kế hoạch kho bãi CTH
// (chỉ tiêu năm / tháng + lịch nhập - xuất từng đợt). ĐỘC LẬP với kho, sổ kho, kế hoạch kho, mục tiêu sản lượng của web chính: chỉ dùng dữ liệu ba bảng riêng cth_ccdc, cth_chi_tieu, cth_lich.
import { plain } from "./format";

// Mã bãi của CTH -> tên hiển thị (như web của họ)
export const TEN_BAI_CTH = { A1: "Bãi A1", A2: "Bãi A2", B: "Bãi B", C1: "Bãi C1", C2: "Bãi C2", D1: "Bãi D1", D2: "Bãi D2", E1: "Bãi E1", E2: "Bãi E2", F: "Kho F", G: "Kho G", H1: "Bãi H1", H2: "Bãi H2", H3: "Bãi H3", H4: "Bãi H4", "BTP B6": "Tiền phương bến 6", "BTP B7": "Tiền phương bến 7", BEN6: "Bến 6" };
export const tenBaiCth = (ma) => TEN_BAI_CTH[ma] || ma;
export const NHOM_CCDC_BAI = "bai", NHOM_CCDC_CANG = "cang";

// Khóa so khớp (không phân biệt hoa thường / dấu, "Kho G" = "G" = "Bãi G")
export const khoaBai = (s) => plain(s).replace(/^(bai|kho)\s*/, "").replace(/\s+/g, "");
export const khoaHang = (s) => plain(s).replace(/\s+/g, " ");
export const khoaDong = (bai, hang, chieu) => `${khoaBai(bai)}|${khoaHang(hang)}|${chieu}`;
export const namCua = (ngay) => +String(ngay || "").slice(0, 4) || 0;
export const thangCua = (ngay) => +String(ngay || "").slice(5, 7) || 0;
export const so12 = (a) => Array.from({ length: 12 }, (_, i) => Math.max(0, +(Array.isArray(a) ? a[i] : 0) || 0));

// Trạng thái một đợt: hoàn thành (đánh dấu hoặc đã thực hiện đủ), đang thực hiện (đã có số), kế hoạch
export function trangThaiDot(r) {
  const kl = +r.khoi_luong || 0, da = +r.da_thuc_hien || 0;
  if (r.hoan_thanh || (kl > 0 && da >= kl)) return "Hoàn thành";
  return da > 0 ? "Đang thực hiện" : "Kế hoạch";
}
export const conLaiDot = (r) => (trangThaiDot(r) === "Hoàn thành" ? 0 : Math.max(0, (+r.khoi_luong || 0) - (+r.da_thuc_hien || 0)));

// Các đợt điều độ THẬT (không tính dòng tham chiếu Excel)
export const dotThat = (lich) => (lich || []).filter((r) => !r.tham_chieu);
const trung = (r, bai, hang, chieu) => khoaBai(r.bai) === khoaBai(bai) && khoaHang(r.hang) === khoaHang(hang) && r.chieu === chieu;

// Khối lượng kế hoạch đã xếp lịch của (bãi, hàng, chiều) trong năm (và tháng nếu có); boId: bỏ đợt đang sửa
export function daXep(lich, { nam, thang = 0, bai, hang, chieu, boId = null }) {
  return dotThat(lich).filter((r) => r.id !== boId && trung(r, bai, hang, chieu) && namCua(r.ngay) === nam && (!thang || thangCua(r.ngay) === thang)).reduce((s, r) => s + (+r.khoi_luong || 0), 0);
}
// Thống kê một dòng chỉ tiêu: giao = có chỉ tiêu năm > 0
export function thongKeChiTieu(ct, lich) {
  const t12 = so12(ct.thang), annual = +ct.chi_tieu_nam || 0, giao = annual > 0, chia = t12.reduce((s, x) => s + x, 0);
  const dots = dotThat(lich).filter((r) => trung(r, ct.bai, ct.hang, ct.chieu) && namCua(r.ngay) === ct.nam);
  const booked = dots.reduce((s, r) => s + (+r.khoi_luong || 0), 0);
  return {
    giao, annual, t12, chia, chuaChia: giao ? annual - chia : null,
    daXep: booked, conLap: giao ? annual - booked : null,
    thucHien: dots.reduce((s, r) => s + (+r.da_thuc_hien || 0), 0),
    conLam: dots.reduce((s, r) => s + conLaiDot(r), 0),
  };
}
// Chỉ tiêu của một tháng và phần đã xếp lịch trong tháng đó
export function thongKeThang(ct, lich, thang) {
  const mt = so12(ct.thang)[thang - 1] || 0, xep = daXep(lich, { nam: ct.nam, thang, bai: ct.bai, hang: ct.hang, chieu: ct.chieu });
  return { mucTieu: mt, daXep: xep, conLai: mt > 0 ? mt - xep : null };
}
export const timChiTieu = (cts, { nam, bai, hang, chieu }) => (cts || []).find((x) => x.nam === nam && x.chieu === chieu && khoaBai(x.bai) === khoaBai(bai) && khoaHang(x.hang) === khoaHang(hang)) || null;

// Cảnh báo khi lưu một đợt: cộng thêm đợt này mà vượt chỉ tiêu tháng / năm (chỉ khi dòng chỉ tiêu có giao số > 0). Trả danh sách câu chữ ([] = ổn)
export function canhBaoVuot(cts, lich, dot) {
  const nam = namCua(dot.ngay), thang = thangCua(dot.ngay), ct = timChiTieu(cts, { nam, bai: dot.bai, hang: dot.hang, chieu: dot.chieu }), kl = +dot.khoi_luong || 0, out = [];
  if (!ct) return out;
  const q = { nam, bai: dot.bai, hang: dot.hang, chieu: dot.chieu, boId: dot.id ?? null };
  const th = so12(ct.thang)[thang - 1] || 0, xepT = daXep(lich, { ...q, thang }) + kl;
  if (th > 0 && xepT > th + 1e-7) out.push(`Tháng ${thang}: kế hoạch ${Math.round(xepT).toLocaleString("vi-VN")} t vượt chỉ tiêu tháng ${Math.round(th).toLocaleString("vi-VN")} t`);
  const xepN = daXep(lich, q) + kl;
  if ((+ct.chi_tieu_nam || 0) > 0 && xepN > ct.chi_tieu_nam + 1e-7) out.push(`Năm ${nam}: kế hoạch ${Math.round(xepN).toLocaleString("vi-VN")} t vượt chỉ tiêu năm ${Math.round(ct.chi_tieu_nam).toLocaleString("vi-VN")} t`);
  return out;
}
// Chia đều chỉ tiêu năm cho 12 tháng
export const chiaDeu12 = (annual) => { const a = +annual || 0; return Array.from({ length: 12 }, () => Math.round((a / 12) * 100) / 100); };

// ---------- Hộp Thêm / Sửa đợt điều độ: gợi ý phương án theo loại hàng, tự điền thiết bị / CCDC theo phương án (anh Sỹ 18/12/2026) ----------
// Khóa bãi cho việc đối chiếu giữa tên của web ("Bãi C1 CTH") và mã CTH ("C1" / "Bãi C1"): bỏ tiền tố Bãi / Kho và hậu tố CTH
export const khoaBaiPA = (s) => plain(s).replace(/^(bai|kho)\s*/, "").replace(/\s*cth$/, "").replace(/\s+/g, "");
// Thiết bị của một phương án dạng "C1 | Slab | Cổng trục [5]" = phần cuối bỏ "[số]"; không có dấu "|" thì lấy cả chữ ("cầu trục + xe nâng")
export function thietBiTuPA(pa) {
  const p = String(pa || "").split("|").map((x) => x.trim()).filter(Boolean);
  return (p.length >= 3 ? p[p.length - 1] : p.length === 1 ? p[0] : "").replace(/\s*\[\d+\]\s*$/, "").trim();
}
const hangKhop = (a, b) => { const x = khoaHang(a), y = khoaHang(b); return !!x && !!y && (x === y || x.includes(y) || y.includes(x)); };
// Danh sách phương án để chọn: lấy từ bảng Phương án sức chứa (paRows: dòng danh_muc_bang 'pa_suc_chua' đã mở data) và từ các đợt đã lập / dòng tham chiếu.
// hang trống = mọi hàng; có hang thì CHỈ giữ phương án của loại hàng đó (phương án không ghi hàng thì bỏ). Trả [{ ten, thiet_bi, bai, hang }], không trùng chữ.
export function phuongAnTheoHang({ paRows = [], lich = [], hang = "" }) {
  const ra = new Map();
  const them = (ten, bai, h, tb) => { const t = String(ten || "").trim(), k = plain(t); if (!t || ra.has(k)) return; if (hang && !hangKhop(h, hang)) return; ra.set(k, { ten: t, bai: bai || "", hang: h || "", thiet_bi: String(tb || "").trim() || thietBiTuPA(t) }); };
  for (const r of paRows) them(r.phuong_an || r.ma_pa, r.ten_bai, r.hang, r.thiet_bi);
  for (const r of lich) {
    const p = String(r.pa || "").split("|").map((x) => x.trim());
    them(r.pa, r.bai, r.hang || (p.length >= 3 ? p[1] : ""), r.thiet_bi);
  }
  return [...ra.values()].sort((a, b) => a.ten.localeCompare(b.ten, "vi", { numeric: true }));
}
// CCDC (danh mục theo bãi) của bãi: bỏ chính thiết bị của phương án (cổng trục...); có công năng ghi đúng loại hàng thì chỉ lấy các dòng đó. Trả chuỗi tên ngắn cách nhau ", "
export function ccdcCuaBai(ccdc, bai, hang = "", thietBi = "") {
  const k = khoaBaiPA(bai), tb = plain(thietBi);
  if (!k) return "";
  let ds = (ccdc || []).filter((r) => r.nhom === NHOM_CCDC_BAI && khoaBaiPA(r.khu) === k && !(tb && plain(r.ten).includes(tb)));
  const h = plain(hang);
  const dung = h ? ds.filter((r) => plain(r.cong_nang).includes(h)) : [];
  if (dung.length) ds = dung;
  return [...new Set(ds.map((r) => String(r.ten).split(",")[0].trim()).filter(Boolean))].join(", ");
}
