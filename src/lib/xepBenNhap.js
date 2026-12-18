// XẾP BẾN NHÁP (anh Sỹ 19/12/2026): thử nhiều phương án trên Lịch cầu bến mà CHƯA ghi vào chuyến thật; hài lòng mới bấm Áp dụng. Phần hàm thuần, không có việc mạng.
// nhap = { id, ten, doi: { [idChuyen]: { tau, goc: { ben_ma, ben_phu, etb, etd }, moi: { ben_ma, ben_phu, etb, etd }, shifts: [{ ben_ma, ben_phu, den }] } } }
//   goc = giá trị của chuyến THẬT lúc bắt đầu sửa (để báo "chuyến đã đổi trên web" khi áp dụng); moi = giá trị trong phương án; shifts = các lần chuyển bến (den = giờ cập bến mới, ISO).
import { ms, iso } from "./format";
import { GIO_CHUYEN_BEN } from "./danTau";

const TRUONG = ["ben_ma", "ben_phu", "etb", "etd"];
const MOC = new Set(["etb", "etd"]);
const lech = (a, b) => ms(a) == null || ms(b) == null || Math.abs(ms(a) - ms(b)) >= 60e3;
const khacTruong = (k, a, b) => (MOC.has(k) ? (ms(a) == null && ms(b) == null ? false : lech(a, b)) : String(a || "") !== String(b || ""));
const lay = (v) => ({ ben_ma: v.ben_ma || "", ben_phu: v.ben_phu || "", etb: v.etb || null, etd: v.etd || null });

export const nhapMoi = () => ({ id: null, ten: "", doi: {} });
export const soThayDoi = (nhap) => Object.keys(nhap?.doi || {}).length;
export const daDoi = (d) => TRUONG.some((k) => khacTruong(k, d.goc[k], d.moi[k])) || (d.shifts || []).length > 0;

// Ghi một thay đổi vào phương án. v = chuyến THẬT (lấy `goc` lần đầu); patch có thể gồm ben_ma, ben_phu, etb, etd. Trở về y hệt thật và không chuyển bến thì bỏ khỏi phương án.
export function ghiDoi(nhap, v, patch) {
  const cu = nhap.doi[v.id] || { tau: v.ten_tau, goc: lay(v), moi: lay(v), shifts: [] };
  const d = { ...cu, moi: { ...cu.moi, ...Object.fromEntries(Object.entries(patch).filter(([k]) => TRUONG.includes(k)).map(([k, x]) => [k, MOC.has(k) ? x : x || ""])) } };
  const doi = { ...nhap.doi };
  if (daDoi(d)) doi[v.id] = d; else delete doi[v.id];
  return { ...nhap, doi };
}
export function boDoi(nhap, id) { const doi = { ...nhap.doi }; delete doi[id]; return { ...nhap, doi }; }
export function themShift(nhap, id, s) {
  const d = nhap.doi[id]; if (!d) return nhap;
  return { ...nhap, doi: { ...nhap.doi, [id]: { ...d, shifts: [...(d.shifts || []), { ben_ma: s.ben_ma, ben_phu: s.ben_phu || "", den: s.den }].sort((a, b) => ms(a.den) - ms(b.den)) } } };
}
export function boShift(nhap, id, i) {
  const d = nhap.doi[id]; if (!d) return nhap;
  const dd = { ...d, shifts: d.shifts.filter((_, j) => j !== i) };
  const doi = { ...nhap.doi };
  if (daDoi(dd)) doi[id] = dd; else delete doi[id];
  return { ...nhap, doi };
}

// Các chuyến hiển thị trên lịch: chuyến thật chồng giá trị của phương án
export function phuLenChuyen(voyages, nhap) {
  if (!soThayDoi(nhap)) return voyages;
  return voyages.map((v) => { const d = nhap.doi[v.id]; return d ? { ...v, ben_ma: d.moi.ben_ma || null, ben_phu: d.moi.ben_phu || null, etb: d.moi.etb, etd: d.moi.etd, ...(d.goc.ben_ma !== d.moi.ben_ma || d.goc.ben_phu !== d.moi.ben_phu ? { vi_tri: null } : {}) } : v; });
}

// Chuỗi chuyển bến của một chuyến theo phương án: [{ ben_cu, ben_phu_cu, ben_ma, ben_phu, tu, den }] + bến hiện tại (nếu chuyển xong thì bến mới)
export function chuoiChuyenBen(moi, shifts = [], now = Date.now()) {
  const ds = [...shifts].sort((a, b) => ms(a.den) - ms(b.den));
  let truoc = { ben_ma: moi.ben_ma || "", ben_phu: moi.ben_phu || "" };
  const etb0 = ms(moi.etb), list = [];
  for (const s of ds) {
    const den = ms(s.den); if (den == null) continue;
    const tu = etb0 != null ? Math.max(den - GIO_CHUYEN_BEN * 3600e3, etb0 + (den - etb0) / 2) : den - GIO_CHUYEN_BEN * 3600e3;
    list.push({ ben_cu: truoc.ben_ma, ben_phu_cu: truoc.ben_phu || null, ben_ma: s.ben_ma, ben_phu: s.ben_phu || null, tu: iso(tu), den: iso(den) });
    truoc = { ben_ma: s.ben_ma, ben_phu: s.ben_phu || "" };
  }
  const xong = list.filter((x) => ms(x.den) <= now).pop();
  return { list, hienTai: xong ? { ben_ma: xong.ben_ma, ben_phu: xong.ben_phu || "" } : { ben_ma: moi.ben_ma || "", ben_phu: moi.ben_phu || "" } };
}

// stopsOf (hàm id -> các lần dừng) có thêm các lần chuyển bến của phương án, để lịch vẽ đúng thanh tàu nhiều đoạn
export function phuLenStops(stopsOf, nhap, now = Date.now()) {
  if (!soThayDoi(nhap) || !Object.values(nhap.doi).some((d) => d.shifts?.length)) return stopsOf;
  return (id) => {
    const d = nhap.doi[id], goc = stopsOf(id);
    if (!d?.shifts?.length) return goc;
    const them = chuoiChuyenBen(d.moi, d.shifts, now).list.map((s, i) => ({ id: `nhap-${id}-${i}`, voyage_id: id, loai: "shifting", tu: s.tu, den: s.den, ben_cu: s.ben_cu, ben_moi: s.ben_ma, ben_phu_cu: s.ben_phu_cu, ben_phu_moi: s.ben_phu, ly_do: "Shifting (nháp)" }));
    return [...goc, ...them];
  };
}

// Kế hoạch áp dụng: danh sách việc ghi + các chuyến XUNG ĐỘT (chuyến thật đã đổi bến / ETB / ETD kể từ lúc tạo phương án, hoặc chuyến không còn).
// Trả { ops: [{ id, tau, patch, shifts }], xungDot: [{ id, tau, ly }] }. Giá trị `patch` chỉ gồm trường khác chuyến thật.
export function keHoachApDung(nhap, voyages, { now = Date.now(), coSql28 = true, stops = [] } = {}) {
  const ops = [], xungDot = [];
  for (const [id, d] of Object.entries(nhap.doi || {})) {
    const v = voyages.find((x) => String(x.id) === String(id));
    if (!v) { xungDot.push({ id, tau: d.tau, ly: "chuyến không còn trên web" }); continue; }
    const thuc = lay(v);
    const doiThuc = TRUONG.filter((k) => khacTruong(k, d.goc[k], thuc[k]) && khacTruong(k, d.moi[k], thuc[k]));
    if (doiThuc.length) xungDot.push({ id, tau: d.tau, ly: `đã đổi trên web kể từ lúc tạo phương án (${doiThuc.map((k) => ({ ben_ma: "bến", ben_phu: "bến phụ", etb: "ETB", etd: "ETD" }[k])).join(", ")})` });
    const ch = chuoiChuyenBen(d.moi, d.shifts, now);
    const dich = { ...d.moi, ben_ma: ch.hienTai.ben_ma, ben_phu: ch.hienTai.ben_phu }; // chuyển xong thì bến hiện tại là bến mới (như nút Shifting)
    const patch = {};
    for (const k of TRUONG) if (khacTruong(k, thuc[k], dich[k])) { if (k === "ben_phu" && !coSql28) continue; patch[k] = MOC.has(k) ? dich[k] : dich[k] || null; }
    if ((patch.ben_ma !== undefined || patch.ben_phu !== undefined) && coSql28) patch.vi_tri = null; // đổi bến thì bỏ vị trí mét cũ
    const shifts = ch.list.filter((s) => !stops.some((t) => t.voyage_id === v.id && t.loai === "shifting" && t.ben_moi === s.ben_ma && ms(t.tu) != null && Math.abs(ms(t.tu) - ms(s.tu)) < 90 * 60e3));
    if (Object.keys(patch).length || shifts.length) ops.push({ id: v.id, tau: v.ten_tau, patch, shifts });
  }
  return { ops, xungDot };
}

// Một dòng mô tả thay đổi cho bảng so sánh
export function moTaDoi(d) {
  const o = [];
  if (khacTruong("ben_ma", d.goc.ben_ma, d.moi.ben_ma) || khacTruong("ben_phu", d.goc.ben_phu, d.moi.ben_phu)) o.push({ k: "Bến", cu: [d.goc.ben_ma, d.goc.ben_phu].filter(Boolean).join("/") || "chưa xếp", moi: [d.moi.ben_ma, d.moi.ben_phu].filter(Boolean).join("/") || "chưa xếp" });
  if (khacTruong("etb", d.goc.etb, d.moi.etb)) o.push({ k: "ETB", cu: d.goc.etb, moi: d.moi.etb, gio: true });
  if (khacTruong("etd", d.goc.etd, d.moi.etd)) o.push({ k: "ETD", cu: d.goc.etd, moi: d.moi.etd, gio: true });
  return o;
}
