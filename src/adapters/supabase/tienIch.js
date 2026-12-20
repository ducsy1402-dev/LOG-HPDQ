// Hàm tiện ích dùng chung cho các phần của adapter Supabase (đặc thù PostgREST: kết quả {data,error}, giới hạn 1000 dòng mỗi lần đọc).
export const ok = (r) => { if (r.error) throw r.error; return r.data; };
// Chạy các việc ghi cùng lúc (tối đa n việc một lượt) thay vì nối đuôi nhau: mỗi lượt gọi mạng vài trăm ms nên nối đuôi làm lưu rất chậm
export async function song(viec, n = 8) {
  const ds = viec.filter(Boolean);
  for (let i = 0; i < ds.length; i += n) await Promise.all(ds.slice(i, i + n).map((f) => f()));
}
export const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
export async function fetchAll(q) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const rows = ok(await q().range(from, from + 999));
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}
// Đọc bảng có thể chưa tạo (chưa chạy SQL 13): trả null thay vì lỗi
export const thu = async (p) => { const r = await p; return r.error ? null : r.data; };
export const theoVoyage = async (sb, bang, ids) => {
  const out = [];
  for (const c of chunk(ids, 150)) out.push(...ok(await sb.from(bang).select("*").in("voyage_id", c)));
  return out;
};
