// Tra một chữ trong cột hàng khi dán nhanh sản lượng (anh Sỹ 05/12/2026): chữ có thể là TÊN HÀNG, LOẠI HÀNG hoặc NHÓM HÀNG của Danh mục › Hàng hóa;
// web đổi về NHÓM HÀNG (kế hoạch, mục tiêu gom theo nhóm) và nhớ thêm tên hàng gốc. Thứ tự khớp: tên hàng → loại hàng → nhóm hàng (không phân biệt hoa thường / dấu).
// Trả { kieu: "ten" | "loai" | "nhom" | null, ten, loai, nhom, thieu } — thieu: danh sách còn thiếu ("ten": chưa có trong danh mục; "nhom"; "loai" — chỉ tính khi Danh mục đã có cột Loại hàng, SQL 30).
// nhomCo: các nhóm đang dùng ở bảng (cột đã có, mục tiêu) nhưng chưa chắc có trong Danh mục: chữ khớp thì vẫn coi là nhóm hợp lệ. khaiBao: Map plain(tên) -> { loai, nhom } vừa khai báo ngay trong hộp dán.
import { plain } from "./format";

// Các nhóm hàng thuộc danh mục HÀNG KIỆN (anh Sỹ 04/12/2026, SQL 31): tên khai báo mới thuộc nhóm này thì vào hàng thành phẩm
export const NHOM_HANG_KIEN = ["Thép thành phẩm", "Phôi tấm", "Phôi vuông", "Hàng bao"];
const co = (x) => String(x ?? "").trim() !== "";
export function taoTraHang(hangHoa = [], { nhomCo = [], khaiBao = new Map() } = {}) {
  const theoTen = new Map(), loaiNhom = new Map(), nhoms = new Map();
  for (const h of hangHoa) {
    const t = plain(h.loai_hang); if (t) theoTen.set(t, h);
    const l = plain(h.loai); if (l && co(h.nhom) && !loaiNhom.has(l)) loaiNhom.set(l, { loai: String(h.loai).trim(), nhom: String(h.nhom).trim() });
    const n = plain(h.nhom); if (n && !nhoms.has(n)) nhoms.set(n, String(h.nhom).trim());
  }
  for (const n of nhomCo) { const p = plain(n); if (p && !nhoms.has(p)) nhoms.set(p, String(n).trim()); }
  const coCotLoai = hangHoa.some((h) => "loai" in h);
  const tra = (chu) => {
    const goc = String(chu ?? "").trim(), p = plain(goc);
    if (!p) return { kieu: null, ten: "", loai: "", nhom: "", thieu: ["ten"] };
    const kb = khaiBao.get(p), h = kb ? { loai_hang: goc, loai: kb.loai, nhom: kb.nhom } : theoTen.get(p);
    if (h) {
      const thieu = [];
      if (!co(h.nhom)) thieu.push("nhom");
      if ((coCotLoai || kb) && !co(h.loai)) thieu.push("loai");
      return { kieu: "ten", ten: String(h.loai_hang).trim(), loai: String(h.loai ?? "").trim(), nhom: String(h.nhom ?? "").trim(), thieu };
    }
    if (loaiNhom.has(p)) { const x = loaiNhom.get(p); return { kieu: "loai", ten: "", loai: x.loai, nhom: x.nhom, thieu: [] }; }
    if (nhoms.has(p)) return { kieu: "nhom", ten: "", loai: "", nhom: nhoms.get(p), thieu: [] };
    return { kieu: null, ten: goc, loai: "", nhom: "", thieu: ["ten"] };
  };
  tra.dsLoai = () => [...new Set(hangHoa.map((h) => String(h.loai ?? "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi"));
  tra.dsNhom = () => [...nhoms.values()].sort((a, b) => a.localeCompare(b, "vi"));
  tra.nhomCuaLoai = (loai) => loaiNhom.get(plain(loai))?.nhom || "";
  tra.coCotLoai = coCotLoai;
  return tra;
}
// Câu báo vì sao chữ chưa dùng được (rỗng nếu dùng được)
export function lyDoThieu(r, chu) {
  if (!r.thieu.length) return "";
  if (r.thieu.includes("ten")) return `"${chu}" chưa có trong Danh mục › Hàng hóa`;
  return `"${r.ten}" chưa có ${r.thieu.map((t) => (t === "nhom" ? "nhóm hàng" : "loại hàng")).join(" và ")}`;
}
// Gom các dòng dán theo (khóa ô, tên hàng gốc): cộng tấn các dòng trùng. cua(x) -> khóa ô; trả Map khóa ô -> Map tenHang ("" = không rõ tên hàng) -> tấn
export function gomTheoO(ds, cua) {
  const m = new Map();
  for (const x of ds) {
    const k = cua(x), t = x.tenHang || "";
    if (!m.has(k)) m.set(k, new Map());
    const o = m.get(k); o.set(t, (o.get(t) || 0) + (+x.tan || 0));
  }
  return m;
}
// Sửa tay một ô có thể đã gồm các dòng theo tên hàng: giữ phần chi tiết, phần dư vào dòng "" (chung); nhỏ hơn tổng chi tiết thì bỏ chi tiết, ghi cả số vào dòng "".
// ex: các dòng hiện có của ô [{ ca, ten_hang, tan }]; tong: số mới (null = xóa ô); caNgay: ca ghi số cả ngày. Trả { xoa: [{ ca, tenHang }], ghi: [{ ca, tenHang, tan }] }
export function suaTayO(ex, tong, caNgay) {
  const tenCua = (r) => String(r.ten_hang ?? "").trim(), xoa = [], ghi = [];
  const chiTiet = ex.filter((r) => tenCua(r)), chung = ex.filter((r) => !tenCua(r));
  const tongCT = chiTiet.reduce((s, r) => s + (+r.tan || 0), 0);
  if (tong == null) return { xoa: ex.map((r) => ({ ca: r.ca, tenHang: tenCua(r) })), ghi };
  const giuCT = tong >= tongCT - 1e-9, du = Math.round((giuCT ? tong - tongCT : tong) * 1e6) / 1e6;
  if (!giuCT) for (const r of chiTiet) xoa.push({ ca: r.ca, tenHang: tenCua(r) });
  for (const r of chung) if (r.ca !== caNgay) xoa.push({ ca: r.ca, tenHang: "" });
  if (du > 0) ghi.push({ ca: caNgay, tenHang: "", tan: du }); else if (chung.some((r) => r.ca === caNgay)) xoa.push({ ca: caNgay, tenHang: "" });
  return { xoa, ghi };
}
// Thay cả ô bằng danh sách theo tên hàng vừa dán: xóa mọi dòng cũ không còn trong danh sách mới, ghi (ghi đè) các dòng mới. chiTiet: Map tenHang -> tấn
export function thayO(ex, chiTiet, caNgay) {
  const ghi = [...chiTiet].filter(([, t]) => t > 0).map(([tenHang, tan]) => ({ ca: caNgay, tenHang, tan: Math.round(tan * 1e6) / 1e6 }));
  const giu = new Set(ghi.map((g) => `${g.ca}|${g.tenHang}`));
  const xoa = ex.map((r) => ({ ca: r.ca, tenHang: String(r.ten_hang ?? "").trim() })).filter((r) => !giu.has(`${r.ca}|${r.tenHang}`));
  return { xoa, ghi };
}

// Đổi chữ ở cột hàng của KẾ HOẠCH VẬN TẢI / KẾ HOẠCH SẢN XUẤT về LOẠI HÀNG của Danh mục (anh Sỹ 05/12/2026): chữ là tên hàng hoặc loại hàng thì lấy loại hàng;
// chữ là nhóm hàng hoặc chưa có trong Danh mục thì GIỮ NGUYÊN chữ và kèm một câu cảnh báo (không chặn lưu).
export function doiVeLoai(tra, chu) {
  const goc = String(chu ?? "").trim();
  if (!tra || !goc) return { loai: goc, ten: "", canh: "" };
  const k = tra(goc);
  if (k.loai) return { loai: k.loai, ten: k.kieu === "ten" ? k.ten : "", canh: k.kieu === "ten" && k.ten !== k.loai ? `"${goc}" là tên hàng, đổi thành loại hàng "${k.loai}"` : "" };
  if (k.kieu === "nhom") return { loai: goc, ten: "", canh: `"${goc}" là nhóm hàng, không phải loại hàng trong Danh mục` };
  if (k.kieu === "ten") return { loai: goc, ten: k.ten, canh: `"${goc}" chưa có loại hàng trong Danh mục › Hàng hóa` };
  return { loai: goc, ten: "", canh: `"${goc}" chưa có trong Danh mục › Hàng hóa` };
}
