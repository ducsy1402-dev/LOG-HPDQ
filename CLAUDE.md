# Dự án: LOG-HPDQ – Web Quản trị Logistics

Chủ dự án: Lê Đức Sỹ, không phải lập trình viên. **Trả lời bằng tiếng Việt, ngắn gọn; chưa chắc thì hỏi trước khi làm.**

> File này được rút gọn ngày 20/12/2026 (trước đó dài 227 KB, trộn quy tắc với nhật ký). **Không mất chữ nào**: toàn bộ ghi chú cũ nằm nguyên văn ở `docs/LICH_SU/` (chỉ mục: `docs/LICH_SU/README.md`). Quy tắc nghiệp vụ đang hiệu lực: **`docs/QUY_TAC.md`** (đọc trước khi sửa phần liên quan). Vận hành, sao lưu: `docs/VAN_HANH.md`. Kiến trúc Backend độc lập nhà cung cấp: `docs/KIEN_TRUC_BACKEND.md`.

## QUY TẮC AN TOÀN DỮ LIỆU (anh Sỹ 20/12/2026, cao nhất)
- **TUYỆT ĐỐI không xóa / ghi đè / làm mất dữ liệu đang có** trong CSDL Supabase thật, kể cả "dọn dẹp", chạy thử, chuyển đổi hay khôi phục. Không `drop`/`truncate`/`delete` hàng loạt, không `--clean`. Thử nghiệm chỉ trên CSDL thử do mình dựng (PostgreSQL cục bộ / CI).
- Khi không chắc thì **tạm dừng** project Supabase, đừng xóa (project cũ từng bị xóa nhầm, mất hết). Mọi lệnh ghi hàng loạt phải được anh Sỹ duyệt từng lần.
- Sao lưu tự động lên Google Drive (`docs/VAN_HANH.md`); sao lưu chỉ đọc, chỉ thêm file, không xóa.
- **Ngoại lệ DUY NHẤT đã được anh Sỹ duyệt (25/12/2026)**: đồng bộ 365 (`src/lib/dongBoTau.js`, `docs/DONG_BO_365.md`) tự XÓA chuyến tàu không còn trong file Excel mà chưa có dữ liệu thực tế (không NOR / ATB…, không khoảng dừng / sự kiện / trả hàng / sổ kho), có chốt chặn tối đa 20 chuyến một lần. Mọi việc xóa khác vẫn phải được duyệt từng lần.

## Cách làm việc (đã chốt)
1. Làm trên nhánh riêng, cho anh Sỹ xem bản demo (`?demo`; thử vai trò `?demo=xem` hoặc `?demo=<mục chỉnh sửa>`).
2. **Chỉ đẩy lên `main` (web thật) khi anh nói "đẩy lên web".** Trước khi đẩy: kiểm tra fast-forward, CI xanh; sau khi đẩy báo anh Ctrl+F5 và cần thử gì.
3. **Thay đổi CSDL = file SQL mới** đánh số tiếp trong `sql/` (chạy được nhiều lần, chỉ thêm / nới, không xóa dữ liệu); báo anh chạy trong Supabase **trước** khi đẩy code. Ghi vào bảng phiên bản: `db/migrate.sh`, `sql/45`.
4. Commit kết thúc bằng `Co-Authored-By: Claude <model> <noreply@anthropic.com>` đúng model đang làm.
5. **Không đưa secret / service_role vào mã**. Kết nối Supabase ở `src/adapters/supabase/cauHinh.js` chỉ dùng khóa công khai `sb_publishable_…` (đổi project bằng biến môi trường `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` khi build, không cần sửa mã).
6. Ghi lỗi / yêu cầu anh báo vào `docs/TASKS.md`. Ghi quyết định mới vào `docs/LICH_SU/<mảng>.md` (nhật ký) và, nếu là quy tắc lâu dài, vào `docs/QUY_TAC.md`.
7. **Kiến trúc** (đã duyệt 20/12/2026): không gọi Supabase trực tiếp ngoài lớp adapter; công thức nghiệp vụ là hàm thuần trong `src/lib` kèm kiểm thử; MỘT nơi tính cho mỗi con số (xem QUY_TAC). Lộ trình ở `docs/KIEN_TRUC_BACKEND.md`.

## Đây là gì
- Web Quản trị Logistics của Hòa Phát Dung Quất, **bản tách riêng** từ web gốc (`WEB-QLTB`), chạy trên **Supabase project `vyrttgpqefaajoiaetyz`** (dựng lại 12/11/2026 sau khi project cũ bị xóa nhầm) + **Cloudflare Pages** `https://quantrilogistics.pages.dev`; kho GitHub `ducsy1402-dev/LOG-HPDQ`.
- React + Vite + Tailwind + shadcn/ui (JSX), ECharts. Mã ở gốc kho. Build `npm run build` → `dist`. Không có backend riêng: trình duyệt gọi Supabase, quyền chặn bằng RLS.
- Không dùng chung dữ liệu / mã với web gốc.

## Các phần của web
Tổng quan · **Khai thác Cảng** (Linetime tàu cập bến, phiếu chuyến, đồng bộ 365) · **Kế hoạch tổng hợp** (kế hoạch dài hạn, Cảng, vận tải, sản lượng thực tế) · **Khai thác kho bãi** (Overview; Kho hàng kiện + Điều hành CTH / TTP / Đối chiếu SAP; Kho hàng rời) · **Thiết bị cơ giới** (Khai báo, Điều độ) · **Danh mục** · **Phân quyền**. Chi tiết từng phần: `docs/LICH_SU/`.

## Chạy thử và kiểm tra
- `npm install` rồi `npm run dev`, mở http://localhost:5174/?demo
- `npm test` (công thức), `npm run lint`, `npm run build`, `npm run test:db` (CSDL trên PostgreSQL thuần, cần PostgreSQL). GitHub chạy CI (`.github/workflows/ci.yml`) mỗi lần đẩy: đỏ thì không đưa lên web thật.

## Nơi đặt logic
- Phần Cảng / Kho: `src/lib/` (`linetime.js`, `laytime.js`, `capBen.js`, `kho.js`, `tonDau.js`, `danTau*.js`, `dongBoTau.js`, `ttpTon.js`, `doiChieuSAP.js`…). Thiết bị cơ giới: `src/thietbi/lib/` (`compute.js`, `plan.js`, `chienDich.js`). Quyền: `src/lib/quyen.js` + SQL 27.
- Gọi dữ liệu: **chỉ** qua adapter `src/adapters/supabase/` (chia theo miền: `cang`, `kho`, `sanLuong`, `danhMuc`, `phanQuyen`, `phien`, `taiDuLieu`, `dongBo`, `thietBi`); hợp đồng ở `src/ports/`; demo `src/adapters/demo/` (`chinh.js`, `thietBi.js`); chọn adapter ở MỘT nơi: `src/adapters/chon.js`; hợp đồng CSDL với nhà cung cấp: `db/providers/README.md`. Thêm / đổi hàm: sửa `src/ports/hopDong*.js`, cài ở adapter, thêm ca mẫu ở `src/adapters/supabase/__thu__/chuoi_goi.js` và chụp lại bản vàng (`CAP_NHAT_GOLDEN=1 npx vitest run src/adapters`). ESLint cấm import supabase-js ngoài adapter và cấm giao diện import adapter.
- CSDL: `sql/` (01…46, chạy lần lượt), `db/` (kiểm thử, `migrate.sh`), `jobs/sao-luu/` (sao lưu / khôi phục), `supabase/functions/` (Edge Function `tao-tai-khoan`).
