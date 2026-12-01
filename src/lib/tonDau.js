// Tồn đầu kỳ dạng ĐẶT LẠI (anh Sỹ chốt 17/11/2026): khai báo tồn đầu kỳ của một (gian / lô, hàng) ở một ngày = số tồn ở đầu ngày đó,
// lần khai báo gần nhất thay cho các lần trước (không cộng dồn). Sổ (kho_giao_dich) vẫn là cộng trừ, nên ghi lượt "Tồn đầu kỳ" với so_luong = X − tồn sổ ngay trước ngày đó
// (có thể âm), do_thuc_te = X, so_sach = tồn sổ trước. Các lượt nhập / xuất từ ngày đó trở đi vẫn cộng lên trên. Khai báo lại cùng ngày thì ghi thêm lượt bù chênh lệch (không xóa lượt cũ).
import { plain } from "./format";

const ngayDen = (x) => String(x || "").slice(0, 10);
// Thay đổi tồn của (key, hang) do một lượt sổ
export function deltaLuot(g, key, hang, gan) {
  const sl = +g.so_luong || 0, p = plain(hang);
  if (plain(g.hang) !== p) return 0;
  let d = 0;
  if (gan(g.ten_bai, g.hang, g.ten_khu) === key) d += g.loai === "xuat" || g.loai === "dieu_chuyen" ? -sl : sl;
  if (g.loai === "dieu_chuyen" && g.den_bai && gan(g.den_bai, g.hang, g.den_khu) === key) d += sl;
  return d;
}
// Tính cho một lần khai báo tồn đầu kỳ, TỪ TOÀN BỘ SỔ của gian / lô (lấy mới từ CSDL lúc lưu: api.loadGiaoDichBai), không dựa vào số đã tải (cửa sổ 35 ngày, tải nền chưa xong).
// gan: kho.gan (ten_bai, hang, ten_khu → khóa gian / lô). Trả:
//   base   = tồn sổ ngay trước ngày đó (mọi lượt có ngày nhỏ hơn)
//   hienCo = tồn đầu ngày hiện có (base + các lượt Tồn đầu kỳ cùng ngày)
//   delta  = lượng cần ghi để tồn đầu ngày = tonDau
//   moiNhat = lần khai báo tồn đầu (kiểu đặt lại) có NGÀY MỚI NHẤT của gian / lô + hàng này: { ngay, so } (cùng ngày thì lượt ghi sau cùng), null nếu chưa có
//   cu     = true nếu ngày đang khai NHỎ HƠN ngày của moiNhat: chỉ tồn đầu ngày mới nhất có hiệu lực, khai ngày cũ hơn sẽ làm lệch tồn hiện tại nên không cho ghi
//   trung  = true nếu CÙNG ngày với moiNhat: khai lại, số mới thay số cũ (cảnh báo)
export function tinhTonDau({ kho, gan: ganNgoai, giaoDich, key, hang, ngay, tonDau }) {
  const gan = ganNgoai || kho.gan, p = plain(hang);
  let moiNhat = null, idMoi = -Infinity;
  for (const g of giaoDich) {
    if (plain(g.hang) !== p) continue;
    const n = ngayDen(g.ngay);
    // lần khai báo kiểu đặt lại của đúng gian / lô này
    if (g.loai === "dau_ky" && g.do_thuc_te != null && gan(g.ten_bai, g.hang, g.ten_khu) === key) {
      const id = +g.id || 0;
      if (!moiNhat || n > moiNhat.ngay || (n === moiNhat.ngay && id >= idMoi)) { moiNhat = { ngay: n, so: +g.do_thuc_te || 0 }; idMoi = id; }
    }
  }
  // Tồn sổ ngay trước ngày khai = tính theo ĐÚNG quy tắc tồn của bộ máy chung (số khai gần nhất thay các lần trước, bỏ lượt ghi ngày trước ngày khai đó), không cộng dồn thô
  let base = 0, daCo = 0;
  for (const e of suKienTon(giaoDich, gan, { locHang: (h) => plain(h) === p })) {
    if (e.key !== `${key}|${p}`) continue;
    if (e.n < ngay) base = e.thuc != null ? e.thuc : base + e.delta;
    else if (e.n === ngay && e.dauKy) daCo += e.delta;
  }
  const hienCo = base + daCo;
  return { base, hienCo, delta: tonDau - hienCo, moiNhat, cu: !!moiNhat && ngay < moiNhat.ngay, trung: !!moiNhat && ngay === moiNhat.ngay };
}
// Trong MỘT lần nhập nhiều dòng tồn đầu: mỗi (gian / lô, hàng) chỉ lấy dòng có ngày MỚI NHẤT (cùng ngày thì dòng cuối), các dòng còn lại bỏ và báo.
// ds: [{ khoa, ngay, ... }] → { giu: [...], bo: [{ y, lyDo: "cu" | "trung" }] } (giữ nguyên thứ tự)
export function chonTonDauMoiNhat(ds) {
  const tot = new Map();
  ds.forEach((y, i) => { const o = tot.get(y.khoa); if (!o || y.ngay > o.y.ngay || (y.ngay === o.y.ngay)) tot.set(y.khoa, { y, i }); });
  const giu = [], bo = [];
  ds.forEach((y, i) => { const t = tot.get(y.khoa); if (t.i === i) giu.push(y); else bo.push({ y, lyDo: y.ngay === t.y.ngay ? "trung" : "cu", thay: t.y }); });
  return { giu, bo };
}
export const ngayVN = (n) => `${String(n).slice(8, 10)}/${String(n).slice(5, 7)}/${String(n).slice(0, 4)}`;
// Lượt sổ ghi cho một lần khai báo tồn đầu kỳ (null nếu không cần ghi: số đã khớp). ghiCa = true: số đã khớp vẫn ghi một lượt chênh lệch 0 để web nhận (VD khai tồn đầu 0 khi tồn đang là 0)
export const luotTonDau = ({ ngay, ca, kr, hang, tonDau, hienCo, delta, ghi_chu = null, ghiCa = false }) => (!ghiCa && Math.abs(delta) < 1e-9 ? null
  : { ngay, ca: ca || null, loai: "dau_ky", ten_bai: kr.ten_bai, ten_khu: kr.ten, hang, so_luong: Math.round(delta * 1e6) / 1e6, do_thuc_te: tonDau, so_sach: Math.round(hienCo * 1e6) / 1e6, nguon: null, so_lo: null, chung_tu: null, ghi_chu });
// Lượt Tồn đầu kỳ kiểu mới (đặt lại) có do_thuc_te
export const laTonDauDatLai = (g) => g.loai === "dau_ky" && g.do_thuc_te != null;

// ---- QUY TẮC TỒN KHO: MỘT BỘ MÁY DUY NHẤT (anh Sỹ 26/11 và 01/12/2026; cả kho hàng kiện và kho hàng rời) ----
// Với mỗi (gian / lô, hàng): tồn = số khai tồn đầu kỳ của NGÀY KHAI MỚI NHẤT (cùng ngày thì lượt ghi sau cùng), KHÔNG cộng dồn các lần khai trước;
// từ ngày khai đó trở đi nhập / xuất / điều chuyển / kiểm kê cộng trừ như bình thường (cùng ngày coi như sau tồn đầu); mọi lượt ghi ngày TRƯỚC ngày khai bị bỏ qua
// (kể cả lượt ghi bổ sung SAU khi khai mà mang ngày cũ). Chưa khai tồn đầu kiểu đặt lại thì cộng dồn toàn bộ sổ.
// "Gian / lô" xác định bằng hàm gan (lib/kho.js › taoGan) — ĐÚNG MỘT hàm cho tồn hiện tại, biểu đồ theo ngày, tồn đầu kỳ: lượt ghi thiếu / sai tên gian / lô vẫn rơi vào cùng gian / lô với lần khai
// (lỗi cũ: view SQL gom theo chữ ten_khu nên lượt không ghi gian / lô không bị lần khai ghi đè, tồn Kho HRC1 bị cộng thêm 44.926 t). Chạy trên TOÀN BỘ sổ, không chỉ vài chục ngày gần đây.
const ganMacDinh = (bai, hang, khu) => `${bai}|${khu || ""}`; // không có danh mục kho (bản demo, kiểm thử): coi mỗi (bãi, tên gian / lô ghi trong sổ) là một gian / lô
// Các sự kiện làm đổi tồn, đã xếp theo ngày; trong một ngày lượt Tồn đầu kỳ đứng trước (theo thứ tự ghi), rồi nhập / xuất. locHang(hang): chỉ lấy một nhóm hàng. Bỏ lượt ngày sau ngayToi nếu có.
export function suKienTon(gd, gan = ganMacDinh, { locHang = null, ngayToi = null } = {}) {
  const ev = [];
  for (const g of gd || []) {
    if (locHang && !locHang(g.hang)) continue;
    const n = ngayDen(g.ngay); if (ngayToi && n > ngayToi) continue;
    const sl = +g.so_luong || 0, id = +g.id || 0, dauKy = g.loai === "dau_ky";
    const thuc = dauKy && g.do_thuc_te != null && g.do_thuc_te !== "" ? +g.do_thuc_te : null; // chỉ Tồn đầu kỳ kiểu đặt lại; kiểm kê cũng có do_thuc_te nhưng vẫn là chênh lệch cộng thêm
    const p = plain(g.hang);
    ev.push({ n, key: `${gan(g.ten_bai, g.hang, g.ten_khu)}|${p}`, delta: g.loai === "xuat" || g.loai === "dieu_chuyen" ? -sl : sl, dauKy, thuc, id, bai: g.ten_bai, khu: g.ten_khu || "", hang: g.hang });
    if (g.loai === "dieu_chuyen" && g.den_bai) ev.push({ n, key: `${gan(g.den_bai, g.hang, g.den_khu)}|${p}`, delta: sl, dauKy: false, thuc: null, id, bai: g.den_bai, khu: g.den_khu || "", hang: g.hang });
  }
  return ev.sort((a, b) => (a.n < b.n ? -1 : a.n > b.n ? 1 : a.dauKy === b.dauKy ? a.id - b.id : a.dauKy ? -1 : 1));
}
// Áp một sự kiện lên trạng thái (Map khóa gian / lô + hàng -> { ton, ... }); trả trạng thái của gian / lô đó
function dungTon(state, e) {
  let s = state.get(e.key);
  if (!s) { s = { ton: 0, ten_bai: e.bai, ten_khu: e.khu, hang: e.hang, ngay_dau: e.n, ngay_cuoi: e.n }; state.set(e.key, s); }
  s.ton = e.thuc != null ? e.thuc : s.ton + e.delta; // khai tồn đầu kỳ: ĐẶT đúng số khai, bỏ mọi thứ cộng trước đó
  if (e.n < s.ngay_dau) s.ngay_dau = e.n; if (e.n > s.ngay_cuoi) s.ngay_cuoi = e.n;
  return s;
}
// Tồn HIỆN TẠI của từng gian / lô: các dòng { ten_bai, ten_khu, hang, so_lo, ton, ngay_dau, ngay_cuoi } (cùng dạng view kho_ton; tongHopKho xếp lại vào gian / lô bằng đúng hàm gan này)
export function tonKhoTheoSo(gd, gan = ganMacDinh) {
  const state = new Map();
  for (const e of suKienTon(gd, gan)) dungTon(state, e);
  return [...state.values()].map((s) => ({ ten_bai: s.ten_bai, ten_khu: s.ten_khu, hang: s.hang, so_lo: "", ton: s.ton, ngay_dau: s.ngay_dau, ngay_cuoi: s.ngay_cuoi }));
}
// Tồn từng ngày của một nhóm hàng (biểu đồ Kế hoạch xuất hàng): tồn ĐẦU NGÀY của các ngày trong `ngays` tới hôm nay (ngày khai tồn đầu kỳ hiện đúng số khai; nhập / xuất của ngày đó hiện từ ngày sau),
// RIÊNG hôm nay là tồn hiện tại. Tổng cộng các gian / lô DƯƠNG (gian / lô tồn âm tính 0 và được liệt kê ở am). Trả { m: Map ngày -> tấn, nay: tồn hôm nay, am: [{ ten, ton }] } (tồn âm hôm nay)
export function tonTheoNgayKho(gd, gan, locHang, ngays, homNay) {
  const ev = suKienTon(gd, gan, { locHang, ngayToi: homNay }), state = new Map(), m = new Map(), r2 = (x) => Math.round(x * 100) / 100;
  let tong = 0, i = 0;
  const ap = (e) => { const cu = state.get(e.key)?.ton || 0, s = dungTon(state, e); tong += Math.max(0, s.ton) - Math.max(0, cu); };
  for (; i < ev.length && ev[i].n < ngays[0]; i++) ap(ev[i]); // mọi lượt trước đầu kỳ
  for (const d of ngays) {
    if (d > homNay) break;
    for (; i < ev.length && ev[i].n === d && ev[i].dauKy; i++) ap(ev[i]); // khai báo tồn đầu kỳ của chính ngày d
    if (d !== homNay) m.set(d, r2(tong));
    for (; i < ev.length && ev[i].n === d; i++) ap(ev[i]); // nhập / xuất / điều chuyển trong ngày
    if (d === homNay) m.set(d, r2(tong));
  }
  for (; i < ev.length; i++) ap(ev[i]); // kỳ đã qua: tiếp tới hôm nay
  const am = [...state.values()].filter((s) => s.ton < -0.5).map((s) => ({ ten: [s.ten_bai, s.ten_khu].filter(Boolean).join(" › ") || "(không rõ gian / lô)", ton: r2(s.ton) })).sort((a, b) => a.ton - b.ton);
  return { m, nay: r2(tong), am };
}
