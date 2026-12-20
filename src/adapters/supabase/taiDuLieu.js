// Tải dữ liệu ban đầu của web (Cảng + Kho + danh mục). Một phần của adapter Supabase (Giai đoạn 1 kiến trúc Backend độc lập nhà cung cấp, 20/12/2026): NƠI DUY NHẤT được gọi Supabase.
// Hợp đồng (tên hàm) khai báo ở src/ports/hopDong.js; bản chụp chuỗi gọi ở __golden__ bảo đảm hành vi không đổi.

import { ok, song, fetchAll, thu, theoVoyage } from "./tienIch";

// Cờ SQL đã biết là có (nhớ trong phiên làm việc; chưa có thì lần tải sau hỏi lại)
const coSql = {};

export function taoTaiDuLieu({ sb, now }) {
  return {
    // tu: ISO, chuyến có mốc từ ngày này trở đi hoặc chưa rời bến.
    // Mọi truy vấn không phụ thuộc nhau chạy song song (trước đây nối đuôi nhau hơn chục lượt, mỗi lượt vài trăm ms nên lưu xong phải chờ 3 – 4 giây).
    // nhe = true: chỉ tải phần hay đổi khi ghi chuyến (chuyến, khoảng dừng, tiền, phương án, trả hàng); danh mục, kho giữ nguyên bản đã có.
    async loadAll({ tu, xemTien, nhe = false, phan }) {
      // Cờ SQL: chỉ đổi khi anh chạy SQL mới (rồi tải lại trang), nên đã có thì nhớ luôn, không hỏi lại mỗi lần tải
      const dò = async (khoa, bang, cot) => { if (coSql[khoa]) return true; const co = !(await sb.from(bang).select(cot).limit(1)).error; if (co) coSql[khoa] = true; return co; };
      const phanChuyen = async () => {
        const voyages = await fetchAll(() => sb.from("voyages").select("*").or(`atd.is.null,atd.gte.${tu},etd.gte.${tu},eta.gte.${tu}`).order("id"));
        const ids = voyages.map((v) => v.id);
        const traHangP = dò("26", "voyage_stops", "loai").then((co) => (co ? theoVoyage(sb, "voyage_tra_hang", ids).catch(() => null) : null));
        const [stops, traHang] = await Promise.all([theoVoyage(sb, "voyage_stops", ids), traHangP]);
        return { voyages, stops, tien: [], traHang };
      };
      // Bản này không có phương án làm hàng: luôn là danh sách rỗng (store và các phần tính toán vẫn nhận mảng plans)
      const plansP = Promise.resolve([]);
      // Số máng, tàu ưu tiên, vét / be hầm (SQL 19); cẩu tàu (SQL 24); thiết bị gắn của cẩu cảng (SQL 25); chuyển bến, ra neo, trả hàng (SQL 26); bến phụ (SQL 28)
      const coP = Promise.all([dò("19", "voyages", "uu_tien"), dò("24", "voyages", "cau_tau"), dò("25", "voyages", "cau_gan"), dò("26", "voyage_stops", "loai"), dò("28", "voyages", "ben_phu"), dò("12", "kho_giao_dich", "ten_khu"), dò("dan", "voyages", "gear")]);
      const tonSAPP = this.docTonSAP(); // tồn SAP theo Gian/lô của Điều hành TTP (không có thì null, web chạy như cũ)
      if (phan === "kho") { // chỉ sổ kho (sau khi ghi nhập / xuất / kế hoạch kho)
        const tuNgayKho = new Date(Date.now() - 35 * 864e5).toISOString().slice(0, 10);
        const [khoTon, khoLo, giaoDichAll, khoKeHoach] = await Promise.all([
          thu(sb.from("kho_ton").select("*").range(0, 9999)),
          thu(sb.from("kho_lo").select("*").range(0, 9999)),
          fetchAll(() => sb.from("kho_giao_dich").select("*").order("id")).catch(() => null), // TOÀN BỘ sổ: tồn tính từ ngày khai tồn đầu kỳ mới nhất nên không được cắt theo số ngày
          thu(sb.from("kho_ke_hoach").select("*").order("thang").order("id").range(0, 9999)),
        ]);
        return { khoTon, khoLo, giaoDich: giaoDichAll && giaoDichAll.filter((g) => String(g.ngay).slice(0, 10) >= tuNgayKho), giaoDichAll, khoKeHoach, tonSAP: await tonSAPP };
      }
      if (nhe) {
        const [c, plans, [coSql19, coSql24, coSql25, coSql26, coSql28, coSql12, coCotDan]] = await Promise.all([phanChuyen(), plansP, coP]);
        return { ...c, plans, coSql19, coSql24, coSql25, coSql26, coSql28, coSql12, coCotDan };
      }
      const tuNgay = new Date(Date.now() - 35 * 864e5).toISOString().slice(0, 10);
      const [[berths, vessels, agents, khoBai], c, plans, khoTon, khoLo, giaoDichAll, dmCot, mucTieu, khoKeHoach, dmBang, [coSql19, coSql24, coSql25, coSql26, coSql28, coSql12, coCotDan]] = await Promise.all([
        Promise.all([
          sb.from("berths").select("*").order("thu_tu").then(ok),
          fetchAll(() => sb.from("vessels").select("*").order("ten")),
          sb.from("agents").select("*").order("ten").then(ok),
          fetchAll(() => sb.from("kho_bai").select("*").order("id")),
        ]),
        phanChuyen(), plansP,
        thu(sb.from("kho_ton").select("*").range(0, 9999)),
        thu(sb.from("kho_lo").select("*").range(0, 9999)),
        fetchAll(() => sb.from("kho_giao_dich").select("*").order("id")).catch(() => null), // TOÀN BỘ sổ kho (giaoDich = 35 ngày gần nhất lọc từ đây)
        // Cột tự thêm của danh mục (SQL 18). Chưa chạy SQL 18 thì null: ẩn chức năng thêm cột.
        thu(sb.from("danh_muc_cot").select("*").order("thu_tu")),
        // Mục tiêu sản lượng tháng (SQL 21). Chưa chạy SQL 21 thì null: Tổng quan báo cần chạy SQL.
        thu(sb.from("muc_tieu_san_luong").select("*").order("thang").range(0, 9999)),
        // Kế hoạch xuất / nhập tồn kho theo tháng và bãi nhỏ (SQL 27). Chưa chạy SQL 27 thì null: tab Kế hoạch báo cần chạy SQL.
        thu(sb.from("kho_ke_hoach").select("*").order("thang").order("id").range(0, 9999)),
        // Danh mục phụ: thiết bị gắn, thông số / định mức cẩu, thông số xe, khai báo kho / bãi (SQL 08). Chưa chạy SQL 08 thì null.
        thu(sb.from("danh_muc_bang").select("*").order("bang").order("thu_tu").order("id").range(0, 9999)),
        coP,
      ]);
      const giaoDich = giaoDichAll && giaoDichAll.filter((g) => String(g.ngay).slice(0, 10) >= tuNgay);
      return { berths, vessels, agents, khoBai, ...c, plans, khoTon, khoLo, giaoDich, giaoDichAll, tonSAP: await tonSAPP, dmCot, coSql19, coSql24, coSql25, coSql26, coSql28, coSql12, coCotDan, mucTieu, khoKeHoach, dmBang };
    },
  };
}
