# Lịch sử thay đổi (tách từ CLAUDE.md)

Mỗi file là một mảng nghiệp vụ; bên trong là các mục theo ngày. Tìm nhanh: `grep -rn "từ khóa" docs/LICH_SU`.

## [Nền tảng, cơ sở dữ liệu, danh mục](01_nen_tang_co_so_du_lieu.md)
- Đây là gì
- Có những phần nào
- ĐÃ BỎ so với web gốc
- Dựng lại CSDL từ đầu
- Cơ sở dữ liệu
- Cách làm việc
- Chạy thử
- Nơi đặt logic
- Đọc ngày giờ: nhận mọi định dạng
- Sửa lỗi 16/11/2026
- Danh mục tổng hợp
- Danh mục hàng hóa: ba tầng Tên hàng → Loại hàng → Nhóm hàng

## [Cảng: Linetime, tàu, dán nhanh, đồng bộ 365](02_cang_linetime_tau.md)
- Quy định màu và mốc giờ
- Bỏ ba màu trạng thái tàu
- Dán nhanh bảng tàu: tàu TBA và mã chuyến
- Dán đè không thêm trùng: tàu đã rời, TBA
- Ẩn cột / bến không dùng
- Line tàu cập chỉ HIỂN THỊ + KÉO THẢ
- Linetime: tự xếp bến và trạng thái theo giờ
- Chốt 09/11/2026: xếp bến
- Chốt 09/11/2026
- Chốt 10/11/2026: giải trùng bến, nhà thầu ở mục tiêu vận tải
- Hàng chờ động
- PDF kế hoạch điều động tàu: xem trước, sửa logo
- Đồng bộ tự động timeline tàu cập từ 365
- Đồng bộ "ba chiều"

## [Sản lượng, mục tiêu, kế hoạch](03_san_luong_ke_hoach.md)
- Mục tiêu sản lượng: hai tab
- Mục tiêu sản lượng › Khai thác cảng: bảng điều khiển
- Kế hoạch tổng hợp: đổi tên nút, Kế hoạch vận tải thành nút, xuất Excel; chỉnh bảng
- Biểu đồ "Kế hoạch xuất hàng" ở Mục tiêu sản lượng
- Mục tiêu vận tải chỉnh lần 3
- Kế hoạch tổng hợp: trang MỚI = trang Mục tiêu sản lượng cũ; trang Kế hoạch tổng hợp bản đầu ĐÃ XÓA
- Biểu đồ "Kế hoạch xuất hàng · HRC" làm lại
- Kế hoạch ngày: xuất kho TRƯỚC khi tàu cập
- Nhập sản lượng theo ngày, tìm nhanh sổ kho
- Dán nhanh sản lượng bằng TÊN HÀNG, thực tế lưu thêm tên hàng gốc, đổi chữ "Nhóm hàng"
- Khai thác theo tàu → biểu đồ Cơ cấu sản lượng theo đơn vị Cảng
- Kế hoạch tổng hợp: giao diện kiểu dashboard
- Sản lượng thực tế: chỉ hiện mục có kế hoạch tháng > 0
- Sản lượng thực tế: sửa lỗi xóa ô không mất + xóa nhanh
- Sản lượng thực tế: dán nhiều nghìn dòng, đọc đủ dữ liệu
- Khai thác theo tàu: quản trị ghi được
- Kế hoạch cấp cao chia xuống kỳ thấp: cột Trung bình

## [Kho bãi, tồn kho, CTH, TTP, SAP](04_kho_bai.md)
- Sơ đồ kho bãi
- Biểu đồ kho: lọc kho / bãi, kỳ Tháng / Quý / Năm, đường tồn các kho / bãi
- Kho: tồn đầu kỳ đặt lại, đơn vị Tấn / Kiện / Khối
- Nút Sửa = bút chì sửa TẠI DÒNG
- Kho hàng kiện: 4 biểu đồ mới
- Kho hàng rời dùng chung biểu đồ mới; tồn đầu không cộng dồn
- Danh mục kho bãi: ô vừa gõ vừa chọn, hàng không trùng giữa hai kho, "Chưa phân bổ"
- Khai báo & quy hoạch kho bãi, 2 tab Kho hàng kiện / Kho hàng rời
- Khai thác kho bãi: 4 tab
- Chốt 12/11/2026: nhập liệu kho nhiều dòng, biểu đồ tồn, thu gọn bảng sản lượng
- Kho › Sơ đồ bãi
- QUY TẮC TỒN KHO
- Kho: xuất hết về 0 không bị báo "Vượt tồn … còn âm 0,00 t"
- Gộp web CTH / HRC của đồng nghiệp: đợt 1
- Gộp web CTH / HRC: đợt 2 và 3
- Gộp web CTH / HRC: đợt 4, hai ảnh sơ đồ thực tế
- Gộp web CTH / HRC: đợt 5, tab HRC và tab Phương án sức chứa ở Khai thác kho bãi
- Đường bộ nhập / xuất vào kế hoạch; bỏ tab HRC; nút Điều hành kho bãi CTH
- Kế hoạch xuất / nhập kho: thêm cấp QUÝ, cột trung bình, kỳ chồng nhau
- Điều hành kho bãi CTH: thêm tab CCDC và Kế hoạch kho bãi CTH
- Hộp Thêm / Sửa đợt điều độ CTH: phương án theo loại hàng, tự điền thiết bị / CCDC, ô Ngày xuất
- Điều hành TTP: gộp web B của đồng nghiệp, DÙNG CHUNG đăng nhập / phân quyền / CSDL

## [Thiết bị cơ giới](05_thiet_bi_co_gioi.md)
- Thiết bị cơ giới: bố cục mới
- Thiết bị cơ giới › Kế hoạch & báo cáo › Chiến dịch
- Chỉnh 24/11/2026
- Chỉnh 24/11/2026, đợt 2
- Thông tin đầu/cuối ca + Mục tiêu vận tải theo form Excel

## [Tổng quan, giao diện, hiệu năng](06_tong_quan_giao_dien.md)
- Khung điều hướng mới + trang đăng nhập theo ảnh nền
- Bỏ tiêu đề trang
- Hệ thống hình nền dùng chung
- Nâng cấp hoạt hình
- Giao diện kiểu web app tài chính
- Đầu trang gọn một hàng
- Chữ không đè / cắt, bố cục tab Kế hoạch dài hạn
- Lưu nhanh, giảm độ trễ
- Toàn màn hình: nội dung vừa khít màn hình
- Tổng quan dạng bảng điều khiển
- Tổng quan thiết kế lại
- Tổng quan: đổi tên, gộp, bỏ biểu đồ
- Tổng quan tinh gọn
- Tổng quan: bảng điều hành đầu trang kiểu dashboard CEO
- Tổng quan: "Sản lượng theo nhóm hàng" tính % so với KẾ HOẠCH
- Tối ưu tốc độ, dọn mã

## [Phân quyền, tài khoản](07_phan_quyen_tai_khoan.md)
- Nhóm quyền theo khu vực + tài khoản không đuôi email
- Phân quyền mới: Quyền xem · Quyền chỉnh sửa · Quản trị + thêm tài khoản trên web


## [Hạ tầng, kiến trúc, vận hành](08_ha_tang_kien_truc.md)
- Kiến trúc Backend độc lập nhà cung cấp: Giai đoạn 0, 1, 2
