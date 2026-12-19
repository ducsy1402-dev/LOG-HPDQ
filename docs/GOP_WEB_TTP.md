# Gộp web B (Kiểm tra tồn xuất / Logistics Control Center, thép dài) thành nút "Điều hành TTP"

Ngày 19/12/2026, theo yêu cầu anh Sỹ: gộp nguyên web B của đồng nghiệp, **giữ nguyên thuật toán của cả hai web**, trước mắt chỉ gộp vào, rồi báo trùng lặp / xung đột để chọn cách xử lý.

## Đã làm (giai đoạn 1: gộp, chưa hợp nhất dữ liệu)
- Nút **Điều hành TTP** nằm cạnh **Điều hành kho bãi CTH** ở tab Khai thác kho bãi › Kho hàng kiện (`pages/kho/Kho.jsx`).
- Mã web B nằm nguyên ở `public/ttp/` (JS, CSS, xlsx.js, supabase.js, ảnh). **Chỉ sửa 3 chỗ, không đụng logic**: (1) đường dẫn ảnh `/assets/…` đổi thành `assets/…` (index.html, style.css); (2) bỏ `pwa.js`, ẩn nút "Cài ứng dụng" riêng của B (web chính đã là ứng dụng cài được); (3) bỏ thẻ manifest / biểu tượng riêng. Không chép `sw.js`, `manifest`, biểu tượng của B.
- `pages/kho/DieuHanhTTP.jsx`: khung toàn màn hình chứa `<iframe src="/ttp/index.html">`. Khung dựng một lần khi mở lần đầu rồi chỉ ẩn / hiện, nên đóng hộp không mất dữ liệu đang nhập trong B (F5 cả trang thì mất). Esc hoặc mũi tên đóng.
- `public/sw.js` (web chính): bỏ qua mọi địa chỉ `/ttp/` (xem xung đột 5).
- **Độc lập hoàn toàn**: B có đăng nhập riêng và Supabase riêng (`iqrdixtifyeygulztknc`, bảng `lsc_*`), không đọc / ghi dữ liệu của web chính. Hướng dẫn của B: `docs/ttp/HUONG_DAN_goc.txt`.
- Chưa chạy thử được với Supabase của B (container không ra được host đó). Đã thử: khung mở, ảnh nền và logo hiện, 7 tab dựng giao diện không lỗi JS, đóng / mở lại giữ trạng thái.

## Web B gồm những gì
Tab: Dashboard · Kiểm tra xuất & hàng thiếu · Order hàng (cho tàu) · Phân bổ tồn tàu / xe · Kế hoạch xuất & tồn · Quản lý vị trí (Cán → Cửa → Vị trí) · Xuất kho thực tế · Nhập dữ liệu (Excel) · Tài khoản.
Dữ liệu: tồn kho theo mã Material (SAP) + ngày sản xuất + vị trí; nhu cầu xuất theo lệnh (PO, tàu / xe); order hàng; kế hoạch xuất bán theo ngày; xuất bán theo hình thức vận chuyển; sức chứa. Lưu thành MỘT khối trạng thái dùng chung (RPC `lsc_save_state`, có số phiên bản chống sửa đồng thời), quyền Admin / Viewer (`lsc_members`). Khối lượng lưu bằng **kg**, hiển thị tấn.

## A. Trùng lặp chức năng với web chính
| # | Web B | Web chính | Mức |
|---|---|---|---|
| 1 | Lệnh xuất tàu / xe, Order hàng cho tàu, Phương tiện có lệnh | Linetime tàu cập bến, Phiếu chuyến (hàng, khối lượng), Khai thác theo tàu | Cao: hai nơi khai tàu riêng, không đối chiếu được |
| 2 | Tồn kho theo Material + ngày sản xuất, nhập từ Excel (ảnh chụp tồn, thay cả bảng) | Sổ kho gian / lô, tồn theo sổ (`tonDau.js`: tồn đầu ngày mới nhất + nhập xuất cộng trừ) | Cao: hai mô hình tồn khác nhau, số tồn thép dài sẽ lệch |
| 3 | Quản lý vị trí Cán → Cửa → Vị trí, sơ đồ kho mô phỏng | Khai báo & quy hoạch gian / lô, Overview, Sơ đồ CTH | Trung bình |
| 4 | Kế hoạch xuất & tồn theo ngày (xuất trong ngày, lũy kế, KH tháng, tồn, sức chứa, tồn an toàn) | Kế hoạch xuất / nhập kho, Kế hoạch Cảng theo ngày, biểu đồ Kế hoạch xuất hàng HRC, Kế hoạch dài hạn | Cao: kế hoạch xuất nhập hai nơi |
| 5 | Xuất bán theo hình thức vận chuyển (đường biển / đường bộ), tiến độ so KH tháng | Sản lượng thực tế cảng (đường biển), Đường bộ nhập / xuất, mục tiêu tháng | Cao |
| 6 | Tuổi tồn (FIFO theo ngày sản xuất), số ngày còn chứa được, sức chứa | Dự báo tồn "đầy sau", Phân loại tồn, sức chứa khả dụng gian / lô | Trung bình |
| 7 | Xuất kho thực tế (đối chiếu rồi áp dụng xuất kho) | Nhập / Xuất / Điều chuyển kho, sổ kho | Cao: xuất kho ghi ở hai nơi |
| 8 | Dashboard tồn kho & lệnh xuất | Tổng quan | Thấp |
| 9 | Nhập dữ liệu Excel (nhu cầu xuất, tồn) | Dán nhanh / Excel ở nhiều hộp | Thấp |
| 10 | Tài khoản Admin / Viewer, đăng nhập riêng | Phân quyền (Quyền xem, 13 mục chỉnh sửa, Quản trị) | Cao: hai bảng quyền, hai lần đăng nhập |
| 11 | Quy cách thép, mác thép, Cán 1–3 (trong mã) | Danh mục hàng hóa (tên hàng / loại / nhóm), Danh mục kho bãi | Trung bình: hai bộ tên hàng và tên vị trí |

## B. Xung đột kỹ thuật
1. **Hai CSDL khác nhau** (Supabase B và Supabase chính): không có khóa chung; hai lần đăng nhập; dữ liệu B không vào sao lưu Excel của web chính. Cơ chế lưu khác nhau (B: một khối trạng thái có số phiên bản, báo lỗi khi hai người sửa cùng lúc; chính: bảng riêng từng loại).
2. **Cùng nguồn gốc (origin) khi nhúng**: mã B chạy cùng tên miền với web chính nên về nguyên tắc đọc được `localStorage` của web chính, kể cả phiên đăng nhập. Khóa phiên hai bên khác tên nên không đè nhau. Đã rà mã B chỉ gọi tới Supabase B; vẫn nên tách tên miền (đề xuất B2).
3. **Đơn vị**: B lưu **kg**, web chính tính **tấn**. Chưa nối dữ liệu thì không sao; khi nối phải đổi đơn vị một chiều.
4. **Tên gọi / mã**: B dùng Material SAP, "Cán 1–3", "Cửa"; web chính dùng tên hàng / gian / lô / bãi. Chưa có bảng ánh xạ.
5. **PWA / service worker**: B có `sw.js` và `manifest` phạm vi `/`, trùng tên và phạm vi với web chính; cũng có thể ghi đè trang chủ đã lưu của web chính. Đã xử lý: không chép phần này, web chính bỏ qua `/ttp/`.
6. **Đường dẫn tuyệt đối** `/assets`, `/icons` của B trùng thư mục `assets`, `icons` của web chính: đã đổi sang đường dẫn tương đối trong `/ttp/`.
7. **Giao diện**: B có giao diện riêng (nền ảnh, nút, chữ khác), không theo chế độ sáng / tối, không có Ctrl+K, chuông cảnh báo của web chính.
8. **Nút "Xem dữ liệu mẫu"** trong B dễ gây nhầm với dữ liệu thật.
9. **Rủi ro vận hành**: dữ liệu B nằm ở một project Supabase khác, chưa rõ ai giữ quyền quản trị và có sao lưu chưa (bài học xóa nhầm project 12/11).

## C. Đề xuất xử lý (chờ anh Sỹ chọn)
**B1. Giữ độc lập như hiện nay** (làm xong): không rủi ro cho cả hai web; chấp nhận hai đăng nhập và số liệu riêng.
**B2. Tách tên miền cho B** (khuyên làm sớm, nhỏ): đưa `public/ttp` lên một dự án Cloudflare Pages riêng, web chính chỉ đổi một dòng địa chỉ trong `DieuHanhTTP.jsx`; hết xung đột 2, 5, 6.
**B3. Hợp nhất từng phần, mỗi phần phải chốt "nguồn gốc" (nơi nhập số liệu, nơi kia chỉ đọc):**
- Tàu và lệnh xuất (1): web chính là nguồn (Linetime); B đọc danh sách chuyến để làm Order hàng.
- Tồn kho (2, 6, 7): chốt một nguồn tồn thép dài, hoặc giữ ảnh chụp của B cho điều độ ngắn hạn và so với sổ kho chính, hiện chênh lệch.
- Kế hoạch xuất bán, xuất đường biển / đường bộ (4, 5): nhập một nơi, nơi kia đọc.
- Tài khoản (10): B dùng Phân quyền của web chính (phải sửa tầng đăng nhập và quyền của B, đụng tới mã B).
- Vị trí / Danh mục (3, 11): lập bảng ánh xạ Cán / Cửa / Material với gian / lô / tên hàng.
**B4. Làm lại B theo kiểu web chính** (React, cùng CSDL): sạch nhất nhưng tốn công nhất và chạm tới thuật toán, trái yêu cầu hiện tại; chỉ nên làm cho phần đã chốt hợp nhất.
