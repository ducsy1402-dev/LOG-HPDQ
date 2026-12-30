// SƠ ĐỒ CUỘN KHO HRC1 VÀ HRC2 (anh Sỹ 29/12/2026): cùng nguyên tắc với kho HSPM (hồ sơ kho + lõi dựng sơ đồ ở lib/hspm.js), cấu trúc lấy từ hai bản vẽ anh gửi. Hàm thuần, kiểm thử ở hrc.test.js.
//
// HRC2 = các khu N (NA, NB, NC, ND, NE, NF, NG; hình 1 "Quy hoạch kho nóng"). HRC1 = các gian K (KA, KB, KC; hình 2). Mã vị trí cùng kiểu HSPM: NB01X05 = khu NB · line 01 · lớp X · vị trí 05
// (X lẻ, Y chẵn, Z lẻ từ 03; xếp kim tự tháp). Line có p CỘT: X = p ô, Y = p − 1 ô, Z = p − 2 ô.
//   HRC1: p = số "lớp 1" trong bảng (KA10: lớp 1 = 23 → X 23 + Y 22 + Z 21 = 66 ô, đúng cột "Lưu lớp 3").
//   HRC2: cột "Số cuộn" của bản vẽ là hai lớp (X + Y = 2p − 1) → p = (số cuộn + 1) / 2; anh Sỹ chốt vẽ 3 LỚP (thêm lớp Z).
// Ray (anh Sỹ 29/12/2026). HRC2: mỗi gian một ray, một line một lớp X (vị trí lẻ), số cột bằng line dài nhất của gian; mã NDRAYX101, NF Ray21, RAY NG07…; ray nằm DƯỚI gian của nó.
//   HRC1: KA02RAY = gian KA · Ray · khu 02; mỗi khu một ray (một line, một lớp X), số cuộn lớp 1 bằng số cột của khu đó; chưa ghi vị trí trong ray thì xếp lần lượt; dải ray nằm phía trên gian.
// KB4 (HRC1, khu 4 của gian KB): bảng KB4.1 … KB4.6, mỗi dòng tối đa 17 cuộn; SAP chỉ ghi "KB4" nên cuộn xếp LẦN LƯỢT vào ô; vượt sức chứa lớp 1 thì lên lớp trên và có cảnh báo.
// Cuộn không có vị trí: ID bắt đầu bằng A, C, D → HRC1, còn lại → HRC2 (khoTheoId ở hspm.js). Vị trí không thuộc kho nào (HC4.02, A2, B1…) → "Sai quy định" của kho theo ID.
import { KHO_HSPM, khoTheoId, pad2 } from "./hspm";

const GIAN_KHO = { KA: "HRC1", KB: "HRC1", KC: "HRC1", NA: "HRC2", NB: "HRC2", NC: "HRC2", ND: "HRC2", NE: "HRC2", NF: "HRC2", NG: "HRC2" };
const chuan = (v) => String(v ?? "").toUpperCase().replace(/[\s._\-/]/g, "");
const G = "K[A-C]|N[A-G]";
const RE_O = new RegExp(`^(${G})(\\d{1,2})([XYZ])(\\d{1,3})$`);
const RE_RAY1 = /^(N[A-G])RAY([XYZ]?)(\d{1,3})$/, RE_RAY2 = /^RAY(N[A-G])([XYZ]?)(\d{1,3})$/, RE_RAYK = /^(K[A-C])(\d{1,2})RAY([XYZ]?)(\d{0,3})$/; // HRC2: NDRAYX101, RAY NG07 · HRC1: KA02RAY (gian KA, ray, khu 02)
const RE_TIEN_TO = new RegExp(`^(${G})`);
const RE_HSPM = /^H[A-Z]{1,2}\d{1,2}[XYZ]\d{1,3}$/;
const RE_KB4 = /^KB\s*4(\s*\.\s*\d)?$/i;

// Vị trí đọc được → { gian, line, lop, vt, ma } (gian ray = "NDRAY"…) hoặc kết quả khác theo hồ sơ
function phanLoaiHRC(maKho) {
  const khac = (kho, lyDo) => ({ k: "khac", lyDo: lyDo || `Vị trí của kho ${kho}` });
  return (c) => {
    const raw = String(c.v ?? "").trim(), v = chuan(raw);
    if (!v) { const k = khoTheoId(c.i); return k === maKho ? { k: "khongViTri" } : khac(k, `Chưa có vị trí: theo chữ đầu của ID xếp vào kho ${k}`); }
    if (RE_HSPM.test(v)) return khac("HSPM");
    if (RE_KB4.test(raw)) return maKho === "HRC1" ? { k: "xep", gian: "KB4" } : khac("HRC1");
    let m = RE_O.exec(v);
    if (m) {
      const kho = GIAN_KHO[m[1]]; if (kho !== maKho) return khac(kho);
      const line = +m[2], vt = +m[4]; if (!line || !vt) return { k: "sai", lyDo: "Line hoặc vị trí bằng 0" };
      return { k: "vt", vt: { gian: m[1], line, lop: m[3], vt, ma: `${m[1]}${pad2(line)}${m[3]}${pad2(vt)}` } };
    }
    m = RE_RAYK.exec(v);
    if (m) { // HRC1: KA02RAY = ray của gian KA, khu 02 (mỗi ray một line một lớp X); chưa ghi vị trí thì xếp lần lượt vào line đó
      if (maKho !== "HRC1") return khac("HRC1");
      const khu = +m[2], lop = m[3] || "X", vt = m[4] ? +m[4] : 0;
      if (!khu) return { k: "sai", lyDo: "Số khu của ray bằng 0" };
      if (lop !== "X") return { k: "sai", lyDo: "Ray chỉ có lớp X" };
      return vt ? { k: "vt", vt: { gian: `${m[1]}RAY`, line: khu, lop: "X", vt, ma: `${m[1]}${pad2(khu)}RAYX${pad2(vt)}` } } : { k: "xep", gian: `${m[1]}RAY`, line: khu };
    }
    m = RE_RAY1.exec(v) || RE_RAY2.exec(v);
    if (m) {
      const kho = GIAN_KHO[m[1]]; if (kho !== maKho) return khac(kho);
      const lop = m[2] || "X", vt = +m[3];
      if (lop !== "X") return { k: "sai", lyDo: "Ray chỉ có lớp X" };
      if (!vt) return { k: "sai", lyDo: "Vị trí trong ray bằng 0" };
      return { k: "vt", vt: { gian: `${m[1]}RAY`, line: 1, lop: "X", vt, ma: `${m[1]}RAYX${pad2(vt)}` } };
    }
    m = RE_TIEN_TO.exec(v);
    if (m) {
      const kho = GIAN_KHO[m[1]]; if (kho !== maKho) return khac(kho);
      return { k: "sai", lyDo: "Mã vị trí không đúng quy định (thiếu lớp / vị trí, hoặc có chữ thừa)" };
    }
    const k = khoTheoId(c.i); // không giống mã kho nào (HC4.02, A2, B1…): xếp vào "Sai quy định" của kho theo chữ đầu ID
    return k === maKho ? { k: "sai", lyDo: "Vị trí không thuộc kho nào trong 3 kho (xếp vào kho này theo chữ đầu của ID)" } : khac(k, `Vị trí không thuộc kho nào: theo chữ đầu của ID xếp vào kho ${k}`);
  };
}
const viTriCua = (pl) => (s) => { const r = pl({ v: s, i: "" }); return r.k === "vt" ? r.vt : null; };

// ---- Cấu trúc. `cot` = số cột (p) của từng line; line đánh số liên tiếp trong gian ----
const nhomCot = (...ds) => ds.flat();
const lap = (p, n) => Array(n).fill(p);
const BAC = [4, 14, 15, 18, ...lap(20, 5)];            // KA01–09, KC01–09 và KB01–09 (khu 1)
const khu1 = { ten: "01–09", so: 1, line: 9, cot: BAC };
// Ray HRC1 (anh Sỹ 29/12/2026): KA02RAY = gian KA · Ray · khu 02; mỗi khu MỘT ray = một line một lớp X, số cuộn lớp 1 bằng số cột của khu đó. KA, KC: khu 2 là NHÀ MÁY (RECOIL / SKIN), khu 1 và khu 3 (KA10–KA18, KC10–KC18) là hai khu có cuộn; số cột ray của KA, KC lấy bằng KB (anh Sỹ 29/12/2026)
const rayK = (ghep, ps) => ({ ma: `${ghep}RAY`, ten: `Ray ${ghep}`, nam: { gian: ghep }, maLine: (n) => `${ghep}${pad2(n)}RAY`, khu: ps.map((p, i) => ({ ten: `${ghep}${pad2(i + 1)}RAY`, so: i + 1, line: 1, cot: [p], lop: 1 })) });
const rayGian = (ma, ten, ghep, p) => ({ ma, ten, nam: { gian: ghep }, maLine: () => ma, khu: [{ ten: ma, so: 1, line: 1, cot: [p], lop: 1 }] });
export const CAU_TRUC_HRC1 = [
  { ma: "KA", ten: "Gian KA", khu: [{ ...khu1, ten: "KA01–KA09" }, { ten: "KA10–KA18", so: 3, line: 9, cot: nhomCot(lap(23, 8), [11]) }] },   // khu 2 của KA, KC là NHÀ MÁY (anh Sỹ 29/12/2026)
  { ma: "KB", ten: "Gian KB", khu: [{ ...khu1, ten: "KB01–KB09" }, { ten: "KB10–KB18", so: 2, line: 9, cot: lap(21, 9) }, { ten: "KB19–KB27", so: 3, line: 9, cot: nhomCot(lap(20, 5), lap(8, 4)) }] },
  { ma: "KC", ten: "Gian KC", khu: [{ ...khu1, ten: "KC01–KC09" }, { ten: "KC10–KC18", so: 3, line: 9, cot: lap(20, 9) }] },
  { ma: "KB4", ten: "Khu KB4", nam: { gian: "KB" }, maLine: (n) => `KB4.${n}`, khu: [{ ten: "KB4.1–KB4.6", so: 4, line: 6, cot: lap(17, 6) }] },
  rayK("KA", [20, 21, 20]), rayK("KB", [20, 21, 20]), rayK("KC", [20, 21, 20]),
];
const n2 = (ds) => ds.map((n) => (n + 1) / 2);          // "Số cuộn" (hai lớp) → số cột
const khuN = (ma, ds) => ({ ma, ten: `Khu ${ma}`, khu: [{ ten: `${ma}01–${ma}${pad2(ds.length)}`, so: 1, line: ds.length, cot: n2(ds) }] });
export const CAU_TRUC_HRC2 = [
  khuN("NA", [99, 99, 101, 99, 101, 91, 75, 75, 75, 73, 73]),
  khuN("NB", [69, ...lap(77, 10)]),
  khuN("NC", [59, ...lap(63, 5)]),
  khuN("ND", lap(131, 6)),
  khuN("NE", [...lap(45, 6), 41]),
  khuN("NF", [67, 67, ...lap(91, 7)]),
  khuN("NG", [...lap(91, 6), 73, 67, 67]),
  rayGian("NDRAY", "Ray ND", "ND", 66), rayGian("NFRAY", "Ray NF", "NF", 46), rayGian("NGRAY", "Ray NG", "NG", 46),
];

// ---- Bố cục mặt bằng (đọc bởi boCucKho ở hspm2d.js). Khối xếp TRÁI → PHẢI trong mỗi hàng; hàng xếp TỪ TRÊN XUỐNG. `g` = mã gian, `so` = số khu; tt / cua / bang = chữ chú thích (không có cuộn) ----
// HRC1 (anh Sỹ 30/12/2026, theo bản bố cục anh gửi): gian KC ở TRÊN, KB giữa, KA ở DƯỚI; trong mỗi hàng khu xếp TỪ TRÁI SANG PHẢI: khu 1 · khu 2 · khu 3 · khu 4 (KB4, chỉ có ở KB);
// khu 2 của KA và KC là NHÀ MÁY (SKIN / RECOIL); ray NGAY DƯỚI khu cùng số (ray khu 1 dưới khu 1…), các ray cùng hàng thẳng nhau (`rayThang`); số line đánh từ DƯỚI lên (`lineTuDuoi`).
// Cột `c`: 0 = khu 1 · 1 = khu 2 (nhà máy) · 2 = khu 3 · 3 = khu 4. `duoi` = gian ray vẽ ngay dưới khối.
export const BO_CUC_HRC1 = { nhanGian: true, lineTuDuoi: true, rayThang: true, hang: [
  { gian: "KC", khoi: [{ g: "KC", so: 1, duoi: "KCRAY", c: 0 }, { tt: "NHÀ MÁY\nSKIN", so: 2, duoi: "KCRAY", c: 1 }, { g: "KC", so: 3, duoi: "KCRAY", c: 2 }] },
  { gian: "KB", khoi: [{ g: "KB", so: 1, duoi: "KBRAY", c: 0 }, { g: "KB", so: 2, duoi: "KBRAY", c: 1 }, { g: "KB", so: 3, duoi: "KBRAY", c: 2 }, { g: "KB4", c: 3 }] },
  { gian: "KA", khoi: [{ g: "KA", so: 1, duoi: "KARAY", c: 0 }, { tt: "NHÀ MÁY\nRECOIL", so: 2, duoi: "KARAY", c: 1 }, { g: "KA", so: 3, duoi: "KARAY", c: 2 }] },
] };
// HRC2 (anh Sỹ 29/12/2026): xoay 180° so với bản vẽ gốc: NA ở góc DƯỚI PHẢI, hàng trên là NF · NE · NC · NB, hàng dưới là NG · ND · NA; bàn con lăn ở giữa; ray NF nằm TRÊN khu NF (anh Sỹ 29/12/2026), ray ND, NG vẫn nằm dưới gian; số line đánh từ DƯỚI lên trên.
// Cửa thứ n của hai hàng cùng vị trí ngang: 01 ↔ 09, 02 ↔ 08, 03 ↔ 07.
export const BO_CUC_HRC2 = { nhanGian: false, lineTuDuoi: true, hang: [
  { khoi: [{ cua: "CỬA SỐ\n01" }, { g: "NF", so: 1, ray: "NFRAY" }, { cua: "CỬA SỐ\n02" }, { g: "NE" }, { tt: "DÂY CHUYỀN\nNM CÁN" }, { g: "NC" }, { cua: "CỬA SỐ\n03" }, { g: "NB" }] },
  { bang: "BÀN CON LĂN", cua: [1, 2] },   // chỉ dài từ cửa 08 đến cửa 07 (anh Sỹ 29/12/2026)
  { khoi: [{ cua: "CỬA SỐ\n09" }, { g: "NG", duoi: "NGRAY" }, { cua: "CỬA SỐ\n08" }, { g: "ND", duoi: "NDRAY" }, { cua: "CỬA SỐ\n07" }, { g: "NA" }] },
] };

const phanLoai1 = phanLoaiHRC("HRC1"), phanLoai2 = phanLoaiHRC("HRC2");
export const KHO_HRC1 = { ma: "HRC1", ten: "Kho HRC1", tienTo: "", cauTruc: CAU_TRUC_HRC1, boCuc: BO_CUC_HRC1, maxVt: 130, moRong: false, canBang: false, phanLoai: phanLoai1, viTri: viTriCua(phanLoai1), vd: "KB03X05", quyDinh: "Gian KA/KB/KC · Line · Lớp X/Y/Z · Vị trí" };
export const KHO_HRC2 = { ma: "HRC2", ten: "Kho HRC2", tienTo: "", cauTruc: CAU_TRUC_HRC2, boCuc: BO_CUC_HRC2, maxVt: 140, moRong: false, canBang: false, phanLoai: phanLoai2, viTri: viTriCua(phanLoai2), vd: "NB01X05", quyDinh: "Khu NA…NG · Line · Lớp X/Y/Z · Vị trí" };
export const DS_KHO = [KHO_HSPM, KHO_HRC1, KHO_HRC2];
export const khoTheoMa = (ma) => DS_KHO.find((k) => k.ma === ma) || KHO_HSPM;
