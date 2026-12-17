-- 37. ĐƯỜNG BỘ NHẬP / XUẤT (anh Sỹ 17/12/2026). Chạy được nhiều lần; chạy SAU SQL 36 (và 16, 27: dùng co_quyen, co_nhom, co_vai_tro).
-- Hai bảng của SQL 36 (xuat_duong_bo = sản lượng THEO NGÀY, ke_hoach_duong_bo = kế hoạch THEO THÁNG) chỉ có hàng XUẤT. Nay có cả đường bộ NHẬP:
--   • thêm cột huong ('nhap' | 'xuat'); dòng cũ mặc định 'xuat' (số đã nhập vẫn đúng);
--   • khóa duy nhất mới gồm huong: (ngày, nhóm hàng, hướng) và (tháng, nhóm hàng, hướng);
--   • kế hoạch đường bộ nay đặt ở Kế hoạch tổng hợp › Kế hoạch dài hạn › Kế hoạch nhập hàng / Kế hoạch xuất hàng, nên người có quyền "Kế hoạch dài hạn" (nhóm kh_dai_han)
--     cũng được ghi bảng ke_hoach_duong_bo (trước chỉ quản trị và nhóm san_luong). Sản lượng theo ngày vẫn ghi bởi quản trị và nhóm san_luong.
-- Chưa chạy file này thì phần đường bộ báo cần chạy SQL 37, phần còn lại của web không ảnh hưởng.
alter table public.xuat_duong_bo     add column if not exists huong text not null default 'xuat';
alter table public.ke_hoach_duong_bo add column if not exists huong text not null default 'xuat';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'xuat_duong_bo_huong_check') then
    alter table public.xuat_duong_bo add constraint xuat_duong_bo_huong_check check (huong in ('nhap', 'xuat'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ke_hoach_duong_bo_huong_check') then
    alter table public.ke_hoach_duong_bo add constraint ke_hoach_duong_bo_huong_check check (huong in ('nhap', 'xuat'));
  end if;
end $$;

-- Khóa duy nhất cũ (ngày, nhóm hàng) / (tháng, nhóm hàng) không còn đúng khi có hai hướng
alter table public.xuat_duong_bo     drop constraint if exists xuat_duong_bo_ngay_nhom_hang_key;
alter table public.ke_hoach_duong_bo drop constraint if exists ke_hoach_duong_bo_thang_nhom_hang_key;
create unique index if not exists xuat_duong_bo_ngay_nhom_huong_uq     on public.xuat_duong_bo (ngay, nhom_hang, huong);
create unique index if not exists ke_hoach_duong_bo_thang_nhom_huong_uq on public.ke_hoach_duong_bo (thang, nhom_hang, huong);

-- Quyền: đọc như cũ (thêm nhóm ghi của bảng), ghi = quản trị hoặc nhóm ghi của bảng
do $$
declare
  t text; nhom text[]; ds text;
begin
  foreach t in array array['xuat_duong_bo', 'ke_hoach_duong_bo'] loop
    nhom := case when t = 'ke_hoach_duong_bo' then array['san_luong', 'kh_dai_han'] else array['san_luong'] end;
    select string_agg(quote_literal(x), ',') into ds from unnest(nhom) x;
    execute format('drop policy if exists %I on public.%I', t || '_doc', t);
    execute format('create policy %I on public.%I for select using (public.co_quyen(%L, array[%L,%L,%L,%L]) or public.co_nhom(array[%s]))', t || '_doc', t, 'cang', 'xem', 'nhap', 'quan_ly', 'quan_tri', ds);
    execute format('drop policy if exists %I on public.%I', t || '_ghi_nhom', t);
    execute format('create policy %I on public.%I for all using (public.co_vai_tro(array[%L]) or public.co_nhom(array[%s])) with check (public.co_vai_tro(array[%L]) or public.co_nhom(array[%s]))', t || '_ghi_nhom', t, 'quan_tri', ds, 'quan_tri', ds);
  end loop;
end $$;
