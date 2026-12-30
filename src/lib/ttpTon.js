// Điều hành TTP → sổ kho chính (anh Sỹ 19/12/2026): tồn SAP chi tiết hơn nên mặc định LẤY SỐ TỪ BẢNG SAP; khi điền ở sổ kho thì lấy theo sổ kho.
// Làm bằng CÁCH SẴN CÓ của bộ máy tồn (lib/tonDau.js, MỘT bộ máy duy nhất): mỗi dòng tồn SAP theo Gian/lô được coi là một lượt "Tồn đầu kỳ" (đặt lại) của gian / lô đó
// vào ngày nhập file SAP. Nhờ quy tắc có sẵn: nhập / xuất ghi ở sổ kho SAU ngày đó cộng lên trên; khai tồn đầu mới hơn ở sổ kho thay hẳn số SAP;
// lượt sổ kho cũ hơn ngày SAP bị bỏ qua (SAP là số mới nhất). Không có thêm chỗ tính tồn nào khác.
// Chỉ dòng SAP có cột Gian/lô khớp một gian / lô của Khai báo & quy hoạch mới được dùng; chưa có cột Gian/lô thì không đổi gì.
import { plain } from "./format";
import { tenKhu, taoGan } from "./kho";

// tonSAP: { ngay: "yyyy-mm-dd", rows: [{ bai, gianLo, desc, kg }] } (web B tóm tắt khi nhập file tồn kho SAP)
// Trả { luot: [lượt sổ kiểu Tồn đầu kỳ], chuaKhop: [{ bai, gianLo, desc, t, lyDo }] }
// Khớp một dòng SAP (bãi, gian / lô) với một gian / lô của Khai báo & quy hoạch: { r } nếu khớp đúng một, { lyDo } nếu không
function khopGianLo(x, khoBai) {
  const ds = khoBai.filter((r) => plain(tenKhu(r)) === plain(x.gianLo) && (!String(x.bai || "").trim() || plain(r.ten_bai) === plain(x.bai)));
  if (!ds.length) return { lyDo: "Chưa có gian / lô này ở Khai báo & quy hoạch" };
  if (new Set(ds.map((r) => plain(r.ten_bai))).size > 1) return { lyDo: "Trùng tên gian / lô ở nhiều kho / bãi: ghi thêm cột Kho / Bãi lớn trong file SAP" };
  return { r: ds[0] };
}

// opts.giaoDich (toàn bộ sổ kho) + opts.hangHoa: SAP là ẢNH CHỤP ĐỦ của gian / lô tại ngày nhập file, nên hàng có TÊN KHÁC trong sổ kho của gian / lô đó
// (VD sổ ghi "Thép cuộn", SAP ghi "Thép cuộn tròn phi 6 …") được đặt về 0 tại ngày SAP; nếu không số sổ kho và số SAP bị cộng trùng. Nhập / xuất sổ kho SAU ngày SAP vẫn cộng lên.
export function luotTonSAP(tonSAP, khoBai = [], opts = {}) {
  const luot = [], chuaKhop = [];
  const ngay = String(tonSAP?.ngay || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngay) || !Array.isArray(tonSAP?.rows) || !tonSAP.rows.length) return { luot, chuaKhop, xuat: null, dungSoKho: [] };
  // LẤY MỘT TRONG HAI, KHÔNG CỘNG DỒN (anh Sỹ 30/12/2026): gian / lô có ghi sổ kho TỪ ngày tồn SAP trở đi (cùng ngày hoặc sau) thì dùng SỔ KHO (bỏ hẳn SAP của gian / lô đó, kể cả xuất thực tế SAP);
  // còn lại dùng SAP (số sổ kho cũ hơn ngày SAP đã bị bộ máy tồn bỏ qua). opts.khongNhuongSoKho = true: màn hình Đối chiếu tồn SAP cần SAP nguyên số để so với sổ kho.
  const { gan: ganK } = taoGan(khoBai, opts.hangHoa || []);
  const soKhoMoi = new Set(), dungSoKho = [];
  if (!opts.khongNhuongSoKho) for (const g of opts.giaoDich || []) if (g.hang && String(g.ngay).slice(0, 10) >= ngay) soKhoMoi.add(ganK(g.ten_bai, g.hang, g.ten_khu || ""));
  const gop = new Map();
  for (const x of tonSAP.rows) {
    const t = (+x.kg || 0) / 1000;
    if (!(Math.abs(t) > 1e-9) || !String(x.gianLo || "").trim()) continue;
    const kh = khopGianLo(x, khoBai);
    if (!kh.r) { chuaKhop.push({ bai: x.bai || "", gianLo: x.gianLo, desc: x.desc || "", t, lyDo: kh.lyDo }); continue; }
    const r = kh.r;
    if (soKhoMoi.size && soKhoMoi.has(ganK(r.ten_bai, r.hang || String(x.desc || "").trim() || "Thép (SAP)", tenKhu(r)))) { dungSoKho.push({ bai: x.bai || "", gianLo: x.gianLo, desc: x.desc || "", t }); continue; }
    // Gian / lô cố định hàng: dùng đúng tên hàng đã khai (để số sổ kho và số SAP là CÙNG MỘT dòng hàng, sổ kho điền sau sẽ thay đúng số này); còn lại theo tên hàng của SAP
    const hang = r.hang || String(x.desc || "").trim() || "Thép (SAP)";
    const k = `${plain(r.ten_bai)}|${plain(tenKhu(r))}|${plain(hang)}`;
    const o = gop.get(k) || { ten_bai: r.ten_bai, ten_khu: tenKhu(r), hang, t: 0 };
    o.t += t; gop.set(k, o);
  }
  // Hàng trong sổ kho cùng gian / lô nhưng không có dòng SAP cùng tên → đặt về 0 tại ngày SAP
  const zero = [];
  if (opts.giaoDich?.length && gop.size) {
    const { gan } = taoGan(khoBai, opts.hangHoa || []);
    const coSAP = new Map(); // khóa gian / lô → tập tên hàng có dòng SAP
    for (const o of gop.values()) {
      const r = khoBai.find((x) => plain(x.ten_bai) === plain(o.ten_bai) && plain(tenKhu(x)) === plain(o.ten_khu));
      if (!r) continue;
      const k = gan(o.ten_bai, o.hang, o.ten_khu); if (!coSAP.has(k)) coSAP.set(k, new Set()); coSAP.get(k).add(plain(o.hang));
    }
    const da = new Set();
    for (const g of opts.giaoDich) {
      if (!g.hang) continue;
      const k = gan(g.ten_bai, g.hang, g.ten_khu || ""), co = coSAP.get(k);
      if (!co || co.has(plain(g.hang))) continue;
      const kk = `${k}|${plain(g.hang)}`; if (da.has(kk)) continue; da.add(kk);
      zero.push({ ten_bai: g.ten_bai, ten_khu: g.ten_khu || "", hang: g.hang });
    }
  }
  let i = 0;
  for (const z of zero) luot.push({ id: -(++i), ngay, ca: null, loai: "dau_ky", ten_bai: z.ten_bai, ten_khu: z.ten_khu, hang: z.hang, so_luong: 0, do_thuc_te: 0, so_sach: 0, nguon: "SAP (Điều hành TTP)", ghi_chu: "SAP là ảnh chụp đủ của gian / lô: hàng không có trong SAP về 0" });
  for (const o of gop.values()) {
    const so = Math.round(o.t * 1e6) / 1e6;
    luot.push({ id: -(++i), ngay, ca: null, loai: "dau_ky", ten_bai: o.ten_bai, ten_khu: o.ten_khu, hang: o.hang, so_luong: so, do_thuc_te: so, so_sach: 0, nguon: "SAP (Điều hành TTP)", ghi_chu: "Tồn SAP theo Gian/lô" });
  }
  // Xuất kho thực tế của SAP theo Gian/lô (tonSAP.xuat = { "yyyy-mm-dd": { rows:[{ bai, gianLo, desc, kg }], chuaTim:{ dong, kg } } }, web B tra ID cuộn/bó trong tồn SAP):
  // mặc định TRỪ tồn gian / lô theo số này (lượt Xuất, từ ngày nhập file tồn SAP trở đi; ngày cũ hơn đã nằm trong tồn SAP); gian / lô + ngày đã có lượt Xuất ở sổ kho thì LẤY THEO SỔ KHO, bỏ số SAP.
  const xuat = { t: 0, tBoQua: 0, tChuaKhop: 0, ngay: [], boQua: [], chuaKhop: [], chuaTim: { dong: 0, kg: 0 } };
  const { gan: ganKhu } = taoGan(khoBai, opts.hangHoa || []);
  const daXuatSo = new Set();
  for (const g of opts.giaoDich || []) if (g.loai === "xuat") daXuatSo.add(`${String(g.ngay).slice(0, 10)}|${ganKhu(g.ten_bai, g.hang, g.ten_khu || "")}`);
  const gopX = new Map();
  for (const [dayRaw, o] of Object.entries(tonSAP?.xuat || {})) {
    const day = String(dayRaw).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day < ngay) continue;
    xuat.ngay.push(day);
    xuat.chuaTim.dong += +o?.chuaTim?.dong || 0; xuat.chuaTim.kg += +o?.chuaTim?.kg || 0;
    for (const x of o?.rows || []) {
      const t = (+x.kg || 0) / 1000;
      if (!(t > 1e-9) || !String(x.gianLo || "").trim()) continue;
      const kh = khopGianLo(x, khoBai);
      if (!kh.r) { xuat.tChuaKhop += t; xuat.chuaKhop.push({ ngay: day, bai: x.bai || "", gianLo: x.gianLo, t, lyDo: kh.lyDo }); continue; }
      const r = kh.r, hang = r.hang || String(x.desc || "").trim() || "Thép (SAP)", key = ganKhu(r.ten_bai, hang, tenKhu(r));
      if (soKhoMoi.has(key)) { xuat.tBoQua += t; xuat.boQua.push({ ngay: day, ten_bai: r.ten_bai, ten_khu: tenKhu(r), t }); continue; } // gian / lô đang lấy theo sổ kho: không trừ xuất SAP
      if (daXuatSo.has(`${day}|${key}`)) { xuat.tBoQua += t; xuat.boQua.push({ ngay: day, ten_bai: r.ten_bai, ten_khu: tenKhu(r), t }); continue; }
      const k = `${day}|${plain(r.ten_bai)}|${plain(tenKhu(r))}|${plain(hang)}`, g = gopX.get(k) || { ngay: day, ten_bai: r.ten_bai, ten_khu: tenKhu(r), hang, t: 0 };
      g.t += t; gopX.set(k, g);
    }
  }
  for (const g of gopX.values()) {
    const so = Math.round(g.t * 1e6) / 1e6; xuat.t += so;
    luot.push({ id: -(++i), ngay: g.ngay, ca: null, loai: "xuat", ten_bai: g.ten_bai, ten_khu: g.ten_khu, hang: g.hang, so_luong: so, nguon: "SAP xuất thực tế (Điều hành TTP)", ghi_chu: "Xuất kho thực tế theo Gian/lô (tra ID cuộn/bó)" });
  }
  return { luot, chuaKhop, xuat, dungSoKho };
}
