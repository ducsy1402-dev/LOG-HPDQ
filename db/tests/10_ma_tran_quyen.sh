#!/usr/bin/env bash
# Ma trận quyền (RLS): ai ĐỌC / GHI được gì. Chạy trên CSDL thử đã dựng bằng chay_tren_postgres_thuan.sh. Mọi thao tác nằm trong giao dịch rồi ROLLBACK (không để lại dữ liệu).
# Cùng bộ kiểm tra này phải ĐẠT trên bất kỳ PostgreSQL nào sau khi chuyển nhà cung cấp.
set -uo pipefail
DB="${1:-lg_thu}"
case "${PGHOST:-}" in *supabase.co*|*supabase.com*|*pooler*) echo "TỪ CHỐI: máy chủ trông như Supabase thật." >&2; exit 2;; esac
q() { psql -X -q -At -d "$DB" "$@"; }
mk() { q -c "insert into auth.users(id,email) values ('$1','$2') on conflict do nothing"; }
# 5 loại tài khoản
A=00000000-0000-0000-0000-00000000000a; L=00000000-0000-0000-0000-00000000000b; X=00000000-0000-0000-0000-00000000000c; K=00000000-0000-0000-0000-00000000000d; N=00000000-0000-0000-0000-00000000000e
mk $A admin@t.test; mk $L linetime@t.test; mk $X chixem@t.test; mk $K kho@t.test; mk $N nguoila@t.test
q -c "insert into public.user_roles(user_id,vai_tro,ho_ten) values ('$A','quan_tri','A'),('$L','xem','L'),('$X','xem','X'),('$K','xem','K') on conflict (user_id) do update set vai_tro=excluded.vai_tro"
q -c "insert into public.user_nhom(user_id,nhom) values ('$L','linetime'),('$K','kho_hang_kien') on conflict do nothing"
loi=0
# thu <vai: anon|uid> <đọc|ghi> <mong: CHO|CHAN> <mô tả> <sql>
thu() {
  local who="$1" mong="$2" mota="$3" sql="$4" role="authenticated" sub="$1"
  [ "$who" = anon ] && { role=anon; sub=""; }
  local out ket
  # Câu ghi được bọc để đếm số dòng thật sự bị ảnh hưởng (RLS có thể lặng lẽ lọc hết: 0 dòng = bị chặn)
  echo "$sql" | grep -qi '^select' || sql="with r as ($sql returning 1) select count(*) from r"
  out=$(q -c "begin; set local role $role; select set_config('request.jwt.claim.sub','$sub',true); $sql; rollback;" 2>&1)
  if echo "$out" | grep -qiE "ERROR|row-level security|permission denied"; then ket=CHAN
  elif [ "$(echo "$out" | grep -E '^[0-9]+$' | tail -1)" = "0" ]; then ket=CHAN
  else ket=CHO; fi
  if [ "$ket" = "$mong" ]; then echo "đạt   $mota"; else echo "SAI   $mota (mong $mong, thực tế $ket)"; echo "$out" | head -3 | sed 's/^/        /'; loi=$((loi+1)); fi
}
q -c "insert into public.voyages(ma_chuyen,ten_tau) values ('T-1','Tàu mẫu') on conflict do nothing"
VOY="select count(*) from public.voyages"
INS_V="insert into public.voyages(ma_chuyen,ten_tau) values ('T-2','Tàu thử')"
INS_K="insert into public.kho_giao_dich(loai,ten_bai,hang,so_luong) values ('nhap','Kho F','Thép',1)"
UPD_V="update public.voyages set ten_tau='đổi' where ma_chuyen='T-1'"
DEL_V="delete from public.voyages where ma_chuyen='T-1'"
echo "== ĐỌC chuyến tàu =="
thu $A CHO "quản trị đọc" "$VOY"; thu $L CHO "nhóm linetime đọc" "$VOY"; thu $X CHO "tài khoản chỉ xem đọc" "$VOY"
thu $N CHAN "tài khoản chưa cấp vai trò không đọc được" "$VOY"; thu anon CHAN "chưa đăng nhập không đọc được" "$VOY"
echo "== GHI chuyến tàu =="
thu $A CHO "quản trị thêm chuyến" "$INS_V"; thu $L CHO "nhóm linetime thêm chuyến" "$INS_V"
thu $X CHAN "chỉ xem KHÔNG thêm được" "$INS_V"; thu $K CHAN "nhóm kho KHÔNG thêm chuyến" "$INS_V"; thu $N CHAN "tài khoản lạ KHÔNG thêm" "$INS_V"; thu anon CHAN "chưa đăng nhập KHÔNG thêm" "$INS_V"
thu $A CHO "quản trị sửa chuyến" "$UPD_V"; thu $A CHO "quản trị xóa chuyến" "$DEL_V"; thu $X CHAN "chỉ xem KHÔNG sửa" "$UPD_V"; thu $X CHAN "chỉ xem KHÔNG xóa" "$DEL_V"; thu $K CHAN "nhóm kho KHÔNG xóa chuyến" "$DEL_V"
echo "== GHI sổ kho =="
thu $A CHO "quản trị ghi sổ kho" "$INS_K"; thu $K CHO "nhóm kho hàng kiện ghi sổ kho" "$INS_K"
thu $L CHAN "nhóm linetime KHÔNG ghi sổ kho" "$INS_K"; thu $X CHAN "chỉ xem KHÔNG ghi sổ kho" "$INS_K"; thu anon CHAN "chưa đăng nhập KHÔNG ghi sổ kho" "$INS_K"
echo "== PHÂN QUYỀN =="
thu $X CHAN "chỉ xem KHÔNG tự cấp quyền" "insert into public.user_nhom(user_id,nhom) values ('$X','linetime')"
thu $L CHAN "nhóm linetime KHÔNG tự thêm quyền" "insert into public.user_roles(user_id,vai_tro) values ('$N','quan_tri')"
thu $A CHO "quản trị cấp quyền" "insert into public.user_nhom(user_id,nhom) values ('$X','linetime')"
# dọn người dùng mẫu (CSDL thử)
q -c "delete from public.voyages where ma_chuyen in ('T-1','T-2'); delete from public.user_nhom where user_id in ('$A','$L','$X','$K','$N'); delete from public.user_roles where user_id in ('$A','$L','$X','$K','$N')" >/dev/null
echo "Tổng sai: $loi"; [ "$loi" -eq 0 ]
