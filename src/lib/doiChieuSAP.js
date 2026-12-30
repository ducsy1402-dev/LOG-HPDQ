// Đối chiếu tồn SAP (Điều hành TTP) với sổ kho theo gian / lô (anh Sỹ 19/12/2026). CHỈ ĐỌC, không ghi gì.
// Dùng đúng các hàm của bộ máy tồn: tồn SAP = lượt "Tồn đầu kỳ" do luotTonSAP dựng; tồn sổ kho = tonKhoTheoSo chỉ trên sổ (không có SAP);
// tồn đang dùng = tồn của `kho` (đã gộp SAP + sổ kho theo quy tắc tồn đầu kỳ).
import { plain } from "./format";
import { tenKhu } from "./kho";
import { luotTonSAP } from "./ttpTon";
import { tonKhoTheoSo } from "./tonDau";

const E = 0.005;       // tấn: sai lệch nhỏ hơn coi như bằng nhau (làm tròn 2 số lẻ)
export const NGUONG_LECH = 0.5; // tấn: SAP lệch sổ kho trên mức này mới báo "Lệch"

// Trạng thái một gian / lô: khop · lech · sau_sap (sổ kho đã điền sau ngày SAP nên số đang dùng khác SAP) · khong_sap (file SAP không có gian / lô này)
export const TRANG_THAI_SAP = {
  khop: { ten: "Khớp", tone: "ok" },
  lech: { ten: "SAP khác sổ kho", tone: "warn" },
  sau_sap: { ten: "Sổ kho cập nhật sau SAP", tone: "info" },
  khong_sap: { ten: "Không có trong file SAP", tone: "muted" },
};

// Gợi ý gian / lô gần giống cho dòng SAP chưa khớp: so phần mã sau dấu "/" (Z22, F01…) với đuôi tên gian / lô ở Khai báo & quy hoạch
function goiYGianLo(gianLo, khoBai) {
  const ma = plain(String(gianLo).split("/").pop()).replace(/\s+/g, "");
  if (ma.length < 2) return [];
  const co = new Set();
  for (const r of khoBai) {
    const ten = tenKhu(r), p = plain(ten).replace(/\s+/g, "");
    if (p.endsWith("/" + ma) || p === ma || p.endsWith(ma)) co.add(`${r.ten_bai} › ${ten}`);
  }
  return [...co].slice(0, 3);
}

// tonSAP: { ngay, rows:[{ bai, gianLo, desc, kg }] } (D.tonSAP); kho: kết quả useKho (cần dong, gan); giaoDichAll: toàn bộ sổ kho
export function doiChieuSAP({ tonSAP, kho, giaoDichAll }) {
  const rowsSAP = Array.isArray(tonSAP?.rows) ? tonSAP.rows : [];
  const out = { coSAP: rowsSAP.length > 0, ngay: String(tonSAP?.ngay || "").slice(0, 10), soDong: rowsSAP.length, tongSAP: 0, tongKhop: 0, tongChuaKhop: 0, rows: [], chuaKhop: [] };
  if (!out.coSAP || !kho) return out;
  const khoBai = kho.dong.filter((d) => !d.saiBai);
  const { luot, chuaKhop, xuat } = luotTonSAP(tonSAP, khoBai, { giaoDich: giaoDichAll, hangHoa: kho.hangHoa || [], khongNhuongSoKho: true });
  const sap = new Map(), so = new Map(), xu = new Map();
  for (const l of luot) { const k = kho.gan(l.ten_bai, l.hang, l.ten_khu), m = l.loai === "xuat" ? xu : sap; m.set(k, (m.get(k) || 0) + (+l.so_luong || 0)); }
  // Xuất kho thực tế SAP (web B tra ID cuộn/bó → gian / lô): tấn đã trừ vào tồn, tấn bỏ vì sổ kho đã điền xuất cùng ngày, tấn không tìm được gian / lô
  out.xuat = { co: !!xuat?.ngay?.length, ngay: [...(xuat?.ngay || [])].sort(), t: xuat?.t || 0, tBoQua: xuat?.tBoQua || 0, tChuaKhop: xuat?.tChuaKhop || 0, chuaKhop: xuat?.chuaKhop || [], boQua: xuat?.boQua || [], chuaTimDong: xuat?.chuaTim?.dong || 0, chuaTimT: (xuat?.chuaTim?.kg || 0) / 1000 };
  for (const t of tonKhoTheoSo(giaoDichAll || [], kho.gan)) { const k = kho.gan(t.ten_bai, t.hang, t.ten_khu); so.set(k, (so.get(k) || 0) + (+t.ton || 0)); }
  for (const x of rowsSAP) out.tongSAP += (+x.kg || 0) / 1000;
  for (const v of sap.values()) out.tongKhop += v;
  // Gộp dòng chưa khớp theo (bãi, gian / lô, lý do)
  const gop = new Map();
  for (const c of chuaKhop) {
    const k = `${plain(c.bai)}|${plain(c.gianLo)}|${c.lyDo}`, o = gop.get(k) || { bai: c.bai, gianLo: c.gianLo, lyDo: c.lyDo, t: 0, hang: new Set(), dong: 0 };
    o.t += c.t; o.dong++; if (c.desc) o.hang.add(c.desc); gop.set(k, o);
  }
  out.chuaKhop = [...gop.values()].map((o) => ({ bai: o.bai, gianLo: o.gianLo, lyDo: o.lyDo, t: o.t, dong: o.dong, hang: [...o.hang].slice(0, 3), hangThem: Math.max(0, o.hang.size - 3), goiY: /Chưa có gian/.test(o.lyDo) ? goiYGianLo(o.gianLo, khoBai) : [] }))
    .sort((a, b) => Math.abs(b.t) - Math.abs(a.t));
  for (const c of out.chuaKhop) out.tongChuaKhop += c.t;
  for (const d of khoBai) {
    const s = sap.has(d.key) ? sap.get(d.key) : null, sk = so.get(d.key) || 0, hien = +d.ton || 0, x = xu.get(d.key) || 0;
    if (s == null && Math.abs(sk) < E && Math.abs(hien) < E) continue; // gian / lô trống ở cả hai nơi
    if (s == null && d.loai !== "thanh_pham") continue;                // gian / lô hàng rời không thuộc phạm vi SAP thép thành phẩm
    let tt = "khong_sap";
    if (s != null) tt = Math.abs(hien - (s - x)) > E ? "sau_sap" : Math.abs(s - sk) <= NGUONG_LECH ? "khop" : "lech";
    out.rows.push({ key: d.key, ten_bai: d.ten_bai, ten: d.ten, sap: s, xuat: x, so: sk, hien, chenh: s == null ? null : s - sk, tt });
  }
  const uu = { lech: 0, sau_sap: 1, khong_sap: 2, khop: 3 };
  out.rows.sort((a, b) => uu[a.tt] - uu[b.tt] || Math.abs(b.chenh ?? b.so) - Math.abs(a.chenh ?? a.so) || `${a.ten_bai}${a.ten}`.localeCompare(`${b.ten_bai}${b.ten}`, "vi"));
  out.dem = { khop: 0, lech: 0, sau_sap: 0, khong_sap: 0 };
  for (const r of out.rows) out.dem[r.tt]++;
  return out;
}
