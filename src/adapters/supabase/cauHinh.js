// Cấu hình kết nối Supabase (CHỈ adapter Supabase dùng). Project dựng lại 12/11/2026 sau khi project cũ bị xóa nhầm.
// Khóa dưới đây là khóa CÔNG KHAI (publishable), an toàn vì mọi bảng bật RLS. TUYỆT ĐỐI không đưa service_role key / secret key vào đây.
// Đổi project / nhà cung cấp mà không sửa mã: đặt biến môi trường VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY khi build (Cloudflare Pages › Settings › Variables).
export const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || "https://vyrttgpqefaajoiaetyz.supabase.co";
export const SUPABASE_ANON_KEY = import.meta.env?.VITE_SUPABASE_ANON_KEY || "sb_publishable_I8M0ccD5lpoPhjT60441Jg_MFP4Z46i";
