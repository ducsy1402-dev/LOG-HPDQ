// Cảng: chuyến tàu, khoảng dừng, trả hàng, sự kiện. Một phần của adapter Supabase (Giai đoạn 1 kiến trúc Backend độc lập nhà cung cấp, 20/12/2026): NƠI DUY NHẤT được gọi Supabase.
// Hợp đồng (tên hàm) khai báo ở src/ports/hopDong.js; bản chụp chuỗi gọi ở __golden__ bảo đảm hành vi không đổi.
import { ok, song, chunk, theoVoyage } from "./tienIch";

export function taoCang({ sb, now }) {
  return {
    loadEvents: async (voyageId) => ok(await sb.from("voyage_events").select("*").eq("voyage_id", voyageId).order("thoi_diem")),
    loadEventsMany: async (ids) => theoVoyage(sb, "voyage_events", ids),
    loadAudit: async (voyageId) => ok(await sb.from("audit_log").select("*").in("bang", ["voyages", "voyage_stops"]).eq("khoa", String(voyageId)).order("luc", { ascending: false }).limit(100)),
    // Thêm nhiều chuyến. PostgREST gộp các dòng thành một lệnh: dòng thiếu cột nào (VD kieu_tp chỉ có ở tàu CQD) thì ghi NULL,
    // không dùng mặc định của cột, nên lỗi "null value … violates not-null". Vì vậy gom các dòng cùng bộ cột thành từng lệnh riêng;
    // kết quả giữ đúng thứ tự dòng nhập.
    async insertVoyages(rows) {
      const out = new Array(rows.length), nhom = new Map();
      rows.forEach((r, i) => { const k = Object.keys(r).sort().join("|"); nhom.set(k, [...(nhom.get(k) || []), i]); });
      const viec = [];
      for (const idx of nhom.values()) for (const c of chunk(idx, 200)) viec.push(async () => {
        const kq = ok(await sb.from("voyages").insert(c.map((i) => rows[i])).select());
        c.forEach((i, j) => { out[i] = kq[j]; });
      });
      await song(viec);
      return out;
    },
    // Các mã chuyến đã có trong CSDL của một tàu trong một năm ("TÊN / năm / 0001"): để cấp mã mới không trùng
    async docMaChuyen(ten, nam) { return ok(await sb.from("voyages").select("ma_chuyen").ilike("ma_chuyen", `${ten} / ${nam} / %`)).map((r) => r.ma_chuyen); },
    async updateVoyage(id, patch) { return ok(await sb.from("voyages").update({ ...patch, updated_at: now() }).eq("id", id).select())[0]; },
    deleteVoyage: async (id) => ok(await sb.from("voyages").delete().eq("id", id)),
    // Reset line tàu cập: xóa MỌI chuyến (khoảng dừng, nhật ký, trả hàng, kế hoạch ngày đi theo chuyến); không hoàn tác được
    deleteAllVoyages: async () => ok(await sb.from("voyages").delete().gte("id", 0)),
    addEvent: async (rec) => ok(await sb.from("voyage_events").insert(rec).select())[0],
    deleteEvent: async (id) => ok(await sb.from("voyage_events").delete().eq("id", id)),
    // Trả hàng (hàng không đạt chất lượng bị trả lại tàu): ghi nhận, không tính vào khối lượng xếp dỡ
    addTraHang: async (rec) => ok(await sb.from("voyage_tra_hang").insert(rec).select())[0],
    deleteTraHang: async (id) => ok(await sb.from("voyage_tra_hang").delete().eq("id", id)),
    addStop: async (rec) => ok(await sb.from("voyage_stops").insert(rec).select())[0],
    updateStop: async (id, patch) => ok(await sb.from("voyage_stops").update(patch).eq("id", id)),
    deleteStop: async (id) => ok(await sb.from("voyage_stops").delete().eq("id", id)),
  };
}
