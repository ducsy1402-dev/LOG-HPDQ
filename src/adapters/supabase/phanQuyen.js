// Phân quyền và tài khoản. Một phần của adapter Supabase (Giai đoạn 1 kiến trúc Backend độc lập nhà cung cấp, 20/12/2026): NƠI DUY NHẤT được gọi Supabase.
// Hợp đồng (tên hàm) khai báo ở src/ports/hopDong.js; bản chụp chuỗi gọi ở __golden__ bảo đảm hành vi không đổi.
import { ok } from "./tienIch";

export function taoPhanQuyen({ sb }) {
  return {
    // Màn hình Phân quyền (SQL 27): tài khoản + quyền xem + quyền chỉnh sửa. chuaSql = chưa chạy SQL 27 (chưa có bảng user_xem)
    async listPhanQuyen() {
      const [users, xm, nh] = await Promise.all([sb.rpc("ds_nguoi_dung").then(ok), sb.from("user_xem").select("user_id,muc"), sb.from("user_nhom").select("user_id,nhom")]);
      return { users, xem: xm.error ? [] : xm.data, sua: nh.error ? [] : nh.data, chuaSql: !!xm.error };
    },
    // Ghi lại cả hai danh sách của một tài khoản; tài khoản chưa có vai trò chung thì cấp "xem" (để vào được web)
    async setQuyenTaiKhoan(user_id, { xem, sua, coVaiTro }) {
      ok(await sb.from("user_xem").delete().eq("user_id", user_id));
      ok(await sb.from("user_nhom").delete().eq("user_id", user_id));
      if (xem.length) ok(await sb.from("user_xem").insert(xem.map((muc) => ({ user_id, muc }))));
      if (sua.length) ok(await sb.from("user_nhom").insert(sua.map((nhom) => ({ user_id, nhom }))));
      if (!coVaiTro) ok(await sb.from("user_roles").upsert({ user_id, vai_tro: "xem" }));
    },
    async setQuanTri(user_id, bat) { ok(await sb.from("user_roles").upsert({ user_id, vai_tro: bat ? "quan_tri" : "xem" })); },
    // Thêm / đổi tên đăng nhập / xóa tài khoản: Edge Function "tao-tai-khoan" (supabase/functions/tao-tai-khoan/index.ts) giữ khóa bí mật phía Supabase
    async goiHamTaiKhoan(body) {
      const r = await sb.functions.invoke("tao-tai-khoan", { body });
      if (r.error) {
        let loi = "";
        try { loi = (await r.error.context.json())?.loi || ""; } catch { /* bỏ qua */ }
        // Không có phản hồi nào (hàm chưa tồn tại dưới đúng tên thì Supabase trả 404 không kèm CORS, trình duyệt chỉ thấy "không gửi được")
        if (!loi && r.error.name === "FunctionsFetchError") loi = "Không gọi được hàm tao-tai-khoan trên Supabase. Mở Supabase › Edge Functions: phải có đúng một hàm tên tao-tai-khoan (đúng từng chữ, trạng thái Active). Chưa có thì tạo và dán nội dung file supabase/functions/tao-tai-khoan/index.ts.";
        if (!loi && r.error.context?.status === 404) loi = "Chưa đưa hàm tao-tai-khoan lên Supabase (xem hướng dẫn ở đầu file supabase/functions/tao-tai-khoan/index.ts).";
        // Hàm bản cũ (chỉ biết tạo tài khoản) gặp yêu cầu đổi tên / xóa sẽ báo lỗi tên đăng nhập
        if (body.hanh_dong && /Tên đăng nhập chỉ gồm/.test(loi)) loi = "Hàm tao-tai-khoan trên Supabase còn là bản cũ: mở hàm, dán đè nội dung mới của file supabase/functions/tao-tai-khoan/index.ts rồi Deploy.";
        throw new Error(loi || r.error.message || "Không thực hiện được");
      }
      if (r.data?.loi) throw new Error(r.data.loi);
      return r.data;
    },
    taoTaiKhoan(body) { return this.goiHamTaiKhoan({ ...body, hanh_dong: undefined }); },
    // Sửa tên: họ tên hiển thị ghi thẳng bảng user_roles; tên đăng nhập (email) phải qua hàm
    async suaTaiKhoan(user_id, { ho_ten, ten, vaiTro }) {
      if (ten) await this.goiHamTaiKhoan({ hanh_dong: "doi_ten", user_id, ten });
      if (ho_ten !== undefined) ok(await sb.from("user_roles").upsert({ user_id, ho_ten: ho_ten || null, vai_tro: vaiTro || "xem" }));
    },
    xoaTaiKhoan(user_id) { return this.goiHamTaiKhoan({ hanh_dong: "xoa", user_id }); },
  };
}
