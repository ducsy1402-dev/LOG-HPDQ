-- 43. XẾP BẾN NHÁP + NHỚ GIÁ TRỊ FILE LẦN ĐỒNG BỘ TRƯỚC (anh Sỹ 19/12/2026). Chạy được nhiều lần; chạy SAU SQL 16, 27, 42 (dùng co_vai_tro, co_nhom).
-- (1) Bảng xep_ben_nhap: các PHƯƠNG ÁN xếp bến nháp (Linetime › Xếp bến nháp). Mỗi phương án = một danh sách thay đổi (bến, ETB, ETD, chuyển bến) theo từng chuyến, chưa ghi vào chuyến thật
--     cho tới khi bấm Áp dụng. thay_doi = { "<id chuyến>": { tau, goc: { ben_ma, ben_phu, etb, etd }, moi: { ben_ma, ben_phu, etb, etd }, shifts: [{ ben_ma, ben_phu, den }] } }.
--     Đọc: mọi tài khoản đã đăng nhập. Ghi: quản trị hoặc tài khoản có mục chỉnh sửa Linetime.
-- (2) Cột voyages.file_goc: giá trị các ô của file Excel ở lần đồng bộ trước, để lần sau chỉ lấy những ô file THẬT SỰ ĐỔI (bản sửa tay / bản nháp đã áp dụng trên web không bị file ghi đè
--     khi file không đổi ô đó). Chưa chạy file này thì đồng bộ vẫn chạy như cũ (file ghi đè mọi ô khác với web).
create table if not exists public.xep_ben_nhap (
  id          bigint generated always as identity primary key,
  ten         text not null default '',
  ghi_chu     text,
  thay_doi    jsonb not null default '{}'::jsonb,
  trang_thai  text not null default 'nhap' check (trang_thai in ('nhap', 'da_ap_dung')),
  nguoi_tao   uuid default auth.uid(),
  tao_luc     timestamptz not null default now(),
  sua_luc     timestamptz not null default now(),
  ap_dung_luc timestamptz
);
alter table public.xep_ben_nhap enable row level security;
drop policy if exists xep_ben_nhap_doc on public.xep_ben_nhap;
create policy xep_ben_nhap_doc on public.xep_ben_nhap for select using (auth.uid() is not null);
drop policy if exists xep_ben_nhap_ghi_nhom on public.xep_ben_nhap;
create policy xep_ben_nhap_ghi_nhom on public.xep_ben_nhap for all
  using (public.co_vai_tro(array['quan_tri']) or public.co_nhom(array['linetime']))
  with check (public.co_vai_tro(array['quan_tri']) or public.co_nhom(array['linetime']));

alter table public.voyages add column if not exists file_goc jsonb;   -- giá trị các ô của file lần đồng bộ trước (chỉ script đồng bộ ghi)
