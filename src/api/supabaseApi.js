// Kết nối Supabase thật. Cùng tên miền với web Thiết bị cơ giới nên phiên đăng nhập (lưu trong trình duyệt) dùng chung.
import { supabase } from "../lib/supabase";
import { NHOM } from "../lib/sanLuongTT";
import { congThang } from "../lib/format";

const ok = (r) => { if (r.error) throw r.error; return r.data; };
// Chạy các việc ghi cùng lúc (tối đa n việc một lượt) thay vì nối đuôi nhau: mỗi lượt gọi mạng vài trăm ms nên nối đuôi làm lưu rất chậm
async function song(viec, n = 8) {
  const ds = viec.filter(Boolean);
  for (let i = 0; i < ds.length; i += n) await Promise.all(ds.slice(i, i + n).map((f) => f()));
}
const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
async function fetchAll(q) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const rows = ok(await q().range(from, from + 999));
    out.push(...rows);
    if (rows.length < 1000) return out;
  }
}
// Đọc bảng có thể chưa tạo (chưa chạy SQL 13): trả null thay vì lỗi
const thu = async (p) => { const r = await p; return r.error ? null : r.data; };
const theoVoyage = async (sb, bang, ids) => {
  const out = [];
  for (const c of chunk(ids, 150)) out.push(...ok(await sb.from(bang).select("*").in("voyage_id", c)));
  return out;
};

// Cờ SQL đã biết là có (nhớ trong phiên làm việc; chưa có thì lần tải sau hỏi lại)
const coSql = {};

export function makeSupabaseApi() {
  const sb = supabase();
  const now = () => new Date().toISOString();
  return {
    demo: false,
    async getSession() { return (await sb.auth.getSession()).data.session; },
    // Điều hành TTP (web B nhúng trong khung): lấy mã truy cập hiện tại (tự làm mới khi hết hạn) để web B dùng CHUNG phiên đăng nhập, không đăng nhập lần nữa
    async layToken() { return (await sb.auth.getSession()).data.session?.access_token || null; },
    onAuth(cb) { return sb.auth.onAuthStateChange((_e, s) => cb(s)).data.subscription; },
    async signIn(email, password) { return ok(await sb.auth.signInWithPassword({ email, password })).session; },
    signOut: () => sb.auth.signOut(),
    // Đổi mật khẩu của chính mình: xác nhận mật khẩu hiện tại rồi đặt mật khẩu mới
    async doiMatKhau(email, cu, moi) {
      const kt = await sb.auth.signInWithPassword({ email, password: cu });
      if (kt.error) throw new Error("Mật khẩu hiện tại không đúng");
      const r = await sb.auth.updateUser({ password: moi });
      if (r.error) throw new Error(/different from the old/i.test(r.error.message) ? "Mật khẩu mới phải khác mật khẩu hiện tại" : /at least|weak|short/i.test(r.error.message) ? "Mật khẩu mới quá yếu hoặc quá ngắn" : r.error.message);
    },

    // Dấu vân tay dữ liệu Cảng / Kho (SQL 23): đổi nghĩa là có người sửa dữ liệu. null = chưa chạy SQL 23 hoặc lỗi tạm thời
    async dauVanTay() {
      const r = await sb.rpc("dau_van_tay_du_lieu", { p_nhom: "cang" });
      return r.error || r.data == null ? null : String(r.data);
    },

    // Vai trò ở phân hệ Cảng + họ tên (từ user_roles của web cũ). Chưa chạy SQL 13 -> loi = "chua_sql"
    async getRole(userId) {
      const cu = await thu(sb.from("user_roles").select("vai_tro,ho_ten").eq("user_id", userId).maybeSingle());
      const r = await sb.rpc("vai_tro_phan_he", { p_phan_he: "cang" });
      const rk = await sb.rpc("vai_tro_phan_he", { p_phan_he: "kho" });
      // Quyền chỉnh sửa (user_nhom) và quyền xem (user_xem) của SQL 27; chưa chạy SQL 27 thì không có mục sửa nào, xem tất cả
      const [nh, xm] = await Promise.all([sb.from("user_nhom").select("nhom").eq("user_id", userId), sb.from("user_xem").select("muc").eq("user_id", userId)]);
      const chung = { ho_ten: cu?.ho_ten, admin: cu?.vai_tro === "quan_tri", thietBi: cu?.vai_tro || null, nhom: nh.error ? [] : (nh.data || []).map((x) => x.nhom), xem: xm.error ? ["tat_ca"] : (xm.data || []).map((x) => x.muc) };
      if (r.error) return { ...chung, cang: null, loi: "chua_sql" };
      return { ...chung, cang: r.data, kho: rk.error ? null : rk.data };
    },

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
    // Mục tiêu sản lượng: mỗi dòng một tháng – hướng – loại hàng; tan = null thì xóa dòng đó
    async saveMucTieu(rows) {
      const ghi = rows.filter((x) => x.tan != null).map((r) => ({ thang: r.thang, huong: r.huong, loai_hang: r.loai_hang, tan: r.tan, ghi_chu: r.ghi_chu || null, updated_at: now() }));
      await song([...rows.filter((x) => x.tan == null).map((r) => async () => ok(await sb.from("muc_tieu_san_luong").delete().eq("thang", r.thang).eq("huong", r.huong).eq("loai_hang", r.loai_hang))),
        ghi.length && (async () => ok(await sb.from("muc_tieu_san_luong").upsert(ghi, { onConflict: "thang,huong,loai_hang" })))]);
    },
    // Mục tiêu tháng + sản lượng thực tế theo ca / ngày của một nhóm (cang | van_tai) trong một tháng (SQL 06). null = chưa chạy SQL 06
    async docSanLuongThang(nhom, thang) {
      const c = NHOM[nhom];
      // Bảng thực tế đọc THEO TRANG 1000 dòng (fetchAll): Supabase cắt mọi lần đọc ở 1000 dòng dù xin .range(0, 9999). Từ khi dán nhanh lưu theo tên hàng (SQL 32) một tháng có thể
      // tới vài nghìn dòng, đọc một lượt chỉ thấy 1000 dòng đầu nên số thực tế "mất" sau khi lưu và sửa / xóa ô làm sai (không thấy dòng cũ). order("ngay").order("id") để các trang không trùng / sót dòng.
      const [mt, tt] = await Promise.all([
        sb.from(c.bangMT).select("*").eq("thang", thang).range(0, 9999),
        fetchAll(() => sb.from(c.bangTT).select("*").gte("ngay", thang + "-01").lt("ngay", congThang(thang, 1) + "-01").order("ngay").order("id")).then((data) => ({ data }), (error) => ({ error })),
      ]);
      if (mt.error || tt.error) return null;
      // coTenHang: bảng thực tế đã có cột ten_hang (SQL 32) -> web lưu thêm tên hàng gốc khi dán nhanh
      const coTenHang = tt.data.length ? "ten_hang" in tt.data[0] : !(await sb.from(c.bangTT).select("ten_hang").limit(1)).error;
      return { mucTieu: mt.data, thucTe: tt.data, coTenHang };
    },
    // rows: [{ thang, huong, loai, donVi, tan, ghi_chu }]; tan = null thì xóa dòng đó
    async saveMucTieuNhom(nhom, rows) {
      const c = NHOM[nhom], lien = (q, r) => (nhom === "van_tai" ? q.eq("loai_xe", r.loai).eq("don_vi", r.donVi).eq("loai_hang", r.hang || "").eq("nghiep_vu", r.nv || "") : q.eq("loai_hang", r.loai));
      const ghi = rows.filter((x) => x.tan != null).map((r) => ({ thang: r.thang, huong: r.huong, ...(nhom === "van_tai" ? { loai_xe: r.loai, don_vi: r.donVi, loai_hang: r.hang || "", nghiep_vu: r.nv || "" } : { loai_hang: r.loai }), tan: r.tan, ghi_chu: r.ghi_chu || null, updated_at: now() }));
      await song([...rows.filter((x) => x.tan == null).map((r) => async () => ok(await lien(sb.from(c.bangMT).delete().eq("thang", r.thang).eq("huong", r.huong), r))),
        ghi.length && (async () => ok(await sb.from(c.bangMT).upsert(ghi, { onConflict: nhom === "van_tai" ? "thang,huong,loai_xe,don_vi,loai_hang,nghiep_vu" : "thang,huong,loai_hang" })))]);
    },
    // Mục tiêu theo quý / năm (SQL 10): ky = "2026-Q4" | "2026". Trả các dòng cùng dạng dòng mục tiêu tháng (thang = ky); null = chưa chạy SQL 10
    async docMucTieuKy(nhom, ky) {
      const r = await sb.from("muc_tieu_ky").select("*").eq("nhom", nhom).eq("ky", ky).range(0, 9999);
      if (r.error) return null;
      return r.data.map((x) => ({ thang: x.ky, huong: x.huong, ...(nhom === "van_tai" ? { loai_xe: x.loai, don_vi: x.don_vi, loai_hang: x.loai_hang, nghiep_vu: x.nghiep_vu || "" } : { loai_hang: x.loai }), tan: x.tan, ghi_chu: x.ghi_chu }));
    },
    // rows: [{ thang (= ky), huong, loai, donVi, hang, tan, ghi_chu }]; tan = null thì xóa dòng đó
    async saveMucTieuKy(nhom, rows) {
      const ghi = rows.filter((x) => x.tan != null).map((r) => ({ nhom, ky: r.thang, huong: r.huong, loai: r.loai, don_vi: r.donVi || "", loai_hang: r.hang || "", nghiep_vu: r.nv || "", tan: r.tan, ghi_chu: r.ghi_chu || null, updated_at: now() }));
      await song([...rows.filter((x) => x.tan == null).map((r) => async () => ok(await sb.from("muc_tieu_ky").delete().eq("nhom", nhom).eq("ky", r.thang).eq("huong", r.huong).eq("loai", r.loai).eq("don_vi", r.donVi || "").eq("loai_hang", r.hang || "").eq("nghiep_vu", r.nv || ""))),
        ghi.length && (async () => ok(await sb.from("muc_tieu_ky").upsert(ghi, { onConflict: "nhom,ky,huong,loai,don_vi,loai_hang,nghiep_vu" })))]);
    },
    // rows: [{ ngay, ca, huong, loai, donVi, tan, tenHang? }]; tan = null thì xóa dòng đó. Có trường tenHang (SQL 32) thì khóa dòng gồm cả tên hàng gốc ("" = ghi chung cả nhóm)
    async saveThucTe(nhom, rows) {
      const c = NHOM[nhom], coTH = rows.some((r) => "tenHang" in r);
      const lien = (q, r) => { const x = nhom === "van_tai" ? q.eq("loai_xe", r.loai).eq("don_vi", r.donVi).eq("loai_hang", r.hang || "") : q.eq("loai_hang", r.loai); return coTH ? x.eq("ten_hang", r.tenHang || "") : x; };
      const ghi = rows.filter((x) => x.tan != null).map((r) => ({ ngay: r.ngay, ca: r.ca, huong: r.huong, ...(nhom === "van_tai" ? { loai_xe: r.loai, don_vi: r.donVi, loai_hang: r.hang || "" } : { loai_hang: r.loai }), ...(coTH ? { ten_hang: r.tenHang || "" } : {}), tan: r.tan, updated_at: now() }));
      const khoa = (nhom === "van_tai" ? "ngay,ca,huong,loai_xe,don_vi,loai_hang" : "ngay,ca,huong,loai_hang") + (coTH ? ",ten_hang" : "");
      await song([...rows.filter((x) => x.tan == null).map((r) => async () => ok(await lien(sb.from(c.bangTT).delete().eq("ngay", r.ngay).eq("ca", r.ca).eq("huong", r.huong), r))),
        ...chunk(ghi, 300).map((g) => async () => ok(await sb.from(c.bangTT).upsert(g, { onConflict: khoa })))]);
    },
    // Kế hoạch tổng hợp (SQL 22): xuất bán, sản xuất, nhập mua của một KỲ (ky = '2026-11' | '2026-Q4' | '2026'). Trả { th, xe, kho }; null = chưa chạy SQL 22
    async docKeHoachTH(ky) {
      const [th, xe, kho] = await Promise.all([sb.from("kh_tong_hop").select("*").eq("ky", ky).range(0, 9999), sb.from("kh_phan_xe").select("*").eq("ky", ky).range(0, 9999), sb.from("kh_phan_kho").select("*").eq("ky", ky).range(0, 9999)]);
      return th.error || xe.error || kho.error ? null : { th: th.data, xe: xe.data, kho: kho.data };
    },
    // ghi: [{ hang, bo, bien, tong }] thêm / sửa số kế hoạch từng hàng; xoa: [hàng] bỏ hàng khỏi bản kế hoạch (xóa luôn phân xe, phân kho của hàng đó)
    async luuKhDong(loai, ky, { ghi = [], xoa = [] }) {
      await song([...xoa.map((hang) => async () => { for (const b of ["kh_tong_hop", "kh_phan_xe", "kh_phan_kho"]) ok(await sb.from(b).delete().eq("loai", loai).eq("ky", ky).eq("hang", hang)); }),
        ghi.length && (async () => ok(await sb.from("kh_tong_hop").upsert(ghi.map((r) => ({ loai, ky, hang: r.hang, bo: r.bo || 0, bien: r.bien || 0, tong: r.tong || 0, updated_at: now() })), { onConflict: "loai,ky,hang" })))]);
    },
    // Thay toàn bộ phân xe của (kế hoạch, kỳ, hàng, hình thức): rows = [{ loai_xe, don_vi, tan }]
    async luuKhPhanXe(loai, ky, hang, hinh, rows) {
      ok(await sb.from("kh_phan_xe").delete().eq("loai", loai).eq("ky", ky).eq("hang", hang).eq("hinh_thuc", hinh));
      const ghi = rows.filter((r) => r.tan > 0).map((r) => ({ loai, ky, hang, hinh_thuc: hinh, loai_xe: r.loai_xe || "", don_vi: r.don_vi, tan: r.tan, updated_at: now() }));
      if (ghi.length) ok(await sb.from("kh_phan_xe").insert(ghi));
    },
    // Thay toàn bộ phân bổ kho của (kế hoạch, kỳ, hàng): rows = [{ ten_bai, ten_khu, tan }]
    async luuKhPhanKho(loai, ky, hang, rows) {
      ok(await sb.from("kh_phan_kho").delete().eq("loai", loai).eq("ky", ky).eq("hang", hang));
      const ghi = rows.filter((r) => r.tan > 0).map((r) => ({ loai, ky, hang, ten_bai: r.ten_bai, ten_khu: r.ten_khu || "", tan: r.tan, updated_at: now() }));
      if (ghi.length) ok(await sb.from("kh_phan_kho").insert(ghi));
    },
    // Khối lượng khai thác theo tàu (SQL 33): các dòng của các tháng chốt khối lượng (mảng "yyyy-mm"); null = chưa chạy SQL 33
    async docKhaiThacTau(thangs) {
      const r = await sb.from("khai_thac_tau").select("*").in("thang", thangs).order("id").range(0, 9999);
      return r.error ? null : r.data;
    },
    // { them: [{ thang, ten_tau, noi_dung, nhom_hang, ben_ma, khoi_luong_kg }], sua: [{ id, ...cột đổi }], xoa: [id], thayThang: "yyyy-mm" (xóa hết dòng của tháng đó trước khi thêm) }
    async saveKhaiThacTau({ them = [], sua = [], xoa = [], thayThang = null }) {
      if (thayThang) ok(await sb.from("khai_thac_tau").delete().eq("thang", thayThang));
      if (xoa.length) ok(await sb.from("khai_thac_tau").delete().in("id", xoa));
      await song([...chunk(them, 300).map((c) => async () => ok(await sb.from("khai_thac_tau").insert(c.map((r) => ({ ...r, updated_at: now() }))))),
        ...sua.map(({ id, ...r }) => async () => ok(await sb.from("khai_thac_tau").update({ ...r, updated_at: now() }).eq("id", id)))]);
    },
    // Đường bộ nhập / xuất (SQL 36 + 37) của các tháng `thangs` (yyyy-mm, liền nhau hoặc không):
    //   { ngay: [{ ngay, nhom_hang, huong, tan, ghi_chu }] (sản lượng theo ngày), kh: [{ thang, nhom_hang, huong, tan }] (kế hoạch tháng), coHuong }; null = chưa chạy SQL 36;
    //   coHuong = false: chưa chạy SQL 37 (bảng chưa có cột huong, mọi dòng coi là xuất, chưa ghi được đường bộ nhập)
    // `thangs` có thể kèm khóa kế hoạch quý ("2026-Q4") và năm ("2026") (SQL 38): chỉ các khóa tháng quyết định khoảng ngày của sản lượng; kế hoạch lấy theo mọi khóa
    async docDuongBo(thangs) {
      const tat = [...new Set(thangs)], ds = tat.filter((t) => /^\d{4}-\d{2}$/.test(t)).sort(), tu = ds[0] + "-01", den = ds.length ? congThang(ds[ds.length - 1], 1) + "-01" : "";
      try {
        const [a, b, h] = await Promise.all([
          ds.length ? fetchAll(() => sb.from("xuat_duong_bo").select("*").gte("ngay", tu).lt("ngay", den).order("ngay").order("id")) : Promise.resolve([]),
          fetchAll(() => sb.from("ke_hoach_duong_bo").select("*").in("thang", tat).order("id")),
          sb.from("xuat_duong_bo").select("huong").limit(1),
        ]);
        return { ngay: a, kh: b, coHuong: !h.error };
      } catch { return null; }
    },
    // { ghi: [{ ngay, nhom_hang, huong, tan }] (thay số của ngày đó), xoa: [{ ngay, nhom_hang, huong }], kh: [{ thang, nhom_hang, huong, tan }] (tan = null thì xóa kế hoạch của nhóm hàng đó) }
    async saveDuongBo({ ghi = [], xoa = [], kh = [] }) {
      await song([...chunk(ghi, 300).map((c) => async () => ok(await sb.from("xuat_duong_bo").upsert(c.map((r) => ({ ...r, updated_at: now() })), { onConflict: "ngay,nhom_hang,huong" }))),
        ...xoa.map((r) => async () => ok(await sb.from("xuat_duong_bo").delete().eq("ngay", r.ngay).eq("nhom_hang", r.nhom_hang).eq("huong", r.huong))),
        ...kh.filter((r) => r.tan != null).map((r) => async () => ok(await sb.from("ke_hoach_duong_bo").upsert({ ...r, updated_at: now() }, { onConflict: "thang,nhom_hang,huong" }))),
        ...kh.filter((r) => r.tan == null).map((r) => async () => ok(await sb.from("ke_hoach_duong_bo").delete().eq("thang", r.thang).eq("nhom_hang", r.nhom_hang).eq("huong", r.huong)))]);
    },
    // Điều hành TTP: tồn SAP đã tóm tắt theo Gian/lô (web B ghi khi nhập file tồn kho có cột Gian/lô); null = chưa có / chưa chạy SQL 44
    // Tồn SAP theo Gian/lô + xuất kho thực tế SAP theo Gian/lô (web B tóm tắt khi nhập file); không có thì null, web chạy như cũ
    async docTonSAP() { try { const r = await sb.from("ttp_trang_thai").select("t:payload->tonGianLo,x:payload->xuatGianLo").eq("id", true).maybeSingle(); return r.error || !r.data?.t ? null : { ...r.data.t, xuat: r.data.x || {} }; } catch { return null; } },
    // Trạng thái đồng bộ tự động từ 365 (SQL 42, script nền scripts/dong-bo-365): dòng của nguồn dữ liệu; null = chưa chạy SQL 42 hoặc chưa có
    async docDongBo365(nguon = "tau_cap_ben") { const r = await sb.from("dong_bo_365").select("*").eq("nguon", nguon).maybeSingle(); return r.error ? null : r.data; },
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
    // Kế hoạch sản lượng theo ngày, theo chuyến tàu (SQL 13): các dòng { id, voyage_id, ngay, khoi_luong } từ ngày tu đến ngày den (yyyy-mm-dd); null = chưa chạy SQL 13
    async docKeHoachNgay(tu, den) {
      const r = await sb.from("ke_hoach_san_luong_ngay").select("*").gte("ngay", tu).lte("ngay", den).order("ngay").range(0, 9999);
      return r.error ? null : r.data;
    },
    // rows: [{ voyage_id, ngay, khoi_luong }]; khoi_luong = null thì xóa số của chuyến đó trong ngày đó
    async saveKeHoachNgay(rows) {
      const xoa = new Map();
      for (const r of rows.filter((x) => x.khoi_luong == null)) { if (!xoa.has(r.voyage_id)) xoa.set(r.voyage_id, []); xoa.get(r.voyage_id).push(r.ngay); }
      // ghi_chu = dấu mốc lịch tàu lúc lập kế hoạch ("ben:<từ>|<đến>", xem dauMocKH ở lib/keHoachNgay.js): lịch tàu đổi thì khối lượng các ngày dời theo
      const ghi = rows.filter((x) => x.khoi_luong != null).map((r) => ({ voyage_id: r.voyage_id, ngay: r.ngay, khoi_luong: r.khoi_luong, ...("ghi_chu" in r ? { ghi_chu: r.ghi_chu } : {}), updated_at: now() }));
      await song([...[...xoa].map(([vid, ngays]) => async () => ok(await sb.from("ke_hoach_san_luong_ngay").delete().eq("voyage_id", vid).in("ngay", ngays))),
        ...chunk(ghi, 300).map((g) => async () => ok(await sb.from("ke_hoach_san_luong_ngay").upsert(g, { onConflict: "voyage_id,ngay" })))]);
    },
    // Kế hoạch xuất / nhập tồn kho: { them: [dòng mới], sua: [{ id, ...cột đổi }], xoa: [id] }
    async saveKeHoachKho({ them = [], sua = [], xoa = [] }) {
      if (xoa.length) ok(await sb.from("kho_ke_hoach").delete().in("id", xoa));
      await song([...chunk(them, 300).map((c) => async () => ok(await sb.from("kho_ke_hoach").insert(c))),
        ...sua.map(({ id, ...r }) => async () => ok(await sb.from("kho_ke_hoach").update({ ...r, updated_at: now() }).eq("id", id)))]);
    },
    // Danh mục phụ (SQL 08): mỗi dòng { id, bang, data, thu_tu }. rows: [{ id?, ...giá trị cột }]
    async saveDmBang(bang, rows) {
      const cu = rows.filter((r) => r.id != null), moi = rows.filter((r) => r.id == null);
      await song([...cu.map(({ id, ...data }) => async () => ok(await sb.from("danh_muc_bang").update({ data, updated_at: now() }).eq("id", id))),
        moi.length && (async () => ok(await sb.from("danh_muc_bang").insert(moi.map(({ id, ...data }, i) => ({ bang, data, thu_tu: 100000 + i })))))]);
    },
    deleteDmBang: async (ids) => ok(await sb.from("danh_muc_bang").delete().in("id", ids)),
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

    // Màn hình Phân quyền (SQL 27): tài khoản + quyền xem + quyền chỉnh sửa. chuaSql = chưa chạy SQL 27 (chưa có bảng user_xem)
    async listPhanQuyen() {
      const [users, xm, nh] = await Promise.all([sb.rpc("ds_nguoi_dung").then(ok), sb.from("user_xem").select("user_id,muc"), sb.from("user_nhom").select("user_id,nhom")]);
      return { users, xem: xm.error ? [] : xm.data, sua: nh.error ? [] : nh.data, chuaSql: !!xm.error };
    },
    // Ghi lại cả hai danh sách của một tài khoản; tài khoản chưa có vai trò chung thì cấp "xem" (để vào được web)
    async setQuyenTaiKhoan(user_id, { xem, sua, coVaiTro }) {
      ok(await sb.from("user_xem").delete().eq("user_id", user_id));
      ok(await sb.from("user_nhom").delete().eq("user_id", user_id));
      if (xem.length) ok(await sb.from("user_xem").insert(xem.map((muc) => ({ user_id, muc }))));
      if (sua.length) ok(await sb.from("user_nhom").insert(sua.map((nhom) => ({ user_id, nhom }))));
      if (!coVaiTro) ok(await sb.from("user_roles").upsert({ user_id, vai_tro: "xem" }));
    },
    async setQuanTri(user_id, bat) { ok(await sb.from("user_roles").upsert({ user_id, vai_tro: bat ? "quan_tri" : "xem" })); },
    // Thêm / đổi tên đăng nhập / xóa tài khoản: Edge Function "tao-tai-khoan" (supabase/functions/tao-tai-khoan/index.ts) giữ khóa bí mật phía Supabase
    async goiHamTaiKhoan(body) {
      const r = await sb.functions.invoke("tao-tai-khoan", { body });
      if (r.error) {
        let loi = "";
        try { loi = (await r.error.context.json())?.loi || ""; } catch { /* bỏ qua */ }
        // Không có phản hồi nào (hàm chưa tồn tại dưới đúng tên thì Supabase trả 404 không kèm CORS, trình duyệt chỉ thấy "không gửi được")
        if (!loi && r.error.name === "FunctionsFetchError") loi = "Không gọi được hàm tao-tai-khoan trên Supabase. Mở Supabase › Edge Functions: phải có đúng một hàm tên tao-tai-khoan (đúng từng chữ, trạng thái Active). Chưa có thì tạo và dán nội dung file supabase/functions/tao-tai-khoan/index.ts.";
        if (!loi && r.error.context?.status === 404) loi = "Chưa đưa hàm tao-tai-khoan lên Supabase (xem hướng dẫn ở đầu file supabase/functions/tao-tai-khoan/index.ts).";
        // Hàm bản cũ (chỉ biết tạo tài khoản) gặp yêu cầu đổi tên / xóa sẽ báo lỗi tên đăng nhập
        if (body.hanh_dong && /Tên đăng nhập chỉ gồm/.test(loi)) loi = "Hàm tao-tai-khoan trên Supabase còn là bản cũ: mở hàm, dán đè nội dung mới của file supabase/functions/tao-tai-khoan/index.ts rồi Deploy.";
        throw new Error(loi || r.error.message || "Không thực hiện được");
      }
      if (r.data?.loi) throw new Error(r.data.loi);
      return r.data;
    },
    taoTaiKhoan(body) { return this.goiHamTaiKhoan({ ...body, hanh_dong: undefined }); },
    // Sửa tên: họ tên hiển thị ghi thẳng bảng user_roles; tên đăng nhập (email) phải qua hàm
    async suaTaiKhoan(user_id, { ho_ten, ten, vaiTro }) {
      if (ten) await this.goiHamTaiKhoan({ hanh_dong: "doi_ten", user_id, ten });
      if (ho_ten !== undefined) ok(await sb.from("user_roles").upsert({ user_id, ho_ten: ho_ten || null, vai_tro: vaiTro || "xem" }));
    },
    xoaTaiKhoan(user_id) { return this.goiHamTaiKhoan({ hanh_dong: "xoa", user_id }); },
  };
}
