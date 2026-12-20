// Tồn hiện tại và dự báo đầy theo LOẠI HÀNG của một loại kho (Khai thác kho bãi › Kho hàng kiện, anh Sỹ 21/11/2026).
// Loại hàng = nhóm hàng của Danh mục › Hàng hóa (nomOf), hoặc từng hàng nếu truyền hàm trả chính tên hàng.
//   • tonTheoLoaiHang: tồn hiện tại, sức chứa và % lấp đầy theo loại hàng. Sức chứa của gian / lô cố định hàng tính trọn cho hàng đó; gian / lô chứa nhiều hàng chia theo tỉ lệ tồn;
//     gian / lô đang trống mà đã khai hàng thì tính cho hàng khai báo. Gian / lô chưa có hàng nào thì không thuộc loại hàng nào.
//   • duBaoDay: "nếu không xuất bán thì bao lâu đầy" = (sức chứa − tồn) ÷ nhập mỗi ngày. Nhập mỗi ngày lấy kế hoạch nhập đang có hiệu lực hôm nay (Kế hoạch xuất/nhập kho), không có thì bình quân 30 ngày gần nhất theo sổ.
//     Thứ tự nguồn nhập mỗi ngày (20/12/2026): kế hoạch nhập kho hiệu lực hôm nay → bình quân thực tế 30 ngày → hàng CHƯA CÓ nhập thực tế thì Kế hoạch sản xuất chia đều theo ngày của kỳ (nhapSanXuat).
//     Thêm cột "theo xu hướng" = (sức chứa − tồn) ÷ (nhập − xuất bình quân 30 ngày) để đối chiếu khi vẫn xuất bán như hiện nay.
import { khuCuaKeHoach, ngayStr, nhomCua } from "./kho";
import { taoTraHang } from "./tenHang";
import { khoaDiem } from "./bieuDoSanLuong";
import { plain } from "./format";
import { ngayCuaKeHoach, rutGonKeHoach, ngayHieuLuc, ngayCuaKy } from "./keHoachKy";
import { loaiKyCua } from "./keHoachTH";

const DAY = 864e5, r2 = (x) => Math.round((+x || 0) * 100) / 100;
const KHONG_NHOM = "(chưa có nhóm)";
const nhanCua = (nhomOf, hang) => { const ten = String(nhomOf(hang) || "").trim() || KHONG_NHOM; return { k: plain(ten), ten }; };

export function tonTheoLoaiHang({ kho, loai, nhomOf }) {
  const m = new Map();
  const lay = (h) => { const { k, ten } = nhanCua(nhomOf, h); if (!m.has(k)) m.set(k, { k, ten, ton: 0, sucChua: 0 }); return m.get(k); };
  for (const c of kho.cap) if (c.loai === loai && Math.abs(c.ton) > 1e-6) lay(c.hang).ton += c.ton;
  for (const d of kho.dong) {
    if (d.loai !== loai || d.saiBai || !(d.sucChua > 0)) continue;
    const chua = (d.chua || []).filter((c) => c.ton > 1e-6);
    if (d.kieu === "co_dinh_hang" && d.hang) { lay(d.hang).sucChua += d.sucChua; continue; }
    if (chua.length) { const w = chua.reduce((s, c) => s + c.ton, 0); for (const c of chua) lay(c.hang).sucChua += (d.sucChua * c.ton) / w; }
    else if (d.hang) lay(d.hang).sucChua += d.sucChua;
  }
  return [...m.values()].filter((x) => x.ton > 1e-6 || x.sucChua > 0).map((x) => ({ ...x, ton: r2(x.ton), sucChua: r2(x.sucChua), lapDay: x.sucChua > 0 ? x.ton / x.sucChua : null })).sort((a, b) => b.ton - a.ton);
}

// NHẬP THEO KẾ HOẠCH SẢN XUẤT (anh Sỹ 20/12/2026): khi một hàng KHÔNG có nhập thực tế (và không có kế hoạch nhập kho đang hiệu lực) thì lấy số của Kế hoạch sản xuất
// (Kế hoạch tổng hợp › Kế hoạch dài hạn › Kế hoạch sản xuất, bảng kh_tong_hop loại san_xuat) CHIA ĐỀU theo ngày của kỳ: tổng của kỳ ÷ số ngày của CẢ kỳ.
// rows = [{ loai?, ky: "2026-12" | "2026-Q4" | "2026", hang, tong }]. Mỗi ngày lấy kỳ NGẮN NHẤT phủ ngày đó mà hàng có số > 0 (tháng, rồi quý, rồi năm; cùng nguyên tắc rutGonKeHoach của kế hoạch kho).
// Chữ ở cột "Hàng" của Kế hoạch sản xuất có thể là TÊN HÀNG, LOẠI HÀNG hoặc NHÓM HÀNG của Danh mục › Hàng hóa (VD "HRC" là nhóm, "Thép cuộn HRC" là tên hàng thuộc nhóm đó):
// web tự hiểu, khớp theo thứ tự tên hàng → loại hàng → nhóm hàng (anh Sỹ 20/12/2026). Số của một LOẠI / NHÓM được chia cho các hàng thuộc loại / nhóm đó đang có trong bảng theo TỈ LỆ TỒN
// (chỉ một hàng thì nhận trọn; tồn đều bằng 0 thì chia đều). Số ghi riêng cho TÊN HÀNG thì ưu tiên hơn số ghi cho loại / nhóm.
// ds = các dòng của bảng [{ k, ten, ton }] (k = khóa theo nhomOf); hangHoa = Danh mục › Hàng hóa. Không có ds thì chỉ khớp theo tên hàng.
// Trả hàm (khóa dòng k, ngày yyyy-mm-dd) => { moiNgay, ky, loai, tong, soNgay, tenKH, muc (0 tên hàng, 1 loại, 2 nhóm), phan (phần được chia) } | null.
const THU_TU_KY = { thang: 0, quy: 1, nam: 2 };
export function nhapSanXuat(rows, nhomOf, { hangHoa = [], ds = [] } = {}) {
  const tra = taoTraHang(hangHoa), gop = new Map();
  for (const r of rows || []) {
    if ((r.loai && r.loai !== "san_xuat") || !r.hang || !r.ky) continue;
    const t = +r.tong; if (!(t > 0)) continue;
    const id = `${plain(r.hang)}|${r.ky}`, o = gop.get(id) || { hang: String(r.hang).trim(), ky: String(r.ky), loai: loaiKyCua(r.ky), tong: 0 };
    o.tong += t; gop.set(id, o);
  }
  const E = [...gop.values()].map((o) => { const nd = ngayCuaKy(o.loai, o.ky); return { ...o, soNgay: nd.length, dau: nd[0], cuoi: nd[nd.length - 1], moiNgay: o.tong / nd.length }; });
  const dong = ds.length ? ds : [...new Map(E.map((e) => { const k = nhanCua(nhomOf, e.hang).k; return [k, { k, ten: e.hang, ton: 1 }]; })).values()];
  const nhomCuaHang = (h) => tra(h).nhom || nhomCua(h, hangHoa) || "";
  // Mức khớp của một mục kế hoạch với một dòng bảng: 0 = đúng tên hàng, 1 = loại hàng, 2 = nhóm hàng, -1 = không khớp
  const muc = (e, d) => (nhanCua(nhomOf, e.hang).k === d.k || plain(d.ten) === plain(e.hang) ? 0
    : plain(tra(d.ten).loai) === plain(e.hang) ? 1
      : plain(nhomCuaHang(d.ten)) === plain(e.hang) ? 2 : -1);
  const theoK = new Map(), rieng = new Map();   // rieng: "dòng|kỳ" đã có mục kế hoạch cụ thể hơn (đúng tên hàng trước, rồi loại hàng) → mục nhóm / loại rộng hơn không chia cho dòng đó
  for (const e of [...E].map((x) => ({ x, ms: dong.map((d) => [d, muc(x, d)]).filter(([, m]) => m >= 0) })).filter((y) => y.ms.length).sort((a, b) => Math.min(...a.ms.map(([, m]) => m)) - Math.min(...b.ms.map(([, m]) => m)))) {
    const tot = Math.min(...e.ms.map(([, m]) => m));
    const khop = e.ms.filter(([d, m]) => m === tot && !(rieng.get(d.k + "|" + e.x.ky) < tot)).map(([d]) => d); if (!khop.length) continue;
    const tong = khop.reduce((x, d) => x + Math.max(0, +d.ton || 0), 0);
    for (const d of khop) {
      const phan = khop.length === 1 ? 1 : tong > 0 ? Math.max(0, +d.ton || 0) / tong : 1 / khop.length;
      if (!theoK.has(d.k)) theoK.set(d.k, []);
      theoK.get(d.k).push({ ...e.x, muc: tot, phan });
    }
    for (const d of khop) { const id = d.k + "|" + e.x.ky; if (!rieng.has(id)) rieng.set(id, tot); }
  }
  for (const ds2 of theoK.values()) ds2.sort((a, b) => a.muc - b.muc || THU_TU_KY[a.loai] - THU_TU_KY[b.loai]);
  return (k, ngay) => {
    const phu = (theoK.get(k) || []).filter((x) => ngay >= x.dau && ngay <= x.cuoi); if (!phu.length) return null;
    const e = phu[0], cung = phu.filter((x) => x.muc === e.muc && x.loai === e.loai); // cùng mức khớp + cùng loại kỳ (VD HRC 1 và HRC 2 cùng nhóm): cộng lại
    return { moiNgay: cung.reduce((x, y) => x + y.moiNgay * y.phan, 0), ky: e.ky, loai: e.loai, tong: cung.reduce((x, y) => x + y.tong, 0), soNgay: e.soNgay, tenKH: cung.map((y) => y.hang).join(" + "), muc: e.muc, phan: e.phan };
  };
}

// Hàng của Kế hoạch sản xuất (đang phủ hôm nay, tổng > 0) mà KHÔNG khớp (tên hàng, loại hàng hay nhóm hàng) với hàng nào trong kho (cả hàng kiện và hàng rời) nên chưa được dùng làm nhập mỗi ngày.
// Trả [{ hang, ky, tong }] để giao diện báo người dùng sửa tên cho đúng Danh mục › Hàng hóa.
export function hangKeHoachChuaKhop(keHoachSX, kho, nhomOf, homNay) {
  const hangHoa = kho?.hangHoa || [], tra = taoTraHang(hangHoa);
  const tenKho = new Set();
  for (const d of kho?.dongAll || kho?.dong || []) { if (d.hang) tenKho.add(String(d.hang).trim()); for (const c of d.chua || []) if (c.hang) tenKho.add(String(c.hang).trim()); }
  for (const c of kho?.cap || []) if (c.hang) tenKho.add(String(c.hang).trim());
  const dsKho = [...tenKho].map((ten) => ({ k: nhanCua(nhomOf, ten).k, ten, ton: 1 })), thay = new Map();
  for (const r of keHoachSX || []) {
    if ((r.loai && r.loai !== "san_xuat") || !r.hang || !(+r.tong > 0) || !r.ky) continue;
    if (!ngayCuaKy(loaiKyCua(r.ky), r.ky).includes(homNay)) continue;
    const f = nhapSanXuat([{ ...r, loai: "san_xuat" }], nhomOf, { hangHoa, ds: dsKho });
    if (dsKho.some((d) => f(d.k, homNay)) || thay.has(plain(r.hang))) continue;
    thay.set(plain(r.hang), { hang: r.hang, ky: r.ky, tong: +r.tong });
  }
  return [...thay.values()];
}

// Trạng thái: da_day | gap (đầy trong ≤ 7 ngày) | chu_y (≤ 30 ngày) | on | khong_nhap (không có nhập, không đầy) | thieu_suc_chua
export function duBaoDay({ kho, loai, nhomOf, giaoDich = [], keHoach = [], keHoachSX = [], now = Date.now(), soNgayBQ = 30 }) {
  const homNay = ngayStr(now), tu = ngayStr(now - soNgayBQ * DAY);
  const loaiKey = new Map(kho.dong.map((d) => [d.key, d.loai])), loaiOf = (b, h, khu) => loaiKey.get(kho.gan(b, h, khu));
  const nhap = new Map(), xuat = new Map();
  for (const g of giaoDich) {
    const n = String(g.ngay).slice(0, 10);
    if (n <= tu || n > homNay || (g.loai !== "nhap" && g.loai !== "xuat") || loaiOf(g.ten_bai, g.hang, g.ten_khu) !== loai) continue;
    const m = g.loai === "nhap" ? nhap : xuat, k = nhanCua(nhomOf, g.hang).k;
    m.set(k, (m.get(k) || 0) + (+g.so_luong || 0) / soNgayBQ);
  }
  const dongOk = kho.dong.filter((d) => !d.saiBai), khNhap = new Map();
  for (const r of rutGonKeHoach(keHoach)) {
    if (r.huong === "xuat") continue;
    const d = khuCuaKeHoach(r, dongOk); if (!d || d.loai !== loai) continue;
    const hang = r.hang || d.hang; if (!hang) continue;
    const nd = ngayCuaKeHoach(r); if (!ngayHieuLuc(r).includes(homNay)) continue; // chỉ kế hoạch đang có hiệu lực hôm nay
    const k = nhanCua(nhomOf, hang).k;
    khNhap.set(k, (khNhap.get(k) || 0) + (+r.khoi_luong || 0) / (nd.length || 1));
  }
  const dong0 = tonTheoLoaiHang({ kho, loai, nhomOf }), sx = nhapSanXuat(keHoachSX, nhomOf, { hangHoa: kho.hangHoa || [], ds: dong0.map((x) => ({ k: x.k, ten: x.ten, ton: x.ton })) });
  return dong0.map((x) => {
    // Thứ tự nguồn nhập mỗi ngày: (1) kế hoạch nhập kho đang hiệu lực hôm nay → (2) bình quân thực tế 30 ngày → (3) Kế hoạch sản xuất chia đều (chỉ khi chưa có nhập thực tế)
    const bq = nhap.get(x.k) || 0, kh = khNhap.get(x.k) || 0, s = kh > 0 || bq > 0 ? null : sx(x.k, homNay), nhapNgay = kh > 0 ? kh : bq > 0 ? bq : s ? s.moiNgay : 0, xuatNgay = xuat.get(x.k) || 0;
    const conTrong = x.sucChua > 0 ? Math.max(0, x.sucChua - x.ton) : null;
    const soNgay = (rong) => (conTrong == null ? null : conTrong <= 1e-6 ? 0 : rong > 1e-9 ? conTrong / rong : null);
    const ngayDay = soNgay(nhapNgay), ngayXH = soNgay(nhapNgay - xuatNgay);
    const ngayDuKien = (s) => (s == null ? null : ngayStr(now + Math.ceil(s) * DAY));
    const trangThai = conTrong == null ? "thieu_suc_chua" : conTrong <= 1e-6 ? "da_day" : ngayDay == null ? "khong_nhap" : ngayDay <= 7 ? "gap" : ngayDay <= 30 ? "chu_y" : "on";
    return { ...x, conTrong, nhapNgay: r2(nhapNgay), nguonNhap: kh > 0 ? "ke_hoach" : bq > 0 ? "binh_quan" : s ? "san_xuat" : "binh_quan", kySX: s ? { ky: s.ky, loai: s.loai, tong: s.tong, soNgay: s.soNgay, tenKH: s.tenKH, muc: s.muc, phan: s.phan } : null, xuatNgay: r2(xuatNgay), ngayDay, ngayDuKien: ngayDuKien(ngayDay), ngayDayXuHuong: ngayXH, ngayDuKienXuHuong: ngayDuKien(ngayXH), trangThai };
  });
}

// Dự báo tồn từng loại hàng cho các điểm CÒN LẠI của kỳ đang xem (biểu đồ Diễn biến tồn, 22/11/2026): tồn dự báo = tồn hôm nay + nhập − xuất mỗi ngày (không xuống dưới 0).
//   Nguồn nhập / xuất mỗi ngày của TỪNG hàng (che = "auto", mặc định): có KẾ HOẠCH nhập / xuất còn hiệu lực từ ngày mai (Kho › Kế hoạch Xuất/Nhập tồn, chia đều theo ngày của kỳ kế hoạch) thì theo kế hoạch,
//   không có thì theo TRUNG BÌNH thực tế 30 ngày gần nhất theo sổ (giaoDich phải phủ 30 ngày này). che = "kh" / "bq" ép dùng một nguồn cho mọi hàng.
// c = kết quả chuoiTonLoaiHang (diem, ds: [{ k, ton: [tồn thực tế từng điểm] }]). Trả { theo: Map(k -> [tồn dự báo từng điểm | null]), nguon: Map(k -> "kh" | "bq"), tongNhap, tongXuat, coSo }:
// điểm cuối cùng đã có số thực tế ngay trước đoạn dự báo được nhắc lại để đường nét đứt nối liền với đường thực tế; coSo = có nhập / xuất nào để dự báo không.
export function duBaoTonDiem(kyInfo, { c, kho, loai, nhomOf, keHoach = [], keHoachSX = [], giaoDich = [], che = "auto", now = Date.now(), soNgayBQ = 30 }) {
  const { ngays, buoc } = kyInfo, homNay = kyInfo.homNay || ngayStr(now), cuoiKy = ngays[ngays.length - 1];
  const out = { theo: new Map(), nguon: new Map(), tongNhap: 0, tongXuat: 0, coSo: false };
  if (!c || !ngays.length || cuoiKy <= homNay) return out;
  const them = (s, n) => ngayStr(new Date(s + "T00:00:00").getTime() + n * DAY);
  const ngayToi = them(homNay, 1), sx = nhapSanXuat(keHoachSX, nhomOf, { hangHoa: kho.hangHoa || [], ds: tonTheoLoaiHang({ kho, loai, nhomOf }).map((x) => ({ k: x.k, ten: x.ten, ton: x.ton })) });
  const cong = (m, k, n, v) => { if (!m.has(k)) m.set(k, new Map()); m.get(k).set(n, (m.get(k).get(n) || 0) + v); };
  // Kế hoạch: k -> Map(ngày -> tấn)
  const khNhap = new Map(), khXuat = new Map(), dongOk = kho.dong.filter((d) => !d.saiBai);
  for (const r of rutGonKeHoach(keHoach)) {
    const d = khuCuaKeHoach(r, dongOk); if (!d || d.loai !== loai) continue;
    const hang = r.hang || d.hang; if (!hang) continue;
    const nd = ngayCuaKeHoach(r), k = nhanCua(nhomOf, hang).k, moi = (+r.khoi_luong || 0) / (nd.length || 1);
    for (const n of ngayHieuLuc(r)) cong(r.huong === "xuat" ? khXuat : khNhap, k, n, moi);
  }
  const coKH = (k) => [khNhap.get(k), khXuat.get(k)].some((m) => m && [...m].some(([n, v]) => n >= ngayToi && v > 0)); // còn kế hoạch từ ngày mai
  // Trung bình thực tế: k -> tấn / ngày
  const loaiKey = new Map(kho.dong.map((d) => [d.key, d.loai])), tu = them(homNay, -soNgayBQ), bqNhap = new Map(), bqXuat = new Map();
  for (const g of giaoDich) {
    const n = String(g.ngay).slice(0, 10);
    if (n <= tu || n > homNay || (g.loai !== "nhap" && g.loai !== "xuat") || loaiKey.get(kho.gan(g.ten_bai, g.hang, g.ten_khu)) !== loai) continue;
    const k = nhanCua(nhomOf, g.hang).k, m = g.loai === "nhap" ? bqNhap : bqXuat; m.set(k, (m.get(k) || 0) + (+g.so_luong || 0) / soNgayBQ);
  }
  const cuoiDiem = new Map(); // khóa điểm -> ngày cuối của điểm trong kỳ
  for (const n of ngays) cuoiDiem.set(khoaDiem(buoc, n), n);
  for (const g of c.ds) {
    // Nguồn nhập của hàng: kế hoạch nhập / xuất kho còn hiệu lực → "kh"; chưa có thì bình quân thực tế → "bq"; hàng KHÔNG có nhập thực tế thì Kế hoạch sản xuất chia đều theo ngày → "sx" (xuất vẫn theo bình quân thực tế)
    const dung = che === "kh" || (che === "auto" && coKH(g.k)) ? "kh" : che === "auto" && !(bqNhap.get(g.k) > 0) && (sx(g.k, ngayToi) || sx(g.k, cuoiKy)) ? "sx" : "bq";
    let t = g.hienTai; const tonNgay = new Map();
    for (let n = ngayToi; n <= cuoiKy; n = them(n, 1)) {
      const a = dung === "kh" ? khNhap.get(g.k)?.get(n) || 0 : dung === "sx" ? sx(g.k, n)?.moiNgay || 0 : bqNhap.get(g.k) || 0, b = dung === "kh" ? khXuat.get(g.k)?.get(n) || 0 : bqXuat.get(g.k) || 0;
      t = Math.max(0, t + a - b); tonNgay.set(n, t);
      out.tongNhap += a; out.tongXuat += b; if (a || b) out.coSo = true;
    }
    const f = c.diem.map((o) => { const z = cuoiDiem.get(khoaDiem(buoc, o.dau)); return z > homNay ? r2(tonNgay.get(z) ?? g.hienTai) : null; });
    const j0 = f.findIndex((x) => x != null); // nối với điểm thực tế ngay trước đoạn dự báo
    if (j0 > 0 && g.ton[j0 - 1] != null) f[j0 - 1] = g.ton[j0 - 1];
    out.theo.set(g.k, f); out.nguon.set(g.k, dung);
  }
  return out;
}
