# Mã chuyến cho file Excel lineup (Power Automate + Office Script)

> Anh Sỹ 24/12/2026. Mục đích: mỗi dòng tàu trong Excel lineup trên 365 có một **MÃ CHUYẾN cố định**, để web ghép đúng chuyến dù nhân viên đổi tên tàu, ETA, bến, khối lượng liên tục.

## A. NGUYÊN TẮC

1. **Mã là giá trị cố định, không phải công thức.** Công thức tính lại khi sửa ô nên mã sẽ đổi theo; mã chỉ có ích khi không bao giờ đổi.
2. **Mã được gán MỘT LẦN, tự động, bởi một "máy cấp số" duy nhất** (Office Script chạy bởi Power Automate mỗi 5 phút). Nhân viên **không gõ mã**: không gõ nhầm, không trùng.
3. **Máy chỉ làm một việc:** dòng nào đã có TÊN TÀU mà ô MÃ CHUYẾN còn trống thì ghi mã tiếp theo (`LT26-0001`, `LT26-0002`…). Không sửa ô khác, không xóa gì, chạy lại bao nhiêu lần cũng an toàn.
4. **Mã đi theo dòng:** sắp xếp, chèn, kéo dòng đi chỗ khác thì mã vẫn nằm trên dòng đó. Đổi tên tàu / ETA / bến / khối lượng không ảnh hưởng mã.
5. **Web ghép chuyến theo mã trước, theo tên tàu sau.** Dòng có mã: web tìm chuyến mang mã đó (đổi tên thì chỉ đổi tên chuyến, không sinh chuyến mới). Dòng chưa có mã (hoặc chuyến cũ chưa có mã): ghép theo tên tàu như hiện nay và gắn mã vào chuyến.
6. **Tàu bỏ lineup:** (a) tàu **chưa có dữ liệu thực tế** (chưa NOR / ATB, chưa nhập sự kiện): xóa dòng khỏi Excel, **web tự XÓA chuyến trong vòng ~5 phút** sau khi file được lưu (anh Sỹ 25/12/2026); (b) tàu **đã có dữ liệu thực tế** (đã đến neo, cập bến, làm hàng…): web KHÔNG tự xóa (chỉ gắn cờ "Ngoài lineup"), muốn hủy thì ghi `HỦY` vào cột LOẠI DÒNG hoặc hủy trên web.
7. **Copy dòng để làm chuyến mới thì xóa ô mã của dòng copy**, máy sẽ gán mã mới. Hai dòng cùng mã thì web báo lỗi ở dòng sau (không ghi đè), Excel tô màu hai ô trùng.

## B. CHUẨN BỊ (làm một lần, có thể nhờ IT hỗ trợ)

**Điều kiện:** file lineup nằm trên **OneDrive for Business hoặc SharePoint** (không phải file nằm trong máy); tài khoản có **Microsoft 365 Business/Enterprise** có Excel trên web, Power Automate và **Office Scripts**.
Nếu trong Excel trên web không thấy thẻ **Automate (Tự động hóa)** thì quản trị 365 vào Microsoft 365 admin center > Settings > Org settings > **Office Scripts** và bật "Let users automate their tasks in Office on the web" (và cho phép chạy bằng Power Automate).

**Bước 1 – Đổi bảng tàu thành Table**
1. Mở file lineup bằng **Excel trên web** (hoặc Excel máy).
2. Chọn một ô trong bảng tàu (từ dòng tiêu đề BẾN, TÊN TÀU, … tới dòng tàu cuối) → **Insert › Table**, tick "My table has headers" → OK.
3. Chọn một ô trong bảng → thẻ **Table Design › Table Name** → đặt tên **`BangTau`** (đúng chữ, không dấu cách).
   *(Chuyển thành Table không làm đổi vị trí ô nên đồng bộ về web vẫn đọc bình thường.)*

**Bước 2 – Thêm cột MÃ CHUYẾN**
1. Ở bên **phải cùng** của bảng, gõ tiêu đề **`MÃ CHUYẾN`** (đúng chữ). Table tự mở rộng thêm cột.
2. Tô màu cảnh báo trùng: chọn cả cột MÃ CHUYẾN → **Home › Conditional Formatting › Highlight Cells Rules › Duplicate Values** → màu đỏ. Từ đây hai ô trùng mã sẽ đỏ.
3. (Tùy chọn) khóa cột mã cho nhân viên: Review › Protect Sheet, mở khóa các cột khác. Không bắt buộc.

**Bước 3 – Tạo Office Script**
1. Thẻ **Automate › New Script** (Tự động hóa › Tập lệnh mới).
2. Xóa nội dung mẫu, mở file `docs/office-script/GanMaChuyen.ts` (gửi kèm), **copy toàn bộ dán vào**.
3. Ở đầu script có 3 dòng cần đúng với file: `TEN_BANG = "BangTau"`, `COT_TEN_TAU = "TÊN TÀU"`, `COT_MA = "MÃ CHUYẾN"`.
4. Bấm **Save script**, đặt tên **`GanMaChuyen`**.
5. Bấm **Run** thử: ô MÃ CHUYẾN của mọi dòng có tên tàu được điền `LT26-0001`, `LT26-0002`… Dòng nhật ký báo "Đã gán N mã mới". Chạy lần nữa: báo "Không có dòng nào thiếu mã".

**Bước 4 – Cho chạy tự động bằng Power Automate**
1. Vào **make.powerautomate.com** (đăng nhập tài khoản công ty) › **Create › Scheduled cloud flow**.
2. Đặt tên **"Gán mã chuyến lineup"**, bắt đầu hôm nay, **Repeat every 5 Minute** → Create.
3. Bấm **+ New step** › tìm **"Excel Online (Business)"** › chọn hành động **"Run script"**.
4. Điền: **Location** (OneDrive for Business hoặc tên site SharePoint) · **Document Library** (OneDrive/Documents…) · **File** (bấm biểu tượng thư mục, chọn file lineup) · **Script** chọn `GanMaChuyen`.
5. **Save**. Bấm **Test › Manually › Run flow** để chạy thử một lần; kết quả "Succeeded" là đạt.
6. Dùng **tài khoản ổn định** (tài khoản dịch vụ của tổ điều độ) để làm chủ flow; nếu chủ flow nghỉ việc / đổi mật khẩu thì flow dừng.
   *Không có Power Automate: vẫn dùng được, mỗi khi thêm tàu bấm Automate › Run script `GanMaChuyen` (mất 2 giây).*

## C. VIỆC CỦA WEB (em làm, anh Sỹ chạy SQL)

1. Chạy **`sql/47_ma_chuyen_excel.sql`** trong Supabase › SQL Editor (chỉ thêm 1 cột `voyages.ma_excel` và 1 chỉ mục, không đụng dữ liệu cũ).
2. Em đẩy code lên web (nói "đẩy lên web").
3. **Lần đầu có mã:** các chuyến đã có sẽ được gắn mã ở lần đồng bộ kế tiếp (ghép theo tên tàu như hiện nay). Sau đó web ghép theo mã.
4. Kiểm tra: nút **"Ngoài lineup 365"** trên Linetime không nhiều thêm; nút **365** hiện dòng lỗi nếu có mã trùng.

## D. QUY ĐỊNH CHO NHÂN VIÊN SỬA FILE

| Tình huống | Làm gì |
|---|---|
| Thêm tàu mới | Điền tên tàu, bến, ETA… **Không gõ mã**: trong 5 phút mã tự hiện |
| Đổi tên tàu / ETA / bến / khối lượng | Sửa thẳng ô đó, **mã giữ nguyên** |
| TBA có tên thật | Sửa tên TBA thành tên thật, mã giữ nguyên |
| Tàu bỏ lineup, chưa cập | **Xóa dòng**: web tự xóa chuyến trong ~5 phút |
| Tàu hủy khi đã có giờ thực tế (đã cập / làm hàng) | Ghi `HỦY` ở cột LOẠI DÒNG (web không tự xóa chuyến có dữ liệu thực) |
| Cùng tàu cập lần hai | Dòng mới (ô mã trống), có mã mới |
| Copy dòng để làm tàu khác | **Xóa ô MÃ CHUYẾN** của dòng copy |
| Sắp xếp / chèn / kéo dòng | Thoải mái, mã đi theo dòng |
| Ô mã tô đỏ | Hai dòng trùng mã: xóa ô mã của dòng copy |

## E. LƯU Ý
- Đừng đổi tên cột `MÃ CHUYẾN`, `TÊN TÀU`, `LOẠI DÒNG`; đừng đổi tên Table `BangTau`.
- Mã có dạng chữ (LT26-0001) để Excel không tự đổi thành ngày.
- Sang năm mới (27) mã bắt đầu lại `LT27-0001`; các mã cũ giữ nguyên.
- Mã trùng giữa hai chuyến khác nhau: web từ chối ghi dòng sau và báo lỗi trên nút 365, không ghi đè.
