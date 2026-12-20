// Phiên đăng nhập, vai trò, đổi mật khẩu. Một phần của adapter Supabase (Giai đoạn 1 kiến trúc Backend độc lập nhà cung cấp, 20/12/2026): NƠI DUY NHẤT được gọi Supabase.
// Hợp đồng (tên hàm) khai báo ở src/ports/hopDong.js; bản chụp chuỗi gọi ở __golden__ bảo đảm hành vi không đổi.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./cauHinh";
import { ok, thu } from "./tienIch";

export function taoPhien({ sb }) {
  return {
    demo: false,
    async getSession() { return (await sb.auth.getSession()).data.session; },
    // Cầu nối cho web B (Điều hành TTP, khung riêng): địa chỉ + khóa công khai + hàm lấy mã đăng nhập hiện tại. Giao diện KHÔNG đọc cấu hình Supabase trực tiếp.
    cauNoiTTP() { return { url: SUPABASE_URL, key: SUPABASE_ANON_KEY, layToken: () => this.layToken() }; },
    // Điều hành TTP (web B nhúng trong khung): lấy mã truy cập hiện tại (tự làm mới khi hết hạn) để web B dùng CHUNG phiên đăng nhập, không đăng nhập lần nữa
    async layToken() { return (await sb.auth.getSession()).data.session?.access_token || null; },
    onAuth(cb) { return sb.auth.onAuthStateChange((_e, s) => cb(s)).data.subscription; },
    async signIn(email, password) { return ok(await sb.auth.signInWithPassword({ email, password })).session; },
    signOut: () => sb.auth.signOut(),
    // Đổi mật khẩu của chính mình: xác nhận mật khẩu hiện tại rồi đặt mật khẩu mới
    async doiMatKhau(email, cu, moi) {
      const kt = await sb.auth.signInWithPassword({ email, password: cu });
      if (kt.error) throw new Error("Mật khẩu hiện tại không đúng");
      const r = await sb.auth.updateUser({ password: moi });
      if (r.error) throw new Error(/different from the old/i.test(r.error.message) ? "Mật khẩu mới phải khác mật khẩu hiện tại" : /at least|weak|short/i.test(r.error.message) ? "Mật khẩu mới quá yếu hoặc quá ngắn" : r.error.message);
    },
    // Dấu vân tay dữ liệu Cảng / Kho (SQL 23): đổi nghĩa là có người sửa dữ liệu. null = chưa chạy SQL 23 hoặc lỗi tạm thời
    async dauVanTay() {
      const r = await sb.rpc("dau_van_tay_du_lieu", { p_nhom: "cang" });
      return r.error || r.data == null ? null : String(r.data);
    },
    // Vai trò ở phân hệ Cảng + họ tên (từ user_roles của web cũ). Chưa chạy SQL 13 -> loi = "chua_sql"
    async getRole(userId) {
      const cu = await thu(sb.from("user_roles").select("vai_tro,ho_ten").eq("user_id", userId).maybeSingle());
      const r = await sb.rpc("vai_tro_phan_he", { p_phan_he: "cang" });
      const rk = await sb.rpc("vai_tro_phan_he", { p_phan_he: "kho" });
      // Quyền chỉnh sửa (user_nhom) và quyền xem (user_xem) của SQL 27; chưa chạy SQL 27 thì không có mục sửa nào, xem tất cả
      const [nh, xm] = await Promise.all([sb.from("user_nhom").select("nhom").eq("user_id", userId), sb.from("user_xem").select("muc").eq("user_id", userId)]);
      const chung = { ho_ten: cu?.ho_ten, admin: cu?.vai_tro === "quan_tri", thietBi: cu?.vai_tro || null, nhom: nh.error ? [] : (nh.data || []).map((x) => x.nhom), xem: xm.error ? ["tat_ca"] : (xm.data || []).map((x) => x.muc) };
      if (r.error) return { ...chung, cang: null, loi: "chua_sql" };
      return { ...chung, cang: r.data, kho: rk.error ? null : rk.data };
    },
  };
}
