// TỒN SAP THÉP DÀI DÙNG CHUNG (anh Sỹ 30/12/2026, SQL 48): file tồn thép dài (trước đây nhập trong Điều hành TTP) nay nhập CÙNG CHỖ với file tồn HRC, ở Sơ đồ cuộn.
// Hàm thuần, KHÔNG đổi quy tắc đọc của web B: cùng danh sách cột, cùng tên gọi khác của cột, cùng cách bỏ dòng trống / báo dòng lỗi, cùng dạng dòng kết quả
// { plant, material, id, qty (kg), desc, loc, storage, gianLo, bai, mill, door, diameter, market, steelType, grade, productionDate (dd/mm/yyyy), batch }
// để thuật toán của Điều hành TTP đọc đúng như cũ. Kiểm thử: tonThepDai.test.js.

export const norm = (v) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]/g, "");

// [khóa, tên hiển thị, bắt buộc, các tên cột có thể gặp (đã chuẩn hóa)]
export const TRUONG_TON = [
  ["plant", "Nhà máy (Plant)", false, ["plant", "maplant", "nhamay", "manhamay"]],
  ["material", "Material", true, ["material", "mavattu"]],
  ["id", "ID cuộn/bó", false, ["idcuonbo", "id", "macuonbo"]],
  ["qty", "Khối lượng", true, ["khoiluong", "weight", "quantity"]],
  ["desc", "Tên hàng", false, ["materialdescription", "itemdescription", "tenhang"]],
  ["loc", "Vị trí", false, ["vitri", "location", "bin"]],
  ["storage", "Kho", false, ["storagelocation", "kho"]],
  ["gianLo", "Gian/lô (web chính)", false, ["gian1", "gianlo", "gianhoaclo", "tengianlo", "gian", "lo"]],
  ["bai", "Kho / Bãi lớn (web chính)", false, ["bai", "baikho", "khobai", "bailon", "khobailon", "tenbai"]],
  ["mill", "Cán (AJ)", false, ["can", "khucan", "khocan", "rollingmill"]],
  ["door", "Cửa (AK)", false, ["cua", "socua", "cuakho", "door", "gate"]],
  ["diameter", "Đường kính", false, ["duongkinh", "diameter"]],
  ["market", "Thị trường", false, ["thitruong", "market"]],
  ["steelType", "Loại", false, ["loai", "phanloai", "qualitytype"]],
  ["grade", "Mác thép", false, ["macthep", "steelgrade", "grade"]],
  ["productionDate", "Ngày sản xuất", false, ["ngaysanxuat", "ngaysx", "nsx", "dateofmanufacture", "manufacturingdate", "productiondate", "manufacturedate"]],
  ["batch", "Batch", false, ["batch", "batchnumber", "batchno", "sobatch", "malo", "solosanxuat"]],
];

// Cột của một trường: khớp đúng tên trước, rồi (với tên dài ≥ 5 ký tự, trừ Material) khớp phần đầu; Gian/lô ưu tiên theo thứ tự tên gọi (gian1 trước gian)
export function ghepCot(tieuDe, khoa, tenGoi) {
  if (khoa === "gianLo") for (const a of tenGoi) { const i = tieuDe.findIndex((h) => norm(h) === a); if (i >= 0) return i; }
  let i = tieuDe.findIndex((h) => tenGoi.includes(norm(h)));
  if (i < 0 && khoa !== "material") i = tieuDe.findIndex((h) => tenGoi.some((a) => a.length >= 5 && norm(h).startsWith(a)));
  return i;
}
// Tìm hàng tiêu đề trong 100 hàng đầu của một bảng (mảng các mảng); score 0 = không thấy
export function timDongTieuDe(rows) {
  let best = { row: 0, score: 0 };
  for (let i = 0; i < Math.min(rows.length, 100); i++) {
    const tieuDe = rows[i] || [], khop = TRUONG_TON.filter(([k, , , ten]) => ghepCot(tieuDe, k, ten) >= 0), mat = khop.some(([k]) => k === "material"), score = khop.length + (mat ? 3 : 0);
    if ((mat || khop.length >= 3) && score > best.score) best = { row: i, score };
  }
  return best;
}
export function goiYCot(tieuDe) { const ra = {}; for (const [k, , , ten] of TRUONG_TON) { const i = ghepCot(tieuDe, k, ten); if (i >= 0) ra[k] = i; } return ra; }

// File tồn nào? "thep_dai" (thép dài: có Plant / Storage Location / Đường kính / Gian1…) hay "hrc" (thép cuộn cán nóng: Size SX, Int / Ext Diameter, SO Item…); null = không đoán được
export function nhanDangFileTon(tieuDe) {
  const t = new Set((tieuDe || []).map(norm));
  const co = (...ds) => ds.filter((d) => t.has(d)).length;
  if (!t.has("idcuonbo") && !t.has("material")) return null;
  const dai = co("plant", "storagelocation", "gian1", "duongkinh", "chieudai", "tieuchuan", "phanxuong", "macthep", "lophoi"), hrc = co("sizesx", "intdiameter", "extdiameter", "soitemma");
  if (dai > hrc) return "thep_dai";
  if (hrc > 0 || (t.has("idcuonbo") && t.has("vitri"))) return "hrc";
  return dai ? "thep_dai" : null;
}

const so = (v, kieu) => {
  if (typeof v === "number") return v;
  if (v === null || v === undefined || String(v).trim() === "") return NaN;
  let s = String(v).trim().replace(/\s/g, "");
  s = kieu === "en" ? s.replace(/,/g, "") : s.replace(/\./g, "").replace(",", ".");
  return /^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(s) ? Number(s) : NaN;
};
const pad2 = (n) => String(n).padStart(2, "0");
// Ngày sản xuất → dd/mm/yyyy (số Excel, yyyy-mm-dd, dd/mm/yyyy); không hiểu thì giữ nguyên chữ
export function ngaySX(v, date1904 = false) {
  if (v === null || v === undefined || v === "") return "";
  if (v instanceof Date) return Number.isNaN(+v) ? "" : `${pad2(v.getDate())}/${pad2(v.getMonth() + 1)}/${v.getFullYear()}`;
  if (typeof v === "number" && Number.isFinite(v) && v >= 1 && v < 2958466) {
    const d = new Date(Date.UTC(date1904 ? 1904 : 1899, date1904 ? 0 : 11, date1904 ? 1 : 30) + Math.floor(v) * 86400000);
    return `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
  }
  const raw = String(v).trim(), iso = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/.exec(raw), loc = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/.exec(raw);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  if (loc) return `${pad2(loc[1])}/${pad2(loc[2])}/${loc[3]}`;
  return raw;
}

// dong: các hàng dữ liệu (đã bỏ hàng tiêu đề); anhXa: { khóa: chỉ số cột }; donVi: nhân khối lượng ra kg (1 = file đã là kg, 1000 = file là tấn);
// layBatch(i, cot): (tùy chọn) đọc batch theo ĐỊNH DẠNG ô Excel để giữ số 0 đầu. Trả { data, errors, skipped } như web B
export function docBangTonThepDai(dong, anhXa, { donVi = 1, kieuSo = "en", date1904 = false, layBatch, dongTieuDe = 0 } = {}) {
  const data = [], errors = [];
  let skipped = 0;
  for (let i = 0; i < (dong || []).length; i++) {
    const row = dong[i], r = {};
    for (const [k] of TRUONG_TON) r[k] = anhXa[k] == null ? "" : String(row[anhXa[k]] ?? "").trim();
    r.productionDate = ngaySX(anhXa.productionDate == null ? "" : row[anhXa.productionDate], date1904);
    if (anhXa.batch != null && layBatch) { const b = layBatch(i, anhXa.batch); if (b != null) r.batch = String(b).trim(); }
    const raw = row[anhXa.qty], parsed = so(raw, kieuSo), trong = raw === null || raw === undefined || String(raw).trim() === "";
    if (!r.material && (trong || parsed === 0)) { skipped++; continue; }
    r.qty = parsed * donVi;
    const ly = [];
    if (!r.material) ly.push("thiếu Material");
    if (trong) ly.push("trống khối lượng"); else if (!Number.isFinite(r.qty) || r.qty < 0) ly.push(`khối lượng không hợp lệ: "${String(raw).slice(0, 70)}"`);
    if (ly.length) { errors.push(`Hàng ${dongTieuDe + 2 + i}: ${ly.join("; ")}.`); continue; }
    data.push(r);
  }
  return { data, errors, skipped };
}

// Tồn theo Gian/lô (kg) theo (bãi, gian/lô, tên hàng): web chính dùng làm "Tồn đầu kỳ" của sổ kho (giữ đúng dạng web B ghi trước đây: { ngay, rows:[{ bai, gianLo, desc, kg }] })
export function tomTatGianLo(rows, ngay) {
  const m = new Map();
  for (const r of rows || []) {
    const gl = String(r.gianLo ?? "").trim(); if (!gl) continue;
    const kg = Number(r.qty); if (!Number.isFinite(kg) || kg === 0) continue;
    const bai = String(r.bai ?? "").trim(), desc = String(r.desc ?? "").trim(), k = `${bai}|${gl}|${desc}`;
    const o = m.get(k) || m.set(k, { bai, gianLo: gl, desc, kg: 0 }).get(k); o.kg += kg;
  }
  return { ngay, rows: [...m.values()].map((o) => ({ bai: o.bai, gianLo: o.gianLo, desc: o.desc, kg: Math.round(o.kg * 1000) / 1000 })) };
}

// NÉN / BUNG dòng tồn khi lưu (cùng dạng với public/ttp/chung.js › TTP_NEN, để Điều hành TTP bung được): phần tử đầu { _cot, _tu }, các phần tử sau là mảng giá trị theo cột;
// cột toàn chữ mà giá trị lặp nhiều (tên hàng, gian / lô, thị trường, batch…) lưu bảng từ + số thứ tự
export function nenDong(rows) {
  if (!Array.isArray(rows) || rows.length < 50 || !rows.every((r) => r && typeof r === "object" && !Array.isArray(r))) return rows;
  const cot = [], thay = new Set();
  for (const r of rows) for (const k of Object.keys(r)) if (!thay.has(k)) { thay.add(k); cot.push(k); }
  const tu = {}, chi = {};
  for (const k of cot) {
    const m = new Map(), ds = []; let ok = true;
    for (const r of rows) { const v = r[k]; if (v === undefined || v === null) continue; if (typeof v !== "string") { ok = false; break; } if (!m.has(v)) { m.set(v, ds.length); ds.push(v); if (ds.length * 3 > rows.length) { ok = false; break; } } }
    if (ok && ds.length) { tu[k] = ds; chi[k] = m; }
  }
  return [{ _cot: cot, _tu: tu }, ...rows.map((r) => cot.map((k) => { const v = r[k]; if (v === undefined || v === null) return null; return chi[k] ? chi[k].get(v) : v; }))];
}
export function bungDong(rows) {
  if (!Array.isArray(rows) || !rows.length || !rows[0] || !Array.isArray(rows[0]._cot)) return rows;
  const cot = rows[0]._cot, tu = rows[0]._tu || {};
  return rows.slice(1).map((a) => { const o = {}; cot.forEach((k, j) => { const v = a[j]; if (v === null || v === undefined) return; o[k] = tu[k] ? tu[k][v] : v; }); return o; });
}
