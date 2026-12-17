-- 39. KẾ HOẠCH XUẤT / NHẬP KHO THEO QUÝ (anh Sỹ 17/12/2026). Chạy được nhiều lần; chạy SAU SQL 12.
-- Thêm cấp kế hoạch QUÝ cho bảng kho_ke_hoach: loai_ky nhận thêm 'quy' (ky = '2026-Q4'). Dòng cũ giữ nguyên.
-- Chưa chạy file này thì lập kế hoạch kho theo quý sẽ báo lỗi; các kỳ ngày / tuần / tháng / năm vẫn như cũ.
alter table public.kho_ke_hoach drop constraint if exists kho_ke_hoach_loai_ky_check;
alter table public.kho_ke_hoach add constraint kho_ke_hoach_loai_ky_check check (loai_ky in ('ngay', 'tuan', 'thang', 'quy', 'nam'));
