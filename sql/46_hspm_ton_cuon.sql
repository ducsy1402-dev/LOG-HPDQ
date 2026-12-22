-- 46 · SƠ ĐỒ CUỘN KHO HSPM: tồn SAP theo ID từng cuộn + vị trí (anh Sỹ 22/12/2026).
-- CHỈ THÊM một bảng và hai hàm mới; KHÔNG đụng, KHÔNG xóa, KHÔNG sửa dữ liệu hay bảng hiện có. Chạy được nhiều lần. Chạy SAU 44, 45, TRƯỚC khi đẩy code.
--
--   · Bảng hspm_ton_cuon: mỗi dòng = MỘT ẢNH CHỤP tồn của một ngày (ngay), cột cuon là mảng JSON gọn
--     [{ "i": ID cuộn, "v": vị trí (HA01X01), "t": tấn, "n": ngày nhập "yyyy-mm-dd", "h": tên hàng }]. Mỗi ngày nhập một dòng; các ngày cũ được giữ nguyên
--     (không xóa lịch sử). Nhập lại file cùng NGÀY thì thay ảnh chụp của chính ngày đó (nhập nhầm sửa được).
--   · ĐỌC: mọi tài khoản đã đăng nhập (Quyền xem chỉ ẩn / hiện trang trên web).
--   · GHI: quản trị hoặc tài khoản có mục chỉnh sửa "Kho hàng kiện" (kho_hang_kien). Chặn thật ở CSDL, qua hàm hspm_luu_ton.
create table if not exists public.hspm_ton_cuon (
  ngay     date primary key,
  cuon     jsonb not null default '[]'::jsonb,
  so_cuon  integer not null default 0,
  nguoi    uuid references auth.users(id) on delete set null,
  tao_luc  timestamptz not null default now()
);
alter table public.hspm_ton_cuon enable row level security;
drop policy if exists hspm_ton_cuon_doc on public.hspm_ton_cuon;
create policy hspm_ton_cuon_doc on public.hspm_ton_cuon for select using (auth.uid() is not null);
-- Không có chính sách ghi trực tiếp: ghi đi qua hàm security definer bên dưới

create or replace function public.hspm_luu_ton(p_ngay date, p_cuon jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not (public.co_vai_tro(array['quan_tri']) or public.co_nhom(array['kho_hang_kien'])) then
    raise exception 'Tài khoản không có quyền thực hiện thao tác này.' using errcode = '42501';
  end if;
  if p_ngay is null or jsonb_typeof(p_cuon) is distinct from 'array' then
    raise exception 'Dữ liệu tồn cuộn không hợp lệ.' using errcode = '22023';
  end if;
  insert into public.hspm_ton_cuon (ngay, cuon, so_cuon, nguoi, tao_luc)
    values (p_ngay, p_cuon, jsonb_array_length(p_cuon), auth.uid(), now())
  on conflict (ngay) do update set cuon = excluded.cuon, so_cuon = excluded.so_cuon, nguoi = excluded.nguoi, tao_luc = excluded.tao_luc;
  return jsonb_build_object('ngay', p_ngay, 'so_cuon', jsonb_array_length(p_cuon));
end $$;
revoke all on function public.hspm_luu_ton(date, jsonb) from public, anon;
grant execute on function public.hspm_luu_ton(date, jsonb) to authenticated;

insert into public.schema_migrations (version, ten) values ('46', 'hspm_ton_cuon') on conflict (version) do nothing;
