import { describe, it, expect } from "vitest";
import * as XLSX from "xlsx";
import { taiCongKhai, diaChiTai, tenFileTuTieuDe } from "../../scripts/dong-bo-365/lien-ket-cong-khai.mjs";
import { chayDongBo } from "../../scripts/dong-bo-365/chay.mjs";
import { docBangTuExcel } from "../../scripts/dong-bo-365/doc-excel.mjs";
import { COT_TAU } from "./danTau";

const td = COT_TAU.map((c) => c.ten), r = COT_TAU.map(() => ""); const at = (k, v) => { r[COT_TAU.findIndex((c) => c.k === k)] = v; };
at("ben", "B05"); at("ten_tau", "SEA STAR"); at("hang_nhap", "Than"); at("khoi_luong", "50000"); at("eta", "20/12/2026"); at("etb", "21/12/2026"); at("etd", "24/12/2026");
const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([td, r]), "Timeline");
const xlsx = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

const hd = (o = {}) => new Headers(o);
const resp = (status, headers, body) => ({ ok: status >= 200 && status < 300, status, headers: headers instanceof Headers ? headers : hd(headers), arrayBuffer: async () => (body || Buffer.alloc(0)).buffer.slice((body || Buffer.alloc(0)).byteOffset, (body || Buffer.alloc(0)).byteOffset + (body || Buffer.alloc(0)).length) });

describe("liên kết chia sẻ công khai", () => {
  it("thêm download=1 và chỉ nhận https", () => {
    expect(diaChiTai("https://a.sharepoint.com/:x:/g/personal/u/EAbc?e=xyz")).toContain("download=1");
    expect(diaChiTai("https://a.sharepoint.com/x?download=0")).toContain("download=0");
    expect(() => diaChiTai("http://a.com/x")).toThrow(/https/);
    expect(() => diaChiTai("khong phai link")).toThrow(/không đúng dạng/);
  });
  it("đọc tên file từ tiêu đề", () => {
    expect(tenFileTuTieuDe("attachment; filename*=UTF-8''Timeline%20t%C3%A0u.xlsx")).toBe("Timeline tàu.xlsx");
    expect(tenFileTuTieuDe('attachment; filename="a b.xlsx"')).toBe("a b.xlsx");
    expect(tenFileTuTieuDe("")).toBe("");
  });
  it("theo chuyển hướng, mang cookie, trả file + dấu vân tay nội dung", async () => {
    const goi = [];
    const f = async (url, opt) => {
      goi.push({ url, cookie: opt.headers.Cookie });
      if (url.startsWith("https://a.sharepoint.com/:x:")) { const h = hd({ location: "/personal/u/_layouts/15/download.aspx?id=1" }); h.append("set-cookie", "FedAuth=ABC; path=/; HttpOnly"); return resp(302, h); }
      return resp(200, { "content-disposition": "attachment; filename=\"tau.xlsx\"", "last-modified": "Fri, 18 Dec 2026 01:00:00 GMT" }, xlsx);
    };
    const k = await taiCongKhai("https://a.sharepoint.com/:x:/g/personal/u/EAbc?e=xyz", f);
    expect(goi[1].url).toBe("https://a.sharepoint.com/personal/u/_layouts/15/download.aspx?id=1");
    expect(goi[1].cookie).toBe("FedAuth=ABC");
    expect(k).toMatchObject({ ten: "tau.xlsx", suaLuc: "2026-12-18T01:00:00.000Z" });
    expect(k.eTag).toMatch(/^sha256:[0-9a-f]{32}$/);
    expect((await taiCongKhai("https://a.com/x", async () => resp(200, {}, xlsx))).eTag).toBe(k.eTag);
  });
  it("báo rõ khi liên kết chưa công khai (trang HTML), bị cấm, không thấy", async () => {
    await expect(taiCongKhai("https://a.com/x", async () => resp(200, { "content-type": "text/html" }, Buffer.from("<html>login</html>")))).rejects.toThrow(/trang web/);
    await expect(taiCongKhai("https://a.com/x", async () => resp(403, {}))).rejects.toThrow(/Bất kỳ ai/);
    await expect(taiCongKhai("https://a.com/x", async () => resp(404, {}))).rejects.toThrow(/404/);
    await expect(taiCongKhai("https://a.com/x", async () => resp(302, { location: "/y" }))).rejects.toThrow(/quá nhiều/);
    await expect(taiCongKhai("https://a.com/x", async () => resp(302, { location: "http://evil/y" }))).rejects.toThrow(/không an toàn/);
  });
});

describe("chạy đồng bộ bằng liên kết công khai", () => {
  const taoDeps = (o = {}) => {
    const ghiTT = [], ghi = { them: [] };
    const api = { docMaChuyen: async () => [], insertVoyages: async (x) => { ghi.them.push(...x); return x; }, updateVoyage: async () => {}, upsertRows: async () => {}, deleteVoyage: async () => { throw new Error("xóa"); } };
    return { ghiTT, ghi, deps: {
      env: { M365_LIEN_KET_CONG_KHAI: "https://a.com/x", DONG_BO_EMAIL: "dongbo", DONG_BO_MAT_KHAU: "m", ...(o.env || {}) },
      boQuaMuiGio: true, now: () => new Date(2026, 11, 18, 8).getTime(), log: () => {}, api,
      layToken: async () => { throw new Error("không được lấy token"); }, thongTinFile: async () => { throw new Error("không dùng Graph"); },
      taiCongKhai: async () => ({ buf: xlsx, ten: "tau.xlsx", eTag: o.etag || "sha256:aa", suaLuc: null, suaBoi: "" }),
      docBangTuExcel, dangNhap: async () => {}, docTrangThai: async () => o.cu || null, ghiTrangThai: async (x) => { ghiTT.push(x); },
      taiDuLieu: async () => ({ berths: [{ ma: "B05", ten: "Bến 5" }], voyages: [], hangHoa: [], coSql19: true, coSql28: true, coCotDan: true }),
    } };
  };
  it("không cần M365_TENANT_ID…, thêm tàu, lưu dấu vân tay làm etag", async () => {
    const { deps, ghi, ghiTT } = taoDeps();
    const kq = await chayDongBo(deps);
    expect(kq).toMatchObject({ trangThai: "ok", them: 1 });
    expect(ghi.them.length).toBe(1);
    expect(ghiTT.at(-1)).toMatchObject({ trang_thai: "ok", etag: "sha256:aa", file_ten: "tau.xlsx" });
  });
  it("file không đổi (cùng dấu vân tay) thì không ghi dữ liệu", async () => {
    const { deps, ghi } = taoDeps({ cu: { etag: "sha256:aa", trang_thai: "ok" } });
    expect((await chayDongBo(deps)).trangThai).toBe("khong_doi"); expect(ghi.them.length).toBe(0);
  });
  it("tải lỗi thì ghi trạng thái lỗi (nút 365 đỏ) và báo ra ngoài", async () => {
    const { deps, ghiTT } = taoDeps(); deps.taiCongKhai = async () => { throw new Error("Liên kết không cho tải (403)"); };
    await expect(chayDongBo(deps)).rejects.toThrow(/403/);
    expect(ghiTT.at(-1)).toMatchObject({ trang_thai: "loi", thong_bao: expect.stringContaining("403") }); // nút 365 ở web báo đỏ
  });
});
