import { describe, it, expect } from "vitest";
import { dongBoBang, lapKeHoach, coDuLieuThuc, GIOI_HAN_XOA } from "./dongBoTau";
import { COT_TAU } from "./danTau";

// Tự XÓA chuyến không còn trong file mà chưa có dữ liệu thực tế (anh Sỹ 25/12/2026)
const TD = COT_TAU.map((c) => c.ten), n = COT_TAU.length, vt = (k) => COT_TAU.findIndex((c) => c.k === k);
const hang = (o) => { const r = Array(n).fill(""); for (const [k, v] of Object.entries(o)) r[vt(k)] = v; return r; };
const berths = [{ ma: "B05", ten: "Bến 5" }, { ma: "B08", ten: "Bến 8" }];
const now = new Date(2026, 11, 18, 12).getTime(), d = (day, h = 0) => new Date(2026, 11, day, h).toISOString();
const dong = (o = {}) => hang({ ben: "B05", ten_tau: "SEA STAR", hang_nhap: "Than", khoi_luong: "50,000", eta: "20/12/2026", etb: "21/12/2026", etd: "24/12/2026", ...o });
const cu = (id, o = {}) => ({ id, ma_chuyen: `T${id} / 2026 / 0001`, ten_tau: `TAU ${id}`, ben_ma: "B08", huong: "nhap", khoi_luong: 1000 + id, eta: d(22), etb: d(23), etd: d(26), huy: false, created_at: d(1), ...o });
const apiGia = (lienKet = []) => { const g = { them: [], sua: [], xoa: [] }; return { g, docMaChuyen: async () => [], insertVoyages: async (r) => { g.them.push(...r); return r; }, updateVoyage: async (id, p) => { g.sua.push([id, p]); }, upsertRows: async () => {}, deleteVoyage: async (id) => { g.xoa.push(id); }, docChuyenCoLienKet: async (ids) => new Set(ids.filter((i) => lienKet.includes(i))) }; };
const chay = (voyages, api, o = {}) => dongBoBang({ api, bang: [TD, dong()], berths, voyages, now, stops: [], ...o });

describe("tự xóa chuyến không còn trong file, chưa có dữ liệu thực", () => {
  it("chuyến mồ côi chưa có dữ liệu thực: XÓA ngay (không chờ, không hủy)", async () => {
    const api = apiGia(), kq = await chay([cu(1), cu(2)], api);
    expect(api.g.xoa.sort()).toEqual([1, 2]); expect(kq.xoa).toBe(2); expect(kq.chiTiet.daXoa.map((x) => x.id).sort()).toEqual([1, 2]);
    expect(kq.chiTiet.moCoiId).toEqual([]); expect(api.g.sua.some(([, p]) => p.huy)).toBe(false);   // không phải hủy
  });
  it("chuyến đã có mốc thực tế (NOR, ATB, làm hàng, ATD) hoặc có tấn làm hàng thì KHÔNG xóa, chỉ gắn cờ", async () => {
    const vs = [cu(1, { nor: d(18, 1) }), cu(2, { atb: d(18, 2) }), cu(3, { bd_lam_hang: d(18, 3) }), cu(4, { kt_lam_hang: d(18, 4) }), cu(5, { da_lam: 200 }), cu(6)];
    const api = apiGia(), kq = await chay(vs, api);
    expect(api.g.xoa).toEqual([6]); expect(kq.chiTiet.moCoiId.sort()).toEqual([1, 2, 3, 4, 5]);
  });
  it("chuyến còn sự kiện / khoảng dừng / trả hàng / sổ kho đi kèm (kiểm tra ở CSDL) thì KHÔNG xóa", async () => {
    const api = apiGia([1, 3]), kq = await chay([cu(1), cu(2), cu(3)], api);
    expect(api.g.xoa).toEqual([2]); expect(kq.chiTiet.moCoiId.sort()).toEqual([1, 3]);
    const vs = [cu(7)], kh = lapKeHoach({ bang: [TD, dong()], berths, voyages: vs, now, stops: [{ voyage_id: 7 }] });
    expect(kh.ungVienXoa).toEqual([]);   // có khoảng dừng trong dữ liệu đã tải
    expect(coDuLieuThuc(cu(8), [{ voyage_id: 8 }])).toBe(true); expect(coDuLieuThuc(cu(8), [])).toBe(false);
  });
  it("chuyến đã rời, đã hủy, và chuyến VỪA TẠO (dưới 30 phút) không bị xóa", async () => {
    const vs = [cu(1, { atd: d(10) }), cu(2, { huy: true }), cu(3, { eta: d(1), etb: d(1), etd: d(2) }), cu(4, { created_at: new Date(now - 10 * 60000).toISOString() }), cu(5)];
    const api = apiGia(); await chay(vs, api);
    expect(api.g.xoa).toEqual([5]);
  });
  it("chuyến khớp dòng của file (kể cả đổi tên) không bị xóa", async () => {
    const api = apiGia(); await chay([cu(1, { ten_tau: "SEA STAR", ben_ma: "B05", khoi_luong: 50000, eta: d(20), etb: d(21), etd: d(24) })], api);
    expect(api.g.xoa).toEqual([]);
  });
  it("quá giới hạn xóa một lần: KHÔNG xóa chuyến nào, vẫn ghi phần thêm / cập nhật, báo cảnh báo", async () => {
    const vs = Array.from({ length: GIOI_HAN_XOA + 1 }, (_, i) => cu(i + 1)), api = apiGia(), kq = await chay(vs, api);
    expect(api.g.xoa).toEqual([]); expect(kq.them).toBe(1); expect(kq.chiTiet.canhBaoXoa[0]).toContain("quá giới hạn"); expect(kq.chiTiet.moCoiId).toHaveLength(GIOI_HAN_XOA + 1);
    const api2 = apiGia(), kq2 = await chay(vs, api2, { gioiHanXoa: 100 });
    expect(api2.g.xoa).toHaveLength(GIOI_HAN_XOA + 1); expect(kq2.xoa).toBe(GIOI_HAN_XOA + 1);
  });
  it("không kiểm tra được dữ liệu đi kèm (thiếu hàm / lỗi CSDL): KHÔNG xóa gì", async () => {
    const a1 = apiGia(); delete a1.docChuyenCoLienKet; const k1 = await chay([cu(1)], a1);
    expect(a1.g.xoa).toEqual([]); expect(k1.chiTiet.canhBaoXoa[0]).toContain("chưa kiểm tra được");
    const a2 = apiGia(); a2.docChuyenCoLienKet = async () => { throw new Error("mất mạng"); }; const k2 = await chay([cu(1)], a2);
    expect(a2.g.xoa).toEqual([]); expect(k2.chiTiet.canhBaoXoa[0]).toContain("mất mạng");
  });
  it("file lỗi / không dùng được (không thấy tiêu đề, mọi dòng lỗi): không ghi và không xóa gì", async () => {
    const api = apiGia(), kq = await dongBoBang({ api, bang: [["x", "y"], ["1", "2"]], berths, voyages: [cu(1)], now, stops: [] });
    expect(kq.trangThai).toBe("loi"); expect(api.g.xoa).toEqual([]);
  });
});
