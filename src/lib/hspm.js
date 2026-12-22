// SƠ ĐỒ CUỘN KHO HSPM (anh Sỹ 22/12/2026): theo dõi vị trí từng cuộn thép cuộn cán nóng, ô nào trống, cuộn nào tồn lâu. Hàm thuần, kiểm thử ở hspm.test.js.
//
// Quy định vị trí (tài liệu của anh Sỹ): mã 7 ký tự  H · A · 01 · X · 01  =  Kho H · Gian A · line 01 · lớp X · vị trí 01 (VD HA01X01).
//   Lớp 1 (X): vị trí lẻ 01, 03, 05…   Lớp 2 (Y): vị trí chẵn 02, 04…   Lớp 3 (Z): vị trí lẻ từ 03: 03, 05…   (xếp kim tự tháp: cuộn lớp trên nằm giữa hai cuộn lớp dưới).
//   Line có p pallet: X = 01…(2p−1) (p cuộn), Y = 02…(2p−2) (p−1 cuộn), Z = 03…(2p−3) (p−2 cuộn)  →  3p−3 vị trí.
// Cấu trúc (số line, số pallet mỗi khu) lấy từ bảng sức chứa HSPM anh Sỹ gửi; nếu dữ liệu SAP có vị trí nằm NGOÀI cấu trúc này thì sơ đồ tự mở rộng
// (thêm line / vị trí) để không bỏ sót cuộn nào, và các cuộn đó được liệt kê riêng để anh kiểm tra lại cấu trúc.
import { plain } from "./format";

export const MA_KHO_HSPM = "H";
// Mặt bằng 2D (anh Sỹ 22/12/2026): các gian A, B, C, D xếp TỪ TRÊN XUỐNG; trong mỗi gian có các khu 1, 2, 3, 4 xếp TỪ PHẢI QUA TRÁI (khu A1 là khu 1 của gian A…);
// mỗi khu có nhiều line xếp từ trên xuống (line 1 trên cùng), mỗi line là một dãy pallet. Gian Ray ĐS NẰM GIỮA gian A (sau line thứ 2 của mỗi khu, bản vẽ: line 1–2 phía trên, dãy ray, rồi line 3–9),
// chỉ có ở khu 1, 2, 4 (`nam`: gian chứa và `sauLine`; `so`: số khu từ phải qua trái).
// Gian A, Gian Ray ĐS: số line / số pallet theo bảng sức chứa HSPM. Gian B, C, D: theo hình mặt bằng (B 9 line, C và D 10 line), số pallet mỗi khu tạm theo Gian A, CHỜ BẢNG SỨC CHỨA.
// Giả định chờ đối chiếu với file SAP thật: số line của các khu trong một gian đánh số LIÊN TIẾP (A1: 01–09, A2: 10–18, A3: 19–30, A4: 31–39); chữ gian của Gian Ray ĐS là R.
export const CAU_TRUC_HSPM = [
  { ma: "A", ten: "Gian A", khu: [{ ten: "A1", line: 9, pallet: 16 }, { ten: "A2", line: 9, pallet: 15 }, { ten: "A3", line: 12, pallet: 12 }, { ten: "A4", line: 9, pallet: 12 }] },
  { ma: "B", ten: "Gian B", khu: [{ ten: "B1", line: 9, pallet: 16 }, { ten: "B2", line: 9, pallet: 15 }, { ten: "B3", line: 9, pallet: 12 }, { ten: "B4", line: 9, pallet: 12 }] },
  { ma: "C", ten: "Gian C", khu: [{ ten: "C1", line: 10, pallet: 16 }, { ten: "C2", line: 10, pallet: 15 }, { ten: "C3", line: 10, pallet: 12 }, { ten: "C4", line: 10, pallet: 12 }] },
  { ma: "D", ten: "Gian D", khu: [{ ten: "D1", line: 10, pallet: 16 }, { ten: "D2", line: 10, pallet: 15 }, { ten: "D3", line: 10, pallet: 12 }, { ten: "D4", line: 10, pallet: 12 }] },
  { ma: "R", ten: "Gian Ray ĐS", nam: { gian: "A", sauLine: 2 }, khu: [{ ten: "A1", so: 1, line: 3, pallet: 16 }, { ten: "A2", so: 2, line: 3, pallet: 15 }, { ten: "A4", so: 4, line: 3, pallet: 13 }] },
];
export const NGUONG_TUOI = [30, 60, 90]; // ngày: dưới 30 mới · 30–59 · 60–89 · từ 90 tồn lâu
export const LOP = { X: 1, Y: 2, Z: 3 };
const pad2 = (n) => String(n).padStart(2, "0");

// Số vị trí tối đa của một lớp trong line có p pallet
export const viTriLop = (lop, p) => {
  const ra = [];
  if (lop === "X") for (let v = 1; v <= 2 * p - 1; v += 2) ra.push(v);
  else if (lop === "Y") for (let v = 2; v <= 2 * p - 2; v += 2) ra.push(v);
  else for (let v = 3; v <= 2 * p - 3; v += 2) ra.push(v);
  return ra;
};
export const sucChuaLine = (p) => viTriLop("X", p).length + viTriLop("Y", p).length + viTriLop("Z", p).length;

// "HA01X01" / "ha01x1" / "H-A-01-X-01" / "A01X01" → { gian, line, lop, vt, ma } hoặc null
export function phanTichViTri(s) {
  const t = String(s ?? "").toUpperCase().replace(/[\s._\-/]/g, "");
  const m = /^H?([A-Z])(\d{1,2})([XYZ])(\d{1,2})$/.exec(t);
  if (!m) return null;
  const [, gian, l, lop, v] = m, line = +l, vt = +v;
  if (!line || !vt) return null;
  return { gian, line, lop, vt, ma: `${MA_KHO_HSPM}${gian}${pad2(line)}${lop}${pad2(vt)}` };
}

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
  id: [/^id\b|^id cuon|^ma cuon|^so cuon|coil ?id|^cuon\b|^batch\b|^serial/],
  viTri: [/vi tri|^bin\b|location|^o\b|^gian1?$/],
  kg: [/khoi luong|weight|^trong luong|^kl\b|^qty|^so luong$/],
  ngay: [/ngay (nhap|luu|nhap kho|ghi nhan|posting)|posting|goods receipt|ngay sx|ngay san xuat|^ngay$|date/],
  hang: [/mo ta|description|ten hang|^hang\b|^material$|mac thep|chung loai/],
};
export function doanCot(tieuDe) {
  const ds = (tieuDe || []).map((t, i) => ({ i, p: plain(t) }));
  const ra = {};
  for (const [k, res] of Object.entries(CUA_COT)) {
    // ưu tiên khớp theo thứ tự mẫu; mỗi cột chỉ cho một trường
    const dung = new Set(Object.values(ra));
    const c = ds.find((d) => !dung.has(d.i) && res.some((re) => re.test(d.p)));
    if (c) ra[k] = c.i;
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
// cuon: [{ i: ID, v: vị trí, t: tấn, n: "yyyy-mm-dd", h: tên hàng }]
// Trả về (theoMa: Map mã vị trí → cuộn) { gian:[{ ma, ten, tuDuLieu, khu:[{ ten, lines:[{ line, ma, p, o:{X:[{vt,ma,cuon,trung}],Y:[…],Z:[…]}, coCuon, tan }], … }] }], tong, ngoai, khongViTri, trung, theoId }
export function dungSoDo(cuon, { cauTruc = CAU_TRUC_HSPM, homNay, nguong = NGUONG_TUOI } = {}) {
  // 1. Phân tích vị trí từng cuộn
  const ngoai = [], khongViTri = [], datO = new Map(), trung = new Map(), theoId = new Map();
  for (const c of cuon || []) {
    const tuoi = soNgay(c.n, homNay), x = { ...c, tuoi, bac: bacTuoi(tuoi, nguong) };
    if (c.i) theoId.set(String(c.i).trim().toLowerCase(), x);
    if (!String(c.v ?? "").trim()) { khongViTri.push(x); continue; }
    const vt = phanTichViTri(c.v);
    if (!vt) { ngoai.push({ ...x, lyDo: "Mã vị trí không đúng quy định (cần dạng HA01X01)" }); continue; }
    if (!(vt.lop === "X" ? vt.vt % 2 === 1 : vt.lop === "Y" ? vt.vt % 2 === 0 : vt.vt % 2 === 1 && vt.vt >= 3)) { ngoai.push({ ...x, lyDo: "Vị trí không có trong sơ đồ (X lẻ, Y chẵn, Z lẻ từ 03)" }); continue; }
    x.vt = vt;
    if (datO.has(vt.ma)) { if (!trung.has(vt.ma)) trung.set(vt.ma, [datO.get(vt.ma)]); trung.get(vt.ma).push(x); continue; }
    datO.set(vt.ma, x);
  }
  // 2. Khung theo cấu trúc; mở rộng khi dữ liệu có vị trí ngoài khung
  const gian = cauTruc.map((g) => {
    let dau = 1;
    return { ma: g.ma, ten: g.ten, nam: g.nam || null, tuDuLieu: false, khu: g.khu.map((k, ki) => { const lines = []; for (let i = 0; i < k.line; i++) lines.push({ line: dau + i, p: k.pallet }); dau += k.line; return { ten: k.ten, so: k.so ?? ki + 1, lines }; }) };
  });
  const timGian = (ma) => gian.find((g) => g.ma === ma);
  const khungLine = new Map(); // "A|1" → line
  for (const g of gian) for (const k of g.khu) for (const l of k.lines) khungLine.set(`${g.ma}|${l.line}`, l);
  for (const x of datO.values()) {
    const { gian: gm, line, lop, vt } = x.vt;
    let g = timGian(gm); if (!g) { g = { ma: gm, ten: `Gian ${gm} (theo dữ liệu)`, tuDuLieu: true, khu: [] }; gian.push(g); }
    let l = khungLine.get(`${gm}|${line}`);
    if (!l) {
      let k = g.khu.find((z) => z.tuDuLieu); if (!k) { k = { ten: "Ngoài cấu trúc", so: 99, tuDuLieu: true, lines: [] }; g.khu.push(k); }
      l = { line, p: 1, tuDuLieu: true }; k.lines.push(l); khungLine.set(`${gm}|${line}`, l);
    }
    const can = lop === "X" ? (vt + 1) / 2 : lop === "Y" ? vt / 2 + 1 : (vt + 1) / 2 + 1; // số pallet tối thiểu để chứa vị trí này
    if (Math.ceil(can) > l.p) { l.p = Math.ceil(can); l.moRong = true; }
  }
  // 3. Ô của từng line
  const tong = { o: 0, coCuon: 0, trong: 0, tan: 0, theoBac: [0, 0, 0, 0], tanTheoBac: [0, 0, 0, 0], khongNgay: 0 };
  const dem = (o, x) => { o.coCuon++; o.tan += x.t || 0; };
  for (const g of gian) {
    Object.assign(g, { o: 0, coCuon: 0, tan: 0 });
    for (const k of g.khu) {
      k.lines.sort((a, b) => a.line - b.line);
      Object.assign(k, { o: 0, coCuon: 0, tan: 0, lau: 0 });
      for (const l of k.lines) {
        l.ma = `${MA_KHO_HSPM}${g.ma}${pad2(l.line)}`; l.o = { X: [], Y: [], Z: [] }; l.coCuon = 0; l.tan = 0; l.lau = 0;
        for (const lop of ["X", "Y", "Z"]) for (const v of viTriLop(lop, l.p)) {
          const ma = `${l.ma}${lop}${pad2(v)}`, cu = datO.get(ma) || null;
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
  return { gian, tong, ngoai, khongViTri, trung: [...trung.entries()].map(([ma, ds]) => ({ ma, cuon: ds })), theoId, theoMa: datO };
}

// Cuộn tồn lâu nhất (để liệt kê): bac >= tu
export const cuonTonLau = (so, tu = 3, gioiHan = 200) => [...so.theoId.values()].filter((x) => x.bac != null && x.bac >= tu).sort((a, b) => b.tuoi - a.tuoi).slice(0, gioiHan);
