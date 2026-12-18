# Đồng bộ timeline tàu cập từ 365 (tự động, chạy nền)

Mục tiêu: file Excel **timeline tàu cập** lưu trên tài khoản chung của tổ điều độ (365). Cứ khoảng 30 phút một lần, một máy chủ nền (GitHub Actions) đọc file, **thêm tàu mới và cập nhật tàu đã có** vào Linetime, kể cả khi không ai mở web. Trang Linetime có nút **"365 · …"** báo lần cuối đồng bộ, thêm / cập nhật bao nhiêu chuyến, dòng nào lỗi.

## Cách hoạt động
- Web KHÔNG giữ mật khẩu 365. Máy chủ nền dùng một **ứng dụng đã đăng ký ở Microsoft Entra ID** (quyền chỉ ĐỌC file), không ghi gì lên 365.
- Đọc đúng **form mẫu của nút Dán nhanh bảng tàu** (BẾN · TÊN TÀU · DRAFT · LOA · DWT · GEAR · HÀNG NHẬP · HÀNG XUẤT · KHỐI LƯỢNG · CAM KẾT · DEM/day · PT. Vận chuyển · Kho-Bãi · PT. Kho Bãi · LAYTIME · LSD · Ghi chú · ETA · ETB · ETD), cùng quy tắc khớp chuyến: cùng tên tàu và cùng lần cập thì **cập nhật**, không có thì **thêm mới**; tàu TBA khớp theo bến + hướng + khối lượng.
- **An toàn**: không bao giờ xóa chuyến; chỉ ghi các ô CÓ nội dung trong Excel (ô trống không xóa dữ liệu trên web); không đụng mốc giờ thực tế (ATB, ATD…); dòng lỗi bị bỏ qua và báo lại (các dòng đúng vẫn ghi); sai cấu trúc bảng (mất dòng tiêu đề, thiếu cột bắt buộc) thì không ghi gì; một lần định thêm hơn 30 chuyến mới thì dừng để người xem lại (phòng chọn nhầm sheet).
- Chỉ xử lý khi file **có thay đổi** (so dấu phiên bản eTag). Vì vậy số anh sửa tay trên web không bị ghi đè lại mỗi 30 phút; chỉ khi file Excel được lưu lại thì các ô có nội dung trong file mới được áp lại lên web.
- Giờ trong file là giờ Việt Nam (máy chủ nền đã đặt múi giờ Asia/Ho_Chi_Minh).

## Cài đặt (làm một lần)

### 1. Chuẩn bị file Excel
- Một sheet có dòng tiêu đề đúng tên cột của bảng mẫu (có thể có vài dòng tiêu đề trang phía trên, web tự tìm dòng tiêu đề trong 30 dòng đầu). Ngày / giờ để dạng ngày giờ của Excel hoặc dạng chữ dd/mm/yyyy hh:mm (hiển thị thế nào thì web đọc thế đó).
- Lưu trong OneDrive của tài khoản chung của tổ điều độ (hoặc thư viện SharePoint). Không đổi tên cột sau khi cài.

### 2. Đăng ký ứng dụng ở Microsoft Entra ID (cần quản trị 365, khoảng 10 phút)
1. Vào https://entra.microsoft.com › **Identity › Applications › App registrations › New registration**. Tên: `LOG-HPDQ dong bo`, loại tài khoản: *Single tenant*. Bấm Register.
2. Ở trang ứng dụng, chép **Application (client) ID** và **Directory (tenant) ID**.
3. **Certificates & secrets › New client secret** (hạn 24 tháng) › chép ngay cột **Value** (chỉ hiện một lần).
4. **API permissions › Add a permission › Microsoft Graph › Application permissions** › chọn **Files.Read.All** › Add › bấm **Grant admin consent** (nút cần quản trị 365).
   - Muốn chặt hơn (chỉ đọc đúng một site SharePoint): dùng **Sites.Selected** thay Files.Read.All rồi quản trị cấp quyền cho riêng site đó.
5. Ghi nhớ ngày hết hạn của secret để tạo mới trước khi hết hạn (hết hạn thì nút "365" ở Linetime báo đỏ).

### 3. Chỉ cho máy chủ nền biết file nằm ở đâu (chọn MỘT cách)
- **OneDrive của tài khoản chung**: `M365_NGUOI_DUNG` = email tài khoản (VD `to-dieu-do@congty.com`), `M365_DUONG_DAN` = đường dẫn trong OneDrive (VD `/Điều độ/Timeline tàu cập.xlsx`).
- **Thư viện SharePoint**: `M365_DRIVE_ID` + `M365_DUONG_DAN` (quản trị lấy Drive ID bằng Graph Explorer: `/sites/{site}/drives`).
- **Liên kết chia sẻ**: ở Excel bấm Share › Copy link (người trong tổ chức), dán vào `M365_LIEN_KET`.
- Nếu file có nhiều sheet, đặt `M365_SHEET` = tên sheet (để trống = sheet đầu tiên có dữ liệu).

### 4. Tạo tài khoản dành riêng cho việc đồng bộ trên web
- Đăng nhập web bằng quản trị › **Phân quyền › Thêm tài khoản**: tên đăng nhập `dongbo365`, mật khẩu mạnh (nút tạo ngẫu nhiên), **không** tick Quản trị. Quyền xem: *Linetime tàu cập bến*. Quyền chỉnh sửa: chỉ tick **Linetime**. (Mọi thay đổi của nó hiện ở nhật ký với tên tài khoản này.)

### 5. Chạy SQL 41 trong Supabase
- Chép `sql/41_dong_bo_365.sql` vào Supabase › SQL Editor › Run (tạo bảng báo trạng thái).

### 6. Khai báo bí mật ở GitHub
Kho `ducsy1402-dev/LOG-HPDQ` › **Settings › Secrets and variables › Actions › New repository secret**:

| Tên | Giá trị |
|---|---|
| `M365_TENANT_ID`, `M365_CLIENT_ID`, `M365_CLIENT_SECRET` | từ bước 2 |
| `M365_NGUOI_DUNG` + `M365_DUONG_DAN` (hoặc `M365_DRIVE_ID` + `M365_DUONG_DAN`, hoặc `M365_LIEN_KET`) | từ bước 3 |
| `M365_SHEET` | tên sheet (không bắt buộc) |
| `DONG_BO_EMAIL` | `dongbo365` |
| `DONG_BO_MAT_KHAU` | mật khẩu tài khoản ở bước 4 |

### 7. Chạy thử rồi bật tự động
1. Tab **Actions › Đồng bộ timeline tàu từ 365 › Run workflow**, để nguyên tick **Chỉ xem thử** › Run. Mở lần chạy, xem log: nó liệt kê sẽ thêm / cập nhật dòng nào, dòng nào lỗi, **chưa ghi gì vào web**.
2. Thấy đúng thì chạy lại, **bỏ tick** Chỉ xem thử: ghi thật. Mở Linetime xem tàu mới và nút "365 · …".
3. Bật chạy định kỳ: **Settings › Secrets and variables › Actions › Variables › New repository variable** `DONG_BO_BAT` = `true`. Muốn tạm dừng: xóa biến này (hoặc đổi khác `true`).

Lưu ý: GitHub chỉ chạy lịch từ nhánh `main`, nên chức năng này hoạt động sau khi mã được đẩy lên `main`. Thời gian chạy của GitHub có thể trễ vài phút. Kho riêng tư có hạn mức 2.000 phút Actions mỗi tháng: lịch 30 phút một lần dùng khoảng 1.500 phút. Muốn thưa hơn, sửa dòng `cron` trong `.github/workflows/dong-bo-365.yml`.

## Khi có sự cố
- Nút "365" đỏ hoặc workflow báo đỏ (GitHub gửi thư): bấm nút xem lý do. Thường gặp: *secret hết hạn* (tạo secret mới ở Entra, cập nhật `M365_CLIENT_SECRET`) · *403* (quản trị chưa bấm Grant admin consent) · *404* (sai đường dẫn / liên kết) · *thiếu cột bắt buộc* (ai đó đổi tên cột trong Excel) · *quá 30 chuyến mới* (chọn nhầm sheet hoặc cột lệch).
- Sửa file Excel cho đúng rồi lưu lại là lần sau tự đọc lại. Muốn đọc lại ngay dù file chưa đổi: Run workflow với tick **Chạy lại**.
- Dữ liệu ghi nhầm: các thay đổi nằm ở nhật ký của phiếu chuyến (tài khoản `dongbo365`); sửa lại bằng tay trên web.

## Mở rộng sau này
Cùng khuôn (tải file 365 → đọc bảng → ghi qua quy tắc sẵn có của web) sẽ dùng được cho các file khác (sản lượng thực tế, kế hoạch, tồn kho): mỗi nguồn một workflow / một dòng trong bảng `dong_bo_365`.
