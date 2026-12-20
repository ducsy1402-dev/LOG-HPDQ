// Trạng thái đồng bộ 365. Một phần của adapter Supabase (Giai đoạn 1 kiến trúc Backend độc lập nhà cung cấp, 20/12/2026): NƠI DUY NHẤT được gọi Supabase.
// Hợp đồng (tên hàm) khai báo ở src/ports/hopDong.js; bản chụp chuỗi gọi ở __golden__ bảo đảm hành vi không đổi.

export function taoDongBo({ sb }) {
  return {
    // Trạng thái đồng bộ tự động từ 365 (SQL 42, script nền scripts/dong-bo-365): dòng của nguồn dữ liệu; null = chưa chạy SQL 42 hoặc chưa có
    async docDongBo365(nguon = "tau_cap_ben") { const r = await sb.from("dong_bo_365").select("*").eq("nguon", nguon).maybeSingle(); return r.error ? null : r.data; },
  };
}
