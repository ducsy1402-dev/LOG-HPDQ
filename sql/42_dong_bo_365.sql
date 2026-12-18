-- 41. TRẠNG THÁI ĐỒNG BỘ TỪ 365 (anh Sỹ 18/12/2026). Chạy được nhiều lần; chạy SAU SQL 16, 27 (dùng co_vai_tro, co_nhom).
-- Script nền (scripts/dong-bo-365, chạy bằng GitHub Actions) kéo file Excel timeline tàu cập từ 365, thêm tàu mới / cập nhật tàu đã có, rồi ghi MỘT dòng trạng thái ở đây
-- (lần kiểm tra cuối, file có đổi không, thêm / cập nhật bao nhiêu chuyến, dòng nào lỗi) để web hiện ở trang Linetime. Mỗi nguồn dữ liệu một dòng (nguon); hiện có 'tau_cap_ben'.
-- Đọc: mọi tài khoản đã đăng nhập. Ghi: quản trị hoặc tài khoản có mục chỉnh sửa Linetime (tài khoản đồng bộ chỉ cần mục này).
-- Chưa chạy file này thì script nền dừng báo thiếu bảng, web vẫn chạy bình thường (chỉ không hiện trạng thái).
create table if not exists public.dong_bo_365 (
  nguon         text primary key,
  trang_thai    text not null default 'chua_chay' check (trang_thai in ('chua_chay', 'ok', 'loi')),
  kiem_tra_luc  timestamptz,           -- lần kiểm tra gần nhất (kể cả khi file không đổi)
  chay_luc      timestamptz,           -- lần xử lý file gần nhất (có đọc và ghi)
  etag          text,                  -- dấu phiên bản file đã xử lý (file đổi thì dấu đổi)
  file_ten      text,
  file_sua_luc  timestamptz,
  file_sua_boi  text,
  them          int not null default 0,
  sua           int not null default 0,
  bo_qua        int not null default 0,   -- số dòng lỗi bị bỏ qua
  thong_bao     text,
  chi_tiet      jsonb,                 -- { ghi: [{ dong, tau, viec, ma }], loi: [{ dong, tenTau, loi: [] }] }
  nguoi         uuid default auth.uid(),
  updated_at    timestamptz not null default now()
);
alter table public.dong_bo_365 enable row level security;
drop policy if exists dong_bo_365_doc on public.dong_bo_365;
create policy dong_bo_365_doc on public.dong_bo_365 for select using (auth.uid() is not null);
drop policy if exists dong_bo_365_ghi_nhom on public.dong_bo_365;
create policy dong_bo_365_ghi_nhom on public.dong_bo_365 for all
  using (public.co_vai_tro(array['quan_tri']) or public.co_nhom(array['linetime']))
  with check (public.co_vai_tro(array['quan_tri']) or public.co_nhom(array['linetime']));
insert into public.dong_bo_365 (nguon) values ('tau_cap_ben') on conflict (nguon) do nothing;
