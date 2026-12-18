-- 43. NHỚ GIÁ TRỊ FILE LẦN ĐỒNG BỘ TRƯỚC (anh Sỹ 19/12/2026). Chạy được nhiều lần; không cần file nào khác.
-- Cột voyages.file_goc: giá trị các ô của file Excel ở lần đồng bộ trước, để lần sau chỉ lấy những ô file THẬT SỰ ĐỔI (số anh sửa tay trên web không bị file ghi đè khi file không đổi ô đó).
-- Chưa chạy file này thì đồng bộ vẫn chạy như cũ (file ghi đè mọi ô khác web).
-- (Tính năng "Xếp bến nháp" đã bị gỡ bỏ theo yêu cầu. Nếu trước đây đã chạy bản cũ của file này, bảng xep_ben_nhap còn lại nhưng không dùng; xóa được bằng: drop table if exists public.xep_ben_nhap;)
alter table public.voyages add column if not exists file_goc jsonb;   -- giá trị các ô của file lần đồng bộ trước (chỉ script đồng bộ ghi)
