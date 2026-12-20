# Hợp đồng CSDL với nhà cung cấp PostgreSQL

Toàn bộ `sql/` chỉ cần **bốn thứ** từ nhà cung cấp. Supabase tự có sẵn; với PostgreSQL khác thì chạy `db/providers/postgres_thuan.sql` (đã được CI kiểm chứng: dựng cả 43 file SQL, thử quyền RLS, sao lưu → khôi phục đều đạt).

| Thứ cần có | Dùng để | Supabase | PostgreSQL thuần |
|---|---|---|---|
| Hàm `auth.uid()` trả `uuid` người đang đăng nhập (đọc từ JWT, ví dụ `request.jwt.claim.sub`) | RLS (`co_nhom`, `co_quyen`, `co_vai_tro`, các chính sách `user_id = auth.uid()`), cột `default auth.uid()` | có sẵn | `postgres_thuan.sql` |
| Bảng `auth.users` (cột dùng: `id`, `email`, `updated_at`) | khóa ngoại `user_roles.user_id`…, hàm `ds_nguoi_dung`, đổi tên đăng nhập | có sẵn (GoTrue) | `postgres_thuan.sql` (bảng rỗng; quản lý người dùng do dịch vụ đăng nhập mới) |
| Vai trò `anon`, `authenticated`, `service_role` | `grant … to authenticated`, chính sách `to authenticated` | có sẵn | `postgres_thuan.sql` |
| Quyền mặc định trên bảng mới cho các vai trò trên (việc chặn thật nằm ở RLS) | giống Supabase | có sẵn | `postgres_thuan.sql` |

**Quyết định (20/12/2026): KHÔNG viết lại 77 chỗ `auth.uid()` và 8 khóa ngoại `auth.users` trên CSDL thật.** Đổi nhà cung cấp chỉ cần cung cấp lại bốn thứ trên (một hàm, một bảng, ba vai trò) mà không đụng chính sách nào. Cách này không chạm dữ liệu đang chạy và đã được chứng minh bằng CI. Nếu sau này cần dịch vụ đăng nhập khác (Keycloak, Auth0…): chỉ cần `auth.uid()` đọc `sub` của JWT do dịch vụ đó cấp.

Không dùng được: tiện ích `pg_cron` (file `sql/05`, tùy chọn). Việc dọn nhu cầu cũ đã chạy trong web (`donNhuCauCu` ở Kế hoạch ngày) nên không cần.
