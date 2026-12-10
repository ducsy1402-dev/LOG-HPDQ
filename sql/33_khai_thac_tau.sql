-- 33. KHỐI LƯỢNG KHAI THÁC THEO TÀU (anh Sỹ 09/12/2026). Chạy được nhiều lần; chạy SAU SQL 16, 27 (dùng co_quyen, co_nhom, ghi_audit).
-- Bảng nhập ở Kế hoạch tổng hợp › Sản lượng thực tế › tab "Khai thác theo tàu" (cạnh Cảng nhập / xuất, Vận tải): mỗi dòng một tàu của một tháng chốt khối lượng:
-- Tên tàu · Nội dung (nhập / xuất) · Nhóm hàng · Bến · Khối lượng khai thác (kg). Biểu đồ "Cơ cấu sản lượng theo đơn vị Cảng" lấy số ở đây
-- (cảng theo cột "Cảng trực thuộc" của bến, Danh mục › Cầu bến), không còn lấy khối lượng chuyến tàu trên Linetime.
-- Chưa chạy SQL này thì tab báo cần chạy SQL 33 và biểu đồ cơ cấu theo cảng báo chưa có bảng.
create table if not exists public.khai_thac_tau (
  id             bigint generated always as identity primary key,
  thang          text not null check (thang ~ '^[0-9]{4}-[0-9]{2}$'),   -- tháng chốt khối lượng, dạng yyyy-mm
  ten_tau        text not null,
  noi_dung       text not null check (noi_dung in ('nhap', 'xuat')),
  nhom_hang      text not null default '',
  ben_ma         text not null default '',                                -- mã bến trong Danh mục (B01…B11, TL…)
  khoi_luong_kg  numeric not null check (khoi_luong_kg >= 0),
  ghi_chu        text,
  nguoi          uuid default auth.uid(),
  updated_at     timestamptz not null default now()
);
create index if not exists khai_thac_tau_thang_idx on public.khai_thac_tau (thang);

alter table public.khai_thac_tau enable row level security;
drop policy if exists khai_thac_tau_doc on public.khai_thac_tau;
create policy khai_thac_tau_doc on public.khai_thac_tau for select
  using (public.co_quyen('cang', array['xem','nhap','quan_ly','quan_tri']) or public.co_nhom(array['san_luong']));
-- Ghi: quản trị, hoặc người có quyền chỉnh sửa mục "Sản lượng thực tế" (nhóm san_luong), như san_luong_cang (SQL 27)
drop policy if exists khai_thac_tau_ghi_nhom on public.khai_thac_tau;
create policy khai_thac_tau_ghi_nhom on public.khai_thac_tau for all
  using (public.co_vai_tro(array['quan_tri']) or public.co_nhom(array['san_luong'])) with check (public.co_vai_tro(array['quan_tri']) or public.co_nhom(array['san_luong']));

drop trigger if exists audit_khai_thac_tau on public.khai_thac_tau;
create trigger audit_khai_thac_tau after insert or update or delete on public.khai_thac_tau
  for each row execute function public.ghi_audit();
