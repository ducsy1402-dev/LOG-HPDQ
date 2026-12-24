import { describe, it, expect } from "vitest";
import { lapKeHoach, dongBoBang } from "./dongBoTau";
import { COT_TAU } from "./danTau";

// MÃ CHUYẾN của Excel + dòng HỦY (anh Sỹ 24/12/2026)
const TD = COT_TAU.map((c) => c.ten), n = COT_TAU.length, vt = (k) => COT_TAU.findIndex((c) => c.k === k);
const hang = (o) => { const r = Array(n).fill(""); for (const [k, v] of Object.entries(o)) r[vt(k)] = v; return r; };
const berths = [{ ma: "B05", ten: "Bến 5" }, { ma: "B08", ten: "Bến 8" }];
const dong = (o = {}) => hang({ ben: "B05", ten_tau: "SEA STAR", hang_nhap: "Than", khoi_luong: "50,000", eta: "20/12/2026", etb: "21/12/2026", etd: "24/12/2026", ...o });
const now = new Date(2026, 11, 18).getTime(), eta = (d) => new Date(2026, 11, d).toISOString();
const cu = (o = {}) => ({ id: 9, ma_chuyen: "SEA STAR / 2026 / 0001", ten_tau: "SEA STAR", ben_ma: "B05", huong: "nhap", khoi_luong: 50000, eta: eta(20), etb: eta(21), etd: eta(24), ma_excel: null, huy: false, ...o });
const kh = (dongs, voyages) => lapKeHoach({ bang: [TD, ...dongs], berths, voyages, now });
const apiGia = () => { const g = { them: [], sua: [] }; return { g, docMaChuyen: async () => [], insertVoyages: async (r) => { g.them.push(...r); return r; }, updateVoyage: async (id, p) => { g.sua.push([id, p]); }, upsertRows: async () => {}, deleteVoyage: async () => { throw new Error("không được xóa"); } }; };

describe("ghép chuyến theo MÃ CHUYẾN", () => {
  it("tiêu đề MÃ CHUYẾN được nhận; dòng có mã mà chuyến cũ chưa có mã: ghép theo tên và gắn mã", () => {
    const r = kh([dong({ ma_excel: "26-0001" })], [cu()]);
    expect(r.them).toBe(0); expect(r.dsHopLe[0].goc.id).toBe(9); expect(r.dsHopLe[0].patch.ma_excel).toBe("26-0001");
  });
  it("ĐỔI TÊN tàu mà giữ mã: vẫn là chuyến cũ (đổi tên), không thêm chuyến mới, không thành chuyến mồ côi", () => {
    const r = kh([dong({ ma_excel: "26-0001", ten_tau: "GREAT STAR", khoi_luong: "52,000", ben: "B08" })], [cu({ ma_excel: "26-0001" })]);
    expect(r.them).toBe(0); expect(r.dsHopLe[0].goc.id).toBe(9); expect(r.dsHopLe[0].doiTen).toBe(true);
    expect(r.moCoi).toEqual([]); expect(r.moCoiId).toEqual([]);
  });
  it("mã không phân biệt hoa thường và khoảng trắng", () => {
    const r = kh([dong({ ma_excel: " 26-a 0001 ", ten_tau: "KHAC HAN" })], [cu({ ma_excel: "26-A0001" })]);
    expect(r.dsHopLe[0].goc.id).toBe(9);
  });
  it("cùng tên tàu nhưng MÃ KHÁC: là lần cập khác, chuyến mới, không ghi đè chuyến cũ", () => {
    const r = kh([dong({ ma_excel: "26-0002" })], [cu({ ma_excel: "26-0001" })]);
    expect(r.them).toBe(1); expect(r.sua).toBe(0);
  });
  it("hai dòng cùng mã: dòng sau báo lỗi", () => {
    const r = kh([dong({ ma_excel: "26-0001" }), dong({ ma_excel: "26-0001", ten_tau: "OCEAN KING", ben: "B08" })], []);
    expect(r.dsHopLe.length).toBe(1); expect(r.dsLoi[0].loi[0]).toContain("trùng với dòng của tàu SEA STAR");
  });
  it("mã thuộc chuyến đã HỦY: báo lỗi dòng, không khôi phục ngầm", () => {
    const r = kh([dong({ ma_excel: "26-0001" })], [cu({ ma_excel: "26-0001", huy: true })]);
    expect(r.dsHopLe.length).toBe(0); expect(r.dsLoi[0].loi[0]).toContain("đã HỦY");
  });
  it("CSDL chưa có cột ma_excel (chưa chạy SQL 47): bỏ qua cột mã, ghép theo tên như cũ", () => {
    const v = cu(); delete v.ma_excel;
    const r = kh([dong({ ma_excel: "26-0001", ten_tau: "SEA STAR" })], [v]);
    expect(r.dsHopLe[0].goc.id).toBe(9); expect(r.dsHopLe[0].v.ma_excel).toBeUndefined();
  });
});

describe("dòng HỦY", () => {
  it("LOẠI DÒNG = HỦY: chuyến tương ứng (theo mã) được đánh dấu hủy, không xóa; các cột khác không cần đúng", async () => {
    const api = apiGia();
    const kq = await dongBoBang({ api, bang: [TD, hang({ ten_tau: "TEN BAT KY", ma_excel: "26-0001", loai_dong: "HỦY" })], berths, voyages: [cu({ ma_excel: "26-0001" })], now });
    expect(kq.trangThai).toBe("ok"); expect(api.g.sua).toEqual([[9, { huy: true }]]); expect(api.g.them).toEqual([]);
    expect(kq.chiTiet.ghi[0].viec).toBe("hủy"); expect(kq.chiTiet.moCoi).toEqual([]);
  });
  it("dòng HỦY không có mã: ghép theo tên tàu + hướng; chuyến không tồn tại / đã hủy rồi thì bỏ qua không lỗi", async () => {
    const api = apiGia();
    await dongBoBang({ api, bang: [TD, dong({ loai_dong: "huy" }), dong({ ten_tau: "KHONG CO", loai_dong: "HỦY" }), dong({ ten_tau: "OCEAN KING", ben: "B08" })], berths, voyages: [cu()], now });
    expect(api.g.sua.find(([id]) => id === 9)[1]).toEqual({ huy: true }); expect(api.g.them.length).toBe(1);   // chỉ OCEAN KING được thêm
    const api2 = apiGia();
    const kq2 = await dongBoBang({ api: api2, bang: [TD, dong({ ma_excel: "26-0001", loai_dong: "HỦY" }), dong({ ten_tau: "OCEAN KING", ben: "B08" })], berths, voyages: [cu({ ma_excel: "26-0001", huy: true })], now });
    expect(kq2.trangThai).toBe("ok"); expect(api2.g.sua.length).toBe(0);
  });
  it("không bao giờ xóa chuyến", async () => {
    const api = apiGia();
    await expect(dongBoBang({ api, bang: [TD, dong({ loai_dong: "HỦY" })], berths, voyages: [cu()], now })).resolves.toBeTruthy();
  });
});
