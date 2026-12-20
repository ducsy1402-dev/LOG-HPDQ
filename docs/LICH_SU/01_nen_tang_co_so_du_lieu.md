# Lịch sử thay đổi theo mảng: Nền tảng, cơ sở dữ liệu, danh mục

> Tách nguyên văn từ `CLAUDE.md` ngày 20/12/2026 (không bỏ chữ nào), giữ thứ tự cũ. Ghi chú có ngày là bản chốt tại thời điểm đó; mục sau có thể thay mục trước (đọc từ dưới lên khi mâu thuẫn). Quy tắc đang hiệu lực: `docs/QUY_TAC.md`.

## Đây là gì
- Bản **tách riêng** từ web Quản trị Logistics gốc (kho `WEB-QLTB`, web https://quanlythietbi-98y.pages.dev), chạy trên **Supabase và Cloudflare Pages khác**: Supabase project `vyrttgpqefaajoiaetyz` (dựng lại 12/11/2026 sau khi project cũ `tggigcprrbpbbospqfto` bị xóa nhầm, mất hết dữ liệu nhập), kho GitHub `ducsy1402-dev/LOG-HPDQ`.
- React + Vite + Tailwind + shadcn/ui (JSX), ECharts. Mã nằm ở **gốc kho** (không có thư mục `app/` hay `logistics/`). Build: `npm run build` → thư mục `dist`.
- Hai bản không dùng chung dữ liệu hay mã. Sửa ở bản này không ảnh hưởng web gốc, và ngược lại.

## Có những phần nào
- **Tổng quan**: Linetime tàu cập bến (Quản lý Cảng), Khối lượng xếp dỡ, Quản lý kho bãi, Quản lý Thiết bị cơ giới, chuông cảnh báo.
- **Thiết bị cơ giới** (`src/thietbi/`, bố cục mới 15/11/2026, xem mục riêng bên dưới): **Khai báo** (Tình trạng & sự kiện, Nhân sự & quân số) · **Điều độ** · **Kế hoạch & báo cáo** (Kế hoạch ngày, Kế hoạch dài hạn, Chiến dịch vận chuyển).
- **Khai thác Cảng**: Linetime tàu cập bến (lịch cầu bến, theo mét, sơ đồ cầu bến, phiếu chuyến, kế hoạch ngày tới), Mục tiêu sản lượng.
- **Khai thác kho bãi** (một mục menu, 4 tab): Overview, Kho HRC, Kho Thanh/Cuộn, Kho Nguyên liệu.
- **Danh mục**, **Phân quyền**.

## ĐÃ BỎ so với web gốc (chủ ý)
- Trang Phương án làm hàng, Thưởng phạt tàu, Điều độ chung; thẻ Thưởng phạt và Tiến độ ở Tổng quan; bảng `cargo_plans` và `voyage_tien` (không có trong SQL).
- Không còn tiền thưởng phạt (đơn giá, tỷ lệ thưởng). **Giữ** phần giờ laytime / CQD trong phiếu chuyến (cam kết xếp dỡ, hạn laytime, chênh lệch giờ).
- Kế hoạch Dài hạn chỉ lấy thiết bị và mốc thời gian theo phiếu chuyến › Bãi & Thiết bị (không còn "phương án đã duyệt").
- `src/lib/phuongAn.js`, `bieuMauPA.js` vẫn còn trong mã vì các hàm tính xe / thiết bị / in kế hoạch cảng dùng chung; chỉ bỏ giao diện và dữ liệu phương án.
- Dữ liệu xe, nhân sự, nhà thầu mẫu, bảng phân bổ cố định của web gốc **không** được nạp: bắt đầu trống, chỉ có Danh mục (cầu bến, cẩu, hàng hóa, kho bãi) và thông số model xe.

## Dựng lại CSDL từ đầu (12/11/2026)
- Project Supabase cũ bị xóa nhầm, **không khôi phục được** (Supabase xóa luôn backup). Mất dữ liệu nhập: chuyến tàu, sản lượng, giao dịch kho, sự kiện thiết bị, quân số, tài khoản. Danh mục (xe, cẩu, hàng, kho, bến) nạp lại từ SQL 08.
- Project trống mới: chạy `sql/dung_lai/phan_1_cau_truc.sql` (= 01, 02, 03, 06, 07) rồi `phan_2_danh_muc.sql` (= 08, 09, 10, 11), tạo người dùng ở Authentication, chạy `04_cap_quyen.sql`. Hai file này là bản gộp của các file lẻ: sửa file lẻ thì gộp lại.
- `src/config.js` dùng khóa **publishable** (`sb_publishable_…`), công khai, an toàn nhờ RLS; không bao giờ đưa secret / service_role vào mã.
- **Sao lưu**: web có nút "Sao lưu dữ liệu Cảng (Excel)" ở menu tài khoản; nên bấm định kỳ và cất file ngoài máy. Khi không chắc thì **tạm dừng** project Supabase, đừng xóa.

## Cơ sở dữ liệu (thư mục `sql/`)
Chạy lần lượt trong Supabase › SQL Editor, trên project mới còn trống:
1. `01_cau_truc.sql` – toàn bộ bảng, hàm, quyền (RLS), cấu hình danh mục chung. **Chỉ chạy MỘT lần.**
2. `02_nap_danh_muc.sql` – nạp cầu bến, cẩu, hàng hóa, kho bãi (do `npm run danh-muc` sinh từ `Danh mục.xlsx`; không sửa tay).
3. `03_bo_tri_ben.sql` – tuyến bến, mét từng bến, thứ tự bến, băng tải của bến.
4. `04_cap_quyen.sql` – cấp quyền quản trị cho tài khoản đầu tiên (tạo người dùng ở Authentication trước).
5. `05_lich_chay_nen.sql` – tùy chọn, cần bật tiện ích pg_cron (dọn kế hoạch ngắn hạn cũ mỗi ngày).
6. `06_san_luong_thuc_te.sql` – bảng mục tiêu / sản lượng thực tế theo ca, ngày (hai tab Mục tiêu sản lượng). Chạy sau 01…04.
7. `07_phan_loai_ton.sql` – bảng `kho_ton_phan_loai` (khai báo tồn cần giải phóng / đầu cơ; tab Kho › Phân loại tồn). Chạy được nhiều lần.
8. `08_danh_muc_tong_hop.sql` – **thay toàn bộ danh mục** theo `Danh_muc_tong_hop.xlsx` (do `npm run danh-muc` sinh; không sửa tay): đổi mã bến 1A → TL, 1…11 → B01…B11 (chuyến tàu đổi theo), nạp xe + cẩu, hàng rời + thành phẩm, kho (gian / lô), bảng `danh_muc_bang` (thiết bị gắn, thông số / định mức cẩu, thông số xe, khai báo kho / bãi); thêm cột xưởng, hệ số làm việc, loại hàng, đơn trọng, số lớp, sức chứa danh nghĩa. Thay dữ liệu của 02, 03.
9. `09_sua_met_ben_cth.sql`, `10_muc_tieu_quy_nam.sql`, `11_don_vi_nha_thau.sql` – xem các mục tương ứng bên dưới.
10. `12_bai_nho_ke_hoach_ky.sql` – **bãi nhỏ trong sổ nhập – xuất** (cột `ten_khu`, `den_khu` ở `kho_giao_dich`, view `kho_ton` thêm cột `ten_khu`) và **kế hoạch kho theo ngày / tuần / tháng / năm** (cột `loai_ky`, `ky` ở `kho_ke_hoach`). Chạy được nhiều lần; chưa chạy thì web vẫn chạy như cũ (cờ `D.coSql12`: hộp nhập liệu không ghi bãi nhỏ, kế hoạch chỉ lập theo tháng).
11. `13_ke_hoach_san_luong_ngay.sql` – bảng `ke_hoach_san_luong_ngay` (kế hoạch sản lượng theo NGÀY, theo chuyến tàu: nút "Kế hoạch ngày" của Mục tiêu sản lượng). Chạy được nhiều lần; chưa chạy thì hộp Kế hoạch ngày báo cần chạy SQL 13 và biểu đồ dùng mục tiêu tháng chia đều.
12b. `14_quan_so_theo_to.sql` – bảng `headcount_to` (quân số thực tế THEO TỔ trong từng ca; tab Khai báo › Nhân sự & quân số) và thêm bảng này vào dấu vân tay dữ liệu. Chạy được nhiều lần; chưa chạy thì tab đó báo cần chạy SQL 14 và dùng bảng nhập theo đội như cũ (cờ `D.coSql14`).
13b. `15_viec_bai_gio.sql` – cột giờ chính xác `tu`, `den` của việc bãi (`plan_jobs`). `16_nhom_quyen_tai_khoan.sql` – **nhóm quyền theo khu vực** (xem mục "Nhóm quyền" bên dưới) + gán 7 tài khoản.
14c. `17_chien_dich.sql` – bảng `chien_dich` (thông tin, cấu hình ca / giờ nghỉ, các tuyến dạng jsonb) và `chien_dich_thuc_te` (thực tế theo tuyến × ngày × ca) cho tab Chiến dịch. Chạy SAU SQL 16 (dùng `co_nhom`). Chạy được nhiều lần; chưa chạy thì tab báo cần chạy SQL 17.
Thay đổi CSDL về sau: viết file SQL mới đánh số tiếp (15, 16…), báo anh Sỹ chạy trong Supabase **trước** khi đẩy code.

## Cách làm việc (đã chốt)
1. Làm trên nhánh riêng, cho anh Sỹ xem bản demo (`?demo`; thử vai trò `?demo=xem` hoặc `?demo=<mục chỉnh sửa>`).
2. Chỉ đẩy lên `main` (web thật) khi anh đồng ý.
3. Commit kết thúc bằng dòng `Co-Authored-By: Claude <model> <noreply@anthropic.com>` đúng model đang làm.
4. Ghi lỗi / yêu cầu anh báo vào `docs/TASKS.md`.

## Chạy thử
- `npm install` rồi `npm run dev`, mở http://localhost:5174/?demo
- Kiểm thử công thức: `npm test`. Build: `npm run build` (Cloudflare chạy lệnh này, đăng thư mục `dist`).

## Nơi đặt logic (như web gốc)
- Phần Cảng, trong `src/lib/`: `linetime.js` (9 mốc giờ, trạng thái), `laytime.js` (giờ laytime), `checks.js` (cảnh báo), `paste.js` (dán nhanh), `thietBi.js`, `phuongAn.js` (tính xe / thiết bị chuyến), `capBen.js` (quy tắc số mét cập cầu bến, bến phụ, sơ đồ), `kho.js` (kho bãi), `tauDaiHan.js` (tàu → việc Dài hạn).
- Phần Thiết bị cơ giới: `src/thietbi/lib/compute.js`, `plan.js`.
- Quyền: Thiết bị cơ giới theo `user_roles`; Cảng / kho theo `user_module_roles` + `co_quyen()`.

## Đọc ngày giờ: nhận mọi định dạng (15/11/2026, nhánh doc-ngay-moi-dinh-dang)
- `docNgayGio(s, now, { thuTu })` ở `src/lib/paste.js` (dùng cho mọi ô gõ ngày `NgayGio`, hộp Dán nhanh kho, bảng tàu, sản lượng thực tế, mục tiêu…) nhận: dd/mm/yyyy (VN) · **mm/dd/yyyy** (tự nhận khi phần thứ hai > 12, VD 11/15/2026) · yyyy-mm-dd · yyyy/mm/dd · 20261115 · 15112026 · chữ (22 Oct 2026, Oct 22, 2026, 22-Oct-26, 22 tháng 10 năm 2026) · số ngày Excel (cả dạng chữ "46341") · đối tượng Date; giờ 09:15, 9h15, 9:15 PM, 2026-10-22T09:15; thiếu năm thì lấy năm gần hôm nay; ngày không có thật (31/02) → null.
- Nhập nhằng (cả hai ≤ 12, VD 03/04/2026): mặc định ngày trước (dd/mm). Ở các hộp dán, **`doanThuTuNgay(các ô của cột)` chọn thứ tự cho CẢ CỘT**: cột có ô nào phần thứ hai > 12 thì cả cột là mm/dd (`DanNhanhKho`, `HopDanSL`, `thuTuNgayBangTau` ở `danTau.js`). `parseDT` (file nhu cầu thiết bị) cũng đọc thêm các định dạng này. Kiểm thử: `doc_ngay.test.js`.

## Sửa lỗi 16/11/2026 (nhánh sua-dan-tau-xoa-muc-tieu)
- **Dán nhanh (mọi hộp dán)**: `tachBang` (`lib/paste.js`) đọc dạng tab theo quy tắc Excel: ô có xuống dòng (Alt+Enter) hoặc có dấu " được Excel bao trong ngoặc kép, nên không bị tách thành dòng mới (lỗi: ô Kho-Bãi nhiều dòng làm bảng tàu lệch cột, "Máy rải liệu" nhảy vào Tên tàu, báo thiếu ETA / ETB / ETD). Các dòng trong một ô nối bằng "; ". Kiểm thử `tach_bang.test.js`.
- **Đặt mục tiêu sản lượng, bấm x rồi Lưu thì dòng hiện lại**: `SanLuongTab` dựng lại bảng ngay khi lưu bằng số liệu CŨ (chưa tải xong). Nay bảng chỉ dựng lại khi số liệu mới về (`ban`); áp cho cả bảng thực tế.

## Danh mục tổng hợp (04/11/2026)
- Nguồn: `Danh_muc_tong_hop.xlsx` ở gốc kho (không đưa lên GitHub). `npm run danh-muc` (`scripts/danh-muc.mjs`) sinh `src/data/danhMuc.json` (demo), `src/data/dmBang.json` (cột các bảng phụ, theo dòng tiêu đề sheet) và `sql/08_danh_muc_tong_hop.sql`; script in ra các chỗ lệch (bãi chưa khai báo, hàng chưa có trong danh mục).
- **Mã bến mới**: TL, B01…B11, HH2, HH3, 6CTH, 7CTH; mã cũ nằm ở Tên khác. Bố trí tuyến / mét mặc định: `VI_TRI_MAC_DINH` trong `src/data/danhMucGoc.js` (tuyến B03-B05-B10, B04-B06-B11, B07-B08-B09…). Phiếu in kế hoạch cảng vẫn ghi TL, 1…11.
- Trang Danh mục (`src/pages/DanhMuc.jsx`): 4 tab chính, mỗi tab có tab nhỏ: **Thiết bị cơ giới** (Danh sách xe, Cẩu cảng, Thiết bị gắn, Thông số cẩu cảng, Định mức cẩu cảng, Thông số xe 7 loại, Nhân sự, Nhà thầu) · **Hàng hóa** (Hàng rời, Hàng thành phẩm) · **Kho bãi** (Khai báo kho / bãi, Kho thành phẩm, Kho nguyên liệu) · **Cầu bến** (Danh sách bến, Bố trí tuyến bến). Danh sách xe, Nhân sự có nút Thêm cột (`src/thietbi/components/cotThemTB.jsx`; nhân sự cần SQL 08).
- Cẩu: tải trọng, tầm với theo Thông số cẩu cảng; năng suất (ẩn trên danh mục) = định mức cao nhất của loại cẩu. Cột Tình trạng của xe / cẩu trong file không nạp (tình trạng tính theo sự kiện). Kho: sức chứa khả dụng của file ghi vào `suc_chua_tay`; kiểu bãi theo Loại kho / bãi (Cố định → cố định 1 hàng, Tự do → tự do).
- Kho: **kiểu bãi và khu vực lấy theo tab Khai báo kho / bãi** (`khaiBaoBai` trong `src/lib/kho.js`: Loại "Cố định" → mỗi gian / lô chỉ nhận đúng hàng, "Tự do" → nhận mọi hàng; Phạm vi / Khu vực dùng ở Tổng quan › Quản lý kho bãi). Hai tab kho không còn cột Kiểu bãi, Nhóm, Khu vực. Tab Loại thiết bị gắn (danh sách tên chọn cho xe xúc đào / cẩu) và tab Tàu đã bỏ khỏi Danh mục (tàu vẫn tự lưu khi lưu chuyến).

## Danh mục hàng hóa: ba tầng Tên hàng → Loại hàng → Nhóm hàng (anh Sỹ 04/12/2026, SQL 30)
- Bảng `hang_hoa`: `loai_hang` = **Tên hàng** (khóa, chuyến tàu và sổ kho dùng tên này) · `loai` = **Loại hàng** (cột MỚI, tầng giữa) · `nhom` = **Nhóm hàng** (như cũ: kế hoạch, sản lượng thực tế, kho, thẻ tàu… gom theo cột này, nên số liệu cũ không đứt). Tên cột `loai_hang` là tên hàng chứ KHÔNG phải loại hàng (tên cũ gây nhầm).
- **`sql/30_hang_hoa_loai_hang_nhom.sql`** (chạy được nhiều lần, không xóa dòng nào): nạp bảng chốt `Danh_muc_hang_roi_chot.xlsx` (sheet "danh mục hàng hóa (chốt)", 117 tên): tên đã có (không phân biệt hoa thường) thì cập nhật Loại + Nhóm (hàng rời cả Đơn vị), tên mới thì thêm là hàng rời; tên cũ không có trong bảng chốt giữ nguyên (208 tên, Loại hàng để trống). Tên trùng trong file lấy dòng cuối. Chưa chạy SQL 30 thì Danh mục ẩn cột Loại hàng (`coLoai` ở `DanhMuc.jsx`).
- Danh mục › Hàng hóa: cột "Loại hàng (nhóm hàng)" cũ đổi thành **Nhóm hàng**, thêm cột **Loại hàng** đứng trước nó; import Excel nhận tiêu đề cũ "Loại hàng (nhóm hàng)" là Nhóm hàng. Phiếu chuyến: tiêu đề cột nhóm của dòng hàng cũng đổi thành "Nhóm hàng".
- `npm run danh-muc` (đọc `Danh_muc_tong_hop.xlsx`) sinh lại `danhMuc.json` / SQL 08 theo danh mục CŨ, sẽ xóa phần Loại hàng của bản demo: không chạy lại nếu không cần. Bản demo (`src/data/danhMuc.json`) đã nạp sẵn bảng chốt.
- Các màn hình khác (mục tiêu, thực tế, biểu đồ) còn ghi "Loại hàng" cho tầng nhóm: chưa đổi chữ, chờ anh Sỹ chốt kế hoạch / thực tế gom ở mức Loại hay Nhóm.
- **Dọn sau bảng chốt (04/12/2026, `sql/31_hang_hoa_don_dep.sql`, chạy SAU SQL 30, chạy được nhiều lần)**: (1) các nhóm **Thép thành phẩm, Phôi tấm, Phôi vuông, Hàng bao** chuyển sang danh mục **hàng kiện** (`loai_hh = 'thanh_pham'`); (2) tên cũ không có trong bảng chốt: tên **đang dùng** ở chuyến tàu (`voyages.ten_hang`, `hang_ds[].ten_hang`) hoặc sổ kho / kế hoạch kho / hàng đang chứa của bãi / phân loại tồn / kế hoạch sản xuất thì GIỮ và được gán Loại hàng (bảng gán nằm trong file SQL, theo tên + nhóm cũ; Nhóm hàng đổi theo nhóm của loại đó trong bảng chốt), tên còn lại XÓA (chép trước sang `hang_hoa_sao_luu_31`); (3) loại "Xỉ tổng hợp" và "Quặng hồi tái sử dụng" chỉ thuộc nhóm "Khác". Mỗi Loại hàng chỉ thuộc đúng một Nhóm hàng. Kết quả cuối của file liệt kê tên được giữ và tên đang dùng nhưng chưa có trong danh mục. Bản demo cũng đã dọn theo cùng bảng gán (chỉ giữ tên demo đang dùng).
