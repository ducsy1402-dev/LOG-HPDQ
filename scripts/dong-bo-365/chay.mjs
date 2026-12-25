// Đồng bộ nền: kéo file Excel timeline tàu cập từ 365 về, thêm tàu mới và cập nhật tàu đã có (cùng quy tắc nút Dán nhanh bảng tàu), ghi kết quả vào bảng dong_bo_365 để web hiện trạng thái.
// Chạy bởi GitHub Actions mỗi 30 phút (.github/workflows/dong-bo-365.yml); chạy tay: xem docs/DONG_BO_365.md. KHÔNG xóa chuyến nào, KHÔNG ghi lên 365.
// Biến môi trường (đặt ở GitHub › Settings › Secrets and variables › Actions):
//   CÁCH 1 (đơn giản, không cần quản trị 365): M365_LIEN_KET_CONG_KHAI   liên kết chia sẻ "Bất kỳ ai có liên kết đều xem được" của file Excel
//   CÁCH 2 (cần quản trị 365 cho phép ứng dụng): M365_TENANT_ID, M365_CLIENT_ID, M365_CLIENT_SECRET   ứng dụng đăng ký ở Microsoft Entra ID
//       + M365_LIEN_KET  hoặc  M365_DRIVE_ID + M365_DUONG_DAN  hoặc  M365_NGUOI_DUNG + M365_DUONG_DAN    nơi để file
//   M365_SHEET (tùy chọn)   tên sheet
//   DONG_BO_EMAIL, DONG_BO_MAT_KHAU                       tài khoản web dành riêng cho việc đồng bộ (cần quyền chỉnh sửa Linetime)
//   CHAY_LAI=1 (bỏ qua việc "file chưa đổi")  ·  CHI_XEM_THU=1 (chỉ tính, không ghi vào web)
import { pathToFileURL } from "node:url";
import { layToken, thongTinFile, taiFile } from "./graph.mjs";
import { taiCongKhai } from "./lien-ket-cong-khai.mjs";
import { docBangTuExcel } from "./doc-excel.mjs";
import { dongBoBang, lapKeHoach, chiTietKeHoach } from "../../src/lib/dongBoTau";

export const NGUON = "tau_cap_ben";
const batBuoc = (env, ten) => { if (!env[ten]) throw new Error(`Thiếu cấu hình ${ten}`); return env[ten]; };

export async function chayDongBo(deps) {
  const { env, log = console.log } = deps, now = deps.now ? deps.now() : Date.now();
  // Giờ trong file là giờ Việt Nam: máy chạy phải đặt múi giờ Asia/Ho_Chi_Minh (workflow đã đặt TZ), nếu không mọi mốc giờ lệch 7 tiếng
  if (!deps.boQuaMuiGio && new Date(2026, 0, 1, 12).getTimezoneOffset() !== -420) throw new Error("Máy chạy chưa đặt múi giờ Việt Nam (TZ=Asia/Ho_Chi_Minh): dừng để khỏi ghi lệch giờ 7 tiếng");
  const chiXemThu = env.CHI_XEM_THU === "1", chayLai = env.CHAY_LAI === "1";
  const congKhai = !!env.M365_LIEN_KET_CONG_KHAI; // cách 1: tải qua liên kết công khai, không cần đăng nhập Microsoft
  let token = null, info;
  try {
    if (congKhai) info = await deps.taiCongKhai(env.M365_LIEN_KET_CONG_KHAI); // đã kèm nội dung file (info.buf); dấu vân tay nội dung thay cho eTag
    else {
      const cach = { lienKet: env.M365_LIEN_KET, driveId: env.M365_DRIVE_ID, nguoiDung: env.M365_NGUOI_DUNG, duongDan: env.M365_DUONG_DAN };
      token = await deps.layToken({ tenant: batBuoc(env, "M365_TENANT_ID"), clientId: batBuoc(env, "M365_CLIENT_ID"), clientSecret: batBuoc(env, "M365_CLIENT_SECRET") });
      info = await deps.thongTinFile(token, cach);
    }
  } catch (e) {
    // Không lấy được file (liên kết hết hạn, secret hết hạn…): ghi trạng thái lỗi để nút "365" ở Linetime báo đỏ, rồi dừng
    if (!chiXemThu) { try { await deps.dangNhap(batBuoc(env, "DONG_BO_EMAIL"), batBuoc(env, "DONG_BO_MAT_KHAU")); const luc = new Date(now).toISOString(); await deps.ghiTrangThai({ nguon: NGUON, kiem_tra_luc: luc, chay_luc: luc, trang_thai: "loi", them: 0, sua: 0, bo_qua: 0, thong_bao: String(e.message || e).slice(0, 500), chi_tiet: null }); } catch { /* không ghi được thì thôi, vẫn báo lỗi ra ngoài */ } }
    throw e;
  }
  log(`File: ${info.ten}${info.suaLuc ? ` · sửa lúc ${info.suaLuc}` : ""}${info.suaBoi ? ` bởi ${info.suaBoi}` : ""}`);
  await deps.dangNhap(batBuoc(env, "DONG_BO_EMAIL"), batBuoc(env, "DONG_BO_MAT_KHAU"));
  const cu = await deps.docTrangThai();
  const ghiTT = async (o) => { if (!chiXemThu) await deps.ghiTrangThai({ nguon: NGUON, ...o }); };
  const co = { etag: info.eTag, file_ten: info.ten, file_sua_luc: info.suaLuc || null, file_sua_boi: info.suaBoi || null };
  if (!chayLai && !chiXemThu && cu?.etag && cu.etag === info.eTag && cu.trang_thai !== "loi") {
    await ghiTT({ kiem_tra_luc: new Date(now).toISOString() });
    log("File chưa đổi từ lần xử lý trước: không làm gì."); return { trangThai: "khong_doi" };
  }
  try {
    const buf = congKhai ? info.buf : await deps.taiFile(token, info);
    const { bang, tenSheet } = deps.docBangTuExcel(buf, { tenSheet: env.M365_SHEET || "" });
    log(`Đọc sheet "${tenSheet}": ${bang.length} dòng`);
    if (env.XEM_TAU) { // kiểm tra: in tiêu đề và các dòng có chứa chữ cần tìm (không phân biệt hoa thường)
      const can = String(env.XEM_TAU).toLowerCase(), td = bang.find((r) => (r || []).some((c) => /^b[eế]n$/i.test(String(c ?? "").trim()))) || [];
      log("XEM_TAU tiêu đề: " + JSON.stringify(td.map((c) => String(c ?? "").trim())));
      bang.forEach((r, i) => { if ((r || []).some((c) => String(c ?? "").toLowerCase().includes(can))) log(`XEM_TAU dòng ${i + 1}: ` + JSON.stringify((r || []).map((c) => String(c ?? "").trim()))); });
    }
    const du = await deps.taiDuLieu(now);
    let kq;
    if (chiXemThu) {
      const kh = lapKeHoach({ bang, ...du, now });
      kq = kh.loi.length ? { trangThai: "loi", them: 0, sua: 0, boQua: kh.dsLoi?.length || 0, loi: kh.loi, chiTiet: kh.dsLoi ? chiTietKeHoach(kh) : { ghi: [], loi: [] } } : { trangThai: "xem_thu", them: kh.them, sua: kh.sua, giuNguyen: kh.giuNguyen, boQua: kh.dsLoi.length, loi: [], chiTiet: { ...chiTietKeHoach(kh), xoaDuKien: kh.ungVienXoa.map((c) => ({ ma: c.ma_chuyen, tau: c.ten_tau, ben: c.ben_ma, eta: c.eta })) } };
    } else kq = await dongBoBang({ api: deps.api, bang, ...du, now, ...(env.GIOI_HAN_XOA ? { gioiHanXoa: +env.GIOI_HAN_XOA } : {}) });
    log(`${kq.trangThai === "loi" ? "LỖI" : kq.trangThai === "xem_thu" ? "XEM THỬ (không ghi)" : "Xong"}: thêm ${kq.them}, cập nhật ${kq.sua} chuyến có thay đổi, giữ nguyên ${kq.giuNguyen || 0} chuyến giống hệt file, bỏ qua ${kq.boQua} dòng lỗi${kq.chiTiet?.nhap ? `, bỏ qua ${kq.chiTiet.nhap} dòng NHÁP` : ""}.`);
    for (const l of kq.loi) log("  ! " + l);
    for (const x of kq.chiTiet.ghi) log(`  - dòng ${x.dong}: ${x.tau} → ${x.viec} ${x.ma}${x.doi?.length ? ` (đổi: ${x.doi.join(", ")})` : ""}`);
    for (const x of kq.chiTiet.moCoi || []) log(`  ? trên web còn chuyến ${x.ma} (${x.tau}, bến ${x.ben || "—"}) mà file không có dòng nào nhận: đã có dữ liệu thực tế (hoặc chưa kiểm tra được) nên web không tự xóa, kiểm tra lại`);
    for (const x of kq.chiTiet.daXoa || []) log(`  - ĐÃ XÓA chuyến ${x.ma} (${x.tau}, bến ${x.ben || "—"}): không còn trong file, chưa có dữ liệu thực tế`);
    for (const x of kq.chiTiet.xoaDuKien || []) log(`  - SẼ XÓA chuyến ${x.ma} (${x.tau}, bến ${x.ben || "—"}) nếu chạy thật (xem thử): không còn trong file, chưa có dữ liệu thực tế (còn kiểm tra sổ kho / sự kiện khi chạy thật)`);
    for (const x of kq.chiTiet.canhBaoXoa || []) log("  ! " + x);
    for (const x of kq.chiTiet.loi) log(`  x dòng ${x.dong} (${x.tenTau}): ${x.loi.join("; ")}`);
    const luc = new Date(now).toISOString();
    await ghiTT({ ...co, kiem_tra_luc: luc, chay_luc: luc, trang_thai: kq.trangThai === "loi" ? "loi" : "ok", them: kq.them, sua: kq.sua, bo_qua: kq.boQua, thong_bao: kq.loi.join(" ") || null, chi_tiet: kq.chiTiet });
    return kq;
  } catch (e) {
    const luc = new Date(now).toISOString();
    await ghiTT({ ...co, kiem_tra_luc: luc, chay_luc: luc, trang_thai: "loi", them: 0, sua: 0, bo_qua: 0, thong_bao: String(e.message || e).slice(0, 500), chi_tiet: null }).catch(() => {});
    throw e;
  }
}

// ---- Phần có việc mạng thật (chỉ chạy khi gọi trực tiếp, không chạy trong kiểm thử) ----
async function chinh() {
  const { supabase } = await import("../../src/adapters/supabase/client");
  const { makeSupabaseApi } = await import("../../src/adapters/supabase");
  const sb = supabase(), api = makeSupabaseApi();
  const email = (s) => (String(s).includes("@") ? s : `${s}@hpdq.test`); // như màn đăng nhập của web: tên không đuôi thì thêm @hpdq.test
  const deps = {
    env: process.env, layToken, thongTinFile, taiFile, taiCongKhai, docBangTuExcel, api,
    dangNhap: (u, m) => api.signIn(email(u), m),
    docTrangThai: async () => { const r = await sb.from("dong_bo_365").select("*").eq("nguon", NGUON).maybeSingle(); if (r.error) throw new Error("Chưa có bảng dong_bo_365: chạy sql/42_dong_bo_365.sql trong Supabase (" + r.error.message + ")"); return r.data; },
    ghiTrangThai: async (o) => { const r = await sb.from("dong_bo_365").upsert({ ...o, updated_at: new Date().toISOString() }, { onConflict: "nguon" }); if (r.error) throw new Error("Không ghi được trạng thái đồng bộ: " + r.error.message); },
    taiDuLieu: async (now) => {
      const d = await api.loadAll({ tu: new Date(now - 60 * 864e5).toISOString(), nhe: true });
      const [bn, hh] = await Promise.all([sb.from("berths").select("*").order("thu_tu"), sb.from("hang_hoa").select("*")]);
      if (bn.error) throw new Error("Không đọc được danh sách bến: " + bn.error.message);
      return { berths: bn.data, voyages: d.voyages, hangHoa: hh.data || [], coSql19: !!d.coSql19, coSql28: !!d.coSql28, coCotDan: !!d.coCotDan, coSql26: !!d.coSql26, stops: d.stops || [], coFileGoc: !(await sb.from("voyages").select("file_goc").limit(1)).error, coMaExcel: !(await sb.from("voyages").select("ma_excel").limit(1)).error };
    },
  };
  const kq = await chayDongBo(deps);
  if (kq.trangThai === "loi") process.exitCode = 1; // để GitHub báo đỏ và gửi thư
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) chinh().catch((e) => { console.error("LỖI:", e.message || e); process.exit(1); });
