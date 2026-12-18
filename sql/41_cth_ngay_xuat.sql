-- SQL 41: thêm cột "Ngày xuất" cho lịch nhập - xuất CTH (hộp Thêm / Sửa đợt điều độ). Chạy được nhiều lần; chạy SAU SQL 40.
alter table public.cth_lich add column if not exists ngay_xuat date;
