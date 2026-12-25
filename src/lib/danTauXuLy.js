// Xử lý bảng tàu (Dán nhanh bảng tàu VÀ đồng bộ tự động từ 365): MỘT nơi duy nhất cho phần "đọc dòng → khớp chuyến cũ → ghi CSDL", dùng chung cho
// hộp Dán nhanh (pages/cang/DanNhanh.jsx) và script đồng bộ nền (scripts/dong-bo-365). Quy tắc đọc cột, khớp chuyến: src/lib/danTau.js.
import { docDongTau, docDongShift, docLoaiDong, thuTuNgayBangTau, timChuyenTBA, timChuyenCoTen, timChuyenDoiTen, cungLanCap, GIO_CHUYEN_BEN } from "./danTau";
import { timBen } from "./checks";
import { maChuyenMoi, chuyenDaRoi } from "./linetime";
import { plain, ms, iso } from "./format";

// Ghi tàu của nhiều chuyến vào danh mục tàu bằng MỘT lệnh; cùng tên tàu thì gộp, giá trị có ưu tiên hơn ô trống. Lỗi danh mục không chặn việc lưu chuyến.
export async function ghiDanhMucNhieu(api, vs) {
  const m = new Map();
  for (const v of vs) {
    if (!v.ten_tau || v.ten_tau === "TBA") continue;
    const o = m.get(v.ten_tau) || { ten: v.ten_tau, dwt: null, loa: null, draft: null };
    m.set(v.ten_tau, { ten: o.ten, dwt: v.dwt ?? o.dwt, loa: v.loa ?? o.loa, draft: v.draft ?? o.draft });
  }
  try { if (m.size) await api.upsertRows("vessels", [...m.values()], "ten"); } catch { /* bỏ qua */ }
}

// dong: các dòng dữ liệu (mảng ô chữ, không gồm tiêu đề); cot: khóa cột theo thứ tự ô. Trả mỗi dòng một phần tử: null (dòng trống / không có tên tàu / dòng NHÁP / dòng SHIFT đã gắn vào dòng chính)
// hoặc { v, loi, trong, ghiChu, goc, doiTen, shifts }. goc = chuyến cũ khớp (cập nhật), không có = thêm mới (đã cấp sẵn ma_chuyen tạm); doiTen = chuyến cũ được ĐỔI TÊN (TBA có tên thật, hoặc gõ nhầm tên);
// shifts = các lần chuyển bến ghi ở dòng SHIFT ngay dưới. Mảng trả về có thêm thuộc tính `nhap` = số dòng NHÁP đã bỏ qua.
// Luật (anh Sỹ 18/12/2026): khóa chuyến = tên tàu + HƯỚNG; dòng có tên chưa chuyến nào mang mà khớp đúng một chuyến "mồ côi" (cùng bến, hướng, khối lượng, lần cập) thì đổi tên chuyến đó.
export function tinhKetQuaDan({ dong, cot, berths = [], voyages = [], now = Date.now(), hangHoa = [], coSql19 = true, coSql28 = true, stops = [] }) {
  // Nhóm hàng: danh mục hàng hóa; hàng chỉ có ở chuyến cũ thì lấy loại hàng của chuyến đó
  const nhomCua = (ten) => hangHoa.find((h) => plain(h.loai_hang) === plain(ten))?.nhom || voyages.find((x) => x.ten_hang && x.loai_hang && plain(x.ten_hang) === plain(ten))?.loai_hang || null;
  const moi = [], thuTu = thuTuNgayBangTau(dong, cot), dungTBA = new Set(); // dd/mm hay mm/dd: theo cả cột; dungTBA: chuyến đã khớp (TBA / đổi tên) một dòng
  const iLoai = cot.indexOf("loai_dong"), iTen = cot.indexOf("ten_tau");
  const loaiCua = (o) => (iLoai >= 0 ? docLoaiDong(o[iLoai]) : "");
  const tenCua = (o) => (iTen >= 0 ? String(o[iTen] ?? "").trim() : "");
  // Tên tàu còn dòng trong file (trừ dòng NHÁP): chuyến cũ mang các tên này không bị coi là "mồ côi" khi tìm chuyến bị gõ nhầm tên
  const tenTrongFile = new Set(dong.filter((o) => tenCua(o) && loaiCua(o) !== "nhap").map((o) => plain(tenCua(o))));
  const cho = []; // các dòng SHIFT chờ gắn vào dòng chính
  let nhap = 0;
  const out = dong.map((o, soThuTu) => {
    if (o.every((c) => !String(c ?? "").trim())) return null;
    const loai = loaiCua(o);
    if (loai === null) return tenCua(o) ? { v: { ten_tau: tenCua(o).toUpperCase() }, loi: [`LOẠI DÒNG "${String(o[iLoai]).trim()}" không hợp lệ (để trống, NHÁP, SHIFT hoặc HỦY)`], trong: [], ghiChu: [] } : null;
    if (loai === "nhap") { if (tenCua(o)) nhap++; return null; } // phương án xếp thử: bỏ qua hẳn
    if (loai === "shift") {
      // Dòng SHIFT đặt ở ĐÂU CŨNG ĐƯỢC (trên / dưới / xa dòng chính): gắn vào dòng chính cùng tên tàu sau khi đọc hết bảng (xem bên dưới)
      const sh = docDongShift(o, cot, { berthOf: (x) => timBen(berths, x), now, thuTu });
      if (!sh.v.ten_tau) return null;
      cho.push({ i: soThuTu, sh });
      return null;
    }
    const kq = docDongTau(o, cot, { berthOf: (x) => timBen(berths, x), now, nhomCua, thuTu });
    if (!kq) return null; // không có tên tàu: bỏ qua
    const { v } = kq;
    // Dòng HỦY (anh Sỹ 24/12/2026): giữ nguyên dòng trong Excel, ghi LOẠI DÒNG = HỦY. Chuyến tương ứng (ghép theo tên tàu + hướng) được đánh dấu HỦY trên web, không xóa.
    // Không thấy chuyến (chưa từng có / đã hủy rồi) thì bỏ qua, không lỗi. Các cột khác của dòng HỦY không cần đủ hay đúng.
    if (loai === "huy") {
      const g = v.ten_tau === "TBA" ? null : timChuyenCoTen({ ...v, huong: v.huong }, voyages, now);
      if (!g || g.huy) return null;
      return { v: { ten_tau: v.ten_tau }, loi: [], trong: [], ghiChu: ["Hủy chuyến theo dòng HỦY của Excel"], goc: g, doiTen: false, huyChuyen: true, patch: { huy: true }, shifts: [] };
    }
    if (!coSql28) delete v.ben_phu; // chưa chạy SQL 28: chưa lưu được bến phụ
    if (!coSql19) { delete v.hang_ds; }
    // Tàu có tên: khớp theo tên + hướng; tàu TBA: khớp theo bến + hướng + khối lượng (xem timChuyenTBA), mỗi chuyến cũ chỉ khớp một dòng
    // Dán đè KHÔNG thêm trùng (19/11): dòng dán khớp cả chuyến ĐÃ RỜI nếu là cùng lần cập (cùng ngày ETA / ETB…, xem cungLanCap); chỉ khi ETA nằm sau giờ rời của chuyến cũ mới là chuyến mới
    let goc = v.ten_tau !== "TBA" ? timChuyenCoTen(v, voyages, now) : timChuyenTBA(v, voyages, dungTBA, now), doiTen = false;
    // Tên mới mà chưa chuyến nào mang tên đó: có chuyến TBA khớp (bến + hướng + khối lượng) thì ĐỔI TÊN chuyến TBA đó; không thì thử chuyến "mồ côi" bị gõ nhầm tên
    if (!goc && v.ten_tau !== "TBA") {
      goc = timChuyenTBA(v, voyages, dungTBA, now) || timChuyenDoiTen(v, voyages, dungTBA, tenTrongFile, now);
      doiTen = !!goc;
    }
    if (goc && (v.ten_tau === "TBA" || doiTen)) dungTBA.add(goc.id);
    if (!goc) {
      const nam = new Date(ms(v.etb || v.eta) || Date.now()).getFullYear();
      v.ma_chuyen = maChuyenMoi(v.ten_tau, nam, [...voyages, ...moi]);
      moi.push(v);
    }
    return { ...kq, goc, doiTen, shifts: [] };
  });
  // Hai dòng (cùng tên tàu + hướng) cùng khớp MỘT chuyến đang có: dòng có ETA gần chuyến nhất giữ chuyến đó; dòng còn lại nếu là LẦN CẬP KHÁC (ETA cách xa, không cùng lần cập) thì là CHUYẾN MỚI
  // (anh Sỹ 19/12/2026: cùng tàu xuất hiện hai lần với ETA khác nhau là hai chuyến). Dòng còn lại mà cùng lần cập thì giữ nguyên để lapKeHoach báo "trùng chuyến".
  const theoGoc = new Map();
  for (const e of out) if (e && !e.loi.length && e.goc && !e.doiTen) theoGoc.set(e.goc.id, [...(theoGoc.get(e.goc.id) || []), e]);
  for (const nhom of theoGoc.values()) {
    if (nhom.length < 2) continue;
    const goc = nhom[0].goc, kc = (e) => Math.abs((ms(e.v.eta) ?? 0) - (ms(goc.eta) ?? 0));
    const thang = nhom.reduce((a, b) => (kc(b) <= kc(a) ? b : a));
    for (const e of nhom) {
      if (e === thang || cungLanCap(goc, e.v)) continue;
      e.goc = null; delete e.patch;
      const nam = new Date(ms(e.v.etb || e.v.eta) || Date.now()).getFullYear();
      e.v.ma_chuyen = maChuyenMoi(e.v.ten_tau, nam, [...voyages, ...moi]);
      moi.push(e.v);
    }
  }
  // Gắn từng dòng SHIFT vào dòng chính CÙNG TÊN TÀU có khoảng ETB–ETD chứa giờ cập bến mới (nhiều chuyến cùng tàu thì lấy chuyến có ETB gần nhất trước giờ đó), không phụ thuộc vị trí dòng
  const loiShift = (i, v, ...loi) => { out[i] = { v, loi, trong: [], ghiChu: [] }; };
  const solo = new Map(), soloBoQua = []; // chuyến trên web chỉ có dòng SHIFT (không có dòng chính trong file): id chuyến → dòng kết quả
  for (const { i, sh } of cho) {
    const ten = plain(sh.v.ten_tau), den = ms(sh.v.etb), loi = [...sh.loi];
    const ungVien = out.filter((e) => e && !e.loi.length && plain(e.v.ten_tau) === ten);
    if (loi.length) { loiShift(i, sh.v, ...loi); continue; }
    if (!ungVien.length) {
      // Không có dòng chính trong file (anh Sỹ 25/12/2026): vẫn ghi chuyển bến cho chuyến CÙNG TÊN TÀU đang có trên web, KHÔNG báo lỗi. Web cũng không có chuyến nào của tàu thì bỏ qua dòng SHIFT (không có chuyến để gắn).
      const ds = voyages.filter((c) => !c.huy && plain(c.ten_tau) === ten);
      const g = ds.filter((c) => ms(c.etb) < den && (ms(c.etd) == null || den < ms(c.etd))).sort((x, y) => ms(y.etb) - ms(x.etb))[0] || [...ds].sort((x, y) => Math.abs(ms(x.etb) - den) - Math.abs(ms(y.etb) - den))[0];
      if (!g) { soloBoQua.push({ i, tau: sh.v.ten_tau }); continue; }
      let e = solo.get(g.id);
      if (!e) {
        e = { v: { ten_tau: g.ten_tau, ben_ma: g.ben_ma, ...(coSql28 ? { ben_phu: g.ben_phu || null } : {}) }, loi: [], trong: [], ghiChu: [`Chỉ có dòng SHIFT, không có dòng chính trong file: ghi chuyển bến cho chuyến ${g.ma_chuyen || ""} đang có trên web`], goc: g, doiTen: false, shifts: [], soloShift: true };
        solo.set(g.id, e); out[i] = e;
      }
      const etb0 = ms(g.etb), tu = etb0 != null && den > etb0 ? Math.max(den - GIO_CHUYEN_BEN * 3600e3, etb0 + (den - etb0) / 2) : den - GIO_CHUYEN_BEN * 3600e3;
      // Bến của chuyến ngay trước giờ đó (theo các lần chuyển bến đã ghi); đã ở bến mới rồi thì không ghi thêm
      const dsS = stops.filter((x) => x.voyage_id === g.id && x.loai === "shifting" && ms(x.tu) != null).sort((a, b) => ms(a.tu) - ms(b.tu));
      let truoc = dsS.length ? { ben_ma: dsS[0].ben_cu || g.ben_ma, ben_phu: dsS[0].ben_phu_cu || null } : { ben_ma: g.ben_ma, ben_phu: g.ben_phu || null };
      for (const x of dsS) if (ms(x.tu) < tu && x.ben_moi) truoc = { ben_ma: x.ben_moi, ben_phu: x.ben_phu_moi || null };
      if (truoc.ben_ma === sh.v.ben_ma && (truoc.ben_phu || "") === (sh.v.ben_phu || "")) continue;
      e.shifts.push({ i, v: sh.v, ben_ma: sh.v.ben_ma, ben_phu: sh.v.ben_phu || null, ben_cu: truoc.ben_ma, ben_phu_cu: truoc.ben_phu, tu: iso(tu), den: iso(den), chiThem: true });
      continue;
    }
    // Dòng SHIFT chỉ cần cùng tên tàu (anh Sỹ 25/12/2026): KHÔNG bắt buộc ETB của SHIFT nằm trong khoảng ETB – ETD của chuyến. Chọn chuyến chính: ưu tiên chuyến có khoảng ETB–ETD chứa giờ đó
    // (nhiều chuyến thì ETB gần nhất trước giờ đó); không có thì chuyến có ETB gần giờ cập bến mới nhất.
    const trong = ungVien.filter((e) => ms(e.v.etb) < den && (ms(e.v.etd) == null || den < ms(e.v.etd))).sort((x, y) => ms(y.v.etb) - ms(x.v.etb));
    const ch = trong[0] || [...ungVien].sort((x, y) => Math.abs(ms(x.v.etb) - den) - Math.abs(ms(y.v.etb) - den))[0];
    const etb0 = ms(ch.v.etb), ngoai = !trong.length;
    const tu = den > etb0 ? Math.max(den - GIO_CHUYEN_BEN * 3600e3, etb0 + (den - etb0) / 2) : den - GIO_CHUYEN_BEN * 3600e3; // giờ rời bến cũ
    if (ngoai) ch.ghiChu = [...(ch.ghiChu || []), `Dòng SHIFT (sang ${sh.v.ben_ma}) có ETB nằm ngoài khoảng ETB – ETD của chuyến: vẫn ghi chuyển bến (kiểm tra lại ETD nếu thanh tàu không hiện đủ)`];
    ch.shifts.push({ i, v: sh.v, ben_ma: sh.v.ben_ma, ben_phu: sh.v.ben_phu || null, tu: iso(tu), den: iso(den) });
  }
  // Chuyến chỉ có dòng SHIFT: lần chuyển đã xong (giờ cập bến mới đã qua) thì bến hiện tại của chuyến là bến mới
  for (const e of solo.values()) {
    e.shifts.sort((a, b) => ms(a.den) - ms(b.den));
    const xong = e.shifts.filter((x) => ms(x.den) <= now).pop();
    if (xong) { e.v.ben_ma = xong.ben_ma; if (coSql28) e.v.ben_phu = xong.ben_phu; }
    if (e.shifts.length) e.ghiChu = [...e.ghiChu, `Chuyển bến: ${e.shifts.map((x) => `${x.ben_cu} → ${x.ben_ma}`).join(", ")}`];
  }
  // Sắp theo giờ, xác định bến cũ của từng lần chuyển; nếu đã chuyển xong (giờ cập bến mới đã qua) thì bến hiện tại của chuyến là bến mới (như nút Shifting trên web)
  for (const e of out) {
    if (!e || !e.shifts?.length || e.soloShift) continue;
    e.shifts.sort((a, b) => ms(a.den) - ms(b.den));
    let truoc = { ben_ma: e.v.ben_ma, ben_phu: e.v.ben_phu || null };
    const giu = [];
    for (const sft of e.shifts) {
      if (sft.ben_ma === truoc.ben_ma && (sft.ben_phu || "") === (truoc.ben_phu || "")) { loiShift(sft.i, sft.v, "Bến mới trùng bến ngay trước đó của chuyến"); continue; }
      sft.ben_cu = truoc.ben_ma; sft.ben_phu_cu = truoc.ben_phu; truoc = { ben_ma: sft.ben_ma, ben_phu: sft.ben_phu }; giu.push(sft);
    }
    e.shifts = giu;
    const xong = giu.filter((x) => ms(x.den) <= now).pop();
    if (xong) { e.benFile = { ben_ma: e.v.ben_ma, ...(coSql28 ? { ben_phu: e.v.ben_phu || null } : {}) }; e.v.ben_ma = xong.ben_ma; if (coSql28) e.v.ben_phu = xong.ben_phu; }
    if (giu.length) e.ghiChu = [...(e.ghiChu || []), `Chuyển bến: ${giu.map((x) => `${x.ben_cu} → ${x.ben_ma}`).join(", ")}`];
  }
  out.nhap = nhap; out.soloBoQua = soloBoQua;
  return out;
}

// Các việc ghi chuyển bến còn thiếu của một dòng đã tính (x.shifts): "them" = chưa có lần shifting đó ở chuyến; "sua" = có rồi nhưng giờ lệch ≥ 1 phút; có rồi và giống thì bỏ qua (chạy lại không nhân đôi).
const lech = (a, b) => ms(a) == null || ms(b) == null || Math.abs(ms(a) - ms(b)) > 60e3;
export function viecShift(x, stops = []) {
  const ops = [];
  for (const s of x.shifts || []) {
    const cu = x.goc ? stops.find((t) => t.voyage_id === x.goc.id && t.loai === "shifting" && t.ben_moi === s.ben_ma && ms(t.tu) != null && Math.abs(ms(t.tu) - ms(s.tu)) < 90 * 60e3) : null;
    if (!cu) ops.push({ kieu: "them", s });
    else if (!s.chiThem && (lech(cu.tu, s.tu) || lech(cu.den, s.den))) ops.push({ kieu: "sua", id: cu.id, s }); // chiThem (SHIFT không có dòng chính): chỉ thêm, không sửa lần đã ghi
  }
  return ops;
}
export const recShift = (id, s, coSql28) => ({ voyage_id: id, tu: s.tu, den: s.den, ly_do: "Shifting sang bến khác", loai: "shifting", ben_cu: s.ben_cu || null, ben_moi: s.ben_ma, do_ai: "cang", chi_phi: false, chi_phi_ghi_chu: null, tru_tp: false, trong_mang: false, ghi_chu: "Ghi từ dòng SHIFT của file đồng bộ",
  ...(coSql28 ? { ben_phu_cu: s.ben_phu_cu || null, ben_phu_moi: s.ben_phu || null, vi_tri_cu: null, vi_tri_moi: null } : {}) });

// ---------- Chỉ ghi chuyến THẬT SỰ KHÁC (anh Sỹ 18/12/2026, dùng cho đồng bộ tự động) ----------
const KHOA_MOC = new Set(["eta", "etb", "etd"]);
// Chuỗi so sánh ổn định: bỏ khóa null / rỗng, sắp khóa theo tên (jsonb của CSDL đổi thứ tự khóa), số giữ là số
const gon = (x) => {
  if (Array.isArray(x)) return x.map(gon);
  if (x && typeof x === "object") return Object.fromEntries(Object.keys(x).sort().filter((k) => x[k] != null && x[k] !== "").map((k) => [k, gon(x[k])]));
  return typeof x === "string" ? x.trim() : x;
};
const giong = (k, a, b) => {
  if (KHOA_MOC.has(k)) { const x = ms(a), y = ms(b); return x != null && y != null && Math.abs(x - y) < 1000; }
  if (typeof b === "number") return a != null && a !== "" && Math.abs(Number(a) - b) < 1e-9;
  if (b && typeof b === "object") return JSON.stringify(gon(a ?? null)) === JSON.stringify(gon(b));
  return String(a ?? "").trim() === String(b ?? "").trim();
};
// Các trường của dòng file (v) cần ghi vào chuyến đang có (goc). Không chắc thì coi là khác (ghi thừa vô hại, bỏ sót mới hại).
// Có `fileGoc` (giá trị các ô của file ở lần đồng bộ TRƯỚC, cột voyages.file_goc, SQL 43): CHỈ lấy ô file THẬT SỰ ĐỔI kể từ lần đó, nên bản sửa tay / phương án xếp bến nháp đã áp dụng trên web
// không bị file ghi đè khi file không đổi ô đó. Không có fileGoc (lần đầu, hoặc chưa chạy SQL 43) thì file thắng ở mọi ô khác web như trước.
export function khacBiet(goc, v, fileGoc = null) {
  const patch = {};
  for (const k of Object.keys(v)) {
    if (giong(k, goc?.[k], v[k])) continue;
    if (fileGoc && k in fileGoc && giong(k, fileGoc[k], v[k])) continue; // file không đổi ô này từ lần trước: giữ giá trị trên web
    patch[k] = v[k];
  }
  return patch;
}
// Ảnh chụp các ô của file lần này để lưu vào voyages.file_goc (bỏ mã chuyến: do web cấp)
export const anhFile = (v, benFile) => { const o = { ...v, ...(benFile || {}) }; delete o.ma_chuyen; return o; };
export const khacAnh = (a, b) => JSON.stringify(gon(a || null)) !== JSON.stringify(gon(b || null));
export const NHAN_TRUONG = { ben_ma: "bến", ben_phu: "bến phụ", draft: "Draft", loa: "LOA", dwt: "DWT", huong: "hướng", hang_ds: "hàng", ten_hang: "hàng", loai_hang: "hàng", khoi_luong: "khối lượng", cam_ket: "cam kết", cam_ket_ghi_chu: "cam kết", kieu_tp: "cam kết", gear: "GEAR", dem_day: "DEM/day", laytime_txt: "LAYTIME", lsd: "LSD", ghi_chu: "ghi chú", pt_van_chuyen: "PT vận chuyển", pt_kho_bai: "PT kho bãi", bai_kl: "kho-bãi", bai_hang: "kho-bãi", eta: "ETA", etb: "ETB", etd: "ETD" };
export const nhanCacTruong = (patch) => [...new Set(Object.keys(patch || {}).map((k) => NHAN_TRUONG[k]).filter(Boolean))];

// Chuyến TBA cũ (chưa cập bến, chưa hủy) KHÔNG còn dòng nào trong bảng vừa dán (thường do dòng đó đã đổi bến / khối lượng nên thành chuyến mới và chuyến cũ còn sót lại)
export function tbaCuCua(dsDong, voyages, now = Date.now()) {
  if (!dsDong.length) return [];
  const dung = new Set(dsDong.filter((x) => x.goc).map((x) => x.goc.id));
  return voyages.filter((x) => String(x.ten_tau || "").trim().toUpperCase() === "TBA" && !x.huy && !x.atb && !chuyenDaRoi(x, now) && !dung.has(x.id));
}

// Ghi các dòng đã tính (dsDong: kết quả không null và không có lỗi). api cần: docMaChuyen, insertVoyages, updateVoyage, upsertRows, deleteVoyage (nếu có xoaTBA).
// Trả { them, sua, xoa } (số chuyến). Không bao giờ xóa chuyến nào ngoài danh sách xoaTBA người gọi đưa vào.
export async function ghiKetQuaDan(api, { dsDong, voyages = [], xoaTBA = [], stops = [], coSql28 = true }) {
  const them = dsDong.filter((x) => !x.goc).map((x) => x.v), sua = dsDong.filter((x) => x.goc);
  // Lưu NHANH (anh Sỹ 19/11/2026): mọi việc không phụ thuộc nhau chạy cùng lúc thay vì nối đuôi từng dòng
  const dsMa = [...them, ...sua.filter((x) => x.doiTen).map((x) => x.v)]; // chuyến mới và chuyến TBA được đổi tên đều cấp mã theo tên mới
  if (dsMa.length) {
    // Cấp lại mã chuyến theo số lớn nhất ĐANG CÓ trong CSDL (web chỉ tải chuyến gần đây, hoặc có người vừa thêm): tránh lỗi trùng mã voyages_ma_chuyen_key; mỗi (tàu, năm) hỏi CSDL một lần, các lần hỏi chạy cùng lúc
    const khoa = new Map();
    for (const v of dsMa) { const ten = String(v.ten_tau || "TBA").trim().toUpperCase(), nam = new Date(ms(v.etb || v.eta) || Date.now()).getFullYear(); khoa.set(ten + "|" + nam, [ten, nam]); }
    const daCo = new Map(await Promise.all([...khoa].map(async ([k, [ten, nam]]) => [k, (await api.docMaChuyen(ten, nam)).map((ma_chuyen) => ({ ma_chuyen }))])));
    for (const v of dsMa) {
      const ten = String(v.ten_tau || "TBA").trim().toUpperCase(), nam = new Date(ms(v.etb || v.eta) || Date.now()).getFullYear(), k = ten + "|" + nam;
      v.ma_chuyen = maChuyenMoi(ten, nam, [...voyages, ...daCo.get(k)]);
      daCo.get(k).push({ ma_chuyen: v.ma_chuyen });
    }
  }
  let daThem = [];
  const viec = [
    ...(them.length ? [() => api.insertVoyages(them).then((r) => { daThem = r || []; })] : []),
    ...[...sua.reduce((m, x) => { const patch = x.patch ? { ...x.patch } : { ...x.v }; if (!x.doiTen) { delete patch.ma_chuyen; delete patch.ten_tau; } if (Object.keys(patch).length) m.set(x.goc.id, patch); return m; }, new Map())].map(([id, patch]) => () => api.updateVoyage(id, patch)), // một chuyến chỉ ghi một lần (dòng sau thắng)
    () => ghiDanhMucNhieu(api, dsDong.map((x) => x.v)),
    ...xoaTBA.map((x) => () => api.deleteVoyage(x.id)),
  ];
  for (let i = 0; i < viec.length; i += 8) await Promise.all(viec.slice(i, i + 8).map((f) => f())); // tối đa 8 lệnh một lượt
  // Chuyển bến (dòng SHIFT): ghi sau khi chuyến mới đã có id; chuyến cũ lần nào có rồi thì không ghi lại
  const viecShiftGhi = [];
  for (const x of dsDong) {
    const ops = x.shiftGhi ?? viecShift(x, stops);
    if (!ops.length) continue;
    const id = x.goc?.id ?? daThem.find((r) => r.ma_chuyen === x.v.ma_chuyen)?.id;
    if (id == null) continue;
    for (const op of ops) viecShiftGhi.push(() => (op.kieu === "them" ? api.addStop(recShift(id, op.s, coSql28)) : api.updateStop(op.id, { tu: op.s.tu, den: op.s.den })));
  }
  for (let i = 0; i < viecShiftGhi.length; i += 8) await Promise.all(viecShiftGhi.slice(i, i + 8).map((f) => f()));
  return { them: them.length, sua: sua.length, xoa: xoaTBA.length, shift: viecShiftGhi.length };
}
