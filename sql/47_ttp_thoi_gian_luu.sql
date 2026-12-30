-- 47 · ĐIỀU HÀNH TTP: cho phép lưu file tồn lớn (anh Sỹ 30/12/2026: file tồn 46.258 dòng báo "Supabase xử lý quá thời gian cho phép")
-- Chỉ ĐỔI CẤU HÌNH, không đụng dữ liệu nào: nâng thời gian tối đa của MỘT câu lệnh gọi qua API cho tài khoản đã đăng nhập (vai trò authenticated)
-- từ mặc định 8 giây lên 60 giây. Code web (bản nén dữ liệu khi lưu) đã giảm 2–3 lần khối lượng ghi; file này là lớp dự phòng nếu máy chủ vẫn chậm.
-- Chạy được nhiều lần. Nếu muốn quay lại mặc định: alter role authenticated reset statement_timeout;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'alter role authenticated set statement_timeout = ''60s''';
  end if;
end $$;
notify pgrst, 'reload config';
