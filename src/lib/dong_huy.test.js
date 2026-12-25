import { describe, it, expect } from "vitest";
import { dongBoBang } from "./dongBoTau";
import { COT_TAU } from "./danTau";

// Dòng LOẠI DÒNG = HỦY (anh Sỹ 24/12/2026): chuyến tương ứng (ghép theo tên tàu + hướng) được đánh dấu hủy, không xóa
const TD = COT_TAU.map((c) => c.ten), n = COT_TAU.length, vt = (k) => COT_TAU.findIndex((c) => c.k === k);
const hang = (o) => { const r = Array(n).fill(""); for (const [k, v] of Object.entries(o)) r[vt(k)] = v; return r; };
const berths = [{ ma: "B05", ten: "Bến 5" }, { ma: "B08", ten: "Bến 8" }];
const dong = (o = {}) => hang({ ben: "B05", ten_tau: "SEA STAR", hang_nhap: "Than", khoi_luong: "50,000", eta: "20/12/2026", etb: "21/12/2026", etd: "24/12/2026", ...o });
const now = new Date(2026, 11, 18).getTime(), eta = (d) => new Date(2026, 11, d).toISOString();
const cu = (o = {}) => ({ id: 9, ma_chuyen: "SEA STAR / 2026 / 0001", ten_tau: "SEA STAR", ben_ma: "B05", huong: "nhap", khoi_luong: 50000, eta: eta(20), etb: eta(21), etd: eta(24), huy: false, ...o });
const apiGia = () => { const g = { them: [], sua: [], xoa: [] }; return { g, docMaChuyen: async () => [], insertVoyages: async (r) => { g.them.push(...r); return r; }, updateVoyage: async (id, p) => { g.sua.push([id, p]); }, upsertRows: async () => {}, deleteVoyage: async (id) => { g.xoa.push(id); }, docChuyenCoLienKet: async () => new Set() }; };

describe("dòng HỦY", () => {
  it("LOẠI DÒNG = HỦY: chuyến cùng tên tàu + hướng được đánh dấu hủy, không xóa; chuyến đó không bị coi là mồ côi", async () => {
    const api = apiGia();
    const kq = await dongBoBang({ api, bang: [TD, dong({ loai_dong: "HỦY" }), dong({ ten_tau: "OCEAN KING", ben: "B08" })], berths, voyages: [cu()], now, stops: [] });
    expect(kq.trangThai).toBe("ok"); expect(api.g.sua.find(([id]) => id === 9)[1]).toEqual({ huy: true }); expect(api.g.xoa).toEqual([]);
    expect(api.g.them.length).toBe(1);   // chỉ OCEAN KING được thêm
    expect(kq.chiTiet.ghi.find((x) => x.tau === "SEA STAR").viec).toBe("hủy"); expect(kq.chiTiet.moCoi).toEqual([]);
  });
  it("tên viết thường / HUY / cancel đều nhận; chuyến không tồn tại hoặc đã hủy rồi thì bỏ qua, không lỗi", async () => {
    const api = apiGia();
    await dongBoBang({ api, bang: [TD, dong({ loai_dong: "huy" }), dong({ ten_tau: "KHONG CO", loai_dong: "cancel" }), dong({ ten_tau: "OCEAN KING", ben: "B08" })], berths, voyages: [cu()], now, stops: [] });
    expect(api.g.sua.find(([id]) => id === 9)[1]).toEqual({ huy: true }); expect(api.g.them.length).toBe(1);
    const api2 = apiGia();
    const kq2 = await dongBoBang({ api: api2, bang: [TD, dong({ loai_dong: "HỦY" }), dong({ ten_tau: "OCEAN KING", ben: "B08" })], berths, voyages: [cu({ huy: true })], now, stops: [] });
    expect(kq2.trangThai).toBe("ok"); expect(api2.g.sua.length).toBe(0);
  });
});
