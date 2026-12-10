-- 34. SỬA SQL 33: tài khoản QUẢN TRỊ ghi được bảng khai_thac_tau (anh Sỹ 10/12/2026). Chạy được nhiều lần; chạy SAU SQL 33.
-- Lỗi: "new row violates row-level security policy for table khai_thac_tau" khi dán / thêm ở tab Sản lượng thực tế › Khai thác theo tàu.
-- Nguyên nhân: chính sách ghi của SQL 33 chỉ cho người được tick mục "Sản lượng thực tế" (nhóm san_luong), quên quản trị (quản trị không có dòng nào ở user_nhom).
drop policy if exists khai_thac_tau_ghi_nhom on public.khai_thac_tau;
create policy khai_thac_tau_ghi_nhom on public.khai_thac_tau for all
  using (public.co_vai_tro(array['quan_tri']) or public.co_nhom(array['san_luong']))
  with check (public.co_vai_tro(array['quan_tri']) or public.co_nhom(array['san_luong']));
