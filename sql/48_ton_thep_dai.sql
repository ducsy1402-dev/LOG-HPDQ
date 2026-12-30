-- 48 · TỒN SAP THÉP DÀI DÙNG CHUNG (anh Sỹ 30/12/2026): file tồn thép dài (của Điều hành TTP) được nhập MỘT NƠI, ở Sơ đồ cuộn, cùng chỗ với file tồn HRC.
-- CHỈ THÊM một bảng và một hàm mới; KHÔNG đụng, KHÔNG xóa, KHÔNG sửa dữ liệu hay bảng hiện có (kể cả ttp_trang_thai và hspm_ton_cuon). Chạy được nhiều lần. Chạy SAU 44, 45, 46, TRƯỚC khi đẩy code.
--
--   · Bảng ton_thep_dai: mỗi dòng = MỘT ẢNH CHỤP tồn thép dài của một ngày (ngay). Cột dong là mảng JSON NÉN (phần tử đầu { _cot, _tu }, các phần tử sau là mảng giá trị theo cột) nên 40–50 nghìn dòng
--     chỉ vài MB; cột tom_tat là tóm tắt tồn theo Gian/lô (nhỏ) để web chính dùng làm "Tồn đầu kỳ" mà không phải tải cả ảnh chụp. Các ngày cũ giữ nguyên;
--     nhập lại cùng NGÀY thì thay ảnh chụp của chính ngày đó (nhập nhầm sửa được), giống hspm_ton_cuon.
--   · ĐỌC: mọi tài khoản đã đăng nhập. GHI: quản trị hoặc tài khoản có mục chỉnh sửa "Kho hàng kiện" hoặc "Điều hành TTP". Chặn thật ở CSDL, qua hàm ton_thep_dai_luu.
create table if not exists public.ton_thep_dai (
  ngay     date primary key,
  dong     jsonb not null default '[]'::jsonb,
  so_dong  integer not null default 0,
  tom_tat  jsonb,
  ten_file text,
  nguoi    uuid references auth.users(id) on delete set null,
  tao_luc  timestamptz not null default now()
);
alter table public.ton_thep_dai enable row level security;
drop policy if exists ton_thep_dai_doc on public.ton_thep_dai;
create policy ton_thep_dai_doc on public.ton_thep_dai for select using (auth.uid() is not null);
-- Không có chính sách ghi trực tiếp: ghi đi qua hàm security definer bên dưới

create or replace function public.ton_thep_dai_luu(p_ngay date, p_dong jsonb, p_tom_tat jsonb, p_ten_file text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not (public.co_vai_tro(array['quan_tri']) or public.co_nhom(array['kho_hang_kien', 'ttp'])) then
    raise exception 'Tài khoản không có quyền thực hiện thao tác này.' using errcode = '42501';
  end if;
  if p_ngay is null or jsonb_typeof(p_dong) is distinct from 'array' then
    raise exception 'Dữ liệu tồn thép dài không hợp lệ.' using errcode = '22023';
  end if;
  insert into public.ton_thep_dai (ngay, dong, so_dong, tom_tat, ten_file, nguoi, tao_luc)
    values (p_ngay, p_dong, greatest(jsonb_array_length(p_dong) - 1, 0), p_tom_tat, nullif(p_ten_file, ''), auth.uid(), now())
  on conflict (ngay) do update set dong = excluded.dong, so_dong = excluded.so_dong, tom_tat = excluded.tom_tat, ten_file = excluded.ten_file, nguoi = excluded.nguoi, tao_luc = excluded.tao_luc;
  return jsonb_build_object('ngay', p_ngay, 'so_dong', greatest(jsonb_array_length(p_dong) - 1, 0));
end $$;
revoke all on function public.ton_thep_dai_luu(date, jsonb, jsonb, text) from public, anon;
grant execute on function public.ton_thep_dai_luu(date, jsonb, jsonb, text) to authenticated;

insert into public.schema_migrations (version, ten) values ('48', 'ton_thep_dai') on conflict (version) do nothing;
