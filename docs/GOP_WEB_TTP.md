# Gộp web B (Kiểm tra tồn xuất / Logistics Control Center, thép dài) vào web chính thành nút "Điều hành TTP"

Yêu cầu của anh Sỹ (19/12/2026): gộp hai web thành MỘT, dữ liệu nhập một lần dùng chung, **dùng chung đăng nhập, phân quyền, cơ sở dữ liệu của web chính**, giữ nguyên chức năng điều hành của web B và **thuật toán của cả hai web**; các chức năng trùng thì đề xuất hướng xử lý.

## Đợt 1 (ĐÃ LÀM): dùng chung đăng nhập, phân quyền, CSDL
- Nút **Điều hành TTP** cạnh **Điều hành kho bãi CTH** (tab Khai thác kho bãi › Kho hàng kiện). Mã web B nằm nguyên ở `public/ttp/`, mở trong khung toàn màn hình (`pages/kho/DieuHanhTTP.jsx`); đóng hộp không mất số đang nhập.
- **Đăng nhập chung**: web B không còn màn đăng nhập, Supabase hay tài khoản riêng. Web chính đưa cấu hình và mã truy cập của phiên đang đăng nhập cho web B qua cầu nối `window.__lgTTP` (cùng tên miền). Mọi yêu cầu của web B mang mã truy cập đó (lấy mới mỗi lần nên không hết hạn giữa chừng, không có hai phiên làm mới đè nhau).
- **Phân quyền chung**: thêm mục chỉnh sửa **Điều hành TTP** (`ttp`) vào Phân quyền (thuộc nhóm Khai thác kho bãi, quyền xem "Khai thác kho bãi"). Quản trị hoặc tài khoản được tick mục này = Admin của web B (nhập file, sửa Order, kế hoạch, sức chứa); còn lại chỉ xem. Chặn thật ở CSDL. Tab "Tài khoản" của web B chỉ còn dòng hướng dẫn về Phân quyền.
- **CSDL chung**: `sql/44_dieu_hanh_ttp.sql` tạo bảng `ttp_trang_thai` (MỘT dòng JSON giữ dữ liệu web B, có số phiên bản chống hai người sửa đè nhau, đúng cách web B vốn lưu) và các hàm `ttp_save_*` thay cho `lsc_*` của web B. Đọc: mọi tài khoản đã đăng nhập; ghi: quản trị hoặc mục `ttp`. Đã kiểm thử trên PostgreSQL thật: người chỉ xem bị chặn, sai số phiên bản báo 40001, chạy lại file không lỗi. Đã kiểm thử khung với máy chủ giả lập: dùng đúng mã truy cập chung, lưu Order đúng số phiên bản, người chỉ xem bị chặn.
- **Không đổi thuật toán** của web B (phân bổ FIFO, kiểm tra thiếu hàng, tuổi tồn, kế hoạch…). Chỉ sửa tầng đăng nhập / lưu (`auth-cloud.js`, `supabase-config.js`), đường dẫn ảnh, bỏ PWA riêng.

### Việc anh cần làm để chạy được
1. Chạy `sql/44_dieu_hanh_ttp.sql` trong Supabase › SQL Editor **trước khi đẩy code**.
2. Dán đè bản mới `supabase/functions/tao-tai-khoan/index.ts` lên Edge Function (để tạo tài khoản mới có thể tick mục Điều hành TTP). Chưa làm thì vẫn tick được ở màn Phân quyền sau khi tạo.
3. Vào Phân quyền, tick mục **Điều hành TTP** cho những người được nhập / sửa dữ liệu TTP.
4. Dữ liệu cũ của web B (ở Supabase của họ) **không tự chuyển sang**: nhập lại bằng tab "Nhập dữ liệu" (Excel tồn kho, lệnh xuất) như họ vẫn làm; nếu cần chuyển nguyên bản, nhờ đồng nghiệp xuất cột `payload` của bảng `lsc_app_state` thành file JSON, em viết thêm công cụ nạp một lần.

## Đợt 2 (CHƯA LÀM, chờ anh chốt): nhập một lần, dữ liệu không trùng
Hiện dữ liệu TTP nằm trong khối riêng `ttp_trang_thai` của CSDL chung, chưa nối với bảng của web chính. Mỗi nhóm trùng lặp dưới đây cần chọn **nơi nhập duy nhất**; cột "Đề xuất" là cách em khuyên.

| # | Phần trùng | Web B | Web chính | Đề xuất |
|---|---|---|---|---|
| 1 | Tàu | Tàu / xe có lệnh (lấy từ file lệnh xuất SAP), Order hàng cho tàu nhập tay tên tàu | Linetime, Phiếu chuyến | **Nguồn = Linetime.** Order hàng chọn chuyến có sẵn của Linetime (lưu mã chuyến), Phân bổ tồn tàu hiện ETA, bến, khối lượng từ Linetime. Lệnh xuất SAP (số PO, mã hàng, khối lượng theo lệnh) là dữ liệu MỚI, không trùng, giữ ở TTP |
| 2 | Tồn kho | Ảnh chụp tồn theo mã Material + ngày sản xuất + vị trí, nhập từ Excel (thay cả bảng) | Sổ kho gian / lô, tồn theo sổ (tồn đầu kỳ ngày mới nhất + nhập xuất) | **Giữ cả hai, không ghi đè nhau:** ảnh chụp SAP là tồn chi tiết để điều độ; sổ kho là tồn sổ sách. Thêm bảng **đối chiếu theo nhóm hàng** (tổng tồn SAP so với sổ kho) cảnh báo lệch. Muốn một nguồn thì phải chọn: tồn đầu kỳ của sổ lấy từ ảnh chụp SAP (cần bảng đối chiếu mã Material → tên hàng, vị trí → gian / lô) |
| 3 | Xuất kho thực tế | Đối chiếu file xuất rồi "áp dụng xuất kho" trừ tồn của TTP | Nhập / Xuất kho (sổ kho) | Khi áp dụng ở TTP thì **tự tạo lượt xuất ở sổ kho** để nhập một lần (làm sau khi chốt mục 2) |
| 4 | Kế hoạch xuất & tồn theo ngày (6 chỉ tiêu: xuất trong ngày, lũy kế, KH tháng, tồn, sức chứa tối đa, tồn an toàn) | Nhập tay hoặc Excel | Kế hoạch xuất hàng, Kế hoạch Cảng, Sản lượng thực tế, Đường bộ, sức chứa khả dụng, Dự báo đầy | **Lấy tự động từ web chính, bỏ ô nhập trùng:** xuất trong ngày = sản lượng thực tế (cảng xuất + đường bộ xuất, nhóm thép dài); KH tháng = mục tiêu xuất (cảng + đường bộ); tồn = tồn kho; sức chứa = sức chứa khả dụng kho hàng kiện. Chỉ **tồn an toàn** là chỉ tiêu mới, đưa vào web chính (Phân loại tồn hoặc Danh mục kho) |
| 5 | Xuất bán theo hình thức vận chuyển (đường biển / đường bộ) | Nạp Excel giao dịch xuất bán, cộng theo ngày | Sản lượng thực tế cảng (đường biển) và Đường bộ nhập / xuất | **Dùng số của web chính** cho tổng theo ngày. File Excel giao dịch của B chỉ còn là một cách nhập nhanh vào Sản lượng thực tế (đã có Dán nhanh) |
| 6 | Tuổi tồn, số ngày còn chứa được | Theo ngày sản xuất từng mã (FIFO) | Dự báo đầy theo kế hoạch / trung bình 30 ngày; tuổi tồn đã bỏ khỏi Tổng quan | **Giữ ở TTP** (web chính không có ngày sản xuất); phần "số ngày còn chứa" dùng chung công thức Dự báo đầy để hai nơi không ra hai con số |
| 7 | Vị trí kho (Cán → Cửa → Vị trí) | Gán vị trí từng nhóm hàng | Khai báo & quy hoạch gian / lô | **Giữ ở TTP** (web chính chưa có Cán / Cửa), chỉ lập bảng ánh xạ Kho(storage) ↔ bãi lớn khi cần so sánh |
| 8 | Danh mục hàng | Mã Material SAP, quy cách thép, mác thép | Danh mục hàng hóa (tên hàng / loại / nhóm) | Thêm cột **Mã Material** vào Danh mục › Hàng hóa, khai báo MỘT nơi; TTP đọc từ đó |
| 9 | Dashboard, Nhập Excel | Dashboard riêng, nhập file tồn / lệnh xuất | Tổng quan, Dán nhanh | **Giữ ở TTP** (dữ liệu TTP); sau này có thể thêm một thẻ TTP vào Tổng quan |
| 10 | Tài khoản | — | Phân quyền | Đã xử lý ở đợt 1 |

Lưu ý khi nối dữ liệu: web B lưu khối lượng bằng **kg**, web chính bằng **tấn**; web B chưa có bảng riêng nên các mục 1, 3, 4, 8 phải đổi sang bảng thật (vẫn trong CSDL chung) hoặc đọc trực tiếp bảng của web chính.

## Giới hạn hiện tại
- Dữ liệu TTP là một khối JSON: hai người sửa cùng lúc thì người sau nhận báo "đã sửa trên thiết bị khác" và làm lại (đúng cách web B vốn chạy). Khối này nằm trong cùng CSDL nhưng chưa tách thành bảng nên chưa truy vấn chung với bảng của web chính (xem đợt 2).
- Web B và web chính cùng tên miền: mã web B về nguyên tắc đọc được dữ liệu trình duyệt của web chính (cần cho đăng nhập chung). Đã rà mã web B không gọi tới máy chủ nào ngoài Supabase chung.
- Bản demo (`?demo`) không mở được Điều hành TTP (không có CSDL).
- Chưa thử với Supabase thật (container không ra được host đó): lần đầu sau khi chạy SQL 44 anh mở thử, vào Nhập dữ liệu để kiểm tra.
