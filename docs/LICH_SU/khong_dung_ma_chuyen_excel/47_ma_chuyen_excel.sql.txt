-- 47 · MÃ CHUYẾN CỦA EXCEL (anh Sỹ 24/12/2026): cột voyages.ma_excel lưu mã chuyến do Power Automate gán một lần trong file Excel lineup trên 365.
-- Có mã thì đồng bộ 365 / Dán nhanh ghép chuyến THEO MÃ (đổi tên tàu, ETA, bến không sinh chuyến mới); không có mã thì ghép theo tên tàu như cũ.
-- CHỈ THÊM một cột và một chỉ mục; KHÔNG đụng, KHÔNG xóa, KHÔNG sửa dữ liệu hay bảng hiện có. Chạy được nhiều lần. Chạy SAU 45, 46; TRƯỚC khi đẩy code (chưa chạy thì web vẫn chạy như cũ, bỏ qua cột MÃ CHUYẾN).
-- Mã là duy nhất (không hai chuyến cùng mã); chuyến cũ chưa có mã để trống.
alter table public.voyages add column if not exists ma_excel text;
create unique index if not exists voyages_ma_excel_uniq on public.voyages (ma_excel) where ma_excel is not null and ma_excel <> '';

insert into public.schema_migrations (version, ten) values ('47', 'ma_chuyen_excel') on conflict (version) do nothing;
