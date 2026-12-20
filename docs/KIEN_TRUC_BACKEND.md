# Kiến trúc Backend độc lập nhà cung cấp: hiện trạng, đề xuất, phương án chuyển đổi

Soạn 20/12/2026 theo yêu cầu của anh Sỹ. **Đây là bản trình bày để duyệt. Chưa đổi một dòng mã nào.**
Số liệu đếm từ MÃ trong kho (`src/`, `sql/`, `scripts/`, `supabase/`, `public/ttp/`), chưa đối chiếu với CSDL Supabase đang chạy (VD các số SQL 20, 21 không có file).

## TIẾN ĐỘ (cập nhật 20/12/2026, anh Sỹ đã duyệt Giai đoạn 0 → 1 → 2, sao lưu lên Google Drive)

| Việc | Trạng thái |
|---|---|
| GĐ0: CI (lint, kiểm thử, build, CSDL trên PostgreSQL thuần) | **Xong, đã chạy xanh trên GitHub** |
| GĐ0: ESLint + luật cấm gọi Supabase ngoài adapter | **Xong** (0 lỗi; 45 cảnh báo biến thừa để dọn dần) |
| GĐ0: sao lưu tự động lên Google Drive (chỉ đọc, mã hóa, không xóa) + thử khôi phục hằng tháng | **Đã thử với Supabase và Google Drive THẬT (20/12/2026)**: sao lưu 67 bảng (3 MB) lên Drive, khôi phục vào PostgreSQL 17 trống, bảng kê 68 dòng giống hệt, ma trận quyền đạt. **Lịch tự động mỗi ngày chỉ chạy khi workflow có trên `main`** và biến `SAO_LUU_BAT = true` |
| GĐ0: tách `CLAUDE.md` (227 KB → 5 KB, không mất chữ) | **Xong** (`docs/QUY_TAC.md`, `docs/LICH_SU/`) |
| GĐ0: bảng phiên bản migration `sql/45` + `db/migrate.sh` | **Xong**; **anh chạy `sql/45` một lần trên Supabase** |
| GĐ2 (sớm): chạy toàn bộ `sql/` trên PostgreSQL thuần + ma trận quyền RLS | **Xong, đạt** (43 file SQL, 66 bảng, 185 chính sách; chạy lại lần 2 vẫn đạt) |
| GĐ1: adapter Supabase Cảng / Kho / Danh mục / Phân quyền tách 8 phần theo miền + hợp đồng `src/ports/` + bản chụp chuỗi gọi | **Xong** (75 ca khớp từng lệnh với mã gốc) |
| GĐ1: adapter Thiết bị cơ giới chuyển vào `src/adapters/supabase/thietBi.js` + hợp đồng + bản chụp | **Xong** (56 ca khớp) |
| GĐ1: demo vào `src/adapters/demo/`; chọn adapter ở một nơi (`adapters/chon.js`); cấu hình URL/khóa Supabase vào `adapters/supabase/cauHinh.js` (đổi được bằng biến môi trường `VITE_SUPABASE_*`); cầu Điều hành TTP đi qua adapter (`api.cauNoiTTP()`); xóa `thietbi/config.js` (còn ghi project CŨ đã bị xóa) | **Xong** (bản chụp chuỗi gọi vẫn khớp, chỉ thêm 1 ca mới) |
| GĐ1: hợp nhất 2 store của giao diện (`store.jsx`, `thietbi/store.jsx`) | **Quyết định: không hợp nhất.** Độc lập nhà cung cấp đã đạt ở tầng adapter; gộp hai store là sửa lại hầu hết màn hình mà không thêm khả năng đổi nhà cung cấp. Cả hai store lấy api từ `adapters/chon.js` và dùng chung phiên đăng nhập |
| GĐ2: hàm `app.user_id()`, bảng `app_users`, `pg_cron` → `jobs/` | **Quyết định: không làm** (an toàn hơn cho dữ liệu thật). Nhà cung cấp chỉ cần cung cấp lại 4 thứ (`auth.uid()`, bảng `auth.users`, 3 vai trò, quyền mặc định) ở `db/providers/`, đã được CI chứng minh; không viết lại 77 chính sách trên CSDL đang chạy. `pg_cron` không cần vì việc dọn đã chạy trong web |
| GĐ3, GĐ4 | Chưa làm (theo khuyến nghị: chỉ khi cần) |

**Chứng cứ "chuyển được":** CI dựng CSDL từ `sql/` trên PostgreSQL 16 thuần (chỉ giả lập `auth.uid()`, vai trò `anon/authenticated`, bảng `auth.users`), chạy ma trận quyền (ai đọc / ghi được gì) và vòng sao lưu → khôi phục → đối chiếu từng bảng đều đạt. Phát hiện khi làm: bảng `public` có khóa ngoại tới `auth.users` nên khi khôi phục phải nạp tài khoản TRƯỚC (đã xử lý ở `khoi_phuc.sh`).

---

## 1. Sơ đồ kiến trúc HIỆN TẠI

```
 Trình duyệt (React + Vite, đăng ở Cloudflare Pages)
 ┌──────────────────────────────────────────────────────────────────────┐
 │ pages/  khung/  components/  thietbi/tabs/        ← giao diện        │
 │      │                                                               │
 │      ▼   (useApp().api  /  useThietBi().api)                         │
 │ store.jsx + thietbi/store.jsx      ← 2 store, 2 lớp api riêng        │
 │      │                                                               │
 │      ├── api/supabaseApi.js        (387 dòng, ~70 hàm, MỌI miền Cảng / Kho)     │
 │      ├── thietbi/api/supabaseApi.js(201 dòng)                        │
 │      └── api/demoApi.js, thietbi/api/demoApi.js  (?demo, giả lập)    │
 │              │                                                       │
 │              ▼   lib/supabase.js  (MỘT client supabase-js)           │
 │ lib/*.js  = công thức / quy tắc nghiệp vụ (hàm thuần, 50 file test)  │
 │ public/ttp/ = web B (JS thuần, iframe) ─ cầu window.__lgTTP + token  │
 └───────────────┬──────────────────────────────────────────────────────┘
                 │ HTTPS, khóa công khai (anon) + mã đăng nhập của người dùng
                 ▼
 SUPABASE (một project, không có máy chủ riêng của mình)
 ┌──────────────────────────────────────────────────────────────────────┐
 │ PostgREST (Data API)  ← 173 lệnh .from("bảng")…                      │
 │ GoTrue (Auth)         ← đăng nhập email+mật khẩu, auth.users         │
 │ PostgreSQL            ← 63 bảng, 17 hàm, 20 trigger, 1 view, 81 index│
 │                         ~200 chính sách RLS dùng auth.uid()          │
 │ Edge Function (Deno)  ← tao-tai-khoan (cần service_role)             │
 │ pg_cron (tùy chọn)    ← dọn kế hoạch ngắn hạn cũ                     │
 └──────────────────────────────────────────────────────────────────────┘
 GitHub Actions ── scripts/dong-bo-365 ──(supabase-js, đăng nhập bằng tài khoản web)──▶ cùng Supabase
```

**Điểm mấu chốt:** web KHÔNG có backend của mình. Trình duyệt nói chuyện thẳng với Supabase, và **quyền** được chặn bằng RLS trong CSDL. Phần tốt: toàn bộ công thức nghiệp vụ nằm trong `src/lib` (hàm thuần, có kiểm thử), không dính Supabase; script đồng bộ 365 đã chạy được cùng mã đó trên Node, chứng tỏ tách được.

---

## 2. Danh sách điểm đang phụ thuộc Supabase

| # | Điểm phụ thuộc | Ở đâu (số liệu) | Mức khó thay |
|---|---|---|---|
| 1 | Client `supabase-js` | `lib/supabase.js` (1 file); 2 file api + `scripts/dong-bo-365/chay.mjs` + `public/ttp/vendor/supabase.js` (bản chép riêng cho web B) | Thấp (đã gom) |
| 2 | **Truy vấn kiểu PostgREST** (`.from().select().eq().in().or().upsert({onConflict})`) | 173 lệnh trong 2 file api. Riêng: phân trang `.range` + `fetchAll` (21 chỗ, vì PostgREST cắt 1000 dòng), `onConflict` (13), `select("t:payload->tonGianLo")` đường dẫn JSON (1) | **Cao nhất** (số lượng) nhưng nằm gọn ở lớp api |
| 3 | **Đăng nhập GoTrue** | `signInWithPassword`, `getSession`, `onAuthStateChange`, `updateUser`, `signOut` (11 chỗ, 2 file); `layToken()` đưa mã cho web B; tên đăng nhập giả `@hpdq.test` | Trung bình |
| 4 | **Người dùng nằm trong `auth.users`** | 8 khóa ngoại `references auth.users`; `ds_nguoi_dung` đọc email từ `auth.users`; 38 cột `default auth.uid()` | Trung bình |
| 5 | **RLS dựa `auth.uid()` + vai trò `anon/authenticated`** | 17 file SQL / 77 dòng `auth.uid()`; 24 file bật RLS; ~200 `create policy`; 21 dòng `grant … authenticated/anon` | **Cao** (quyền thật nằm ở đây) |
| 6 | Hàm `security definer` được gọi qua RPC | 6 chỗ gọi `.rpc()`: `import_demands`, `dau_van_tay_du_lieu`, `vai_tro_phan_he`, `ds_nguoi_dung` và nhóm `ttp_*` (web B) | Thấp (SQL thuần, mang đi được) |
| 7 | **Edge Function Deno** `tao-tai-khoan` | 1 file, dùng `service_role` + `auth.admin.createUser / updateUserById / deleteUser` | Trung bình (viết lại thành endpoint) |
| 8 | Tiện ích `pg_cron` | `sql/05_lich_chay_nen.sql` (tùy chọn) | Thấp |
| 9 | Web B (`public/ttp/`) | `auth-cloud.js` gọi Supabase qua cầu `__lgTTP`; 5 hàm `ttp_*`; dùng lại mã đăng nhập web chính | Trung bình |
| 10 | Khóa + địa chỉ cứng trong mã | `src/config.js` (URL + khóa công khai viết thẳng); `thietbi/config.js` | Thấp |
| 11 | Vận hành thủ công | Chạy SQL bằng tay trong SQL Editor, **không có bảng phiên bản migration**; hướng dẫn `docs/HUONG_DAN_TRIEN_KHAI.md` còn ghi project CŨ đã xóa (`tggigcprrbpbbospqfto`) | Việc dọn |
| 12 | Sao lưu | Chỉ có nút xuất Excel; **không có sao lưu CSDL tự động độc lập** (project cũ đã mất sạch dữ liệu vì điều này) | **Rủi ro cao** |

**Không dùng (thuận lợi):** Supabase Storage (0 chỗ), Realtime (0 chỗ), `pg_net`, extension nào khác ngoài `pg_cron` tùy chọn. CSDL chỉ dùng PostgreSQL chuẩn (jsonb, trigger, view, RLS) nên đưa sang PostgreSQL khác được.

---

## 3. Nguyên tắc thiết kế (8 điều anh nêu → cách đáp ứng)

| Yêu cầu của anh | Cách làm |
|---|---|
| 1. Supabase PostgreSQL là DB hiện tại | Giữ nguyên, không đổi trong Giai đoạn 0–2 |
| 2. Lớp Service/Repository tách nhà cung cấp | `ports/` (hợp đồng) + `adapters/` (cài đặt), xem mục 4 |
| 3. Không gọi Supabase trực tiếp rải rác | Luật kiểm tự động (ESLint `no-restricted-imports`): cấm `@supabase/supabase-js` ngoài `adapters/supabase/`. Vi phạm là CI đỏ |
| 4. Cấu trúc DB quản bằng SQL migration có phiên bản | `db/migrations/NNNN_mo_ta.sql` + bảng `schema_migrations` + công cụ chạy (dbmate hoặc node-pg-migrate); mỗi thay đổi một file, không sửa file cũ |
| 5. Sao lưu / khôi phục độc lập | `pg_dump` định kỳ (GitHub Actions) ra nơi lưu ngoài Supabase + thử khôi phục mỗi tháng trên Postgres thuần |
| 6. Tách Auth / Storage / Realtime | Ba cổng riêng: `AuthService`, `FileService`, `RealtimeService`. Hiện chỉ Auth có người dùng; hai cổng kia để trống (YAGNI), có sẵn chỗ khi cần |
| 7. Hạn chế tính năng độc quyền | Tính năng nào của Supabase còn dùng (mục 2) đều có cổng + phương án thay (mục 6) |
| 8. Chuyển DB mà không viết lại Frontend / nghiệp vụ | Frontend chỉ biết `ports`; đổi nhà cung cấp = viết adapter mới |

---

## 4. Cấu trúc thư mục ĐỀ XUẤT (tinh gọn, phân tách rõ từng phần)

Chuyển DẦN từng miền (không dọn một lần), mỗi bước build + test phải xanh.

```
LOG-HPDQ/
├─ src/
│  ├─ app/                    vỏ ứng dụng: App.jsx, định tuyến, khung/ (thanh bên, thanh trên, tab), store gốc
│  ├─ features/               MỖI PHẦN NGHIỆP VỤ MỘT THƯ MỤC, tự chứa
│  │   ├─ cang/               (linetime, phiếu chuyến, sản lượng, kế hoạch cảng)
│  │   ├─ kho/                (sổ kho, tồn, biểu đồ, CTH, TTP, đối chiếu SAP)
│  │   ├─ thiet-bi/           (khai báo, điều độ, kế hoạch vận tải, chiến dịch)
│  │   ├─ danh-muc/   phan-quyen/   tong-quan/   dong-bo/
│  │   └─ mỗi thư mục gồm:  ui/ (giao diện)  ·  services/ (use-case)  ·  domain/ (công thức thuần + *.test.js)
│  ├─ ports/                  HỢP ĐỒNG (chỉ mô tả, không dính nhà cung cấp)
│  │   ├─ repositories/       cang.js  kho.js  thietbi.js  danhmuc.js  phanquyen.js  ttp.js  dongbo.js …
│  │   └─ services.js         AuthService · FunctionsService · FileService · RealtimeService
│  ├─ adapters/               CÀI ĐẶT hợp đồng
│  │   ├─ supabase/           DUY NHẤT nơi được import supabase-js (client, auth, repo theo miền)
│  │   ├─ demo/               ?demo (thay demoApi.js hiện có)
│  │   └─ http/               (Giai đoạn 3) gọi backend riêng
│  ├─ shared/                 ui-kit (Button, Dialog, Bảng, ECharts bọc), format.js, ngày giờ, token màu
│  └─ config/                 đọc URL / khóa từ biến môi trường (không viết cứng trong mã)
├─ db/
│  ├─ migrations/             0001_baseline.sql, 0002_… (có phiên bản, chạy được trên Postgres bất kỳ)
│  ├─ seeds/                  danh mục ban đầu (thay 02, 03, 08)
│  ├─ tests/                  kiểm thử SQL / RLS (ma trận quyền)
│  └─ supabase-only/          phần chỉ Supabase cần (auth.users, pg_cron) tách riêng, có bản thay thế
├─ server/                    (CHỈ Giai đoạn 3, khi anh duyệt) Node + TypeScript: routes → services → repositories(pg)
│  └─ auth/                   AuthProvider: Supabase | JWT tự quản | Keycloak …
├─ jobs/                      việc nền (dọn dữ liệu, đồng bộ 365, sao lưu): chạy bằng GitHub Actions hoặc cron của host
├─ scripts/  public/ttp/ (web B, dần chuyển thành feature kho/ttp)
├─ docs/
│  ├─ QUY_TAC.md              quy tắc nghiệp vụ ĐANG HIỆU LỰC (tách từ CLAUDE.md, ngắn, có mục lục)
│  ├─ LICH_SU/                nhật ký thay đổi theo ngày (phần lịch sử trong CLAUDE.md chuyển sang đây)
│  ├─ KIEN_TRUC.md  VAN_HANH.md  (sao lưu, khôi phục, triển khai)  TASKS.md
└─ .github/workflows/         ci.yml (test+build+lint), sao-luu.yml, dong-bo-365.yml
```

**Hai thứ đang thừa / lệch cần hợp nhất:** (a) hai lớp api + hai store (`src/api` và `src/thietbi/api`, `store.jsx` và `thietbi/store.jsx`) → một lớp; (b) `CLAUDE.md` 227 KB / 582 dòng trộn quy tắc với lịch sử → tách ra như trên (giữ CLAUDE.md ngắn, trỏ sang docs).

---

## 5. Lộ trình theo giai đoạn (mỗi giai đoạn anh duyệt riêng)

Độ lớn: **N** nhỏ · **V** vừa · **L** lớn. Giai đoạn 0–2 KHÔNG cần máy chủ mới, KHÔNG đổi giao diện, KHÔNG đổi số liệu.

| GĐ | Việc | Kết quả kiểm chứng được | Độ lớn |
|---|---|---|---|
| **0. Nền móng** | CI tự chạy test + build + lint mỗi lần đẩy (đỏ thì chặn lên `main`) · thêm ESLint (dọn code thừa, luật cấm import Supabase ngoài adapter) · tách `CLAUDE.md` → `QUY_TAC` + `LICH_SU` · sửa `HUONG_DAN_TRIEN_KHAI.md` · **sao lưu CSDL tự động độc lập** (`pg_dump` hằng ngày → nơi lưu ngoài Supabase) và thử khôi phục 1 lần · bảng phiên bản migration + `db/migrations/0001_baseline` (lấy từ `pg_dump -s` của CSDL đang chạy) | CI xanh; khôi phục được bản sao lưu vào Postgres sạch | **V** |
| **1. Tách lớp** | Viết `ports/` (liệt kê khoảng 70 + 55 hàm api hiện có thành hợp đồng theo miền) · chia `supabaseApi.js` thành `adapters/supabase/<miền>.js` · gom `AuthService`, `FunctionsService`, cầu TTP · hợp nhất 2 api + 2 store · cấu hình URL/khóa qua biến môi trường · bật luật lint "cấm import supabase-js ngoài adapters" | Test hợp đồng chạy được trên cả demo và Supabase; lint chứng minh không còn gọi lẻ | **L** (số lượng, nhưng cơ học, từng miền một) |
| **2. DB độc lập** | Hàm `app.user_id()` bọc `auth.uid()` (đổi nhà cung cấp chỉ sửa 1 hàm) · bảng `app_users` thay `auth.users` cho khóa ngoại / danh sách người dùng · `pg_cron` → `jobs/` · **CI dựng Postgres thuần (Docker) chạy toàn bộ migrations + seed + test quyền (RLS) + test hợp đồng** | Cả bộ test xanh trên Postgres KHÔNG phải Supabase = chứng minh chuyển được | **V** |
| **3. Backend riêng** *(chỉ khi cần thật)* | `server/` Node+TS với `pg`, endpoint theo miền, `AuthProvider`, `/admin/users` thay Edge Function; thêm `adapters/http`; chuyển từng miền một, có cờ bật / tắt theo miền, Supabase chạy song song cho miền chưa chuyển | Từng miền qua test hợp đồng ở cả hai adapter | **L** |
| **4. Chuyển DB** | Theo mục 6 | Theo mục 7 | **V** |

**Khuyến nghị:** làm **0 → 1 → 2 trước** (đáp ứng đủ 8 nguyên tắc, rủi ro thấp, không phát sinh chi phí máy chủ). **Giai đoạn 3** chỉ làm khi có lý do rõ (đổi nhà cung cấp thật, cần quyền chặt hơn RLS, hoặc cần tích hợp hệ thống khác). Lý do: chưa có backend riêng nên nếu làm ngay sẽ thêm một thứ phải vận hành, trong khi giai đoạn 2 đã cho khả năng chuyển DB.

---

## 6. Phương án chuyển sang PostgreSQL khác (Giai đoạn 4)

**Đích có thể chọn:** dịch vụ PostgreSQL quản lý (Neon, AWS RDS, Google Cloud SQL, Azure…) hoặc PostgreSQL tự host. Phần còn lại phụ thuộc đích:

| Cần thay | Nếu giữ giao diện kiểu PostgREST (rẻ, không viết backend) | Nếu có backend riêng (GĐ3) |
|---|---|---|
| API dữ liệu | Chạy **PostgREST** (mã nguồn mở) trước DB mới; adapter `supabase` đổi địa chỉ | `adapters/http` gọi backend |
| Đăng nhập | **Supabase Auth tự host** hoặc dịch vụ JWT khác (Keycloak, Auth0…) phát JWT; `app.user_id()` đọc từ JWT | `AuthProvider` của backend |
| Quyền | Giữ RLS (qua `app.user_id()`) | RLS làm lớp dự phòng + kiểm quyền ở backend |
| Tạo / xóa tài khoản | Endpoint nhỏ thay Edge Function | `/admin/users` |
| Việc nền | `jobs/` (GitHub Actions hoặc cron của host) | Như bên trái |
| Sao lưu | `pg_dump` + khôi phục (đã có từ GĐ0) | Như bên trái |

**Các bước:** (1) dựng DB đích trống, chạy `db/migrations`; (2) `pg_dump --data-only` từ Supabase, nạp vào đích; (3) đối chiếu (mục 7); (4) chạy song song một thời gian: web đọc từ đích nhưng vẫn ghi vào cả hai, hoặc thử bằng bản demo riêng; (5) chọn **giờ ít người dùng**, đóng băng ghi (chế độ chỉ xem), nạp lần cuối, đối chiếu lần cuối, đổi cấu hình trỏ DB mới; (6) **giữ project Supabase ở trạng thái tạm dừng ít nhất 30 ngày, KHÔNG xóa** (đúng quy tắc đã chốt) để quay lại được; (7) sau thời gian theo dõi mới tính chuyện bỏ.

---

## 7. Quy trình kiểm thử và đối chiếu dữ liệu sau chuyển đổi

Chạy cho CẢ Giai đoạn 2 (Postgres thuần trong CI) lẫn Giai đoạn 4 (chuyển thật). Thất bại ở lớp nào thì dừng, không sang lớp sau.

| Lớp | Kiểm tra | Cách làm | Tiêu chí đạt |
|---|---|---|---|
| 1. Cấu trúc | Bảng, cột, kiểu, khóa, index, trigger, hàm giống nhau | So `pg_dump -s` hai bên (diff) | Không khác biệt (ngoài tên nhà cung cấp) |
| 2. Số dòng | Mỗi bảng bằng nhau | `count(*)` từng bảng, so hai bên | 100% khớp |
| 3. Nội dung | Từng bảng không đổi | Băm (md5) toàn bộ hàng đã sắp xếp theo khóa chính, từng bảng | Mã băm giống nhau |
| 4. Số liệu nghiệp vụ | Con số anh nhìn thấy không lệch | Tính ở cả hai bên rồi so: tồn từng gian / lô (bộ máy `tonDau.js`), sản lượng thực tế theo tháng / nhóm hàng, số chuyến theo trạng thái, kế hoạch ngày, số tài khoản / quyền | Lệch 0 (hoặc ≤ 0,001 t do làm tròn, ghi rõ) |
| 5. Quyền (RLS) | Ai ghi được gì không đổi | Ma trận test: quản trị · từng mục chỉnh sửa (13 + `ttp`) · chỉ xem · chưa đăng nhập; mỗi ô thử đọc và ghi từng bảng chính | Ghi bị chặn đúng chỗ, đọc đúng chỗ |
| 6. Hợp đồng | Mọi hàm api trả kết quả giống nhau | Bộ test hợp đồng chạy trên `adapters/supabase` và adapter mới (và `demo`) | Cùng kết quả, cùng lỗi |
| 7. Luồng chính | Dùng thật không hỏng | Playwright: đăng nhập, nhập kho, khai tồn đầu, lưu kế hoạch, dán tàu, đồng bộ 365, Điều hành TTP (nhập tồn + xuất SAP), thêm tài khoản, đổi mật khẩu | Tất cả xanh |
| 8. Hiệu năng | Không chậm đi | Đo thời gian tải đầu và vài truy vấn nặng (sổ kho toàn bộ, sản lượng 1 tháng) | Không quá 120% bản cũ |
| 9. Khôi phục | Quay lui được | Thử khôi phục bản sao lưu vào Postgres sạch, chạy lớp 1–4 | Đạt |

---

## 8. Việc anh cần quyết (và em khuyến nghị)

1. **Duyệt hướng:** làm Giai đoạn 0 → 1 → 2 theo mục 5, chưa làm Giai đoạn 3. *(khuyến nghị: có)*
2. **Nơi lưu sao lưu ngoài Supabase** (Giai đoạn 0): Google Drive / Cloudflare R2 / một dịch vụ khác anh đang có. Cần mật khẩu CSDL Supabase (em sẽ hướng dẫn đưa vào GitHub Secrets, không đưa vào mã).
3. **Thứ tự miền khi tách lớp** (Giai đoạn 1): em đề nghị bắt đầu bằng **Kho** (đã có bộ máy tồn rõ ràng và nhiều kiểm thử), rồi Cảng, Thiết bị cơ giới, Phân quyền / Danh mục, cuối cùng TTP + đồng bộ 365.
4. **Quy tắc làm việc kèm theo (mọi giai đoạn):** mỗi thay đổi nhỏ, build + test xanh mới được đẩy lên nhánh thử; chỉ lên `main` khi anh nói "đẩy lên web"; không đổi giao diện hay số liệu trừ khi anh yêu cầu.

**Rủi ro cần anh biết:** Giai đoạn 1 chạm hầu hết các màn hình (chỉ lớp gọi dữ liệu, không đổi giao diện), nên em sẽ làm từng miền và báo anh thử sau mỗi miền. Giai đoạn 0 và 2 có thao tác trên CSDL thật (lấy `pg_dump`, thêm hàm `app.user_id()`): em sẽ viết sẵn SQL, anh chạy, chạy được nhiều lần.
