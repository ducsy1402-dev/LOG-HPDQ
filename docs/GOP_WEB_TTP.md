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

## Đợt 2 (ĐÃ LÀM theo các quyết định của anh Sỹ 19/12/2026)
| # | Phần | Quyết định | Cách làm |
|---|---|---|---|
| 1 | Tàu, lệnh xuất tàu / xe | Giữ nguyên, không gộp (xuất file SAP xuống) | Không đổi gì |
| 2 | Tồn kho | Giữ cả hai; bình thường lấy số SAP (chi tiết hơn), khi điền ở sổ kho thì lấy theo sổ kho | **SAP → web chính:** file tồn SAP có cột **Gian/lô** (và tùy chọn **Kho / Bãi lớn**) thì web B tóm tắt theo gian / lô khi nhập file (`tonGianLo`), web chính đọc (`api.docTonSAP`) và coi mỗi dòng là một lượt **Tồn đầu kỳ** của gian / lô vào ngày nhập file (`lib/ttpTon.js`, vào đúng bộ máy tồn duy nhất `tonDau.js`). Nhờ quy tắc sẵn có: nhập / xuất ghi ở sổ kho sau ngày đó cộng lên trên; khai tồn đầu ở sổ kho mới hơn thay hẳn số SAP; lượt sổ cũ hơn ngày SAP bị bỏ. Gian / lô cố định hàng dùng tên hàng đã khai nên số SAP và số sổ kho cùng một dòng hàng. Dòng SAP không khớp gian / lô nào (hoặc trùng tên ở nhiều bãi mà không ghi cột Kho / Bãi lớn) thì không dùng (chưa có chỗ báo trên giao diện). **Chưa có cột Gian/lô thì không đổi gì.** |
| 3 | Xuất kho thực tế | Bình thường lấy file SAP, khi điền ở sổ kho thì lấy sổ kho | **Chưa làm**, cần file xuất SAP có cột Gian/lô (anh sẽ gửi sau). Hiện lệnh xuất TTP và sổ xuất kho chính vẫn tách riêng |
| 4 | Kế hoạch xuất & tồn theo ngày | Theo logic mục 2, 3 | Ô **còn trống** của bảng kế hoạch theo ngày lấy số web chính (ô đã nhập tay giữ nguyên): xuất trong ngày và lũy kế = sản lượng cảng xuất + đường bộ xuất, KH tháng = mục tiêu cảng xuất + kế hoạch đường bộ, sức chứa tối đa = tổng sức chứa khả dụng kho hàng kiện. Tồn kho và tồn an toàn vẫn của web B |
| 5 | Xuất bán đường biển / bộ | Đường bộ nhập chung với kế hoạch và sản lượng thực tế Đường bộ của web chính | Báo cáo xuất bán đọc: **đường biển = Sản lượng thực tế cảng (xuất)**, **đường bộ = Đường bộ xuất** của web chính, kế hoạch tháng từng hình thức = mục tiêu cảng / kế hoạch đường bộ. Số đường bộ trong file xuất bán khi lưu báo cáo được ghi sang web chính, **chỉ ngày (và kế hoạch tháng) web chính chưa có**; số đã nhập ở web chính được giữ. Nhóm hàng: **Thép thành phẩm** (`NHOM_TTP` ở `lib/ttpChung.js`). Cần SQL 36, 37 (và quyền Sản lượng thực tế để ghi) |
| 6, 7, 9 | Tuổi tồn, vị trí Cán → Cửa, Dashboard, Nhập Excel | Giữ ở TTP | Không đổi |
| 8 | Mã Material | Giữ nguyên của web B | Không thêm cột vào Danh mục hàng hóa |
| 10 | Giao diện | Thiết kế lại đồng bộ phong cách web chính | `public/ttp/giao-dien.css`, `giao-dien.js`: cùng bảng màu xanh Hòa Phát, font Inter, thanh bên navy, thẻ phẳng viền mảnh; **sáng / tối theo web chính**; bỏ ảnh bìa lớn |

Cách kiểm thử: hàm thuần có kiểm thử tự động (`ttp_ton.test.js`, `ttp_chung.test.js`); phần web B đã chạy thử với máy chủ giả lập (phủ số web chính lên kế hoạch xuất, ghi đường bộ sang web chính, tóm tắt tồn Gian/lô gửi lên). **Chưa thử với Supabase thật.**

### Còn lại / lưu ý
- **Xuất kho thực tế (mục 3)** chờ file SAP có cột Gian/lô.
- Báo cáo xuất bán: nếu web chính chưa có số của tháng đó thì web B giữ số từ file như cũ; có số của web chính thì số web chính thắng. Số đường bộ của file xuất bán chỉ là một chiều đi (ghi ngày chưa có); sửa số đã nhập thì sửa ở web chính.
- Tồn SAP vào sổ kho chính dùng NGÀY NHẬP FILE làm ngày tồn đầu kỳ. Lượt sổ kho ghi ngày trước ngày đó bị bỏ qua (đúng quy tắc tồn đầu kỳ). Muốn khai lại tồn gian / lô nào ở sổ kho thì khai tồn đầu kỳ ngày sau ngày nhập SAP.
- Chưa có màn hình đối chiếu tồn SAP và sổ kho theo gian / lô, và chưa hiện danh sách dòng SAP không khớp: làm thêm khi có file SAP thật có cột Gian/lô.
- Web B lưu kg, web chính tấn: đã đổi ở lớp nối.

## Giới hạn hiện tại
- Dữ liệu TTP là một khối JSON: hai người sửa cùng lúc thì người sau nhận báo "đã sửa trên thiết bị khác" và làm lại (đúng cách web B vốn chạy). Khối này nằm trong cùng CSDL nhưng chưa tách thành bảng nên chưa truy vấn chung với bảng của web chính (xem đợt 2).
- Web B và web chính cùng tên miền: mã web B về nguyên tắc đọc được dữ liệu trình duyệt của web chính (cần cho đăng nhập chung). Đã rà mã web B không gọi tới máy chủ nào ngoài Supabase chung.
- Bản demo (`?demo`) không mở được Điều hành TTP (không có CSDL).
- Chưa thử với Supabase thật (container không ra được host đó): lần đầu sau khi chạy SQL 44 anh mở thử, vào Nhập dữ liệu để kiểm tra.
