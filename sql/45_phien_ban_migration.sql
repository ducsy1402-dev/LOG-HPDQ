-- 45. BẢNG PHIÊN BẢN MIGRATION (Giai đoạn 0 của kiến trúc Backend độc lập nhà cung cấp, anh Sỹ duyệt 20/12/2026).
-- CHỈ THÊM một bảng nhỏ `schema_migrations` và ghi nhận các file SQL đã chạy; KHÔNG đụng, KHÔNG xóa, KHÔNG sửa dữ liệu hay bảng hiện có.
-- Chạy được nhiều lần. Chạy trong Supabase › SQL Editor, SAU 44. Web không phụ thuộc bảng này (chưa chạy cũng không sao).
-- Từ đây, mỗi file SQL mới được ghi một dòng vào bảng này (db/migrate.sh làm tự động trên CSDL mới).
create table if not exists public.schema_migrations (
  version    text primary key,                       -- số file: '01' … '44' …
  ten        text not null,                          -- tên file không có số và đuôi
  applied_at timestamptz not null default now(),
  ghi_chu    text
);
alter table public.schema_migrations enable row level security;
drop policy if exists schema_migrations_doc on public.schema_migrations;
create policy schema_migrations_doc on public.schema_migrations for select to authenticated using (true);
-- Không có chính sách ghi: chỉ quản trị CSDL (SQL Editor) mới ghi được.

-- Ghi nhận các file đã chạy trước khi có bảng này (theo xác nhận của anh Sỹ: đã chạy 01…44; 05 là tùy chọn nên không ghi; số 20, 21 không có file)
insert into public.schema_migrations (version, ten) values
  ('01', 'cau_truc'),
  ('02', 'nap_danh_muc'),
  ('03', 'bo_tri_ben'),
  ('04', 'cap_quyen'),
  ('06', 'san_luong_thuc_te'),
  ('07', 'phan_loai_ton'),
  ('08', 'danh_muc_tong_hop'),
  ('09', 'sua_met_ben_cth'),
  ('10', 'muc_tieu_quy_nam'),
  ('11', 'don_vi_nha_thau'),
  ('12', 'bai_nho_ke_hoach_ky'),
  ('13', 'ke_hoach_san_luong_ngay'),
  ('14', 'quan_so_theo_to'),
  ('15', 'viec_bai_gio'),
  ('16', 'nhom_quyen_tai_khoan'),
  ('17', 'chien_dich'),
  ('18', 'thong_tin_dau_cuoi_ca'),
  ('19', 'quan_so_to_theo_doi'),
  ('22', 'ke_hoach_xuat_ban'),
  ('23', 'ke_hoach_ngay'),
  ('24', 'doi_ten_dang_nhap_bgdcty'),
  ('25', 'nghiep_vu_ke_hoach_van_tai'),
  ('26', 'ton_dau_khong_cong_don'),
  ('27', 'phan_quyen_moi'),
  ('28', 'don_trung_phan_cong'),
  ('29', 'ton_dau_ngay_khai_moi_nhat'),
  ('30', 'hang_hoa_loai_hang_nhom'),
  ('31', 'hang_hoa_don_dep'),
  ('32', 'san_luong_thuc_te_ten_hang'),
  ('33', 'khai_thac_tau'),
  ('34', 'khai_thac_tau_quan_tri'),
  ('35', 'phuong_an_suc_chua'),
  ('36', 'xuat_duong_bo'),
  ('37', 'duong_bo_nhap_xuat'),
  ('38', 'ke_hoach_duong_bo_quy_nam'),
  ('39', 'ke_hoach_kho_quy'),
  ('40', 'cth_dieu_hanh'),
  ('41', 'cth_ngay_xuat'),
  ('42', 'dong_bo_365'),
  ('43', 'file_goc_dong_bo'),
  ('44', 'dieu_hanh_ttp')
on conflict (version) do nothing;
update public.schema_migrations set ghi_chu = 'baseline: đã chạy trước khi có bảng phiên bản' where ghi_chu is null;
insert into public.schema_migrations (version, ten) values ('45', 'phien_ban_migration') on conflict (version) do nothing;

select count(*) as so_phien_ban_da_ghi, max(version) as moi_nhat from public.schema_migrations;
