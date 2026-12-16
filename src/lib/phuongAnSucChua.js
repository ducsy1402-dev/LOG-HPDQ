// Phương án sức chứa kho / bãi (anh Sỹ 16/12/2026, gộp từ web CTH của đồng nghiệp: "Định mức phương án").
// Mỗi dòng = một phương án xếp hàng của một kho / bãi: hàng, cách xếp, thiết bị, sức chứa (tấn). Các phương án của cùng một bãi KHÔNG cộng dồn (mỗi phương án là một cách xếp khác nhau).
// Chỉ để THAM KHẢO: không đổi sức chứa khả dụng của gian / lô mà web dùng tính % lấp đầy (anh Sỹ chốt 16/12/2026).
// Lưu ở bảng danh_muc_bang (bang = 'pa_suc_chua', cùng bảng với thông số / định mức cẩu): không cần bảng mới, chỉ cần SQL 35 để người có quyền sửa Danh mục kho bãi ghi được.
import { khoaTenBai } from "@/lib/kho";
import { plain } from "@/lib/format";

export const KHOA_PA = "pa_suc_chua";
// Cột: [khóa, tên cột, loại (text | so), độ rộng]; cột đầu (ma_pa) là khóa nhận dạng khi nhập Excel
export const PA_BANG = {
  [KHOA_PA]: {
    ten: "Phương án sức chứa", nhom: "kho",
    cot: [
      ["ma_pa", "Mã PA", "text"], ["ten_bai", "Kho / bãi", "text"], ["hang", "Loại hàng", "text"], ["phuong_an", "Phương án xếp", "text"],
      ["thiet_bi", "Thiết bị", "text"], ["suc_chua_goc", "Sức chứa gốc (tấn)", "so"], ["suc_chua", "Sức chứa quy đổi (tấn)", "so"],
      ["dien_tich", "Diện tích (m²)", "so"], ["tai_nen", "Tải nền", "text"], ["kich_thuoc", "Kích thước", "text"], ["so_cuon", "Số cuộn", "so"],
      ["trang_thai", "Trạng thái", "text"], ["nguon", "Nguồn", "text"], ["ghi_chu", "Ghi chú", "text"],
    ],
  },
};

// Kho / bãi trong Khai báo & quy hoạch ứng với tên ghi ở phương án (so không phân biệt hoa thường / dấu / ký tự lạ)
export const gianLoCuaBai = (khoBai, tenBai) => { const k = khoaTenBai(tenBai); return k ? (khoBai || []).filter((r) => khoaTenBai(r.ten_bai) === k) : []; };

// So phương án với sức chứa khả dụng của các gian / lô cùng kho / bãi: { tongKhaDung, soGianLo, chenh } (chenh = sức chứa phương án − tổng khả dụng; null nếu thiếu số)
export function soSanhPA(pa, khoBai, sucChuaOf) {
  const dong = gianLoCuaBai(khoBai, pa.ten_bai), tong = dong.reduce((s, r) => s + (sucChuaOf(r).tan || 0), 0), coSo = dong.some((r) => sucChuaOf(r).tan != null);
  const sc = Number.isFinite(+pa.suc_chua) && pa.suc_chua !== null && pa.suc_chua !== "" ? +pa.suc_chua : null;
  return { dong, soGianLo: dong.length, tongKhaDung: coSo ? tong : null, chenh: coSo && sc != null ? sc - tong : null, sucChuaPA: sc };
}

// Kiểm tra trước khi lưu: mã PA không trùng (không phân biệt hoa thường / dấu), có kho / bãi và loại hàng, sức chứa không âm
export function kiemTraPA(rows) {
  const thay = new Map();
  for (const r of rows) {
    const ma = String(r.ma_pa ?? "").trim(), bai = String(r.ten_bai ?? "").trim(), hang = String(r.hang ?? "").trim();
    if (!ma) return "Có dòng chưa có Mã PA";
    if (!bai) return `PA "${ma}": chưa chọn kho / bãi`;
    if (!hang) return `PA "${ma}": chưa ghi loại hàng`;
    for (const k of ["suc_chua_goc", "suc_chua", "dien_tich", "so_cuon"]) if (r[k] != null && r[k] !== "" && !(+r[k] >= 0)) return `PA "${ma}": số không hợp lệ`;
    const key = plain(ma);
    if (thay.has(key) && thay.get(key) !== (r.id ?? ma)) return `Mã PA "${ma}" bị trùng`;
    thay.set(key, r.id ?? ma);
  }
  return null;
}

// ---------- Đợt 2 (16/12/2026): gộp tên kho / bãi của web CTH với Danh mục kho bãi ----------
// Mã bãi trong web CTH (C1, D2, Kho G…) → tên khai báo ở Danh mục (Bãi C1 CTH, Kho G…). CHỈ đổi khi tên đích CÓ trong Danh mục; không có thì giữ nguyên chữ nhập và báo "chưa khớp".
// KHÔNG tự ghép: A1, A2 (web này chỉ có "Bãi A CTH", chưa rõ A1 / A2 là gì), H1–H4, BTP B6, BTP B7 (web này chưa có) → để anh Sỹ khai báo ở Danh mục › Khai báo & quy hoạch.
export const TEN_BAI_CTH = { a: "Bãi A CTH", b: "Bãi B CTH", c1: "Bãi C1 CTH", c2: "Bãi C2 CTH", d1: "Bãi D1 CTH", d2: "Bãi D2 CTH", e1: "Bãi E1 CTH", e2: "Bãi E2 CTH", f: "Kho F", g: "Kho G" };
// ten: chữ người nhập; dsTenBai: các tên kho / bãi có trong Danh mục. Trả { ten, khop: true / false, doi: true nếu đã đổi sang tên Danh mục }
export function chuanHoaTenBai(ten, dsTenBai) {
  const goc = String(ten ?? "").trim(); if (!goc) return { ten: goc, khop: false, doi: false };
  const k = khoaTenBai(goc), co = (dsTenBai || []).find((t) => khoaTenBai(t) === k);
  if (co) return { ten: co, khop: true, doi: co !== goc };
  const bo = k.replace(/^(bai|kho)/, ""), dich = TEN_BAI_CTH[bo] || TEN_BAI_CTH[k], tim = dich && (dsTenBai || []).find((t) => khoaTenBai(t) === khoaTenBai(dich));
  return tim ? { ten: tim, khop: true, doi: true } : { ten: goc, khop: false, doi: false };
}
// Các tên kho / bãi trong các phương án chưa khớp Danh mục (mỗi tên một lần)
export const tenBaiChuaKhop = (rows, dsTenBai) => [...new Set((rows || []).map((r) => String(r.ten_bai ?? "").trim()).filter((t) => t && !chuanHoaTenBai(t, dsTenBai).khop))];
