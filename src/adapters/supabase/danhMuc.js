// Danh mục dùng chung. Một phần của adapter Supabase (Giai đoạn 1 kiến trúc Backend độc lập nhà cung cấp, 20/12/2026): NƠI DUY NHẤT được gọi Supabase.
// Hợp đồng (tên hàm) khai báo ở src/ports/hopDong.js; bản chụp chuỗi gọi ở __golden__ bảo đảm hành vi không đổi.
import { ok, song, chunk } from "./tienIch";

export function taoDanhMuc({ sb, now }) {
  return {
    // Danh mục phụ (SQL 08): mỗi dòng { id, bang, data, thu_tu }. rows: [{ id?, ...giá trị cột }]
    async saveDmBang(bang, rows) {
      const cu = rows.filter((r) => r.id != null), moi = rows.filter((r) => r.id == null);
      await song([...cu.map(({ id, ...data }) => async () => ok(await sb.from("danh_muc_bang").update({ data, updated_at: now() }).eq("id", id))),
        moi.length && (async () => ok(await sb.from("danh_muc_bang").insert(moi.map(({ id, ...data }, i) => ({ bang, data, thu_tu: 100000 + i })))))]);
    },
    deleteDmBang: async (ids) => ok(await sb.from("danh_muc_bang").delete().in("id", ids)),
    // Danh mục: bang = berths | vessels | agents | kho_bai; khoa = cột khóa.
    // Bảng khóa "id" (kho bãi): dòng chưa có id thì thêm mới, có id thì sửa từng dòng.
    async upsertRows(bang, rows, khoa) {
      if (khoa === "id") {
        const moi = rows.filter((r) => r.id == null).map(({ id, ...r }) => ({ ...r, updated_at: now() }));
        await song([...chunk(moi, 300).map((c) => async () => ok(await sb.from(bang).insert(c))),
          ...rows.filter((x) => x.id != null).map(({ id, ...r }) => async () => ok(await sb.from(bang).update({ ...r, updated_at: now() }).eq("id", id)))]);
        return;
      }
      await song(chunk(rows, 300).map((c) => async () => ok(await sb.from(bang).upsert(c.map((r) => ({ ...r, updated_at: now() })), { onConflict: khoa }))));
    },
    deleteRow: async (bang, khoa, val) => ok(await sb.from(bang).delete().eq(khoa, val)),
    // Xóa nhiều dòng một lần (Danh mục: tick chọn rồi xóa); chia nhóm 200 để câu lệnh không quá dài
    async deleteRows(bang, khoa, vals) { await song(chunk(vals, 200).map((c) => async () => ok(await sb.from(bang).delete().in(khoa, c)))); },
    // Cột tự thêm của một danh mục: ghi lại cả danh sách (cột bỏ đi thì xóa định nghĩa, giá trị cũ trong dòng giữ nguyên)
    async saveCot(bang, cols) {
      const giu = cols.map((c) => c.ma);
      const cu = ok(await sb.from("danh_muc_cot").select("ma").eq("bang", bang));
      for (const c of cu.filter((x) => !giu.includes(x.ma))) ok(await sb.from("danh_muc_cot").delete().eq("bang", bang).eq("ma", c.ma));
      if (cols.length) ok(await sb.from("danh_muc_cot").upsert(cols.map((c) => ({ ...c, bang, updated_at: now() }))));
    },
  };
}
