// ĐỒNG BỘ TỰ ĐỘNG bảng timeline tàu cập từ Excel trên 365 (anh Sỹ 18/12/2026). Phần LÕI, không có việc mạng: nhận bảng đã đọc từ file Excel (mảng dòng × ô chữ) và dữ liệu hiện có của web,
// trả kế hoạch thêm / cập nhật chuyến tàu; script chạy nền (scripts/dong-bo-365) lo việc tải file từ Microsoft Graph và ghi CSDL.
// Dùng CHÍNH quy tắc của hộp Dán nhanh bảng tàu (src/lib/danTau.js, danTauXuLy.js): cùng form cột, cùng cách khớp chuyến cũ (theo tên tàu và lần cập, tàu TBA theo bến + hướng + khối lượng).
// An toàn cho chạy tự động: KHÔNG BAO GIỜ xóa chuyến; chỉ ghi các ô có nội dung trong Excel (không đụng mốc giờ thực tế ATB, ATD… và các ô để trống); dòng lỗi bị bỏ qua và báo lại (không chặn cả bảng);
// bảng sai cấu trúc (không thấy tiêu đề, thiếu cột bắt buộc) thì không ghi gì; một lần thêm quá nhiều chuyến mới (mặc định 30) cũng dừng để người xem lại.
import { nhanDienBang, cotThieu } from "./danTau";
import { tinhKetQuaDan, ghiKetQuaDan, khacBiet, nhanCacTruong, viecShift, anhFile, khacAnh } from "./danTauXuLy";
import { chuyenDaRoi } from "./linetime";
import { ms } from "./format";

export const GIOI_HAN_THEM = 30;
// TỰ XÓA chuyến không còn trong file (anh Sỹ 25/12/2026, ngoại lệ có chủ đích của quy tắc không xóa dữ liệu): chuyến CÒN TRÊN WEB mà file không có dòng nào nhận VÀ chưa có dữ liệu thực tế thì XÓA ngay (không chờ, không hủy).
// Không xóa: chuyến đã có mốc thực tế (NOR, ATB, bắt đầu / kết thúc làm hàng, ATD), đã có tấn làm hàng, khoảng dừng, sự kiện, trả hàng hay sổ kho đi kèm (chỉ gắn cờ "ngoài lineup"); chuyến đã rời, đã hủy;
// chuyến vừa tạo trong PHUT_MOI_TAO phút (thêm tay chờ kịp ghi vào Excel). Một lần xóa quá GIOI_HAN_XOA chuyến thì DỪNG xóa và báo (nghi file đọc sai): đề phòng xóa hàng loạt.
export const GIOI_HAN_XOA = 20;
export const PHUT_MOI_TAO = 30;
export const coDuLieuThuc = (c, stops = []) => !!(c.atb || c.atd || c.nor || c.bd_lam_hang || c.kt_lam_hang || +c.da_lam > 0 || (stops || []).some((x) => x.voyage_id === c.id));
const SO_DONG_TIM_TIEU_DE = 30;

// Ô bất kỳ -> chữ như khi dán từ Excel (xuống dòng trong ô nối bằng "; ")
export const chuanOChu = (x) => String(x ?? "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean).join("; ");
export const chuanBang = (bang) => (bang || []).map((r) => (r || []).map(chuanOChu));

// Tìm dòng tiêu đề (nhận ra ít nhất 3 cột của bảng mẫu) trong các dòng đầu; trả { vt, cot } hoặc null
export function timTieuDe(bang) {
  for (let i = 0; i < Math.min(bang.length, SO_DONG_TIM_TIEU_DE); i++) {
    if (!bang[i]?.some((c) => c)) continue;
    const nd = nhanDienBang([bang[i]]);
    if (nd.coTieuDe) return { vt: i, cot: nd.cot };
  }
  return null;
}

// Lập kế hoạch đồng bộ (chưa ghi gì). Trả:
//   { loi: [câu chữ] }                       bảng không dùng được: không ghi gì
//   { dsHopLe, dsLoi, them, sua, doc, ... }  dsHopLe = các dòng ghi được (kết quả tinhKetQuaDan), dsLoi = [{ dong (số dòng trong file), tenTau, loi: [...] }]
export function lapKeHoach({ bang, soHang, berths, voyages, now = Date.now(), hangHoa = [], coSql19 = true, coSql28 = true, coCotDan = true, coSql26 = true, coFileGoc = false, stops = [], gioiHanThem = GIOI_HAN_THEM }) {
  const b = chuanBang(bang), td = timTieuDe(b);
  if (!td) return { loi: ["Không thấy dòng tiêu đề của bảng tàu (BẾN, TÊN TÀU, … ETA, ETB, ETD) trong 30 dòng đầu của file: kiểm tra đúng sheet và đúng form mẫu."] };
  const thieu = cotThieu(td.cot);
  if (thieu.length) return { loi: [`Bảng thiếu cột bắt buộc: ${thieu.join(", ")}.`] };
  if (!coCotDan) return { loi: ["CSDL chưa có các cột mới của chuyến tàu (GEAR, DEM/day, LAYTIME, LSD, PT…): quản trị chạy phần \"Form Dán nhanh bảng tàu\" trong sql/01_cau_truc.sql."] };
  const n = td.cot.length;
  const dong = b.slice(td.vt + 1).map((r) => Array.from({ length: n }, (_, i) => r[i] ?? ""));
  const soDong = (i) => soHang?.[td.vt + 1 + i] ?? td.vt + 2 + i; // số dòng THẬT trong Excel (soHang do doc-excel.mjs cấp; không có thì đếm theo bảng đã bỏ dòng trống)
  const iBen = td.cot.indexOf("ben");
  const kq = tinhKetQuaDan({ dong, cot: td.cot, berths, voyages, now, hangHoa, coSql19, coSql28, stops });
  const dsHopLe = [], dsLoi = [];
  kq.forEach((x, i) => {
    if (!x) return;
    if (x.loi.length) { dsLoi.push({ dong: soDong(i), tenTau: x.v?.ten_tau || "", ben: iBen >= 0 ? String(dong[i]?.[iBen] ?? "").trim() : "", loi: x.loi }); return; }
    // Chuyến đã có: chỉ ghi các trường THẬT SỰ KHÁC (giống hệt thì giữ nguyên, không ghi). Đổi tên TBA thì luôn ghi.
    // Ba chiều (SQL 43): chỉ lấy ô file đổi kể từ lần đồng bộ trước (voyages.file_goc), lưu ảnh chụp mới của file để lần sau so
    const anh = coFileGoc && !x.huyChuyen ? anhFile(x.v, x.benFile) : null;
    const patch = x.huyChuyen ? { huy: true } : x.goc ? (x.doiTen ? { ...x.v } : khacBiet(x.goc, x.v, coFileGoc ? x.goc.file_goc || null : null)) : null;
    const shiftGhi = x.shifts?.length ? viecShift(x, stops) : []; // lần chuyển bến chưa có ở chuyến (chạy lại không nhân đôi)
    const khongDoi = !!patch && !x.doiTen && !Object.keys(patch).length && !shiftGhi.length;
    let chiAnh = false;
    if (anh && x.goc && !x.huyChuyen) { const moi = { ...(x.goc.file_goc || {}), ...anh }; if (khacAnh(x.goc.file_goc, moi)) { patch.file_goc = moi; chiAnh = khongDoi; } }
    if (anh && !x.goc) x.v.file_goc = anh;
    dsHopLe.push({ ...x, dongFile: soDong(i), shiftGhi, ...(patch ? { patch, khongDoi, chiAnh } : {}) });
  });
  // Hai dòng của file cùng khớp MỘT chuyến đang có (thường là hai lần cập khác nhau của cùng một tàu): chỉ dòng có ETA gần ETA của chuyến nhất được ghi (bằng nhau thì dòng sau),
  // các dòng còn lại bỏ qua và báo lại, để dòng của lần cập khác không ghi đè nhầm lên chuyến này. Muốn thêm lần cập kia: thêm tay hoặc đổi ETA cho rõ là chuyến khác.
  const theoChuyen = new Map();
  for (const x of dsHopLe) if (x.goc && !x.doiTen) theoChuyen.set(x.goc.id, [...(theoChuyen.get(x.goc.id) || []), x]);
  const bo = new Set();
  for (const nhom of theoChuyen.values()) {
    if (nhom.length < 2) continue;
    const kc = (x) => Math.abs((ms(x.v.eta) ?? 0) - (ms(x.goc.eta) ?? 0));
    const thang = nhom.reduce((a, b) => (kc(b) <= kc(a) ? b : a));
    for (const x of nhom) if (x !== thang) { bo.add(x); dsLoi.push({ dong: x.dongFile, tenTau: x.v.ten_tau, loi: [`Trùng chuyến ${x.goc.ma_chuyen || ""} với dòng ${thang.dongFile} (cùng tàu, có thể là hai lần cập khác nhau): chỉ ghi dòng ${thang.dongFile}, dòng này bỏ qua`] }); }
  }
  if (bo.size) { for (let i = dsHopLe.length - 1; i >= 0; i--) if (bo.has(dsHopLe[i])) dsHopLe.splice(i, 1); dsLoi.sort((a, b) => a.dong - b.dong); }
  // Chuyến đang có trên web nhưng không dòng nào của file nhận: chỉ BÁO (không xóa, không sửa)
  const nhan = new Set(kq.filter((x) => x?.goc).map((x) => x.goc.id));
  const moCoiDs = voyages.filter((c) => !c.huy && !chuyenDaRoi(c, now) && !nhan.has(c.id)).sort((a, c) => String(a.eta || "").localeCompare(String(c.eta || "")));
  const moCoi = moCoiDs.slice(0, 30).map((c) => ({ ma: c.ma_chuyen, tau: c.ten_tau, ben: c.ben_ma, huong: c.huong, eta: c.eta }));
  const moCoiId = moCoiDs.map((c) => c.id); // ĐỦ danh sách chuyến không có trong file (web dùng để đánh dấu "ngoài lineup 365" trên Linetime, anh Sỹ 24/12/2026)
  // Ứng viên bị XÓA: chưa có dữ liệu thực trên chuyến (còn phải kiểm tra sổ kho / sự kiện / trả hàng ở CSDL, xem dongBoBang) và không phải chuyến vừa tạo
  const moiTao = (c) => c.created_at && now - (ms(c.created_at) ?? 0) < PHUT_MOI_TAO * 60000;
  const ungVienXoa = moCoiDs.filter((c) => !coDuLieuThuc(c, stops) && !moiTao(c));
  const them = dsHopLe.filter((x) => !x.goc).length, sua = dsHopLe.filter((x) => x.goc && !x.khongDoi).length, giuNguyen = dsHopLe.filter((x) => x.khongDoi).length, chiGhiAnh = dsHopLe.filter((x) => x.chiAnh).length;
  const r = { loi: [], dsHopLe, dsLoi, them, sua, giuNguyen, chiGhiAnh, moCoi, moCoiId, ungVienXoa, nhap: kq.nhap || 0, soDongDoc: kq.filter(Boolean).length };
  if (!coSql26 && dsHopLe.some((x) => x.shifts?.length)) r.loi.push("File có dòng SHIFT nhưng CSDL chưa chạy SQL 26 (chuyển bến): chưa ghi gì. Chạy sql/26 hoặc bỏ dòng SHIFT.");
  if (!dsHopLe.length) r.loi.push(dsLoi.length ? "Mọi dòng của bảng đều có lỗi, chưa ghi gì." : "Bảng không có dòng tàu nào.");
  else if (them > gioiHanThem) { r.loi.push(`Lần này sẽ THÊM ${them} chuyến mới (quá giới hạn ${gioiHanThem} chuyến một lần): có thể chọn nhầm sheet hoặc cột bị lệch. Chưa ghi gì; xem lại file hoặc dán thủ công bằng nút Dán nhanh.`); r.dsHopLe = []; r.them = 0; r.sua = 0; }
  return r;
}

// Tóm tắt để lưu / hiển thị: mỗi dòng ghi được là "thêm" hay "cập nhật" kèm mã chuyến
export function chiTietKeHoach(kh, toiDa = 60) {
  // Chuyến giống hệt file (không đổi gì) không liệt kê, chỉ đếm ở giuNguyen
  const ghi = kh.dsHopLe.filter((x) => !x.khongDoi).slice(0, toiDa).map((x) => ({ dong: x.dongFile, tau: x.v.ten_tau, viec: x.huyChuyen ? "hủy" : x.goc ? (x.doiTen ? "đổi tên" : "cập nhật") : "thêm", ma: x.goc?.ma_chuyen || x.v.ma_chuyen || "", ...((x.goc && !x.doiTen) || x.shiftGhi?.length ? { doi: [...(x.goc && !x.doiTen ? nhanCacTruong(x.patch) : []), ...(x.shiftGhi?.length ? ["chuyển bến"] : [])] } : {}) }));
  return { ghi, loi: kh.dsLoi.slice(0, toiDa), giuNguyen: kh.giuNguyen || 0, moCoi: kh.moCoi || [], moCoiId: kh.moCoiId || [], nhap: kh.nhap || 0 };
}

// Lập kế hoạch rồi GHI (api như api của web: docMaChuyen, insertVoyages, updateVoyage, upsertRows, deleteVoyage, docChuyenCoLienKet). Trả { trangThai: "ok" | "loi", them, sua, xoa, boQua, loi, chiTiet }
// Thêm / cập nhật trước, XÓA sau cùng (chuyến mồ côi chưa có dữ liệu thực, xem GIOI_HAN_XOA). Không kiểm tra được sổ kho / sự kiện của chuyến thì KHÔNG xóa chuyến nào.
export async function dongBoBang({ api, bang, soHang, berths, voyages, now, hangHoa, coSql19, coSql28, coCotDan, coSql26, coFileGoc, stops, gioiHanThem, gioiHanXoa = GIOI_HAN_XOA }) {
  const kh = lapKeHoach({ bang, soHang, berths, voyages, now, hangHoa, coSql19, coSql28, coCotDan, coSql26, coFileGoc, stops, gioiHanThem });
  if (kh.loi.length) return { trangThai: "loi", them: 0, sua: 0, xoa: 0, boQua: kh.dsLoi?.length || 0, loi: kh.loi, chiTiet: kh.dsLoi ? chiTietKeHoach(kh) : { ghi: [], loi: [] } };
  const kq = await ghiKetQuaDan(api, { dsDong: kh.dsHopLe.filter((x) => !x.khongDoi || x.chiAnh), voyages, xoaTBA: [], stops, coSql28 });
  const chiTiet = chiTietKeHoach(kh), canhBao = [], daXoa = [];
  if (kh.ungVienXoa?.length) {
    try {
      const lk = typeof api.docChuyenCoLienKet === "function" ? await api.docChuyenCoLienKet(kh.ungVienXoa.map((c) => c.id)) : null;
      if (!lk) canhBao.push(`Có ${kh.ungVienXoa.length} chuyến không còn trong file nhưng chưa kiểm tra được dữ liệu đi kèm nên CHƯA xóa.`);
      else {
        const xoa = kh.ungVienXoa.filter((c) => !lk.has(c.id));
        if (xoa.length > gioiHanXoa) canhBao.push(`Có ${xoa.length} chuyến không còn trong file (quá giới hạn xóa ${gioiHanXoa} chuyến một lần): CHƯA xóa chuyến nào. Kiểm tra file (đúng sheet, đủ dòng?) rồi chạy lại.`);
        else for (const c of xoa) { await api.deleteVoyage(c.id); daXoa.push({ id: c.id, ma: c.ma_chuyen, tau: c.ten_tau, ben: c.ben_ma, huong: c.huong, eta: c.eta }); }
      }
    } catch (e) { canhBao.push(`Không xóa được chuyến không còn trong file: ${String(e.message || e).slice(0, 200)}`); }
  }
  const idXoa = new Set(daXoa.map((x) => x.id));
  chiTiet.daXoa = daXoa.slice(0, 60); chiTiet.canhBaoXoa = canhBao;
  chiTiet.moCoiId = chiTiet.moCoiId.filter((id) => !idXoa.has(id)); chiTiet.moCoi = chiTiet.moCoi.filter((m) => !daXoa.some((x) => x.ma === m.ma));
  return { trangThai: "ok", them: kh.them, sua: kh.sua, xoa: daXoa.length, shift: kq.shift, giuNguyen: kh.giuNguyen, boQua: kh.dsLoi.length, loi: [], chiTiet };
}
