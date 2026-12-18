// Tải lại dữ liệu nền (mỗi 5 phút, hoặc khi người khác sửa) trả về mảng / đối tượng MỚI dù số liệu y hệt, khiến cả web tính lại
// và vẽ lại mọi trang đang mở (mất bộ lọc đang chọn, giật hình). Hàm này giữ NGUYÊN THAM CHIẾU của phần không đổi;
// không có gì đổi thì trả về chính `cu` (React không vẽ lại gì).
function giongNhau(a, b) {
  try { return JSON.stringify(a) === JSON.stringify(b); } catch { return false; }
}
export function giuThamChieu(cu, moi) {
  if (!cu || !moi) return moi;
  let doi = false;
  const kq = {};
  for (const k of Object.keys(moi)) {
    const a = cu[k], b = moi[k];
    if (a === b) kq[k] = a;
    else if (a != null && b != null && typeof a === "object" && typeof b === "object" && giongNhau(a, b)) kq[k] = a;
    else { kq[k] = b; doi = true; }
  }
  if (Object.keys(cu).some((k) => !(k in moi))) doi = true;
  return doi ? kq : cu;
}
