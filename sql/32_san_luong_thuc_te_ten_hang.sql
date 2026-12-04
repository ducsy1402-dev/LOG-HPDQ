-- 32. SẢN LƯỢNG THỰC TẾ LƯU THÊM TÊN HÀNG GỐC (anh Sỹ 05/12/2026). Chạy được nhiều lần; chạy SAU SQL 06 (và 11).
-- Dán nhanh sản lượng thực tế bằng cột Tên hàng: web đổi về NHÓM HÀNG (kế hoạch, mục tiêu gom theo nhóm) và nhớ thêm tên hàng gốc ở cột ten_hang của hai bảng
-- san_luong_cang và san_luong_van_tai. Mỗi ô (ngày × nhóm hàng) có thể gồm nhiều dòng theo tên hàng; số tổng của ô = cộng các dòng. ten_hang = '' là số ghi chung cả nhóm
-- (số nhập tay và số cũ). Khóa duy nhất mới thêm ten_hang, nên chạy xong phải TẢI LẠI trang web (Ctrl+F5) rồi mới lưu số thực tế tiếp.
-- Chưa chạy SQL này thì web vẫn dán nhanh được (đổi về nhóm, cộng lại) nhưng chưa lưu tên hàng gốc.

alter table public.san_luong_cang    add column if not exists ten_hang text not null default '';
alter table public.san_luong_van_tai add column if not exists ten_hang text not null default '';

-- Bỏ khóa duy nhất cũ (không có tên hàng), thay bằng khóa có tên hàng
alter table public.san_luong_cang drop constraint if exists san_luong_cang_ngay_ca_huong_loai_hang_key;
create unique index if not exists san_luong_cang_khoa on public.san_luong_cang (ngay, ca, huong, loai_hang, ten_hang);

drop index if exists public.san_luong_van_tai_khoa;
create unique index if not exists san_luong_van_tai_khoa_th on public.san_luong_van_tai (ngay, ca, huong, loai_xe, don_vi, loai_hang, ten_hang);
