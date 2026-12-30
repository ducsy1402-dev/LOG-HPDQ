// Kho: sổ nhập – xuất, lô, kế hoạch kho, phân loại tồn, Điều hành CTH, tồn SAP (TTP). Một phần của adapter Supabase (Giai đoạn 1 kiến trúc Backend độc lập nhà cung cấp, 20/12/2026): NƠI DUY NHẤT được gọi Supabase.
// Hợp đồng (tên hàm) khai báo ở src/ports/hopDong.js; bản chụp chuỗi gọi ở __golden__ bảo đảm hành vi không đổi.
import { ok, song, chunk, fetchAll } from "./tienIch";

export function taoKho({ sb, now }) {
  return {
    // Điều hành TTP: tồn SAP đã tóm tắt theo Gian/lô (web B ghi khi nhập file tồn kho có cột Gian/lô); null = chưa có / chưa chạy SQL 44
    // Tồn SAP theo Gian/lô + xuất kho thực tế SAP theo Gian/lô (web B tóm tắt khi nhập file); không có thì null, web chạy như cũ
    // Ưu tiên tóm tắt của ảnh chụp tồn thép dài DÙNG CHUNG (SQL 48, nhập ở Sơ đồ cuộn); chưa có thì quay về tóm tắt cũ web B ghi trong ttp_trang_thai. Xuất kho thực tế vẫn lấy ở ttp_trang_thai
    async docTonSAP() {
      try {
        const [a, x] = await Promise.all([
          sb.from("ton_thep_dai").select("ngay,tom_tat").order("ngay", { ascending: false }).limit(1).maybeSingle(),
          sb.from("ttp_trang_thai").select("t:payload->tonGianLo,x:payload->xuatGianLo").eq("id", true).maybeSingle(),
        ]);
        const t = (!a.error && a.data?.tom_tat) || (!x.error && x.data?.t) || null;
        return t ? { ...t, xuat: (!x.error && x.data?.x) || {} } : null;
      } catch { return null; }
    },
    // TỒN THÉP DÀI DÙNG CHUNG (SQL 48): ảnh chụp theo ngày, dòng NÉN (xem lib/tonThepDai.js). docTonThepDai: ảnh MỚI NHẤT (hoặc ngày chỉ định) đủ dòng; docTonThepDaiTT: chỉ thông tin (nhẹ); null = chưa có / chưa chạy SQL 48
    async docTonThepDai(ngay) {
      try {
        let q = sb.from("ton_thep_dai").select("ngay,dong,so_dong,ten_file,tao_luc");
        q = ngay ? q.eq("ngay", ngay) : q.order("ngay", { ascending: false }).limit(1);
        const r = await q.maybeSingle();
        return r.error || !r.data ? null : r.data;
      } catch { return null; }
    },
    async docTonThepDaiTT() {
      try {
        const r = await sb.from("ton_thep_dai").select("ngay,so_dong,ten_file,tao_luc").order("ngay", { ascending: false }).limit(1).maybeSingle();
        return r.error || !r.data ? null : r.data;
      } catch { return null; }
    },
    async luuTonThepDai(ngay, dong, tomTat, tenFile) { return ok(await sb.rpc("ton_thep_dai_luu", { p_ngay: ngay, p_dong: dong, p_tom_tat: tomTat, p_ten_file: tenFile || "" })); },
    // SƠ ĐỒ CUỘN KHO HSPM (SQL 46): ảnh chụp tồn theo ID cuộn + vị trí. Đọc ảnh chụp MỚI NHẤT (hoặc ngày chỉ định); null = chưa có / chưa chạy SQL 46
    async docTonCuonHSPM(ngay) {
      try {
        let q = sb.from("hspm_ton_cuon").select("ngay,cuon,so_cuon,tao_luc");
        q = ngay ? q.eq("ngay", ngay) : q.order("ngay", { ascending: false }).limit(1);
        const r = await q.maybeSingle();
        return r.error || !r.data ? null : r.data;
      } catch { return null; }
    },
    // Ghi ảnh chụp của MỘT ngày (các ngày khác giữ nguyên): cuon = [{ i, v, t, n, h }]
    async luuTonCuonHSPM(ngay, cuon) { return ok(await sb.rpc("hspm_luu_ton", { p_ngay: ngay, p_cuon: cuon })); },
    // ĐIỀU HÀNH KHO BÃI CTH (SQL 40): ba bảng RIÊNG cth_ccdc, cth_chi_tieu, cth_lich, ĐỘC LẬP với kho / kế hoạch / sản lượng của web chính. null = chưa chạy SQL 40
    async docCth() {
      try {
        const [ccdc, chiTieu, lich] = await Promise.all([
          fetchAll(() => sb.from("cth_ccdc").select("*").order("thu_tu").order("id")),
          fetchAll(() => sb.from("cth_chi_tieu").select("*").order("nam").order("id")),
          fetchAll(() => sb.from("cth_lich").select("*").order("ngay").order("id")),
        ]);
        return { ccdc, chiTieu, lich };
      } catch { return null; }
    },
    // bang: "cth_ccdc" | "cth_chi_tieu" | "cth_lich"; ghi: dòng có id thì sửa, không có id thì thêm; xoa: danh sách id; thay: xóa trước (cth_lich: chỉ dòng tham chiếu Excel) rồi thêm các dòng ghi (nạp lại dữ liệu mẫu)
    async saveCth(bang, { ghi = [], xoa = [], thay = false }) {
      if (!["cth_ccdc", "cth_chi_tieu", "cth_lich"].includes(bang)) throw new Error("Bảng CTH không hợp lệ");
      if (thay) { let q = sb.from(bang).delete().gte("id", 0); if (bang === "cth_lich") q = q.eq("tham_chieu", true); ok(await q); }
      if (xoa.length) ok(await sb.from(bang).delete().in("id", xoa));
      const moi = ghi.filter((r) => r.id == null).map(({ id: _i, ...r }) => ({ ...r, updated_at: now() }));
      await song([...chunk(moi, 300).map((c) => async () => ok(await sb.from(bang).insert(c))),
        ...ghi.filter((r) => r.id != null).map(({ id, ...r }) => async () => ok(await sb.from(bang).update({ ...r, updated_at: now() }).eq("id", id)))]);
    },
    // Kế hoạch xuất / nhập tồn kho: { them: [dòng mới], sua: [{ id, ...cột đổi }], xoa: [id] }
    async saveKeHoachKho({ them = [], sua = [], xoa = [] }) {
      if (xoa.length) ok(await sb.from("kho_ke_hoach").delete().in("id", xoa));
      await song([...chunk(them, 300).map((c) => async () => ok(await sb.from("kho_ke_hoach").insert(c))),
        ...sua.map(({ id, ...r }) => async () => ok(await sb.from("kho_ke_hoach").update({ ...r, updated_at: now() }).eq("id", id)))]);
    },
    // Phân loại tồn kho: cần giải phóng / đầu cơ (SQL 07). null = chưa chạy SQL 07
    async loadTonPhanLoai() { const r = await sb.from("kho_ton_phan_loai").select("*").order("ngay").order("id").range(0, 9999); return r.error ? null : r.data; },
    async addTonPhanLoai(rows) { ok(await sb.from("kho_ton_phan_loai").insert(rows)); },
    deleteTonPhanLoai: async (id) => ok(await sb.from("kho_ton_phan_loai").delete().eq("id", id)),
    // Kho: sổ nhập – xuất, lô thành phẩm
    async addGiaoDich(rows) { await song(chunk(rows, 300).map((c) => async () => ok(await sb.from("kho_giao_dich").insert(c)))); },
    updateGiaoDich: async (id, patch) => ok(await sb.from("kho_giao_dich").update(patch).eq("id", id)),
    deleteGiaoDich: async (id) => ok(await sb.from("kho_giao_dich").delete().eq("id", id)),
    async saveLo(rows) { await song(chunk(rows, 300).map((c) => async () => ok(await sb.from("kho_lo").upsert(c.map((r) => ({ ...r, updated_at: now() })), { onConflict: "so_lo", ignoreDuplicates: false })))); },
    // TOÀN BỘ sổ của các bãi (kể cả lượt điều chuyển đến từ bãi khác): để tính tồn đầu kỳ theo số mới nhất từ CSDL, không phụ thuộc dữ liệu đã tải (cửa sổ 35 ngày, tải nền chưa xong)
    loadGiaoDichBai: async (bais) => { const ds = [...new Set((bais || []).filter(Boolean))]; if (!ds.length) return []; const [a, b] = await Promise.all([fetchAll(() => sb.from("kho_giao_dich").select("*").in("ten_bai", ds).order("id")), fetchAll(() => sb.from("kho_giao_dich").select("*").in("den_bai", ds).order("id"))]); return [...new Map([...a, ...b].map((g) => [g.id, g])).values()].sort((x, y) => x.id - y.id); },
    loadGiaoDichKhoang: async (tu, den) => fetchAll(() => sb.from("kho_giao_dich").select("*").gte("ngay", tu).lte("ngay", den).order("id")),
  };
}
