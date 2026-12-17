-- 38. KẾ HOẠCH ĐƯỜNG BỘ THEO QUÝ / NĂM (anh Sỹ 17/12/2026). Chạy được nhiều lần; chạy SAU SQL 36 và 37.
-- Cột `thang` của ke_hoach_duong_bo trước chỉ nhận tháng ('2026-11'). Nay nhận thêm quý ('2026-Q4') và năm ('2026') để lập kế hoạch đường bộ cho quý / năm
-- (Kế hoạch nhập hàng / xuất hàng › cột Đường bộ; web chia trung bình xuống bảng quý, tháng giống cột Mục tiêu).
-- Dòng cũ (tháng) giữ nguyên. Chưa chạy file này thì lập kế hoạch đường bộ theo tháng vẫn được, lưu theo quý / năm sẽ báo lỗi.
do $$
declare c text;
begin
  -- bỏ ràng buộc định dạng cũ của cột thang (tên tự đặt nên tìm theo nội dung)
  for c in select conname from pg_constraint
           where conrelid = 'public.ke_hoach_duong_bo'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%thang%' loop
    execute format('alter table public.ke_hoach_duong_bo drop constraint %I', c);
  end loop;
  alter table public.ke_hoach_duong_bo add constraint ke_hoach_duong_bo_ky_check check (thang ~ '^[0-9]{4}(-[0-9]{2}|-Q[1-4])?$');
end $$;
