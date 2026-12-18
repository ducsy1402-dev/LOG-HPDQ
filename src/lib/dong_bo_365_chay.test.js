import { describe, it, expect } from "vitest";
import * as XLSX from "xlsx";
import { chayDongBo } from "../../scripts/dong-bo-365/chay.mjs";
import { COT_TAU } from "./danTau";

const td = COT_TAU.map((c) => c.ten), r = COT_TAU.map(() => ""); const at = (k, v) => { r[COT_TAU.findIndex((c) => c.k === k)] = v; };
at("ben", "B05"); at("ten_tau", "SEA STAR"); at("hang_nhap", "Than"); at("khoi_luong", "50000"); at("eta", "20/12/2026"); at("etb", "21/12/2026"); at("etd", "24/12/2026");
const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([td, r]), "Timeline");
const file = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

const taoDeps = (o = {}) => {
  const ghiTT = [], ghi = { them: [], sua: [] };
  const api = { docMaChuyen: async () => [], insertVoyages: async (x) => { ghi.them.push(...x); return x; }, updateVoyage: async (id, p) => { ghi.sua.push([id, p]); }, upsertRows: async () => {}, deleteVoyage: async () => { throw new Error("xóa"); } };
  return { ghiTT, ghi, deps: {
    env: { M365_TENANT_ID: "t", M365_CLIENT_ID: "c", M365_CLIENT_SECRET: "s", M365_LIEN_KET: "https://x", DONG_BO_EMAIL: "dongbo", DONG_BO_MAT_KHAU: "m", ...(o.env || {}) },
    boQuaMuiGio: true, now: () => new Date(2026, 11, 18, 8).getTime(), log: () => {}, api,
    layToken: async () => "TOK", thongTinFile: async () => ({ id: "I", driveId: "D", ten: "tau.xlsx", eTag: o.etag || "E1", suaLuc: "2026-12-18T01:00:00Z", suaBoi: "Điều độ" }),
    taiFile: async () => file, docBangTuExcel: (b, opt) => docBangSync(b, opt),
    dangNhap: async () => {}, docTrangThai: async () => o.cu || null, ghiTrangThai: async (x) => { ghiTT.push(x); },
    taiDuLieu: async () => ({ berths: [{ ma: "B05", ten: "Bến 5" }], voyages: [], hangHoa: [], coSql19: true, coSql28: true, coCotDan: true }),
  } };
};
import { docBangTuExcel as docBangSync } from "../../scripts/dong-bo-365/doc-excel.mjs";

describe("chạy đồng bộ 365 (bên ngoài giả lập)", () => {
  it("file mới: thêm tàu, ghi trạng thái ok kèm eTag", async () => {
    const { deps, ghi, ghiTT } = taoDeps();
    const kq = await chayDongBo(deps);
    expect(kq).toMatchObject({ trangThai: "ok", them: 1, sua: 0 });
    expect(ghi.them.length).toBe(1);
    expect(ghiTT.at(-1)).toMatchObject({ nguon: "tau_cap_ben", trang_thai: "ok", etag: "E1", them: 1, file_ten: "tau.xlsx" });
  });
  it("file chưa đổi (cùng eTag, lần trước ok): không tải, không ghi dữ liệu", async () => {
    const { deps, ghi, ghiTT } = taoDeps({ cu: { etag: "E1", trang_thai: "ok" } });
    deps.taiFile = async () => { throw new Error("không được tải"); };
    expect((await chayDongBo(deps)).trangThai).toBe("khong_doi");
    expect(ghi.them.length).toBe(0); expect(ghiTT.at(-1)).toHaveProperty("kiem_tra_luc");
  });
  it("lần trước lỗi thì thử lại dù cùng eTag; CHAY_LAI cũng bỏ qua kiểm tra", async () => {
    expect((await chayDongBo(taoDeps({ cu: { etag: "E1", trang_thai: "loi" } }).deps)).trangThai).toBe("ok");
    expect((await chayDongBo(taoDeps({ cu: { etag: "E1", trang_thai: "ok" }, env: { CHAY_LAI: "1" } }).deps)).trangThai).toBe("ok");
  });
  it("chế độ xem thử: tính nhưng không ghi gì", async () => {
    const { deps, ghi, ghiTT } = taoDeps({ env: { CHI_XEM_THU: "1" } });
    const kq = await chayDongBo(deps);
    expect(kq).toMatchObject({ trangThai: "xem_thu", them: 1 });
    expect(ghi.them.length).toBe(0); expect(ghiTT.length).toBe(0);
  });
  it("thiếu cấu hình thì báo rõ; sai múi giờ thì dừng", async () => {
    await expect(chayDongBo(taoDeps({ env: { M365_CLIENT_SECRET: "" } }).deps)).rejects.toThrow(/M365_CLIENT_SECRET/);
    const { deps } = taoDeps(); deps.boQuaMuiGio = false;
    const tz = new Date(2026, 0, 1, 12).getTimezoneOffset();
    if (tz !== -420) await expect(chayDongBo(deps)).rejects.toThrow(/múi giờ/);
  });
});
