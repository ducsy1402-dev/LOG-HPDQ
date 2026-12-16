-- 36. XUẤT ĐƯỜNG BỘ (anh Sỹ 16/12/2026; gộp từ web HRC của đồng nghiệp: "xuất đường bộ" cộng vào tổng xuất bán HRC). Chạy được nhiều lần; chạy SAU SQL 16, 27 (dùng co_quyen, co_nhom, co_vai_tro, ghi_audit).
-- Hai bảng nhỏ, nhập ở Kế hoạch tổng hợp › Sản lượng thực tế › tab "Xuất đường bộ":
--   xuat_duong_bo      sản lượng xuất bằng đường bộ theo NGÀY và nhóm hàng (mặc định HRC), tấn; mỗi (ngày, nhóm hàng) một dòng.
--   ke_hoach_duong_bo  kế hoạch xuất đường bộ theo THÁNG và nhóm hàng, tấn; mỗi (tháng, nhóm hàng) một dòng.
-- Chưa chạy file này thì tab báo cần chạy SQL 36, phần còn lại của web không ảnh hưởng.
create table if not exists public.xuat_duong_bo (
  id         bigint generated always as identity primary key,
  ngay       date not null,
  nhom_hang  text not null default 'HRC',
  tan        numeric not null check (tan >= 0),
  ghi_chu    text,
  nguoi      uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  unique (ngay, nhom_hang)
);
create index if not exists xuat_duong_bo_ngay_idx on public.xuat_duong_bo (ngay);
create table if not exists public.ke_hoach_duong_bo (
  id         bigint generated always as identity primary key,
  thang      text not null check (thang ~ '^[0-9]{4}-[0-9]{2}$'),
  nhom_hang  text not null default 'HRC',
  tan        numeric not null check (tan >= 0),
  nguoi      uuid default auth.uid(),
  updated_at timestamptz not null default now(),
  unique (thang, nhom_hang)
);

do $$
declare t text;
begin
  foreach t in array array['xuat_duong_bo', 'ke_hoach_duong_bo'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_doc', t);
    execute format('create policy %I on public.%I for select using (public.co_quyen(%L, array[%L,%L,%L,%L]) or public.co_nhom(array[%L]))', t || '_doc', t, 'cang', 'xem', 'nhap', 'quan_ly', 'quan_tri', 'san_luong');
    -- Ghi: quản trị, hoặc người có quyền chỉnh sửa mục "Sản lượng thực tế" (nhóm san_luong)
    execute format('drop policy if exists %I on public.%I', t || '_ghi_nhom', t);
    execute format('create policy %I on public.%I for all using (public.co_vai_tro(array[%L]) or public.co_nhom(array[%L])) with check (public.co_vai_tro(array[%L]) or public.co_nhom(array[%L]))', t || '_ghi_nhom', t, 'quan_tri', 'san_luong', 'quan_tri', 'san_luong');
    execute format('drop trigger if exists %I on public.%I', 'audit_' || t, t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.ghi_audit()', 'audit_' || t, t);
  end loop;
end $$;
