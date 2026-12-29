// SƠ ĐỒ CUỘN KHO HSPM (anh Sỹ 22/12/2026): theo dõi vị trí từng cuộn thép cuộn cán nóng, ô nào trống, cuộn nào tồn lâu. Hàm thuần, kiểm thử ở hspm.test.js.
//
// Quy định vị trí (tài liệu của anh Sỹ): mã 7 ký tự  H · A · 01 · X · 01  =  Kho H · Gian A · line 01 · lớp X · vị trí 01 (VD HA01X01).
//   Lớp 1 (X): vị trí lẻ 01, 03, 05…   Lớp 2 (Y): vị trí chẵn 02, 04…   Lớp 3 (Z): vị trí lẻ từ 03: 03, 05…   (xếp kim tự tháp: cuộn lớp trên nằm giữa hai cuộn lớp dưới).
//   Line có p cột (3 cột / pallet): X = 01…(2p−1) (p cuộn), Y = 02…(2p−2) (p−1 cuộn), Z = 03…(2p−3) (p−2 cuộn)  →  3p−3 vị trí (khu chỉ hai lớp: 2p−1).
// Cấu trúc (số line, số pallet mỗi khu) lấy từ bảng sức chứa HSPM anh Sỹ gửi; nếu dữ liệu SAP có vị trí nằm NGOÀI cấu trúc này thì sơ đồ tự mở rộng
// (thêm line / vị trí) để không bỏ sót cuộn nào, và các cuộn đó được liệt kê riêng để anh kiểm tra lại cấu trúc.
import { plain } from "./format";

export const MA_KHO_HSPM = "H";
// Mặt bằng 2D (anh Sỹ 22/12/2026): các gian A, B, C, D xếp TỪ TRÊN XUỐNG; trong mỗi gian có các khu 1, 2, 3, 4 xếp TỪ PHẢI QUA TRÁI (khu A1 là khu 1 của gian A…);
// mỗi khu có nhiều line xếp từ trên xuống (line 1 trên cùng), mỗi line là một dãy pallet. Gian Ray ĐS (mã gian `AR`, VD HAR01X05) NẰM GIỮA gian A (sau line thứ 2 của mỗi khu: line 1–2 phía trên,
// dãy ray, rồi line 3–9), chỉ có ở khu 1, 2, 4 (`nam`: gian chứa và `sauLine`; `so`: số khu từ phải qua trái).
// ĐỐI CHIẾU VỚI FILE SAP THẬT 30/11/2026 (8.384 cuộn): MỖI PALLET XẾP 3 CỘT CUỘN → số cột của line = 3 × pallet (A1: 16 pallet = 48 cột, vị trí X01…X95);
//   sức chứa 1 line = X (cột) + Y (cột − 1) + Z (cột − 2), khớp bảng sức chứa (A1: 9 line × 141 = 1.269 cuộn). `lop: 2` = khu chỉ có hai lớp X, Y (Gian A khu 3, mọi khu của Gian Ray: 71 và 95 cuộn/line).
// Số line các khu trong một gian đánh số LIÊN TIẾP (Gian A: khu 1 = line 01–09, khu 2 = 10–18, khu 3 = 19–30, khu 4 = 31–39 — đúng như file SAP).
// Gian A, Ray: theo bảng sức chứa. Gian B, C, D: SUY RA TỪ FILE SAP (vị trí lớn nhất mỗi line): 3 khu × (16, 15, 13 pallet); B 9 line, C và D 10 line mỗi khu; chờ bảng sức chứa để xác nhận (khu 4 và lớp Z chưa rõ).
export const CUON_MOI_PALLET = 3;
export const MAX_VT = 119; // vị trí lớn hơn (VD X548) coi là ghi sai
export const CAU_TRUC_HSPM = [
  { ma: "A", ten: "Gian A", khu: [{ ten: "A1", line: 9, pallet: 16 }, { ten: "A2", line: 9, pallet: 15 }, { ten: "A3", line: 12, pallet: 12, lop: 2 }, { ten: "A4", line: 9, pallet: 12 }] },
  { ma: "B", ten: "Gian B", khu: [{ ten: "B1", line: 9, pallet: 16 }, { ten: "B2", line: 9, pallet: 15 }, { ten: "B3", line: 9, pallet: 13 }] },
  { ma: "C", ten: "Gian C", khu: [{ ten: "C1", line: 10, pallet: 16 }, { ten: "C2", line: 10, pallet: 15 }, { ten: "C3", line: 10, pallet: 13 }] },
  { ma: "D", ten: "Gian D", khu: [{ ten: "D1", line: 10, pallet: 16 }, { ten: "D2", line: 10, pallet: 15 }, { ten: "D3", line: 10, pallet: 13 }] },
  { ma: "AR", ten: "Gian Ray ĐS", nam: { gian: "A", sauLine: 2 }, khu: [{ ten: "A1", so: 1, line: 3, pallet: 16, lop: 2 }, { ten: "A2", so: 2, line: 3, pallet: 15, lop: 2 }, { ten: "A4", so: 4, line: 3, pallet: 13, lop: 2 }] },
];
export const NGUONG_TUOI = [30, 60, 90]; // ngày: dưới 30 mới · 30–59 · 60–89 · từ 90 tồn lâu
export const LOP = { X: 1, Y: 2, Z: 3 };
export const pad2 = (n) => String(n).padStart(2, "0");

// Các vị trí của một lớp trong line có p CỘT cuộn (p = 3 × số pallet)
export const viTriLop = (lop, p) => {
  const ra = [];
  if (lop === "X") for (let v = 1; v <= 2 * p - 1; v += 2) ra.push(v);
  else if (lop === "Y") for (let v = 2; v <= 2 * p - 2; v += 2) ra.push(v);
  else for (let v = 3; v <= 2 * p - 3; v += 2) ra.push(v);
  return ra;
};
export const sucChuaLine = (p) => viTriLop("X", p).length + viTriLop("Y", p).length + viTriLop("Z", p).length;

// "HA01X01" / "ha01x1" / "H-A-01-X-01" / "HAR01X05" (gian Ray = AR) → { gian, line, lop, vt, ma } hoặc null
export function phanTichViTri(s) {
  const t = String(s ?? "").toUpperCase().replace(/[\s._\-/]/g, "");
  const m = /^H([A-Z]{1,2})(\d{1,2})([XYZ])(\d{1,3})$/.exec(t); // bắt buộc chữ H đầu: file SAP có cả kho khác (KB03X05, NA12Y02…)
  if (!m) return null;
  const [, gian, l, lop, v] = m, line = +l, vt = +v;
  if (!line || !vt) return null;
  return { gian, line, lop, vt, ma: `${MA_KHO_HSPM}${gian}${pad2(line)}${lop}${pad2(vt)}` };
}

// ---- HỒ SƠ KHO (anh Sỹ 29/12/2026: thêm kho HRC1 / HRC2, dùng chung lõi dựng sơ đồ với HSPM) ----
// Mỗi kho có một hồ sơ: cách phân loại vị trí từng cuộn (`phanLoai`), cấu trúc, tiền tố mã line… Lõi `dungSoDo` chỉ đọc hồ sơ, không biết kho nào.
//   phanLoai(cuon) → { k: "vt", vt } (vị trí đúng dạng mã của kho) · { k: "sai", lyDo } (thuộc kho này nhưng ghi sai quy định) · { k: "khac", lyDo } (thuộc kho / nơi khác)
//                  · { k: "khongViTri" } (chưa có vị trí, thuộc kho này theo chữ đầu ID) · { k: "xep", gian } (không có số lớp / vị trí, xếp lần lượt vào gian: KB4 của HRC1)
// Cuộn CHƯA CÓ VỊ TRÍ (anh Sỹ 29/12/2026): chữ đầu của ID là A, C, D → kho HRC1; còn lại → kho HRC2 (không bao giờ thuộc HSPM).
export const khoTheoId = (id) => { const c = String(id ?? "").trim().toUpperCase()[0]; return c && "ACD".includes(c) ? "HRC1" : "HRC2"; };
function phanLoaiHSPM(c) {
  if (!String(c.v ?? "").trim()) return { k: "khac", lyDo: `Chưa có vị trí: theo chữ đầu của ID xếp vào kho ${khoTheoId(c.i)}` };
  const vt = phanTichViTri(c.v);
  if (!vt) return { k: "khac", lyDo: "Vị trí không thuộc sơ đồ HSPM (kho / khu khác hoặc ghi khác quy định)" };
  return { k: "vt", vt };
}
export const KHO_HSPM = {
  ma: "HSPM", ten: "Kho HSPM", tienTo: MA_KHO_HSPM, cauTruc: CAU_TRUC_HSPM, maxVt: MAX_VT, moRong: true, canBang: true, phanLoai: phanLoaiHSPM, viTri: phanTichViTri,
  vd: "HA01X01", quyDinh: "H · Gian · Line · Lớp X/Y/Z · Vị trí",
};

// ---- Ngày, tuổi lưu chứa ----
export function chuanNgay(v) {
  if (v == null || v === "") return null;
  if (v instanceof Date) return Number.isNaN(+v) ? null : `${v.getFullYear()}-${pad2(v.getMonth() + 1)}-${pad2(v.getDate())}`;
  if (typeof v === "number") { if (v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 86400000)); return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`; } return null; }
  const s = String(v).trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s); if (m) return `${m[1]}-${pad2(+m[2])}-${pad2(+m[3])}`;
  m = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2,4})/.exec(s);
  if (m) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; return `${y}-${pad2(+m[2])}-${pad2(+m[1])}`; }
  return null;
}
const ngayMs = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
export const soNgay = (tu, den) => (tu && den ? Math.floor((ngayMs(den) - ngayMs(tu)) / 86400000) : null);
// 0 mới · 1 · 2 · 3 tồn lâu; null = không có ngày
export const bacTuoi = (tuoi, nguong = NGUONG_TUOI) => (tuoi == null ? null : tuoi >= nguong[2] ? 3 : tuoi >= nguong[1] ? 2 : tuoi >= nguong[0] ? 1 : 0);

// ---- Đọc file tồn SAP (bảng dòng → danh sách cuộn) ----
// Gợi ý cột theo tên tiêu đề; anh chỉnh lại trên màn hình nhập nếu sai.
const CUA_COT = {
  id: [/^id\b/, /^ma cuon|^so cuon|coil ?id|^cuon\b|^serial/],
  viTri: [/vi tri/, /^bin\b|location|^gian1?$/],
  kg: [/khoi luong|weight|trong luong/, /^kl\b|^qty|^so luong$/],
  ngay: [/ngay (nhap|luu|nhap kho|ghi nhan|posting)|posting|goods receipt/, /ngay (sx|san xuat)/, /^ngay$|date/],
  hang: [/mo ta|description/, /ten hang|^hang\b|mac thep|chung loai|^material$/],
};
export function doanCot(tieuDe) {
  const ds = (tieuDe || []).map((t, i) => ({ i, p: plain(t) }));
  const ra = {}, dung = new Set();
  for (const [k, res] of Object.entries(CUA_COT)) {
    // thử lần lượt từng mẫu (mẫu đứng trước ưu tiên hơn); mỗi cột chỉ cho một trường
    for (const re of res) { const c = ds.find((d) => !dung.has(d.i) && re.test(d.p)); if (c) { ra[k] = c.i; dung.add(c.i); break; } }
  }
  return ra;
}
// dong: mảng mảng (đã bỏ dòng tiêu đề); anhXa: { id, viTri, kg, ngay, hang } = chỉ số cột; donVi: "kg" | "tan" | "tu_dong"
export function docCuon(dong, anhXa, { donVi = "tu_dong" } = {}) {
  const lay = (r, k) => (anhXa[k] == null || anhXa[k] < 0 ? "" : r[anhXa[k]]);
  const tho = [];
  for (const r of dong || []) {
    const id = String(lay(r, "id") ?? "").trim(), viTri = String(lay(r, "viTri") ?? "").trim();
    if (!id && !viTri) continue;
    const kg = +String(lay(r, "kg")).replace(/,/g, "") || 0;
    tho.push({ i: id, v: viTri, k: kg, n: chuanNgay(lay(r, "ngay")), h: String(lay(r, "hang") ?? "").trim() });
  }
  const lon = tho.filter((x) => x.k > 0).map((x) => x.k).sort((a, b) => a - b), giua = lon.length ? lon[Math.floor(lon.length / 2)] : 0;
  const theoKg = donVi === "kg" || (donVi === "tu_dong" && giua > 200); // cuộn ~ 23 tấn: số lớn hơn 200 là kg
  return tho.map((x) => ({ ...x, t: Math.round((theoKg ? x.k / 1000 : x.k) * 1000) / 1000 }));
}

// ---- Dựng sơ đồ ----
// cuon: [{ i: ID, v: vị trí, t: tấn, n: "yyyy-mm-dd", h: tên hàng }]; kho: hồ sơ kho (mặc định HSPM; HRC1, HRC2 ở lib/hrc.js)
// Trả về (theoMa: Map mã vị trí → cuộn) { gian:[{ ma, ten, nam, tuDuLieu, khu:[{ ten, so, soLop, lines:[{ line, ma, p, o:{X:[{vt,ma,cuon,trung}],Y:[…],Z:[…]}, coCuon, tan }], … }] }],
//   tong, ngoai, khac, khongViTri, trung, vuot, theoId, theoMa, kho, lineCua(gian, line) }
const maLine = (g, line, tienTo) => (g.maLine ? g.maLine(line) : `${tienTo}${g.ma}${pad2(line)}`);
export function dungSoDo(cuon, { cauTruc, homNay, nguong = NGUONG_TUOI, kho = KHO_HSPM } = {}) {
  const tienTo = kho.tienTo ?? "", maxVt = kho.maxVt ?? MAX_VT;
  // 1. Phân loại từng cuộn theo hồ sơ kho. File SAP là tồn của NHIỀU kho: vị trí không thuộc kho này vào `khac` (chỉ báo số lượng, không phải lỗi);
  //    vị trí thuộc kho này mà sai quy định (vị trí chẵn / lẻ sai, quá lớn, thiếu lớp…) vào `ngoai` để kiểm tra.
  const ngoai = [], khac = [], khongViTri = [], datO = new Map(), trung = new Map(), theoId = new Map(), cho = [], xep = [], vuot = [];
  for (const c of cuon || []) {
    const tuoi = soNgay(c.n, homNay), x = { ...c, tuoi, bac: bacTuoi(tuoi, nguong) };
    if (c.i) theoId.set(String(c.i).trim().toLowerCase(), x);
    const pl = kho.phanLoai(c);
    if (pl.k === "khongViTri") { khongViTri.push(x); continue; }
    if (pl.k === "khac") { khac.push({ ...x, lyDo: pl.lyDo }); continue; }
    if (pl.k === "sai") { ngoai.push({ ...x, lyDo: pl.lyDo }); continue; }
    if (pl.k === "xep") { x.xepTheo = pl.gian; x.xepLine = pl.line; xep.push(x); continue; }
    const vt = pl.vt;
    if (!(vt.lop === "X" ? vt.vt % 2 === 1 : vt.lop === "Y" ? vt.vt % 2 === 0 : vt.vt % 2 === 1 && vt.vt >= 3) || vt.vt > maxVt) { ngoai.push({ ...x, lyDo: vt.vt > maxVt ? `Vị trí quá lớn (tối đa ${maxVt})` : "Vị trí không có trong sơ đồ (X lẻ, Y chẵn, Z lẻ từ 03)" }); continue; }
    x.vt = vt; cho.push(x);
  }
  // 2. Khung theo cấu trúc; kho HSPM mở rộng khi dữ liệu có vị trí ngoài khung, kho HRC không mở rộng (vị trí ngoài khung là sai quy định). p = số CỘT cuộn của line
  const gian = (cauTruc || kho.cauTruc).map((g) => {
    let dau = 1;
    return { ma: g.ma, ten: g.ten, nam: g.nam || null, maLine: g.maLine, tuDuLieu: false, khu: g.khu.map((k, ki) => {
      const lines = []; for (let i = 0; i < k.line; i++) lines.push({ line: dau + i, p: k.cot ? k.cot[i] : k.pallet * CUON_MOI_PALLET, ma: maLine(g, dau + i, tienTo) });
      dau += k.line; return { ten: k.ten, so: k.so ?? ki + 1, soLop: k.lop || 3, an: !!k.an, lines };
    }) };
  });
  const timGian = (ma) => gian.find((g) => g.ma === ma);
  const khungLine = new Map(); // "A|1" → line
  for (const g of gian) for (const k of g.khu) for (const l of k.lines) { l.khu = k; khungLine.set(`${g.ma}|${l.line}`, l); }
  const canCot = (lop, vt) => Math.ceil(lop === "X" ? (vt + 1) / 2 : lop === "Y" ? vt / 2 + 1 : (vt + 3) / 2); // số cột tối thiểu để chứa vị trí này
  for (const x0 of cho) {
    const { gian: gm, line, lop, vt } = x0.vt;
    if (!kho.moRong) { // kho HRC: cấu trúc cố định theo bản vẽ
      const l = khungLine.get(`${gm}|${line}`);
      const loi = !l ? `Line ${pad2(line)} không có trong sơ đồ ${gm}` : LOP[lop] > l.khu.soLop ? `Khu ${gm} chỉ có ${l.khu.soLop} lớp` : canCot(lop, vt) > l.p ? `Vị trí vượt sức chứa line (line ${pad2(line)} có ${l.p} cột, tối đa ${lop}${pad2(lop === "X" ? 2 * l.p - 1 : lop === "Y" ? 2 * l.p - 2 : 2 * l.p - 3)})` : null;
      if (loi) { delete x0.vt; ngoai.push({ ...x0, lyDo: loi }); continue; } // bỏ vt để tìm kiếm không định vị vào ô không có
    }
    if (datO.has(x0.vt.ma)) { if (!trung.has(x0.vt.ma)) trung.set(x0.vt.ma, [datO.get(x0.vt.ma)]); trung.get(x0.vt.ma).push(x0); continue; }
    datO.set(x0.vt.ma, x0);
    if (kho.moRong) {
      let g = timGian(gm); if (!g) { g = { ma: gm, ten: `Gian ${gm} (theo dữ liệu)`, tuDuLieu: true, khu: [] }; gian.push(g); }
      let l = khungLine.get(`${gm}|${line}`);
      if (!l) {
        let k = g.khu.find((z) => z.tuDuLieu); if (!k) { k = { ten: "Ngoài cấu trúc", so: 99, soLop: 3, tuDuLieu: true, lines: [] }; g.khu.push(k); }
        l = { line, p: 1, tuDuLieu: true, khu: k, ma: maLine(g, line, tienTo) }; k.lines.push(l); khungLine.set(`${gm}|${line}`, l);
      }
      const can = canCot(lop, vt);
      if (can > l.p) { l.p = can; l.moRong = true; }
    }
  }
  // Cuộn chỉ ghi tên gian, không có lớp / vị trí (KB4 của HRC1): xếp LẦN LƯỢT vào gian, lớp X trước (hết các line mới lên lớp Y rồi Z); lên lớp trên là vượt sức chứa → cảnh báo
  const xepTheo = new Map(); for (const x of xep) { const kh = `${x.xepTheo}|${x.xepLine ?? ""}`; (xepTheo.get(kh) || xepTheo.set(kh, []).get(kh)).push(x); }
  for (const [kh, ds] of xepTheo) {
    const [gm, ln] = kh.split("|"), g = timGian(gm), oTrong = []; // ln: chỉ xếp vào line đó (ray của khu n); rỗng: cả gian
    for (const lop of ["X", "Y", "Z"]) for (const k of g?.khu || []) for (const l of k.lines) { if (ln && l.line !== +ln) continue; if (k.soLop === 1 && lop !== "X") continue; for (const v of viTriLop(lop, l.p)) oTrong.push({ l, lop, v }); }
    ds.forEach((x, i) => {
      const o = oTrong[i];
      if (!o) { ngoai.push({ ...x, lyDo: `${gm}${ln ? ` khu ${ln}` : ""} đã đầy (${oTrong.length} ô), không còn chỗ xếp` }); return; }
      const { xepTheo: _bo, xepLine: _bo2, ...tho } = x, ma = `${o.l.ma}${o.lop}${pad2(o.v)}`, y = { ...tho, vt: { gian: gm, line: o.l.line, lop: o.lop, vt: o.v, ma, xep: true } };
      if (theoId.has(String(x.i).trim().toLowerCase())) theoId.set(String(x.i).trim().toLowerCase(), y);
      datO.set(ma, y); if (o.lop !== "X") vuot.push(y);
    });
  }
  // Các line cùng khu có cùng số cột (lấy line rộng nhất) để sơ đồ thẳng hàng — chỉ kho HSPM; HRC mỗi line dài theo sức chứa riêng
  if (kho.canBang !== false) for (const g of gian) for (const k of g.khu) { const mx = Math.max(1, ...k.lines.map((l) => l.p)); for (const l of k.lines) l.p = mx; }
  // 3. Ô của từng line
  const tong = { o: 0, coCuon: 0, trong: 0, tan: 0, theoBac: [0, 0, 0, 0], tanTheoBac: [0, 0, 0, 0], khongNgay: 0 };
  const dem = (o, x) => { o.coCuon++; o.tan += x.t || 0; };
  for (const g of gian) {
    Object.assign(g, { o: 0, coCuon: 0, tan: 0 });
    for (const k of g.khu) {
      k.lines.sort((a, b) => a.line - b.line);
      Object.assign(k, { o: 0, coCuon: 0, tan: 0, lau: 0 });
      for (const l of k.lines) {
        l.o = { X: [], Y: [], Z: [] }; l.coCuon = 0; l.tan = 0; l.lau = 0;
        for (const lop of ["X", "Y", "Z"]) for (const v of viTriLop(lop, l.p)) {
          const ma = `${l.ma}${lop}${pad2(v)}`, cu = datO.get(ma) || null;
          if (lop === "Z" && k.soLop === 2 && !cu) continue; // khu chỉ có hai lớp: chỉ hiện Z khi thật sự có cuộn
          if (k.soLop === 1 && lop !== "X") continue;         // ray chỉ có lớp X
          if (k.an && !cu) continue;                          // khu phụ (ray của khu chưa có trong bản vẽ): chỉ hiện ô khi có cuộn
          l.o[lop].push({ vt: v, ma, cuon: cu, trung: trung.has(ma) ? trung.get(ma).length - 1 : 0 });
          if (cu) { dem(l, cu); if (cu.bac === 3) l.lau++; }
        }
        const so = l.o.X.length + l.o.Y.length + l.o.Z.length;
        l.soO = so; k.o += so; k.coCuon += l.coCuon; k.tan += l.tan; k.lau += l.lau;
      }
      g.o += k.o; g.coCuon += k.coCuon; g.tan += k.tan;
    }
    tong.o += g.o;
  }
  for (const x of datO.values()) { dem(tong, x); if (x.bac == null) tong.khongNgay++; else { tong.theoBac[x.bac]++; tong.tanTheoBac[x.bac] += x.t || 0; } }
  tong.trong = tong.o - tong.coCuon; tong.lapDay = tong.o ? tong.coCuon / tong.o : null;
  tong.tongCuon = (cuon || []).length;
  return { gian, tong, ngoai, khac, khongViTri, vuot, trung: [...trung.entries()].map(([ma, ds]) => ({ ma, cuon: ds })), theoId, theoMa: datO, kho, lineCua: (gm, line) => khungLine.get(`${gm}|${line}`) || null };
}

// Cuộn tồn lâu nhất (để liệt kê): bac >= tu
export const cuonTonLau = (so, tu = 3, gioiHan = 200) => [...so.theoId.values()].filter((x) => x.bac != null && x.bac >= tu).sort((a, b) => b.tuoi - a.tuoi).slice(0, gioiHan);

// ---- DANH SÁCH CẢNH BÁO VỊ TRÍ (anh Sỹ 22/12/2026) ----
// Gom mọi cuộn có vấn đề về vị trí thành MỘT danh sách phẳng để xem, lọc, xuất Excel. Mỗi dòng: { loai, muc, ...cuộn, lyDo, goiY }.
//   loai: "trung" (nhiều cuộn cùng mã vị trí) · "sai" (nhìn giống mã HSPM nhưng sai quy định) · "luLung" (cuộn lớp Y / Z mà ô đỡ bên dưới trống: nghi ghi sai vị trí hoặc cuộn bên dưới đã xuất mà SAP chưa cập nhật)
//         · "khongViTri" (chưa có vị trí) · "khac" (vị trí không thuộc sơ đồ HSPM: kho / khu khác hoặc ghi khác quy định)
//   muc: "sai" cần sửa · "nghi" nên kiểm tra · "tt" chỉ để biết (kho khác)
export const LOAI_CANH_BAO = [
  ["trung", "Trùng vị trí", "sai"], ["sai", "Sai quy định", "sai"], ["vuot", "Vượt sức chứa, xếp lên lớp trên", "nghi"], ["luLung", "Lớp trên, ô đỡ trống", "nghi"], ["khongViTri", "Chưa có vị trí", "sai"], ["khac", "Kho / khu khác", "tt"],
];
// Ô trống gần nhất (cùng gian, line, lớp) với vị trí vt; null nếu line không có trong sơ đồ
function oTrongGan(so, vt) {
  const l = so.lineCua(vt.gian, vt.line); if (!l) return null;
  const trong = (l.o[vt.lop] || []).filter((c) => !c.cuon).sort((a, b) => Math.abs(a.vt - vt.vt) - Math.abs(b.vt - vt.vt));
  return trong[0]?.ma || null;
}
export function canhBaoViTri(so) {
  const kho = so.kho || KHO_HSPM, maxVt = kho.maxVt ?? MAX_VT;
  const ra = [], them = (loai, c, lyDo, goiY = "") => ra.push({ loai, muc: LOAI_CANH_BAO.find((x) => x[0] === loai)[2], i: c.i, v: c.v, t: c.t, n: c.n, h: c.h, tuoi: c.tuoi, bac: c.bac, vt: c.vt || null, lyDo, goiY });
  for (const g of so.trung) {
    const dau = g.cuon[0];
    g.cuon.forEach((c, k) => them("trung", c, `Cùng vị trí ${g.ma} với ${g.cuon.length - 1} cuộn khác${k === 0 ? " (cuộn đang vẽ trên sơ đồ)" : ""}: ${g.cuon.filter((z) => z !== c).map((z) => z.i).join(", ")}`,
      k === 0 ? "" : (oTrongGan(so, dau.vt) ? `Ô trống gần nhất: ${oTrongGan(so, dau.vt)}` : "")));
  }
  for (const c of so.ngoai) {
    const m = kho.viTri(c.v);
    const hopLe = (lop, v) => v >= (lop === "Z" ? 3 : lop === "Y" ? 2 : 1) && (lop === "Y" ? v % 2 === 0 : v % 2 === 1) && v <= maxVt;
    const ung = m ? [-2, -1, 1, 2].map((d) => m.vt + d).filter((v) => hopLe(m.lop, v)).sort((a, b) => Math.abs(a - m.vt) - Math.abs(b - m.vt) || a - b).slice(0, 2).map((v) => `${m.lop}${pad2(v)}`) : [];
    const goiY = m && m.vt > maxVt ? `Vị trí tối đa ${maxVt}; kiểm tra lại số vị trí` : ung.length && (kho.moRong || so.lineCua(m.gian, m.line)) ? `Có thể là ${ung.join(" hoặc ")} (cùng line ${pad2(m.line)})` : "";
    them("sai", c, c.lyDo, goiY);
  }
  for (const c of so.vuot || []) them("vuot", c, `${c.vt.gian} chỉ ghi tên gian, không có lớp / vị trí: các cuộn được xếp lần lượt vào ô; ô lớp 1 đã hết nên cuộn này xếp lên lớp ${c.vt.lop}`, "Kiểm tra số cuộn thực tế của gian, hoặc ghi vị trí đầy đủ ở SAP");
  // Cuộn lớp trên nằm trên hai cuộn lớp dưới: Y(v) trên X(v−1), X(v+1); Z(v) trên Y(v−1), Y(v+1)
  for (const c of so.theoMa.values()) {
    const { gian, line, lop, vt, xep } = c.vt; if (lop === "X" || xep) continue;
    const l = so.lineCua(gian, line), duoi = lop === "Y" ? "X" : "Y", ma = (v) => `${l.ma}${duoi}${pad2(v)}`;
    const thieu = [vt - 1, vt + 1].filter((v) => v >= 1 && !so.theoMa.has(ma(v))).map(ma);
    if (thieu.length) them("luLung", c, `Cuộn lớp ${lop} nhưng ô đỡ bên dưới trống: ${thieu.join(", ")}`, "Kiểm tra lại vị trí cuộn này, hoặc cuộn bên dưới đã xuất mà SAP chưa cập nhật");
  }
  for (const c of so.khongViTri) them("khongViTri", c, "Chưa có vị trí trong file (theo chữ đầu của ID thuộc kho này)", "Bổ sung vị trí ở SAP");
  for (const c of so.khac) them("khac", c, c.lyDo);
  return ra;
}
// Gom vị trí "khác" theo dạng mã (chữ → A, số → 9) để biết đó là kho / khu nào: [{ dang, soCuon, tan, vd }] giảm dần theo số cuộn
export function nhomViTriKhac(khac) {
  const m = new Map();
  for (const c of khac || []) {
    const dang = String(c.v).trim().toUpperCase().replace(/[A-Z]+/g, "A").replace(/\d+/g, "9") || "(trống)", o = m.get(dang) || { dang, soCuon: 0, tan: 0, vd: [] };
    o.soCuon++; o.tan += c.t || 0; if (o.vd.length < 3 && !o.vd.includes(c.v)) o.vd.push(c.v); m.set(dang, o);
  }
  return [...m.values()].sort((a, b) => b.soCuon - a.soCuon);
}

// ĐỐI SOÁT SỐ CUỘN (anh Sỹ 25/12/2026: "số cuộn đúng vị trí và số cuộn toàn kho lệch nhau, không có nơi xem tổng số cuộn lấy vào"):
// MỌI cuộn đọc từ file thuộc ĐÚNG MỘT nhóm nên tổng các nhóm luôn bằng số cuộn lấy vào:
//   ve = đã vẽ lên sơ đồ (mỗi ô một cuộn) · trung = CÙNG Ô với cuộn khác (chỉ một cuộn vẽ được, các cuộn thừa không vẽ) · sai = vị trí giống mã HSPM nhưng sai quy định ·
//   khac = vị trí không thuộc sơ đồ HSPM (kho / khu khác) · khongViTri = chưa có vị trí. Mỗi nhóm có số cuộn (n) và tấn (t).
export function doiSoatCuon(so) {
  const tan = (ds) => ds.reduce((s, c) => s + (c.t || 0), 0);
  const trungThua = so.trung.flatMap((g) => g.cuon.slice(1));   // cuộn đầu của mỗi ô đã được vẽ (đếm ở "ve")
  const nhom = [
    { k: "ve", ten: "Vẽ lên sơ đồ", n: so.tong.coCuon, t: so.tong.tan },
    { k: "trung", ten: "Trùng ô (không vẽ được)", n: trungThua.length, t: tan(trungThua) },
    { k: "sai", ten: "Sai quy định", n: so.ngoai.length, t: tan(so.ngoai) },
    { k: "khac", ten: "Kho / khu khác", n: so.khac.length, t: tan(so.khac) },
    { k: "khongViTri", ten: "Chưa có vị trí", n: so.khongViTri.length, t: tan(so.khongViTri) },
  ];
  return { tong: so.tong.tongCuon, tongTan: nhom.reduce((s, x) => s + x.t, 0), nhom, khop: nhom.reduce((s, x) => s + x.n, 0) === so.tong.tongCuon };
}

