import { plain } from "./format";
// Kỳ của kế hoạch xuất / nhập kho (SQL 12, quý: SQL 39): ngày · tuần · tháng · quý · năm.
// Mỗi dòng kế hoạch (bảng kho_ke_hoach) có loai_ky + ky: ngày "yyyy-mm-dd" · tuần "yyyy-mm-dd" của thứ Hai đầu tuần · tháng "yyyy-mm" · quý "yyyy-Qn" · năm "yyyy".
// Dòng cũ (chưa có loai_ky / ky) là kế hoạch THÁNG theo cột thang.
// Khối lượng của một dòng chia đều cho các ngày trong kỳ của nó; các nơi tính biểu đồ / so thực tế dùng ngayCuaKeHoach.
export const LOAI_KY = [["ngay", "Ngày"], ["tuan", "Tuần"], ["thang", "Tháng"], ["quy", "Quý"], ["nam", "Năm"]];
// Cấp của kỳ: số nhỏ = kỳ ngắn. Dùng chọn kế hoạch có hiệu lực khi các kỳ chồng nhau (rutGonKeHoach)
export const CAP_KY = { ngay: 0, tuan: 1, thang: 2, quy: 3, nam: 4 };

const p2 = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`;
const tuStr = (s) => { const [y, m, d] = String(s).slice(0, 10).split("-").map(Number); return new Date(Date.UTC(y, (m || 1) - 1, d || 1)); };
const cong = (s, n) => { const d = tuStr(s); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };

// Thứ Hai đầu tuần chứa ngày này
export function thuHai(ngay) { const d = tuStr(ngay), lui = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - lui); return ymd(d); }
// Khóa kỳ chứa một ngày
export const kyCuaNgay = (loai, ngay) => (loai === "ngay" ? String(ngay).slice(0, 10) : loai === "tuan" ? thuHai(ngay) : loai === "thang" ? String(ngay).slice(0, 7) : loai === "quy" ? `${String(ngay).slice(0, 4)}-Q${Math.floor((+String(ngay).slice(5, 7) - 1) / 3) + 1}` : String(ngay).slice(0, 4));
// Ngày đầu của kỳ (yyyy-mm-dd)
export const ngayDauKy = (loai, ky) => (loai === "ngay" || loai === "tuan" ? ky : loai === "thang" ? `${ky}-01` : loai === "quy" ? `${String(ky).slice(0, 4)}-${p2((+String(ky).slice(6, 7) - 1) * 3 + 1)}-01` : `${ky}-01-01`);

const nho = new Map();
// Các ngày (yyyy-mm-dd) của một kỳ
export function ngayCuaKy(loai, ky) {
  const key = `${loai}|${ky}`;
  if (nho.has(key)) return nho.get(key);
  let out;
  if (loai === "ngay") out = [String(ky).slice(0, 10)];
  else if (loai === "tuan") out = Array.from({ length: 7 }, (_, i) => cong(ky, i));
  else if (loai === "thang") { const [y, m] = String(ky).split("-").map(Number), n = new Date(Date.UTC(y, m, 0)).getUTCDate(); out = Array.from({ length: n }, (_, i) => `${y}-${p2(m)}-${p2(i + 1)}`); }
  else if (loai === "quy") { const y = +String(ky).slice(0, 4), q = +String(ky).slice(6, 7); out = []; for (let m = (q - 1) * 3 + 1; m <= q * 3; m++) for (let d = 1, n = new Date(Date.UTC(y, m, 0)).getUTCDate(); d <= n; d++) out.push(`${y}-${p2(m)}-${p2(d)}`); }
  else { const y = +ky; out = []; for (const d = new Date(Date.UTC(y, 0, 1)); d.getUTCFullYear() === y; d.setUTCDate(d.getUTCDate() + 1)) out.push(ymd(d)); }
  nho.set(key, out);
  return out;
}
// Tháng (yyyy-mm) ghi vào cột thang: tháng của ngày đầu kỳ
export const thangCuaKy = (loai, ky) => ngayDauKy(loai, ky).slice(0, 7);
// Kỳ liền trước (n = -1) / liền sau (n = 1)
export function dichKy(loai, ky, n = 1) {
  if (loai === "ngay") return cong(ky, n);
  if (loai === "tuan") return cong(ky, 7 * n);
  if (loai === "thang") { const [y, m] = ky.split("-").map(Number), d = new Date(Date.UTC(y, m - 1 + n, 1)); return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}`; }
  if (loai === "quy") { const y = +String(ky).slice(0, 4), q = +String(ky).slice(6, 7), t = y * 4 + (q - 1) + n; return `${Math.floor(t / 4)}-Q${(((t % 4) + 4) % 4) + 1}`; }
  return String(+ky + n);
}
export function nhanKy(loai, ky) {
  const dm = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}`, dmy = (s) => `${dm(s)}/${s.slice(0, 4)}`;
  if (loai === "ngay") return dmy(ky);
  if (loai === "tuan") return `Tuần ${dm(ky)} – ${dmy(cong(ky, 6))}`;
  if (loai === "thang") return `Tháng ${+ky.slice(5, 7)}/${ky.slice(0, 4)}`;
  if (loai === "quy") return `Quý ${ky.slice(6, 7)}/${ky.slice(0, 4)}`;
  return `Năm ${ky}`;
}
export const kyHienTai = (loai, homNay) => kyCuaNgay(loai, homNay);

// Kỳ của một dòng kế hoạch (dòng cũ: tháng)
export const kyCua = (r) => ({ loai: r.loai_ky || "thang", ky: r.ky || r.thang });
export const ngayCuaKeHoach = (r) => { const { loai, ky } = kyCua(r); return ngayCuaKy(loai, ky); };
export const cungKy = (r, loai, ky) => { const k = kyCua(r); return k.loai === loai && k.ky === ky; };
// Hai kỳ có chung ngày nào không
export function trungNgay(a, b) { const s = new Set(a); return b.some((n) => s.has(n)); }

// ---- Các kỳ CHỒNG NHAU (năm ⊃ quý ⊃ tháng ⊃ tuần ⊃ ngày; anh Sỹ 17/12/2026): cho lập kế hoạch cấp cao rồi cấp thấp cho cùng bãi nhỏ + hàng + hướng ----
// Quy tắc không cộng trùng: mỗi NGÀY chỉ lấy kế hoạch của kỳ NGẮN nhất phủ ngày đó; kỳ dài chỉ chia đều (khối lượng ÷ số ngày của CẢ kỳ) cho các ngày chưa có kỳ ngắn hơn.
// Ví dụ năm 36.500 t và tháng 11 = 5.000 t: tháng 11 tính 5.000 ÷ 30 mỗi ngày, các ngày còn lại của năm 36.500 ÷ 365 mỗi ngày.
const nhomKH = (r) => `${plain(r.ten_bai)}|${plain(r.ten_khu)}|${plain(r.hang || "")}|${r.huong === "xuat" ? "x" : "n"}`;
const nhoHL = new WeakMap();
// Trả danh sách dòng kế hoạch; dòng nào bị kỳ ngắn hơn lấy mất một số ngày thì có thêm _hl = các ngày còn hiệu lực (dùng ngayHieuLuc)
export function rutGonKeHoach(rows) {
  if (!rows || !rows.length) return rows || [];
  if (nhoHL.has(rows)) return nhoHL.get(rows);
  const nhom = new Map();
  for (const r of rows) { const k = nhomKH(r); if (!nhom.has(k)) nhom.set(k, []); nhom.get(k).push(r); }
  const out = [];
  for (const ds of nhom.values()) {
    if (ds.length === 1) { out.push(ds[0]); continue; }
    const x = ds.map((r) => ({ r, nd: ngayCuaKeHoach(r), cap: CAP_KY[kyCua(r).loai] ?? 2 })), capNgay = new Map();
    for (const o of x) for (const n of o.nd) { const c = capNgay.get(n); if (c === undefined || o.cap < c) capNgay.set(n, o.cap); }
    for (const o of x) { const hl = o.nd.filter((n) => capNgay.get(n) === o.cap); out.push(hl.length === o.nd.length ? o.r : { ...o.r, _hl: hl }); }
  }
  nhoHL.set(rows, out);
  return out;
}
export const ngayHieuLuc = (r) => r._hl || ngayCuaKeHoach(r);

// Trung bình từ kế hoạch các kỳ CAO HƠN cho kỳ (loai, ky): với mỗi (bãi nhỏ, hàng, hướng), mỗi ngày của kỳ lấy kế hoạch của kỳ cao hơn NGẮN nhất phủ ngày đó, chia đều theo ngày của kỳ ấy.
// Trả Map khóa (nhomKH) -> { ten_bai, ten_khu, hang, nhom, khu_key, huong, tan }
export function trungBinhCapTren(rows, loai, ky) {
  const cap = CAP_KY[loai], ngay = new Set(ngayCuaKy(loai, ky)), nhom = new Map(), out = new Map();
  for (const r of rows || []) { if ((CAP_KY[kyCua(r).loai] ?? 2) <= cap) continue; const k = nhomKH(r); if (!nhom.has(k)) nhom.set(k, []); nhom.get(k).push(r); }
  for (const [k, ds] of nhom) {
    const x = ds.map((r) => ({ r, nd: ngayCuaKeHoach(r), cap: CAP_KY[kyCua(r).loai] ?? 2 })), tot = new Map();
    for (const n of ngay) { const co = x.filter((o) => o.nd.includes(n)); if (!co.length) continue; const m = Math.min(...co.map((o) => o.cap)); for (const o of co.filter((q) => q.cap === m)) tot.set(o.r, (tot.get(o.r) || 0) + (+o.r.khoi_luong || 0) / o.nd.length); }
    const tan = [...tot.values()].reduce((s, v) => s + v, 0);
    if (tan > 0) { const r0 = ds[0]; out.set(k, { ten_bai: r0.ten_bai, ten_khu: r0.ten_khu, hang: r0.hang || "", nhom: r0.nhom || "", khu_key: r0.khu_key || "", huong: r0.huong === "xuat" ? "xuat" : "nhap", tan }); }
  }
  return out;
}
export const khoaNhomKH = nhomKH;
