-- 44 · ĐIỀU HÀNH TTP: dữ liệu của web B (Kiểm tra tồn xuất / Logistics Control Center, thép dài) chuyển về CSDL CHUNG của web chính
-- (anh Sỹ 19/12/2026): dùng chung đăng nhập, phân quyền và CSDL; web B không còn Supabase / tài khoản riêng.
-- Chạy SAU SQL 16, 27 (cần co_vai_tro, co_nhom, user_nhom), TRƯỚC khi đẩy code. Chạy được nhiều lần.
--
--   · Bảng ttp_trang_thai: MỘT dòng (id = true) giữ toàn bộ dữ liệu của web B dạng JSON (tồn kho theo mã Material, lệnh xuất, Order hàng,
--     kế hoạch xuất và tồn theo ngày, sức chứa, vị trí…), có số phiên bản để hai người sửa cùng lúc không đè nhau (lỗi 40001),
--     đúng cách web B vốn lưu (hàm lsc_* của web B, ở đây đổi tên thành ttp_*; thuật toán của web B không đổi).
--   · ĐỌC: mọi tài khoản đã đăng nhập (giống các bảng khác của web chính; Quyền xem chỉ ẩn / hiện trang trên web).
--   · GHI: quản trị hoặc tài khoản có mục chỉnh sửa "ttp" (Phân quyền › Điều hành TTP). Chặn thật ở CSDL, qua các hàm bên dưới.

-- 1. Thêm mục chỉnh sửa 'ttp' vào ràng buộc của user_nhom
alter table public.user_nhom drop constraint if exists user_nhom_nhom_check;
alter table public.user_nhom add constraint user_nhom_nhom_check check (nhom in ('khai_bao', 'dieu_do', 'linetime', 'kh_dai_han', 'kh_cang', 'kh_van_tai', 'san_luong', 'kho_hang_kien', 'kho_hang_roi', 'dm_thiet_bi', 'dm_hang', 'dm_kho', 'dm_cau_ben', 'ttp'));

-- 2. Bảng dữ liệu
create table if not exists public.ttp_trang_thai (
  id         boolean primary key default true check (id),
  payload    jsonb not null default '{"stock":[],"orders":[],"demo":false,"stockTime":"","orderTime":""}'::jsonb,
  revision   bigint not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
insert into public.ttp_trang_thai (id) values (true) on conflict (id) do nothing;
alter table public.ttp_trang_thai enable row level security;
drop policy if exists ttp_trang_thai_doc on public.ttp_trang_thai;
create policy ttp_trang_thai_doc on public.ttp_trang_thai for select using (auth.uid() is not null);
-- Không có chính sách ghi trực tiếp: mọi thay đổi đi qua các hàm security definer bên dưới

-- 3. Quyền ghi
create or replace function public.ttp_duoc_sua() returns boolean
language sql stable security definer set search_path = public as $$
  select public.co_vai_tro(array['quan_tri']) or public.co_nhom(array['ttp']);
$$;

-- 4. Hàm dùng chung: kiểm tra quyền + số phiên bản, ghi payload mới, trả { revision, updated_at }
create or replace function public.ttp_ghi(p_moi jsonb, p_expected bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.ttp_trang_thai;
begin
  if auth.uid() is null or not public.ttp_duoc_sua() then
    raise exception 'Tài khoản không có quyền thực hiện thao tác này.' using errcode = '42501';
  end if;
  select * into r from public.ttp_trang_thai where id for update;
  if r.revision is distinct from p_expected then
    raise exception 'Dữ liệu đã được sửa trên thiết bị khác.' using errcode = '40001';
  end if;
  update public.ttp_trang_thai set payload = p_moi, revision = revision + 1, updated_at = now(), updated_by = auth.uid()
    where id returning * into r;
  return jsonb_build_object('revision', r.revision, 'updated_at', r.updated_at);
end $$;

-- 5. Các hàm web B gọi (cùng tham số như bản gốc lsc_*)
create or replace function public.ttp_save_state(p_payload jsonb, p_expected_revision bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if jsonb_typeof(p_payload) is distinct from 'object' or jsonb_typeof(p_payload->'stock') is distinct from 'array' or jsonb_typeof(p_payload->'orders') is distinct from 'array' then
    raise exception 'Dữ liệu chung chưa có cấu trúc hợp lệ.' using errcode = '22023';
  end if;
  return public.ttp_ghi(p_payload, p_expected_revision);
end $$;

create or replace function public.ttp_save_cargo_requests(p_requests jsonb, p_expected_revision bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cu jsonb;
begin
  if jsonb_typeof(p_requests) is distinct from 'array' then raise exception 'Danh sách Order không hợp lệ.' using errcode = '22023'; end if;
  select payload into cu from public.ttp_trang_thai where id;
  return public.ttp_ghi(jsonb_set(cu, '{cargoRequests}', p_requests, true), p_expected_revision);
end $$;

create or replace function public.ttp_save_export_plan(p_month text, p_plan jsonb, p_expected_revision bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cu jsonb;
begin
  if p_month !~ '^\d{4}-(0[1-9]|1[0-2])$' or jsonb_typeof(p_plan) is distinct from 'object' then raise exception 'Kế hoạch xuất không hợp lệ.' using errcode = '22023'; end if;
  select payload into cu from public.ttp_trang_thai where id;
  return public.ttp_ghi(jsonb_set(cu, '{exportPlans}', coalesce(cu->'exportPlans', '{}'::jsonb) || jsonb_build_object(p_month, p_plan), true), p_expected_revision);
end $$;

create or replace function public.ttp_save_inventory_capacity(p_capacity jsonb, p_expected_revision bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cu jsonb;
begin
  if jsonb_typeof(p_capacity) is null or jsonb_typeof(p_capacity) not in ('object', 'array') then raise exception 'Invalid capacity settings' using errcode = '22023'; end if;
  select payload into cu from public.ttp_trang_thai where id;
  return public.ttp_ghi(jsonb_set(cu, '{inventoryCapacity}', p_capacity, true), p_expected_revision);
end $$;

-- Nhập file (tồn kho, lệnh xuất, xuất kho thực tế): chỉ thay các khóa web B gửi lên, giữ nguyên phần còn lại
create or replace function public.ttp_save_import_patch(p_patch jsonb, p_expected_revision bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare cu jsonb;
begin
  if jsonb_typeof(p_patch) is distinct from 'object' then raise exception 'Dữ liệu nhập không hợp lệ.' using errcode = '22023'; end if;
  select payload into cu from public.ttp_trang_thai where id;
  return public.ttp_ghi(cu || p_patch, p_expected_revision);
end $$;

-- 6. Cấp quyền gọi hàm cho người đã đăng nhập (kiểm tra quyền thật nằm trong hàm)
revoke all on function public.ttp_ghi(jsonb, bigint) from public, anon, authenticated;
revoke all on function public.ttp_duoc_sua() from public, anon;
grant execute on function public.ttp_duoc_sua() to authenticated;
grant execute on function public.ttp_save_state(jsonb, bigint) to authenticated;
grant execute on function public.ttp_save_cargo_requests(jsonb, bigint) to authenticated;
grant execute on function public.ttp_save_export_plan(text, jsonb, bigint) to authenticated;
grant execute on function public.ttp_save_inventory_capacity(jsonb, bigint) to authenticated;
grant execute on function public.ttp_save_import_patch(jsonb, bigint) to authenticated;
