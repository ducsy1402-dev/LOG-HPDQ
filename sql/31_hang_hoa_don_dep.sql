-- 31. DỌN DANH MỤC HÀNG HÓA SAU BẢNG CHỐT (anh Sỹ 04/12/2026). CHẠY SAU SQL 30. Chạy được nhiều lần.
--   1) Các nhóm hàng Thép thành phẩm, Phôi tấm, Phôi vuông, Hàng bao chuyển sang danh mục HÀNG KIỆN (loai_hh = 'thanh_pham').
--   2) Tên hàng cũ (không có trong bảng chốt, Loại hàng còn trống): tên nào ĐANG DÙNG ở chuyến tàu (ten_hang, hang_ds) hoặc sổ kho / kế hoạch kho / hàng đang chứa của bãi / phân loại tồn / kế hoạch sản xuất
--      thì GIỮ và gán Loại hàng (bảng gán bên dưới theo tên + nhóm cũ, Nhóm hàng đổi theo nhóm của loại đó trong bảng chốt); tên còn lại XÓA. Các dòng bị xóa được chép sang bảng hang_hoa_sao_luu_31 trước khi xóa.
--   3) Loại "Xỉ tổng hợp" và loại "Quặng hồi tái sử dụng" chỉ thuộc nhóm "Khác" (trước đó mỗi loại nằm ở hai nhóm).
-- Các bảng trung gian _tam_hh_* là bảng thường (SQL Editor chạy mỗi lệnh trên một kết nối khác nên bảng tạm bị mất); đã khóa quyền truy cập, dọn bằng lệnh ở cuối file.
-- Kết quả cuối (một bảng): các tên được GIỮ kèm Loại hàng / Nhóm hàng đã gán, và các tên đang dùng nhưng CHƯA có trong danh mục (không tự thêm; anh thêm ở Danh mục › Hàng hóa nếu cần).

do $$
declare ok boolean;
begin
  select exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'hang_hoa' and column_name = 'loai') into ok;
  if ok then
    execute 'select exists (select 1 from public.hang_hoa where loai is not null)' into ok;
  end if;
  if not ok then
    raise exception 'Chưa chạy SQL 30: hãy chạy sql/30_hang_hoa_loai_hang_nhom.sql trước, rồi mới chạy file này.';
  end if;
end $$;

-- (3) hai loại chỉ thuộc nhóm Khác
update public.hang_hoa set nhom = 'Khác', updated_at = now() where loai in ('Xỉ tổng hợp', 'Quặng hồi tái sử dụng') and nhom is distinct from 'Khác';

-- tên cũ hiện chưa có Loại hàng (ứng viên giữ / xóa)
drop table if exists public._tam_hh_cu;
create table public._tam_hh_cu as select lower(btrim(loai_hang)) as ten from public.hang_hoa where loai is null;
alter table public._tam_hh_cu enable row level security;

-- tên hàng ĐANG DÙNG
drop table if exists public._tam_hh_dung;
create table public._tam_hh_dung (ten text);
alter table public._tam_hh_dung enable row level security;
do $$
declare t record;
begin
  for t in select * from (values ('kho_giao_dich', 'hang'), ('kho_bai', 'hang'), ('kho_lo', 'hang'), ('kho_ke_hoach', 'hang'), ('kho_ton_phan_loai', 'hang'),
                                 ('kh_tong_hop', 'hang'), ('kh_phan_xe', 'hang'), ('kh_phan_kho', 'hang'), ('voyages', 'ten_hang')) as v(b, c) loop
    if to_regclass('public.' || t.b) is not null
       and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = t.b and column_name = t.c) then
      execute format('insert into _tam_hh_dung select distinct lower(btrim(%I)) from public.%I where %I is not null', t.c, t.b, t.c);
    end if;
  end loop;
  if to_regclass('public.voyages') is not null then
    insert into _tam_hh_dung select distinct lower(btrim(e->>'ten_hang')) from public.voyages v, jsonb_array_elements(coalesce(v.hang_ds, '[]'::jsonb)) e where e->>'ten_hang' is not null;
  end if;
end $$;

-- bảng gán Loại hàng / Nhóm hàng cho tên cũ
drop table if exists public._tam_hh_gan;
create table public._tam_hh_gan (ten text, loai text, nhom text);
alter table public._tam_hh_gan enable row level security;
insert into _tam_hh_gan (ten, loai, nhom) values
  ('Phế', 'Phế liệu', 'Phế liệu'),
  ('Quặng tinh Sino iron (Ma)', 'Quặng tinh', 'Quặng'),
  ('Quặng He Kumba fines', 'Quặng cám', 'Quặng'),
  ('Quặng Limonit Atlas 58%Fe', 'Quặng cám', 'Quặng'),
  ('Quặng Li Sesa Goa', 'Quặng cám', 'Quặng'),
  ('Quặng Limonit BS Global', 'Quặng cám', 'Quặng'),
  ('Quặng cám Limonit Tắc Ái', 'Quặng cám', 'Quặng'),
  ('Quặng He Mount Gibson', 'Quặng cám', 'Quặng'),
  ('Quặng Li FB - FMG', 'Quặng cám', 'Quặng'),
  ('Quặng Li Simec low-grade', 'Quặng cám', 'Quặng'),
  ('Quặng He Yara', 'Quặng cám', 'Quặng'),
  ('Quặng vê viên dưới cỡ', 'Quặng vê viên', 'Quặng vê viên'),
  ('Quặng He Spain low-grade', 'Quặng cám', 'Quặng'),
  ('Quặng He Brazil Low-grade', 'Quặng cám', 'Quặng'),
  ('Quặng Li SS-FMG', 'Quặng cám', 'Quặng'),
  ('Quặng He BRBF Vale', 'Quặng cám', 'Quặng'),
  ('Quặng He SSCJ-Vale', 'Quặng cám', 'Quặng'),
  ('Quặng He SFHT-VALE', 'Quặng cám', 'Quặng'),
  ('Quặng Li Carina', 'Quặng cám', 'Quặng'),
  ('Quặng cám Roy Hill-Úc', 'Quặng cám', 'Quặng'),
  ('Quặng cám Tiến Bộ', 'Quặng cám', 'Quặng'),
  ('Quặng cám He Fenix-Úc', 'Quặng cám', 'Quặng'),
  ('Quặng cám BHP-Úc', 'Quặng cám', 'Quặng'),
  ('Quặng cám Newman High Grade-Úc', 'Quặng cám', 'Quặng'),
  ('Quặng cám sau nghiền đập sấy', 'Quặng cám sau chế biến nghiền đập sấy', 'Quặng'),
  ('Quặng cám Bắc Úc', 'Quặng cám', 'Quặng'),
  ('Quặng cám Lào', 'Quặng cám', 'Quặng'),
  ('Quặng cám Campuchia', 'Quặng cám', 'Quặng'),
  ('Quặng cám PILBARA - Úc', 'Quặng cám', 'Quặng'),
  ('Quặng cám Jingbao - Úc', 'Quặng cám', 'Quặng'),
  ('Quặng cám Khumani-Assmang', 'Quặng cám', 'Quặng'),
  ('Quặng cám Jimblebar-Úc', 'Quặng cám', 'Quặng'),
  ('Quặng hồi máy bản lược', 'Quặng hồi tái sử dụng', 'Khác'),
  ('Quặng Manhetic Sin Quyền', 'Quặng tinh', 'Quặng'),
  ('Quặng Manhetic Nhật Anh', 'Quặng tinh', 'Quặng'),
  ('Quặng Manhetit nội địa (Si thấp)', 'Quặng cám', 'Quặng'),
  ('Quặng Manhetit nội địa (Si cao)', 'Quặng cám', 'Quặng'),
  ('Quặng sau nghiền tinh (QMA nội địa)', 'Quặng sau nghiền tinh', 'Quặng'),
  ('Quặng tinh Thổ Nhĩ Kỳ', 'Quặng tinh', 'Quặng'),
  ('Quặng tinh Karara-Úc', 'Quặng tinh', 'Quặng'),
  ('Quặng tinh (He) Samarco - Brazil', 'Quặng tinh', 'Quặng'),
  ('Quặng tinh (He) Tacora- Canada', 'Quặng tinh', 'Quặng'),
  ('Quặng tinh (He) Minas Rio - Brazil', 'Quặng tinh', 'Quặng'),
  ('Quặng tinh Iron Bridge', 'Quặng tinh', 'Quặng'),
  ('Quặng tinh Bloom Lake - Champion', 'Quặng tinh', 'Quặng'),
  ('Quặng tinh simec (Ma)', 'Quặng tinh', 'Quặng'),
  ('Quặng tinh YuGok-Metinvest', 'Quặng tinh', 'Quặng'),
  ('Quặng tinh CGok-Metinvest', 'Quặng tinh', 'Quặng'),
  ('Quặng tinh (He) CON - Arcelormittal', 'Quặng tinh', 'Quặng'),
  ('Quặng trung hòa (Vê viên)', 'Quặng trung hòa', 'Quặng'),
  ('Quặng vê viên samarco (B2 0.5)', 'Quặng vê viên', 'Quặng vê viên'),
  ('Quặng hồi thiêu kết', 'Quặng hồi tái sử dụng', 'Khác'),
  ('Quặng cỡ Hemantit Lào', 'Quặng cỡ', 'Quặng'),
  ('Quặng vê viên Citic-Trung Quốc', 'Quặng vê viên', 'Quặng vê viên'),
  ('Quặng vê viên Hải Dương', 'Quặng vê viên', 'Quặng vê viên'),
  ('Quặng cỡ Roy Hill-Úc', 'Quặng cỡ', 'Quặng'),
  ('Quặng cỡ Glencore', 'Quặng cỡ', 'Quặng'),
  ('Quặng cỡ Fenix-Úc', 'Quặng cỡ', 'Quặng'),
  ('Quặng cỡ Newman-Úc', 'Quặng cỡ', 'Quặng'),
  ('Quặng cỡ sau nghiền đập sấy', 'Quặng cỡ sau chế biến nghiền đập sấy', 'Quặng'),
  ('Quặng cỡ Bắc Úc', 'Quặng cỡ', 'Quặng'),
  ('Quặng cỡ Campuchia', 'Quặng cỡ', 'Quặng'),
  ('Quặng cỡ Khumani-Assmang', 'Quặng cỡ', 'Quặng'),
  ('Quặng cỡ Kumba-Nam phi', 'Quặng cỡ', 'Quặng'),
  ('Quặng cỡ PILBARA - Úc', 'Quặng cỡ', 'Quặng'),
  ('Quặng cỡ LOHS- Barazil', 'Quặng cỡ', 'Quặng'),
  ('Quặng cỡ Mauk High Grade-Peru', 'Quặng cỡ', 'Quặng'),
  ('Quặng cỡ Titan', 'Quặng cỡ', 'Quặng'),
  ('Bauxite', 'Bauxite', 'Quặng'),
  ('Vảy cán mua ngoài', 'Vảy cán', 'Vảy cán'),
  ('Xỉ thép nghiền cỡ hạt (5x20)mm', 'Xỉ thép', 'Xỉ thép'),
  ('Xỉ thép cấp phối SS10', 'Xỉ thép', 'Xỉ thép'),
  ('Xỉ thép cấp phối SS14', 'Xỉ thép', 'Xỉ thép'),
  ('Xỉ thép cấp phối SS40', 'Xỉ thép', 'Xỉ thép'),
  ('Vỉa thép 10-40mm', 'Vỉa thép >10mm', 'Khác'),
  ('Vỉa thép 40-200mm', 'Vỉa thép >10mm', 'Khác'),
  ('Xỉ vệ sinh gầm lò thổi', 'Xỉ gầm lò', 'Khác'),
  ('Xỉ sau ủ NM Vôi - Xi măng', 'Xỉ sau ủ', 'Khác'),
  ('Xỉ thép sau ủ (tách lọc mê >200mm)', 'Xỉ sau ủ', 'Khác'),
  ('Xỉ thép sau ủ (chưa tách lọc mê)', 'Xỉ sau ủ', 'Khác'),
  ('Xỉ thép sau ủ (chưa tách lọc mê) NM.HRC2', 'Xỉ sau ủ', 'Khác'),
  ('Xỉ lật TTG đúc phôi vuông', 'Xỉ thép', 'Xỉ thép'),
  ('Xỉ lật TTG đúc phôi tấm', 'Xỉ thép', 'Xỉ thép'),
  ('Xỉ tổng hợp (Bụi từ xử lý khí thải nồi hơi nhiệt dư)', 'Xỉ tổng hợp', 'Khác'),
  ('Xỉ tổng hợp (xỉ mảng gang sàn ra gang lò cao + xỉ vụn máy đúc gang)', 'Xỉ tổng hợp', 'Khác'),
  ('Xỉ tổng hợp (xỉ mảng gang sàn ra gang lò cao + xỉ vụn máy đúc gang) LG2', 'Xỉ tổng hợp', 'Khác'),
  ('Xỉ tổng hợp (Tách lọc từ VLCL phế)', 'Xỉ tổng hợp', 'Khác'),
  ('Bột sắt Nhật Anh Fe 66% min', 'Khác', 'Khác'),
  ('Bột V 0-4mm', 'Bột đá vôi', 'Đá'),
  ('Bột đá V 0-3mm', 'Bột đá vôi', 'Đá'),
  ('Đá V 0-5mm', 'Bột đá vôi', 'Đá'),
  ('Đá vôi (10-20)mm', 'Đá vôi', 'Đá'),
  ('Đá vôi <10mm', 'Đá vôi', 'Đá'),
  ('Đá vôi <20mm', 'Đá vôi', 'Đá'),
  ('Đá vôi <40mm', 'Đá vôi', 'Đá'),
  ('Đá vôi >40mm', 'Đá vôi', 'Đá'),
  ('Đá vôi 20-40mm', 'Đá vôi', 'Đá'),
  ('Đá 20-45mm', 'Đá vôi', 'Đá'),
  ('Đá D 0-10mm', 'Đá dolomite', 'Đá'),
  ('Đá D 0-40mm', 'Đá dolomite', 'Đá'),
  ('Đá 40-90mm', 'Đá vôi', 'Đá'),
  ('Vôi nung lò quay', 'Vôi nung cục', 'Khác'),
  ('Vôi nung LVĐ', 'Vôi nung cục', 'Khác'),
  ('Bột đá D 0-4mm', 'Bột đá dolomite', 'Đá'),
  ('Bột đá D 0-3mm', 'Bột đá dolomite', 'Đá'),
  ('Dolomit nung thành phẩm', 'Dolomite nung cục', 'Khác'),
  ('Bột dolomit nung 0-3mm', 'Dolomit nung bột', 'Khác'),
  ('Đá Dolomit <10mm', 'Đá dolomite', 'Đá'),
  ('Đá Dolomit <40mm', 'Đá dolomite', 'Đá'),
  ('Đá Dolomit 20-40mm', 'Đá dolomite', 'Đá'),
  ('Dolomit 40-90mm', 'Đá dolomite', 'Đá'),
  ('Đá 45-100mm', 'Đá dolomite', 'Đá'),
  ('Dolomit 50-100mm', 'Đá dolomite', 'Đá'),
  ('Đá loại lò dolomite đứng', 'Đá loại dolomite', 'Đá'),
  ('Đá loại dolomite <20mm', 'Đá loại dolomite', 'Đá'),
  ('Đá liệu hồi của tuyến băng tải nhập đá', 'Đá loại vôi', 'Đá'),
  ('Xỉ hạt lò cao', 'Xỉ hạt lò cao', 'Xỉ hạt lò cao'),
  ('Xỉ hạt lò cao nghiền mịn-S95', 'Xỉ hạt lò cao', 'Xỉ hạt lò cao'),
  ('Huỳnh thạch cỡ hạt 0-10mm', 'Huỳnh thạch', 'Huỳnh thạch'),
  ('Huỳnh thạch cỡ hạt 0-2mm', 'Huỳnh thạch', 'Huỳnh thạch'),
  ('Huỳnh thạch nhân tạo cỡ hạt 0-2mm', 'Huỳnh thạch', 'Huỳnh thạch'),
  ('Huỳnh thạch 10-50mm', 'Huỳnh thạch', 'Huỳnh thạch'),
  ('Huỳnh thạch 10-90mm', 'Huỳnh thạch', 'Huỳnh thạch'),
  ('Than HCC Mabu', 'Than nguyên liệu', 'Than'),
  ('Than PCI SWW', 'Than nguyên liệu', 'Than'),
  ('Than HCC Byerwen', 'Than nguyên liệu', 'Than'),
  ('Than HCC Saraji', 'Than nguyên liệu', 'Than'),
  ('Than HCC Illawara', 'Than nguyên liệu', 'Than'),
  ('Than HCC BBP', 'Than nguyên liệu', 'Than'),
  ('Than HCC Leer', 'Than nguyên liệu', 'Than'),
  ('Than Semi Hard RA', 'Than nguyên liệu', 'Than'),
  ('Than PCI Yarranbee', 'Than nguyên liệu', 'Than'),
  ('Than PCI BA', 'Than nguyên liệu', 'Than'),
  ('Than UHG AS', 'Than nguyên liệu', 'Than'),
  ('Than PCI Middle Mount', 'Than nguyên liệu', 'Than'),
  ('Than PCI Lake Vermont', 'Than nguyên liệu', 'Than'),
  ('Than PCI Jelinbah', 'Than nguyên liệu', 'Than'),
  ('Than PCI AO', 'Than nguyên liệu', 'Than'),
  ('Than PCI KO', 'Than nguyên liệu', 'Than'),
  ('Than PCI SS Nga', 'Than nguyên liệu', 'Than'),
  ('Than PCI Low Vol Nga', 'Than nguyên liệu', 'Than'),
  ('Than PCI SI', 'Than nguyên liệu', 'Than'),
  ('Than PCI LV KY', 'Than nguyên liệu', 'Than'),
  ('Than PCI T18', 'Than nguyên liệu', 'Than'),
  ('Than Anthracite No.1', 'Than nguyên liệu', 'Than'),
  ('Than HCC Appin', 'Than nguyên liệu', 'Than'),
  ('Than Semi Hard UV', 'Than nguyên liệu', 'Than'),
  ('Than Semi Hard Viper', 'Than nguyên liệu', 'Than'),
  ('Than HCC Peck Down North', 'Than nguyên liệu', 'Than'),
  ('Than HCC Sonoma', 'Than nguyên liệu', 'Than'),
  ('Than HCC Riverside', 'Than nguyên liệu', 'Than'),
  ('Than HCC Caval Ridge', 'Than nguyên liệu', 'Than'),
  ('Than HCC Peak Down', 'Than nguyên liệu', 'Than'),
  ('Than HCC Wongawilli', 'Than nguyên liệu', 'Than'),
  ('Than HCC Lake Vermont', 'Than nguyên liệu', 'Than'),
  ('Than HCC Goonyella C', 'Than nguyên liệu', 'Than'),
  ('Than SHCC Nantoy', 'Than nguyên liệu', 'Than'),
  ('Than SHCC SAB', 'Than nguyên liệu', 'Than'),
  ('Than Semi Hard Gregory', 'Than nguyên liệu', 'Than'),
  ('Than Semi Hard Metropolitan', 'Than nguyên liệu', 'Than'),
  ('Than Semi Hard Bailey', 'Than nguyên liệu', 'Than'),
  ('Than Hard Premium Blue Creek No.7', 'Than nguyên liệu', 'Than'),
  ('Than Hard EL', 'Than nguyên liệu', 'Than'),
  ('Than Hard Blue Creek No.4', 'Than nguyên liệu', 'Than'),
  ('Than Hard Premium Oak Grove', 'Than nguyên liệu', 'Than'),
  ('Than Hard Itmann', 'Than nguyên liệu', 'Than'),
  ('Than cám 2A', 'Than nguyên liệu', 'Than'),
  ('Than cám 3A', 'Than nguyên liệu', 'Than'),
  ('Than cám nghiền', 'Than nguyên liệu', 'Than'),
  ('Than HCC Oaky North', 'Than nguyên liệu', 'Than'),
  ('Cốc (0-80)mm chưa qua sàng', 'Than cốc 10-80', 'Than cốc 10-80'),
  ('Cốc (10-80)mm', 'Than cốc 10-80', 'Than cốc 10-80'),
  ('Than cốc vụn 8-25mm', 'Than cốc vụn', 'Than cốc vụn'),
  ('Than cốc vụn 10-25mm', 'Than cốc vụn', 'Than cốc vụn'),
  ('Than cốc vụn 25-80mm', 'Than cốc vụn', 'Than cốc vụn'),
  ('Than cốc vụn 50-80mm', 'Than cốc vụn', 'Than cốc vụn'),
  ('Than cốc 0-25mm', 'Than cốc vụn', 'Than cốc vụn'),
  ('Cát thạch anh, kích thước hạt 2-4mm', 'Khác', 'Khác'),
  ('Bội vôi khử S HTXLKT đầu máy thiêu kết', 'Bụi vôi khử S HT Xử lý khí thải đầu máy thiêu kết', 'Khác'),
  ('Bụi túi vải-NMNL', 'Quặng hồi xuất bán', 'Quặng hồi'),
  ('Bụi túi vải NMLT', 'Quặng hồi xuất bán', 'Quặng hồi'),
  ('Bụi túi vải NMLG', 'Quặng hồi xuất bán', 'Quặng hồi'),
  ('Bụi tĩnh điện NMLT', 'Quặng hồi xuất bán', 'Quặng hồi'),
  ('Bụi tĩnh điện NMTKVV1', 'Quặng hồi xuất bán', 'Quặng hồi'),
  ('Bụi tĩnh điện NMTKVV2', 'Quặng hồi xuất bán', 'Quặng hồi'),
  ('Bụi tĩnh điện NMTKVV3', 'Quặng hồi xuất bán', 'Quặng hồi'),
  ('Bụi tĩnh điện NMTKVV4', 'Quặng hồi xuất bán', 'Quặng hồi'),
  ('Bụi trọng lực NMLT', 'Quặng hồi tái sử dụng', 'Khác'),
  ('Bụi silo ngầm NMLG', 'Quặng hồi tái sử dụng', 'Khác'),
  ('Bụi trọng lực NMLG (Quặng Hồi)', 'Quặng hồi tái sử dụng', 'Khác'),
  ('Bụi sàng ra gang', 'Quặng hồi tái sử dụng', 'Khác'),
  ('Bụi nồi hơi', 'Quặng hồi tái sử dụng', 'Khác'),
  ('Bụi lọc bụi nghiền đập sấy (NĐS)', 'Quặng hồi tái sử dụng', 'Khác'),
  ('Chất cải tiến bề mặt xỉ 1', 'Khác', 'Khác'),
  ('Vôi tro tại silo tro sau khi khử S', 'Vôi khử S trong khí khói', 'Khác'),
  ('Vảy gang thu hồi (từ S95)', 'Xỉ tổng hợp', 'Khác'),
  ('Trấu luyện kim qua nung', 'Khác', 'Khác'),
  ('Thạch cao nhân tạo', 'Thạch cao', 'Thạch cao nhân tạo'),
  ('Silico Mangan 6517cỡ hạt 10-60mm', 'Hàng bao', 'Hàng bao'),
  ('Nhôm thỏi D50x50', 'Hàng bao', 'Hàng bao'),
  ('Nhôm thỏi D13, Al ≥ 95%', 'Hàng bao', 'Hàng bao'),
  ('Chất tăng cacbon Carburant', 'Khác', 'Khác'),
  ('Chất tạo xỉ LDFS', 'Khác', 'Khác'),
  ('Chất bù nhiệt Si50C', 'Khác', 'Khác'),
  ('Cặn tháp khử S', 'Khác', 'Khác'),
  ('Thép cuộn HRC', 'HRC', 'HRC'),
  ('Hàng bao', 'Hàng bao', 'Hàng bao'),
  ('Slab', 'Phôi tấm', 'Phôi tấm');

-- gán cho các tên cũ ĐANG DÙNG
update public.hang_hoa h
   set loai = g.loai, nhom = g.nhom, updated_at = now()
  from _tam_hh_gan g
 where h.loai is null
   and lower(btrim(h.loai_hang)) = lower(btrim(g.ten))
   and lower(btrim(h.loai_hang)) in (select ten from _tam_hh_dung);

-- sao lưu rồi xóa các tên cũ KHÔNG dùng
create table if not exists public.hang_hoa_sao_luu_31 as select * from public.hang_hoa where false;
alter table public.hang_hoa_sao_luu_31 enable row level security; -- không có chính sách: chỉ quản trị (SQL Editor) xem được
insert into public.hang_hoa_sao_luu_31
select h.* from public.hang_hoa h
 where lower(btrim(h.loai_hang)) in (select ten from _tam_hh_cu)
   and h.loai is null
   and lower(btrim(h.loai_hang)) not in (select ten from _tam_hh_dung);
delete from public.hang_hoa h
 where lower(btrim(h.loai_hang)) in (select ten from _tam_hh_cu)
   and h.loai is null
   and lower(btrim(h.loai_hang)) not in (select ten from _tam_hh_dung);

-- (1) hàng kiện: thép thành phẩm, phôi tấm, phôi vuông, hàng bao
update public.hang_hoa set loai_hh = 'thanh_pham', updated_at = now()
 where nhom in ('Thép thành phẩm', 'Phôi tấm', 'Phôi vuông', 'Hàng bao') and coalesce(loai_hh, 'roi') <> 'thanh_pham';

-- kết quả
select 'Giữ lại (đang dùng), đã gán loại' as thong_tin, h.loai_hang as ten_hang, h.loai as loai_hang, h.nhom as nhom_hang, h.loai_hh
  from public.hang_hoa h
 where lower(btrim(h.loai_hang)) in (select ten from _tam_hh_cu)
union all
select 'Đang dùng nhưng CHƯA có trong danh mục', d.ten, null, null, null
  from _tam_hh_dung d
 where d.ten <> '' and not exists (select 1 from public.hang_hoa h where lower(btrim(h.loai_hang)) = d.ten)
 order by 1, 2;

-- Sau khi xem kết quả, có thể dọn các bảng trung gian (chạy riêng): drop table if exists public._tam_hh_cu, public._tam_hh_dung, public._tam_hh_gan;
