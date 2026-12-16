-- 35. PHƯƠNG ÁN SỨC CHỨA kho / bãi (anh Sỹ 16/12/2026; gộp từ "Định mức phương án" của web CTH). Chạy được nhiều lần; chạy SAU SQL 08 và 27.
-- Danh mục › Kho bãi › tab "Phương án sức chứa" lưu ở bảng danh_muc_bang với bang = 'pa_suc_chua' (không tạo bảng mới).
-- Quản trị ghi được sẵn (chính sách danh_muc_bang_ghi của SQL 08). Người có quyền chỉnh sửa mục "Danh mục kho bãi" (dm_kho) ghi được nhờ file này:
-- chính sách danh_muc_bang_ghi_nhom của SQL 27 chỉ cho dm_kho ghi bang = 'bai_lon'; nay thêm 'pa_suc_chua'.
do $$
begin
  if to_regclass('public.danh_muc_bang') is not null then
    drop policy if exists danh_muc_bang_ghi_nhom on public.danh_muc_bang;
    create policy danh_muc_bang_ghi_nhom on public.danh_muc_bang for all
      using ((bang not in ('bai_lon', 'pa_suc_chua') and public.co_nhom(array['dm_thiet_bi'])) or (bang in ('bai_lon', 'pa_suc_chua') and public.co_nhom(array['dm_kho'])))
      with check ((bang not in ('bai_lon', 'pa_suc_chua') and public.co_nhom(array['dm_thiet_bi'])) or (bang in ('bai_lon', 'pa_suc_chua') and public.co_nhom(array['dm_kho'])));
  end if;
end $$;
