# Quy tắc nghiệp vụ và kỹ thuật ĐANG HIỆU LỰC

Rút từ nhật ký `docs/LICH_SU/` (20/12/2026). Mục nào mâu thuẫn với nhật ký cũ thì mục này đúng. Chi tiết và lý do: xem file nhật ký ghi ở cuối mỗi mục. Sửa quy tắc thì sửa ở ĐÂY và ghi ngày + người chốt.

## 1. Dữ liệu và CSDL
- **Không xóa / ghi đè dữ liệu thật.** Chạy thử chỉ trên CSDL thử. Khi không chắc: tạm dừng project, đừng xóa. (`CLAUDE.md`)
- Mọi thay đổi CSDL là file `sql/NN_*.sql` mới: **chạy được nhiều lần**, chỉ thêm / nới (cột, bảng, chính sách), không xóa dữ liệu; chạy trong Supabase TRƯỚC khi đẩy code dùng nó. Code phải chịu được "SQL chưa chạy" (cờ `D.coSqlNN`, báo "cần chạy SQL NN") nếu có thể.
- Bảng có thể quá **1000 dòng** phải đọc bằng `fetchAll` (phân trang), không dùng `.range(0, 9999)` (Supabase cắt 1000). → `docs/LICH_SU/03_san_luong_ke_hoach.md`
- Ghi nhiều dòng thì ghi **song song có giới hạn** (`song(viec, 8)`), lưu xong trả kết quả ngay, tải lại chạy nền; tải nền không vẽ lại khi số liệu không đổi (`giuThamChieu.js`). → `06_tong_quan_giao_dien.md`
- Tên cột `hang_hoa.loai_hang` là **Tên hàng**; `loai` là Loại hàng; `nhom` là Nhóm hàng. Kế hoạch / sản lượng / kho gom theo **Nhóm hàng**. → `01_nen_tang_co_so_du_lieu.md`

- **Lớp dữ liệu = ports + adapters** (20/12/2026): giao diện chỉ gọi `api` của store; adapter Supabase ở `src/adapters/supabase/` là nơi DUY NHẤT dùng `supabase-js` (ESLint chặn). Hợp đồng `src/ports/hopDong*.js`; test `hop_dong.test.js` kiểm adapter Supabase và demo cài đủ. Bản chụp chuỗi gọi (`__golden__`) bảo đảm tách / sửa adapter không đổi lệnh gửi lên CSDL.

## 2. MỘT nơi tính cho mỗi con số (đừng viết bản tính thứ hai)
- **Tồn kho** chỉ tính ở `src/lib/tonDau.js` (`suKienTon`, `tonKhoTheoSo`, `tonTheoNgayKho`); ghép lượt vào gian / lô chỉ bằng `taoGan` (`kho.gan`). Không dùng view SQL `kho_ton` để tính tồn. Tồn hiện tại = `tongHopKho({ giaoDichDay: D.giaoDichAll })` (toàn bộ sổ).
  - Tồn của (gian / lô, hàng) = số **tồn đầu kỳ của ngày khai MỚI NHẤT** (đặt lại, không cộng dồn); từ ngày đó nhập / xuất / điều chuyển cộng trừ; lượt ghi ngày TRƯỚC ngày khai mới nhất bị bỏ qua.
  - Khai tồn đầu: ngày < ngày đã khai → chặn; cùng ngày → cảnh báo và thay số. Xuất hết (thiếu < 0,005 t) thì về đúng 0. → `04_kho_bai.md`
- **Tồn SAP (Điều hành TTP)**: file tồn có cột Gian1 → lượt "Tồn đầu kỳ" (`lib/ttpTon.js`); SAP là **ảnh chụp đủ của gian / lô** (hàng khác tên trong sổ về 0 tại ngày SAP); **SAP chỉ là TỒN ĐẦU KỲ của gian / lô (anh Sỹ 30/12/2026): nhập / xuất ghi ở sổ kho từ ngày SAP trở đi vẫn CỘNG / TRỪ lên số này theo công thức chung; nhập file SAP mới thì tồn đầu kỳ ĐẶT LẠI theo số mới (lượt sổ kho cũ hơn ngày SAP mới bị bỏ, không cộng với SAP cũ); khai tồn đầu mới hơn ở sổ kho thì thay số SAP.** Nguồn SAP nay là ảnh chụp tồn thép dài nhập ở Sơ đồ cuộn (SQL 48). **Xuất kho thực tế SAP** tra ID cuộn/bó trong tồn SAP để biết gian / lô, mặc định trừ vào tồn; gian / lô + ngày đã có lượt Xuất ở sổ kho thì lấy sổ kho. Màn hình **Đối chiếu tồn SAP** chỉ đọc. → `04_kho_bai.md` (mục Điều hành TTP)
- **Kế hoạch kho nhiều kỳ chồng nhau**: mỗi ngày chỉ tính kỳ NGẮN nhất phủ ngày đó (`rutGonKeHoach`). **Kế hoạch cấp cao chia xuống kỳ thấp** là cột Trung bình chỉ để đối chiếu, không tự đổi số. → `03`, `04`
- **Dự báo tồn ("nếu không xuất bán")** chỉ tính ở `lib/tonLoaiHang.js` (`duBaoDay` cho bảng và Tổng quan, `duBaoTonDiem` cho đường nét đứt Diễn biến tồn). **Nhập mỗi ngày của từng hàng lấy theo thứ tự**: (1) kế hoạch nhập kho đang hiệu lực → (2) bình quân nhập thực tế 30 ngày → (3) chỉ khi hàng CHƯA CÓ nhập thực tế: **Kế hoạch sản xuất chia đều** = tổng của kỳ ÷ số ngày của CẢ kỳ, lấy kỳ ngắn nhất phủ ngày (tháng → quý → năm); **tên hàng trong kế hoạch có thể là TÊN hàng, LOẠI hoặc NHÓM hàng** của Danh mục hàng hóa (web tự hiểu; đúng tên được ưu tiên, nhiều hàng cùng nhóm thì chia theo tỉ lệ tồn) (`nhapSanXuat`, dữ liệu `kh_tong_hop` loại san_xuat qua `useKeHoachSanXuat`). Kiểm thử `ton_loai_hang.test.js`. → `04_kho_bai.md`
- Công thức Cảng / Kho / Thiết bị là **hàm thuần có kiểm thử** (`src/lib/*.test.js`). Số đếm hiển thị bằng `so(v, 0)`; số tấn `so(v)` đủ 2 số lẻ; **nhập số** bằng `docSo` (dấu phẩy là thập phân); **nhập ngày** bằng `docNgayGio` (nhận mọi định dạng; cả cột dán chọn thứ tự dd/mm hay mm/dd). → `01`

## 3. Phân quyền
- Ba lớp: **Quyền xem** (ẩn / hiện trang trên menu, không chặn đọc ở CSDL) · **Quyền chỉnh sửa** (14 mục `NHOM_SUA`, **chặn thật ở CSDL** bằng RLS qua `co_nhom`) · **Quản trị** (`user_roles.vai_tro = quan_tri`, làm được tất cả). Phân quyền chỉ cho quản trị. Vai trò theo phân hệ cũ (`user_module_roles`) không còn cấp quyền.
- Tài khoản đăng nhập bằng **tên** (web thêm `@hpdq.test`); tạo / đổi tên / xóa tài khoản qua Edge Function `tao-tai-khoan` (đổi hàm phải dán đè bản mới và Deploy). → `07_phan_quyen_tai_khoan.md`
- Mọi thay đổi quyền phải qua **ma trận quyền** `db/tests/10_ma_tran_quyen.sh` (CI chạy).

## 4. Tàu, Linetime, dán nhanh, đồng bộ 365
- Line tàu chỉ **hiển thị + kéo thả** (lưu ngay); không tự xếp bến, không tự ép ETB. Màu thanh tàu: cam chưa đến neo · xanh dương đã đến neo chưa cập · vàng từ lúc cập tới khi rời · xám đã rời / hủy. Chuyến chưa ghi ATD mà qua ETD coi là **đã rời** (tự ghi ATD = ETD). → `02_cang_linetime_tau.md`
- **Khóa chuyến = tên tàu + HƯỚNG** (+ cùng lần cập, `cungLanCap`); tàu TBA khớp theo bến + hướng + khối lượng; gõ nhầm tên → đổi tên chuyến "mồ côi" khi chỉ có một ứng viên. Một nguồn mã cho Dán nhanh và đồng bộ 365: `danTau.js`, `danTauXuLy.js`.
- **Đồng bộ 365 tự động** (`.github/workflows/dong-bo-365.yml`): không bao giờ xóa chuyến; chỉ ghi ô có nội dung và thật sự khác; ô file không đổi kể từ lần trước thì không ghi đè số sửa tay (`file_goc`); thêm quá 30 chuyến một lần thì dừng. → `docs/DONG_BO_365.md`

## 5. Giao diện
- Màu nhấn **xanh Hòa Phát**; font Inter; `html` cỡ 15,2 px (viết mới dùng rem); thẻ phẳng viền mảnh; sáng / tối theo `.dark`. Không tiêu đề lớn đầu trang (thanh trên có đường dẫn). Nút Sửa = **bút chì sửa tại dòng** (✓ / ✗, Enter / Esc). Hộp nhỏ giữa màn hình trên máy tính (`nho`).
- Biểu đồ: chú thích gọn một dòng, toàn màn hình thì biểu đồ cao vừa khít (`data-tmh`). Bảng có dòng tổng cố định dùng `.cao-bang`. Tab có đường dẫn riêng `#/<trang>/<tab>`; trang đã xem chỉ ẩn / hiện (không dựng lại).
- Điều hành TTP (web B trong khung `public/ttp/`) **giữ nguyên thuật toán của web B**, chỉ đồng bộ giao diện và dùng chung đăng nhập / CSDL / phân quyền (mục `ttp`).

## 6. Kiểm tra trước khi đưa lên web
- `npm run lint` (0 lỗi) · `npm test` · `npm run build` · `npm run test:db`. CI GitHub chạy đủ bộ này mỗi lần đẩy; đỏ thì không lên `main`.
- Sửa công thức → thêm / sửa kiểm thử cùng lúc. Quy tắc nghiệp vụ mới do anh Sỹ chốt → thêm một ca kiểm thử mô tả đúng quy tắc.
