# Đồng bộ timeline tàu cập từ 365 (tự động, chạy nền)

Mục tiêu: file Excel **timeline tàu cập** lưu trên tài khoản chung của tổ điều độ (365). Cứ **5 phút** một lần (GitHub có thể trễ vài phút), một máy chủ nền (GitHub Actions) đọc file, **thêm tàu mới, cập nhật tàu đã có và xóa tàu không còn trong file mà chưa có dữ liệu thực tế** (xem mục "Tự xóa" bên dưới) trong Linetime, kể cả khi không ai mở web. Trang Linetime có nút **"365 · …"** báo lần cuối đồng bộ, thêm / cập nhật bao nhiêu chuyến, dòng nào lỗi.

## Cách hoạt động
- Web KHÔNG giữ mật khẩu 365 và không ghi gì lên 365. Có **hai cách lấy file** (chọn một):
  - **Cách 1 (khuyên dùng khi không phải quản trị 365): liên kết chia sẻ công khai.** Chia sẻ file ở chế độ "Bất kỳ ai có liên kết đều xem được", máy chủ nền tải file qua liên kết đó. Không cần đăng ký ứng dụng, không cần quản trị. Đổi lại: ai có liên kết đều xem được file (nội dung chỉ là lịch tàu), nên chỉ để liên kết ở GitHub Secrets.
  - **Cách 2: ứng dụng Entra ID** (quyền chỉ ĐỌC, cần quản trị 365 bấm cho phép). Chặt hơn vì không cần công khai file.
- Đọc đúng **form mẫu của nút Dán nhanh bảng tàu** (BẾN · TÊN TÀU · DRAFT · LOA · DWT · GEAR · HÀNG NHẬP · HÀNG XUẤT · KHỐI LƯỢNG · CAM KẾT · DEM/day · PT. Vận chuyển · Kho-Bãi · PT. Kho Bãi · LAYTIME · LSD · Ghi chú · ETA · ETB · ETD), cùng quy tắc khớp chuyến: cùng tên tàu và cùng lần cập thì **cập nhật**, không có thì **thêm mới**; tàu TBA khớp theo bến + hướng + khối lượng.
- **An toàn**: chỉ xóa chuyến theo đúng quy tắc "Tự xóa" bên dưới (chuyến đã có dữ liệu thực tế không bao giờ bị xóa); chỉ ghi các ô CÓ nội dung trong Excel (ô trống không xóa dữ liệu trên web); không đụng mốc giờ thực tế (ATB, ATD…); dòng lỗi bị bỏ qua và báo lại (các dòng đúng vẫn ghi); sai cấu trúc bảng (mất dòng tiêu đề, thiếu cột bắt buộc) thì không ghi gì; một lần định thêm hơn 30 chuyến mới thì dừng để người xem lại (phòng chọn nhầm sheet).
- Chỉ xử lý khi file **có thay đổi** (so dấu phiên bản eTag của 365; với liên kết công khai thì so dấu vân tay nội dung file). Vì vậy số anh sửa tay trên web không bị ghi đè lại mỗi 5 phút; chỉ khi file Excel được lưu lại thì các ô có nội dung trong file mới được áp lại lên web.
- Giờ trong file là giờ Việt Nam (máy chủ nền đã đặt múi giờ Asia/Ho_Chi_Minh).

## Cài đặt (làm một lần)

### 1. Chuẩn bị file Excel
- Một sheet có dòng tiêu đề đúng tên cột của bảng mẫu (có thể có vài dòng tiêu đề trang phía trên, web tự tìm dòng tiêu đề trong 30 dòng đầu). Ngày / giờ để dạng ngày giờ của Excel hoặc dạng chữ dd/mm/yyyy hh:mm (hiển thị thế nào thì web đọc thế đó).
- Lưu trong OneDrive của tài khoản chung của tổ điều độ (hoặc thư viện SharePoint). Không đổi tên cột sau khi cài.

### 2A. Cách 1: liên kết chia sẻ công khai (không cần quản trị) → nhảy sang bước 4
1. Mở file trên OneDrive / SharePoint, bấm **Chia sẻ** › bấm dòng cài đặt liên kết › chọn **Bất kỳ ai** › quyền **Chỉ xem** (không cho sửa) › Áp dụng › **Sao chép liên kết**.
2. Dán liên kết đó vào GitHub Secret `M365_LIEN_KET_CONG_KHAI` (bước 6). Không cần các bước 2B và 3.
3. Muốn ngừng chia sẻ: ở OneDrive vào Quản lý quyền truy cập của file và xóa liên kết (đồng bộ sẽ báo lỗi 403/404 và dừng). Đổi tên hay chuyển file sang thư mục khác thì liên kết vẫn dùng được; xóa file thì không.
4. Liên kết "Bất kỳ ai" có thể bị quản trị tắt hoặc đặt hạn dùng: hết hạn thì tạo liên kết mới và cập nhật secret.

### 2B. Cách 2: đăng ký ứng dụng ở Microsoft Entra ID (cần quản trị 365, khoảng 10 phút)
1. Vào https://entra.microsoft.com › **Identity › Applications › App registrations › New registration**. Tên: `LOG-HPDQ dong bo`, loại tài khoản: *Single tenant*. Bấm Register.
2. Ở trang ứng dụng, chép **Application (client) ID** và **Directory (tenant) ID**.
3. **Certificates & secrets › New client secret** (hạn 24 tháng) › chép ngay cột **Value** (chỉ hiện một lần).
4. **API permissions › Add a permission › Microsoft Graph › Application permissions** › chọn **Files.Read.All** › Add › bấm **Grant admin consent** (nút cần quản trị 365).
   - Muốn chặt hơn (chỉ đọc đúng một site SharePoint): dùng **Sites.Selected** thay Files.Read.All rồi quản trị cấp quyền cho riêng site đó.
5. Ghi nhớ ngày hết hạn của secret để tạo mới trước khi hết hạn (hết hạn thì nút "365" ở Linetime báo đỏ).

### 3. (Chỉ cách 2) Chỉ cho máy chủ nền biết file nằm ở đâu (chọn MỘT cách)
- **OneDrive của tài khoản chung**: `M365_NGUOI_DUNG` = email tài khoản (VD `to-dieu-do@congty.com`), `M365_DUONG_DAN` = đường dẫn trong OneDrive (VD `/Điều độ/Timeline tàu cập.xlsx`).
- **Thư viện SharePoint**: `M365_DRIVE_ID` + `M365_DUONG_DAN` (quản trị lấy Drive ID bằng Graph Explorer: `/sites/{site}/drives`).
- **Liên kết chia sẻ**: ở Excel bấm Share › Copy link (người trong tổ chức), dán vào `M365_LIEN_KET`.
- Nếu file có nhiều sheet, đặt `M365_SHEET` = tên sheet (để trống = sheet đầu tiên có dữ liệu).

### 4. Tạo tài khoản dành riêng cho việc đồng bộ trên web
- Đăng nhập web bằng quản trị › **Phân quyền › Thêm tài khoản**: tên đăng nhập `dongbo365`, mật khẩu mạnh (nút tạo ngẫu nhiên), **không** tick Quản trị. Quyền xem: *Linetime tàu cập bến*. Quyền chỉnh sửa: chỉ tick **Linetime**. (Mọi thay đổi của nó hiện ở nhật ký với tên tài khoản này.)

### 5. Chạy SQL 42 trong Supabase
- Chép `sql/42_dong_bo_365.sql` vào Supabase › SQL Editor › Run (tạo bảng báo trạng thái).

### 6. Khai báo bí mật ở GitHub
Kho `ducsy1402-dev/LOG-HPDQ` › **Settings › Secrets and variables › Actions › New repository secret**:

| Tên | Giá trị |
|---|---|
| `M365_LIEN_KET_CONG_KHAI` | **Cách 1**: liên kết "Bất kỳ ai" ở bước 2A. Có giá trị này thì máy chủ dùng cách 1 và bỏ qua ba dòng Entra bên dưới |
| `M365_TENANT_ID`, `M365_CLIENT_ID`, `M365_CLIENT_SECRET` | cách 2, từ bước 2B |
| `M365_NGUOI_DUNG` + `M365_DUONG_DAN` (hoặc `M365_DRIVE_ID` + `M365_DUONG_DAN`, hoặc `M365_LIEN_KET`) | từ bước 3 |
| `M365_SHEET` | tên sheet (không bắt buộc; để trống = sheet đầu tiên có dữ liệu) |
| `DONG_BO_EMAIL` | `dongbo365` |
| `DONG_BO_MAT_KHAU` | mật khẩu tài khoản ở bước 4 |

### 7. Chạy thử rồi bật tự động
1. Tab **Actions › Đồng bộ timeline tàu từ 365 › Run workflow**, để nguyên tick **Chỉ xem thử** › Run. Mở lần chạy, xem log: nó liệt kê sẽ thêm / cập nhật dòng nào, dòng nào lỗi, **chưa ghi gì vào web**.
2. Thấy đúng thì chạy lại, **bỏ tick** Chỉ xem thử: ghi thật. Mở Linetime xem tàu mới và nút "365 · …".
3. Bật chạy định kỳ: **Settings › Secrets and variables › Actions › Variables › New repository variable** `DONG_BO_BAT` = `true`. Muốn tạm dừng: xóa biến này (hoặc đổi khác `true`).

Lưu ý: GitHub chỉ chạy lịch từ nhánh `main`, nên chức năng này hoạt động sau khi mã được đẩy lên `main`. Thời gian chạy của GitHub có thể trễ vài phút. Kho riêng tư có hạn mức 2.000 phút Actions mỗi tháng: lịch 30 phút một lần dùng khoảng 1.500 phút. Muốn thưa hơn, sửa dòng `cron` trong `.github/workflows/dong-bo-365.yml`.

## Quy tắc cập nhật file Excel (để đồng bộ đúng)
1. **Giữ nguyên dòng tiêu đề và tên cột**: không đổi tên, thêm, xóa hay gộp ô ở vùng bảng; chỉ một sheet dữ liệu (đúng sheet đã khai báo ở `M365_SHEET`); định dạng .xlsx, không đặt mật khẩu.
2. **Mỗi dòng là MỘT lần cập bến của một tàu theo MỘT hướng.** Chuyến được nhận ra bằng **tên tàu + hướng (nhập / xuất)**. Tàu dỡ hàng nhập rồi nhận hàng xuất đi luôn thì ghi **hai dòng** (một dòng Hàng nhập, một dòng Hàng xuất): web hiểu là hai chuyến riêng. Tàu quay lại lần sau (ETA cách xa, tàu cũ đã rời) thì **thêm dòng mới**, đừng sửa đè dòng của lần cũ.
3. **Gõ nhầm tên tàu**: sửa lại tên trong file, web tự nhận ra là **đổi tên** (không thêm chuyến mới) khi chuyến cũ cùng **bến + hướng + khối lượng**, ETA lệch dưới 3 ngày, tên chỉ khác vài ký tự và chỉ có một ứng viên. Nếu đồng thời sửa cả bến / khối lượng / ETA hoặc đổi sang tên khác hẳn thì là chuyến mới. Tàu chưa rõ tên ghi `TBA` (khớp theo bến + hướng + khối lượng).
4. **Cột LOẠI DÒNG (không bắt buộc)**, nằm cuối bảng:
   - **Để trống**: chuyến bình thường.
   - **NHÁP**: phương án xếp thử, web **bỏ qua hẳn** dòng này.
   - **SHIFT**: tàu chuyển bến. Đặt ở **vị trí nào cũng được** (trên, dưới hay xa dòng chính), chỉ cần cùng **tên tàu** (anh Sỹ 25/12/2026: KHÔNG bắt buộc ETB của SHIFT nằm trong khoảng ETB – ETD của chuyến; tàu có nhiều chuyến thì gắn vào chuyến có khoảng chứa giờ đó, không có thì chuyến có ETB gần nhất); **BẾN** = bến mới, **ETB** = giờ cập bến mới, các cột khác bỏ trống. Web ghi thành "chuyển bến" của chuyến (như nút Shifting trên Linetime), không tạo chuyến mới; tàu chuyển nhiều lần thì nhiều dòng SHIFT. Giờ rời bến cũ web tự đặt = giờ cập bến mới trừ 1 giờ.
   - Ngoài ba giá trị trên: dòng báo lỗi.
5. **Hai dòng cùng tên tàu, cùng hướng, ETA gần nhau (dưới 3 ngày) mà không đánh dấu NHÁP / SHIFT** thì web coi là cùng một chuyến, chỉ ghi dòng có ETA gần chuyến đang có nhất, dòng kia báo "Trùng chuyến… bỏ qua". Hãy đánh dấu NHÁP hoặc SHIFT cho đúng.
   - **Cùng tên tàu + hướng nhưng ETA cách xa nhau (từ 3 ngày trở lên, không cùng lần cập, VD 17/12 và 29/12)** là HAI chuyến khác nhau: chuyến đang có giữ dòng có ETA gần nhất, dòng còn lại được **thêm thành chuyến mới** (mã chuyến cấp tiếp), không bị bỏ qua.
   - Ô **BẾN** chỉ ghi một bến (VD `3`) thì web xóa luôn bến phụ cũ của chuyến (không còn hiện `B03/HH3`); tàu cập hai bến ghi `3/5`.
6. **Xếp thử nên làm ở sheet riêng** (hoặc bản sao file), xong mới chép phương án cuối vào sheet chính. Web đọc file mỗi 30 phút nên đang xếp dở trong sheet chính thì web lấy luôn bản dở lên Linetime.
7. **Bắt buộc mỗi dòng**: Bến (đúng mã như B01…B11, TL, HH2…), Tên tàu, Hàng nhập HOẶC Hàng xuất (không cả hai), Khối lượng (số), ETA, ETB, ETD (ETD trống thì cần Số ngày làm hàng). Ngày giờ dạng dd/mm/yyyy hh:mm. Dòng thiếu / sai bị bỏ qua và báo ở nút "365" trên Linetime; các dòng đúng vẫn ghi.
8. **Ô trống = không đổi gì** (không xóa dữ liệu trên web). Muốn xóa một giá trị thì xóa trên web. **Xóa một dòng ở file không xóa chuyến trên web**; chuyến còn trên web mà file không có dòng nào nhận được liệt kê ở nút "365" (mục "Chuyến còn trên web…") để người điều độ tự xử lý.
9. **Mốc thực tế (NOR, ATB, ATD…) không điền ở file**: nhập trên web.
10. **Sửa tay trên web và file cùng tồn tại (sau khi chạy `sql/43_file_goc_dong_bo.sql`)**: web nhớ giá trị file ở lần đồng bộ trước, nên mỗi lần file đổi chỉ lấy những **ô file thật sự đổi** so với lần trước. Ô file không đổi thì giá trị anh sửa tay trên web được giữ nguyên. Ô nào anh đổi trong file thì file thắng. Chưa chạy SQL 43 thì như cũ: mọi ô file khác web đều bị file ghi đè.
11. Thêm quá 30 chuyến mới một lần thì dừng để người xem lại (phòng chọn nhầm sheet).
12. **Lưu file xong chờ tối đa khoảng 30–40 phút** là web tự cập nhật. Cần ngay: GitHub › Actions › Đồng bộ timeline tàu từ 365 › Run workflow, bỏ tick "Chỉ xem thử".
13. **Liên kết công khai**: đổi tên hoặc chuyển file sang thư mục khác thì liên kết vẫn dùng được; xóa file, tải lên bản sao mới hoặc thu hồi liên kết thì phải tạo liên kết mới và cập nhật secret `M365_LIEN_KET_CONG_KHAI`. Không "Lưu thành bản sao".

## Khi có sự cố
- Nút "365" đỏ hoặc workflow báo đỏ (GitHub gửi thư): bấm nút xem lý do. Thường gặp: *liên kết công khai bị thu hồi / hết hạn (báo 403, 404 hoặc "trả về trang web")* · *secret hết hạn* (tạo secret mới ở Entra, cập nhật `M365_CLIENT_SECRET`) · *403* (quản trị chưa bấm Grant admin consent) · *404* (sai đường dẫn / liên kết) · *thiếu cột bắt buộc* (ai đó đổi tên cột trong Excel) · *quá 30 chuyến mới* (chọn nhầm sheet hoặc cột lệch).
- Sửa file Excel cho đúng rồi lưu lại là lần sau tự đọc lại. Muốn đọc lại ngay dù file chưa đổi: Run workflow với tick **Chạy lại**.
- Dữ liệu ghi nhầm: các thay đổi nằm ở nhật ký của phiếu chuyến (tài khoản `dongbo365`); sửa lại bằng tay trên web.

## Mở rộng sau này
Cùng khuôn (tải file 365 → đọc bảng → ghi qua quy tắc sẵn có của web) sẽ dùng được cho các file khác (sản lượng thực tế, kế hoạch, tồn kho): mỗi nguồn một workflow / một dòng trong bảng `dong_bo_365`.

## Tự xóa chuyến không còn trong file (anh Sỹ 25/12/2026)
Ngoại lệ có chủ đích của quy tắc "không xóa dữ liệu", chỉ cho trường hợp này. Chuyến **còn trên web mà file không có dòng nào nhận** (không khớp theo tên tàu + hướng) và **chưa có dữ liệu thực tế** thì bị **XÓA ngay** (không chờ, không hủy):
- Chuyến **KHÔNG bị xóa** (chỉ gắn cờ "Ngoài lineup 365" để người điều độ quyết định): đã có mốc thực tế (NOR, ATB, bắt đầu / kết thúc làm hàng, ATD), đã có tấn làm hàng, hoặc còn khoảng dừng, sự kiện, trả hàng, sổ kho đi kèm; chuyến đã rời bến, đã hủy; chuyến vừa tạo dưới 30 phút (thêm tay, chờ kịp ghi vào Excel).
- **Chốt chặn**: một lần xóa quá 20 chuyến (biến GitHub `GIOI_HAN_XOA` đổi được) thì không xóa chuyến nào và báo trên nút 365 (nghi file đọc sai: sai sheet, thiếu dòng). Không kiểm tra được dữ liệu đi kèm của chuyến (lỗi CSDL) thì không xóa. File sai cấu trúc thì không ghi và không xóa gì.
- Nút **365** hiện danh sách chuyến đã xóa ở lần xử lý gần nhất và log chạy ghi từng chuyến. Chạy tay ở chế độ xem thử chỉ liệt kê "SẼ XÓA", không xóa. Sao lưu hằng ngày lên Google Drive (docs/VAN_HANH.md) là lưới an toàn cuối.
- **Chuyến thêm tay trên web mà không có trong Excel sẽ bị xóa ở lần đồng bộ sau** (sau 30 phút, nếu chưa có dữ liệu thực tế): muốn giữ thì ghi tàu vào Excel.
- Chỉ chạy khi file Excel được lưu lại (file không đổi thì bỏ qua như trước).
- **Đổi tên tàu** trong Excel (không phải gõ nhầm vài chữ) = chuyến mới; chuyến cũ chưa có dữ liệu thực tế bị xóa, chuyến cũ đã có dữ liệu thực tế được giữ và gắn cờ. Gõ nhầm tên vài chữ, hoặc TBA đổi thành tên thật (giữ nguyên bến, hướng, khối lượng) thì web tự nhận ra là cùng chuyến và chỉ đổi tên.
- Tàu hủy khi **đã có dữ liệu thực tế**: ghi `HỦY` vào cột LOẠI DÒNG (hoặc hủy trên web); tàu chưa cập: xóa dòng, web tự xóa chuyến.

## Lịch chạy 5 phút: GitHub KHÔNG đảm bảo (25/12/2026)
Lịch `*/5 * * * *` trong workflow chỉ là **yêu cầu**: GitHub tự ý trễ hoặc bỏ lượt chạy theo lịch. Nhật ký thực tế (kho này) cho thấy các lần chạy theo lịch cách nhau **5–7 tiếng** chứ không phải 30 phút hay 5 phút, nên nút 365 báo "3 giờ trước". Muốn đúng 5 phút phải do một **bộ hẹn giờ bên ngoài gọi workflow** (`workflow_dispatch` đã có sẵn). Cách dễ nhất, miễn phí:
1. **Tạo khóa GitHub chỉ có quyền chạy workflow**: github.com › Settings (tài khoản) › Developer settings › Personal access tokens › **Fine-grained tokens** › Generate new token. Đặt tên `dong-bo-365`, hết hạn 1 năm, **Repository access = Only select repositories › `LOG-HPDQ`**, **Permissions › Repository permissions › Actions = Read and write** (mục khác để No access). Bấm Generate và chép khóa (chỉ hiện một lần).
2. Vào **cron-job.org** (đăng ký miễn phí) › **Create cronjob**: Title `Đồng bộ 365`; URL `https://api.github.com/repos/ducsy1402-dev/LOG-HPDQ/actions/workflows/dong-bo-365.yml/dispatches`; Execution schedule: **Every 5 minutes**. Tab **Advanced**: Request method **POST**; Headers: `Authorization` = `Bearer <khóa vừa chép>`, `Accept` = `application/vnd.github+json`, `X-GitHub-Api-Version` = `2022-11-28`, `Content-Type` = `application/json`; Request body: `{"ref":"main","inputs":{"chi_xem_thu":"false","chay_lai":"false"}}`. Lưu (Save) rồi bấm **Test run**: kết quả **204 No Content** là đúng.
3. Kiểm tra: tab Actions của kho phải hiện các lần chạy **"workflow_dispatch"** cách nhau 5 phút; nút 365 trên Linetime hiện "vừa xong / x phút trước".
Giữ nguyên lịch trong workflow làm dự phòng. Hai nguồn gọi cùng lúc không sao (workflow xếp hàng, không chạy chồng). Khóa chỉ cho phép chạy workflow của đúng kho này; hết hạn thì tạo khóa mới và thay trong cron-job.org.

