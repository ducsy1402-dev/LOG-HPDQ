# Vận hành: sao lưu, khôi phục, kiểm tra

Dành cho anh Sỹ. Mọi thứ ở đây **chỉ đọc CSDL**, **không xóa dữ liệu nào**. Soạn 20/12/2026 (Giai đoạn 0 của `docs/KIEN_TRUC_BACKEND.md`).

## 1. Sao lưu tự động lên Google Drive

**Cách hoạt động:** mỗi ngày 02:15 sáng (giờ Việt Nam) GitHub tự chạy `sao-luu.yml`: đọc CSDL Supabase (phiên chỉ đọc) → nén → **mã hóa AES-256** → đưa lên Google Drive, thư mục `LOG-HPDQ-sao-luu`. Chỉ THÊM file mới, không bao giờ xóa hay ghi đè file cũ trên Drive. Thêm một bản dự phòng đã mã hóa giữ 14 ngày trên GitHub.

Mỗi lần ra 3 file: `logistics-<ngày-giờ>.tar.gpg` (dữ liệu mã hóa) · `….bang-ke.txt` (số dòng + mã băm từng bảng, để đối chiếu) · `….sha256`.
Gói gồm: toàn bộ schema `public` (bảng, dữ liệu, hàm, quyền RLS) và danh sách tài khoản (giữ nguyên mã người dùng để quyền không mất).

### Cài đặt một lần (khoảng 20 phút)

**Bước 1: lấy chuỗi kết nối CSDL (cho phép đọc)**
1. Supabase › project của web › nút **Connect** (đầu trang) › tab **Session pooler** (bắt buộc dùng loại này vì GitHub không có IPv6).
2. Sao chép chuỗi dạng `postgresql://postgres.xxxx:[YOUR-PASSWORD]@aws-0-…pooler.supabase.com:5432/postgres`; thay `[YOUR-PASSWORD]` bằng **mật khẩu CSDL** (Project Settings › Database › *Reset database password* nếu chưa nhớ; đổi mật khẩu này **không** ảnh hưởng web).
3. Giữ lại chuỗi này cho bước 4.

**Bước 2: đặt cụm mật khẩu mã hóa**
1. Nghĩ một cụm mật khẩu dài (ít nhất 16 ký tự). **Cất ở nơi ngoài GitHub** (ghi sổ / trình quản lý mật khẩu). Mất cụm này thì các file sao lưu **không giải mã được**.

**Bước 3: cho GitHub quyền đưa file lên Google Drive của anh** (quyền hẹp `drive.file`: chỉ thấy file do chính nó tạo, không đọc được Drive khác)
1. Trên một máy tính Windows/Mac: tải **rclone** từ https://rclone.org/downloads/ (giải nén, không cần cài).
2. Mở Terminal / Command Prompt tại thư mục rclone, chạy: `rclone authorize "drive" --drive-scope drive.file`
3. Trình duyệt mở ra: đăng nhập tài khoản Google muốn lưu sao lưu, bấm cho phép.
4. Quay lại cửa sổ lệnh: nó in một đoạn bắt đầu bằng `{"access_token":…` kết thúc `}`. **Sao chép nguyên đoạn đó** (cả dấu ngoặc nhọn).

**Bước 4: đưa 3 giá trị vào GitHub**
GitHub › kho `LOG-HPDQ` › **Settings › Secrets and variables › Actions › Secrets › New repository secret**, tạo 3 mục (đúng tên):
| Tên | Giá trị |
|---|---|
| `SAO_LUU_DB_URL` | chuỗi kết nối ở bước 1 |
| `SAO_LUU_MAT_KHAU` | cụm mật khẩu ở bước 2 |
| `GDRIVE_RCLONE_TOKEN` | đoạn `{"access_token":…}` ở bước 3 |

**Bước 5: chạy thử rồi bật lịch**
1. GitHub › tab **Actions** › **Sao lưu CSDL lên Google Drive** › **Run workflow**. Chờ vài phút, dấu tích xanh là đạt; vào Google Drive thấy thư mục `LOG-HPDQ-sao-luu` có 3 file.
2. Bật chạy mỗi ngày: **Settings › Secrets and variables › Actions › Variables › New repository variable**: tên `SAO_LUU_BAT`, giá trị `true`.
3. Chạy tiếp **Actions › Thử khôi phục sao lưu › Run workflow** để chứng minh sao lưu dùng được (xem mục 2). Làm một lần ngay, sau đó tự chạy hằng tháng.

> Lưu ý: token Google (bước 3) có thể hết hạn nếu không dùng lâu hoặc anh đổi mật khẩu Google; khi đó workflow báo đỏ, chỉ cần làm lại bước 3 và cập nhật secret `GDRIVE_RCLONE_TOKEN`. GitHub tự gửi email khi workflow lỗi.

## 2. Khôi phục

**Nguyên tắc an toàn (đã cài sẵn trong `jobs/sao-luu/khoi_phuc.sh`):** chỉ khôi phục vào CSDL **trống**; từ chối nếu đích đã có bảng (không bao giờ ghi đè dữ liệu); từ chối đích là Supabase trừ khi đặt cờ riêng. Khôi phục xong tự đối chiếu từng bảng với bảng kê lúc sao lưu.

- **Thử khôi phục (không ảnh hưởng gì):** Actions › *Thử khôi phục sao lưu* (hằng tháng tự chạy). Nó tải bản mới nhất từ Drive, nạp vào một PostgreSQL tạm, đối chiếu, chạy lại ma trận quyền rồi hủy.
- **Khôi phục thật khi mất dữ liệu:** (1) **đừng xóa gì ở project cũ**, tạm dừng nó; (2) tạo project Supabase MỚI trống (hoặc PostgreSQL khác); (3) nhờ Claude chạy `khoi_phuc.sh` với file sao lưu mới nhất và cụm mật khẩu; (4) đổi địa chỉ + khóa công khai ở `src/config.js`, tạo lại Edge Function `tao-tai-khoan`, tải lại web.

## 3. Quản lý SQL có phiên bản

- Mọi thay đổi CSDL là một file `sql/NN_*.sql` mới, đánh số tiếp. Bảng `public.schema_migrations` (SQL 45) ghi các file đã chạy.
- Dựng CSDL mới trống: `db/migrate.sh --ap-dung` (không có tham số thì chỉ liệt kê). Cần `PGHOST/PGUSER/PGPASSWORD/PGDATABASE`.
- **Chạy `sql/45_phien_ban_migration.sql` một lần** trên Supabase (SQL Editor). Chỉ thêm 1 bảng nhỏ, không đụng dữ liệu hiện có; chưa chạy thì web vẫn bình thường.

## 4. Kiểm tra tự động (CI)

Mỗi lần đẩy mã GitHub chạy `ci.yml`: lint · kiểm thử công thức · build web · dựng toàn bộ `sql/` trên PostgreSQL thuần, thử ma trận quyền, thử sao lưu → khôi phục. Đỏ = chưa được đưa lên web thật. Chạy tay trên máy: `npm run lint`, `npm test`, `npm run test:db` (cần PostgreSQL).

## 5. Bảo mật

- File sao lưu luôn mã hóa trước khi rời máy chủ; cụm mật khẩu và chuỗi kết nối chỉ ở GitHub Secrets, không nằm trong mã.
- Chuỗi kết nối là **mật khẩu CSDL**: ai có nó đọc được toàn bộ dữ liệu. Không gửi qua chat, không dán vào mã.
- Quyền Google chỉ là `drive.file` (chỉ file do sao lưu tạo ra).
