// Sản lượng, mục tiêu, kế hoạch (cảng, vận tải, đường bộ, khai thác theo tàu, kế hoạch ngày). Một phần của adapter Supabase (Giai đoạn 1 kiến trúc Backend độc lập nhà cung cấp, 20/12/2026): NƠI DUY NHẤT được gọi Supabase.
// Hợp đồng (tên hàm) khai báo ở src/ports/hopDong.js; bản chụp chuỗi gọi ở __golden__ bảo đảm hành vi không đổi.
import { NHOM } from "../../lib/sanLuongTT";
import { congThang } from "../../lib/format";
import { ok, song, chunk, fetchAll } from "./tienIch";

export function taoSanLuong({ sb, now }) {
  return {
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
  };
}
