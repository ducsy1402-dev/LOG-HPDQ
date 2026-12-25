import { describe, it, expect } from "vitest";
import { COT_TAU, nhanDienBang, docSoTan, tachDanhSach, docNgayTau, docDongTau, cotThieu } from "./danTau";
import { tachBang } from "./paste";
import { tanK } from "./format";

const berths = [{ ma: "TL", ten_khac: [] }, { ma: "B01", ten_khac: ["1"] }];
const berthOf = (x) => berths.find((b) => [b.ma, ...b.ten_khac].some((t) => t.toLowerCase() === String(x).toLowerCase())) || null;
const ctx = { berthOf, now: new Date(2026, 10, 14).getTime(), nhomCua: (t) => (/hrc/i.test(t) ? "HRC" : null) };
const TD = COT_TAU.map((c) => c.ten).join("\t");
const dong = (o) => { const { cot } = nhanDienBang(tachBang(`${TD}\n`)); const m = Object.fromEntries(COT_TAU.map((c) => [c.k, ""])); Object.assign(m, o); return docDongTau(COT_TAU.map((c) => m[c.k]), cot.length ? cot : COT_TAU.map((c) => c.k), ctx); };
const HOP_LE = { ben: "TL", ten_tau: "PHƯƠNG BÁCH 12", draft: "4.78", loa: "79.96", dwt: "3,558", hang_xuat: "Phôi vuông, thép cuộn", khoi_luong: "3,500", cam_ket: "CQD", eta: "12/11/2026 16:00", etb: "14/11/2026", etd: "15/11/2026" };

describe("Dán nhanh bảng tàu (form mẫu)", () => {
  it("nhận tiêu đề theo bảng mẫu, kể cả Kho-Bãi / PT. Kho Bãi / DEM/day", () => {
    const { coTieuDe, cot } = nhanDienBang([COT_TAU.map((c) => c.ten)]);
    expect(coTieuDe).toBe(true);
    expect(cot).toEqual(COT_TAU.map((c) => c.k));
  });
  it("đọc số kiểu Excel: 3,500 = 3.500; 4.78 là thập phân", () => {
    expect(docSoTan("3,500")).toBe(3500);
    expect(docSoTan("1,234,567")).toBe(1234567);
    expect(docSoTan("4.500")).toBe(4500);
    expect(docSoTan("TBA")).toBeNull();
    expect(docSoTan("")).toBeNull();
  });
  it("tách danh sách theo dấu phẩy / cộng / chấm phẩy; số sau dấu gạch ngang là khối lượng", () => {
    expect(tachDanhSach("Cán 1-1221, Cán 2-1000; Cán 3 - 1000 + HRC")).toEqual([
      { ten: "Cán 1", tenDayDu: "Cán 1-1221", so: 1221, chu: "" }, { ten: "Cán 2", tenDayDu: "Cán 2-1000", so: 1000, chu: "" }, { ten: "Cán 3", tenDayDu: "Cán 3 - 1000", so: 1000, chu: "" }, { ten: "HRC", tenDayDu: "HRC", so: null, chu: "" }]);
    expect(tachDanhSach("Bãi A-hết")[0]).toMatchObject({ ten: "Bãi A", so: null, chu: "hết" });
    expect(tachDanhSach("Bãi B-2k")[0].so).toBe(2000); // 1k = 1000 t
    expect(tachDanhSach("Đá 45-100mm")[0]).toMatchObject({ so: null, chu: "100mm" }); // "100mm" không phải khối lượng
  });
  it("ETA 18-19/11/2026 lấy ngày sau dấu gạch ngang; ngày sai thì báo lỗi", () => {
    const d = docNgayTau("18-19/11/2026", { khoangNgay: true });
    expect(new Date(d.iso).getDate()).toBe(19);
    expect(docNgayTau("18-19/11/2026").loi).toBe(true); // chỉ ETA mới có kiểu khoảng ngày
    expect(docNgayTau("sắp tới").loi).toBe(true);
    expect(docNgayTau("").trong).toBe(true);
  });
  it("dòng hợp lệ: hàng xuất nhiều tên, khối lượng, cam kết CQD", () => {
    const { v, loi } = dong(HOP_LE);
    expect(loi).toEqual([]);
    expect(v).toMatchObject({ ten_tau: "PHƯƠNG BÁCH 12", ben_ma: "TL", huong: "xuat", khoi_luong: 3500, dwt: 3558, draft: 4.78, loa: 79.96, kieu_tp: "cqd", ten_hang: "Phôi vuông; thép cuộn" });
    expect(v.hang_ds).toHaveLength(2);
  });
  it("Kho-Bãi và PT: số sau gạch ngang là khối lượng", () => {
    const { v } = dong({ ...HOP_LE, kho_bai: "Cán 1-1221, Cán 2-1000", pt_van_chuyen: "Toa Tàu", pt_kho_bai: "Cầu trục, cầu bãi" });
    expect(v.bai_kl).toEqual([{ bai: "Cán 1", khu: null, khoi_luong: 1221 }, { bai: "Cán 2", khu: null, khoi_luong: 1000 }]);
    expect(v.pt_van_chuyen).toEqual([{ ten: "Toa Tàu", gia_tri: null }]);
    expect(v.pt_kho_bai).toHaveLength(2);
  });
  it("dòng không có tên tàu bị bỏ qua", () => { expect(dong({ ...HOP_LE, ten_tau: "" })).toBeNull(); });
  it("báo lỗi: vừa nhập vừa xuất, khối lượng chữ, thiếu bến, ETA sai", () => {
    expect(dong({ ...HOP_LE, hang_nhap: "Phế" }).loi.some((l) => l.startsWith("Vừa có Hàng nhập vừa có Hàng xuất"))).toBe(true);
    expect(dong({ ...HOP_LE, khoi_luong: "nhiều" }).loi.join()).toContain("không phải số");
    expect(dong({ ...HOP_LE, ben: "" }).loi).toContain("Thiếu BẾN");
    expect(dong({ ...HOP_LE, ben: "XX" }).loi.join()).toContain("Không rõ bến");
    expect(dong({ ...HOP_LE, eta: "abc" }).loi.join()).toContain("ETA");
    expect(dong({ ...HOP_LE, hang_xuat: "" }).loi).toContain("Thiếu Hàng nhập hoặc Hàng xuất");
    expect(dong({ ...HOP_LE, etb: "" }).loi).toContain("Thiếu ETB");
  });
  it("ô chữ để trống ghi vào danh sách trống; DRAFT/LOA/DWT là chữ TBA thì bỏ trống", () => {
    const { v, trong } = dong({ ...HOP_LE, draft: "TBA", loa: "TBA", dwt: "TBA", ben: "1" });
    expect(v.draft).toBeUndefined(); expect(v.ben_ma).toBe("B01");
    expect(trong).toEqual(expect.arrayContaining(["gear", "dem_day", "laytime", "lsd", "ghi_chu", "kho_bai", "pt_van_chuyen", "pt_kho_bai"]));
  });
  it("báo cột bắt buộc thiếu trong cả bảng", () => {
    expect(cotThieu(["ben", "ten_tau", "khoi_luong", "eta", "etb", "etd"])).toEqual(["HÀNG NHẬP hoặc HÀNG XUẤT"]);
    expect(cotThieu(COT_TAU.map((c) => c.k))).toEqual([]);
  });
});

describe("Số ngày làm hàng, hàng trống, khối lượng gọn", () => {
  it("ETD trống thì ETD = ETB + số ngày; '3-4' lấy số 4; có ETD thì giữ ETD", () => {
    const a = dong({ ...HOP_LE, etd: "", so_ngay: "3-4" });
    expect(a.loi).toEqual([]);
    expect(new Date(a.v.etd).getTime() - new Date(a.v.etb).getTime()).toBe(4 * 864e5);
    expect(a.ghiChu[0]).toMatch(/ETB \+ 4 ngày/);
    expect(dong({ ...HOP_LE, etd: "", so_ngay: "2" }).v.etd).toBeDefined();
    const b = dong({ ...HOP_LE, so_ngay: "5" }); // có ETD: giữ nguyên
    expect(new Date(b.v.etd).getDate()).toBe(15);
  });
  it("số ngày không phải số thì báo lỗi; không có ETD lẫn số ngày thì báo thiếu", () => {
    expect(dong({ ...HOP_LE, so_ngay: "vài" }).loi.join()).toContain("SỐ NGÀY LÀM HÀNG");
    expect(dong({ ...HOP_LE, etd: "" }).loi).toContain("Thiếu ETD (hoặc SỐ NGÀY LÀM HÀNG)");
    expect(cotThieu(["ben", "ten_tau", "hang_nhap", "khoi_luong", "eta", "etb"])).toEqual(["ETD (hoặc SỐ NGÀY LÀM HÀNG)"]);
    expect(cotThieu(["ben", "ten_tau", "hang_nhap", "khoi_luong", "eta", "etb", "so_ngay"])).toEqual([]);
  });
  it("cả hai cột hàng trống (kể cả chỉ có dấu gạch) thì báo lỗi", () => {
    expect(dong({ ...HOP_LE, hang_xuat: "" }).loi).toContain("Thiếu Hàng nhập hoặc Hàng xuất");
    expect(dong({ ...HOP_LE, hang_xuat: "-", hang_nhap: " - " }).loi).toContain("Thiếu Hàng nhập hoặc Hàng xuất");
    expect(dong({ ...HOP_LE, hang_xuat: "-", hang_nhap: "Phế" }).loi).toEqual([]);
  });
  it("tanK: nghìn tấn viết k, dưới nghìn viết nguyên", () => {
    expect(tanK(3200)).toBe("3,2k t"); expect(tanK(1221)).toBe("1,221k t"); expect(tanK(850)).toBe("850 t"); expect(tanK(0)).toBe("0 t"); expect(tanK(null)).toBe("");
  });
});

describe("Tên hàng có dấu gạch ngang", () => {
  it("chữ sau dấu gạch là phần của tên hàng, không báo lỗi khối lượng (Xỉ hạt lò cao nghiền mịn - S95)", () => {
    const { v, loi } = dong({ ...HOP_LE, hang_xuat: "Xỉ hạt lò cao nghiền mịn - S95", khoi_luong: "5950" });
    expect(loi).toEqual([]);
    expect(v.ten_hang).toBe("Xỉ hạt lò cao nghiền mịn - S95");
    expect(v.hang_ds).toEqual([{ ten_hang: "Xỉ hạt lò cao nghiền mịn - S95", loai_hang: "Xỉ hạt lò cao nghiền mịn - S95", khoi_luong: null }]);
    expect(v.khoi_luong).toBe(5950);
  });
  it("vẫn tách khối lượng khi sau dấu gạch là số: Phế - 1.200, Than-800", () => {
    const { v } = dong({ ...HOP_LE, hang_xuat: "", hang_nhap: "Phế - 1.200, Than-800, Xỉ S95-1k" });
    expect(v.hang_ds.map((h) => [h.ten_hang, h.khoi_luong])).toEqual([["Phế", 1200], ["Than", 800], ["Xỉ S95", 1000]]);
  });
});

import { timChuyenTBA } from "./danTau";
describe("timChuyenTBA: dán lại tàu TBA thì cập nhật, không thêm trùng", () => {
  const cu = [
    { id: 1, ten_tau: "TBA", ben_ma: "B06", huong: "nhap", khoi_luong: 30000, eta: "2026-11-30T00:00", etb: "2026-11-30T00:00", ten_hang: "Quặng cám quý xa" },
    { id: 2, ten_tau: "TBA", ben_ma: "B06", huong: "nhap", khoi_luong: 30000, eta: "2026-12-05T00:00", etb: "2026-12-05T00:00", ten_hang: "Quặng cám quý xa" },
    { id: 3, ten_tau: "TBA", ben_ma: "B07", huong: "nhap", khoi_luong: 30000, eta: "2026-11-30T00:00" },
    { id: 4, ten_tau: "TBA", ben_ma: "B06", huong: "nhap", khoi_luong: 30000, atd: "2026-11-01T00:00" },
    { id: 5, ten_tau: "NEW ADMIRE", ben_ma: "B06", huong: "nhap", khoi_luong: 30000 },
  ];
  const dong = { ben_ma: "B06", huong: "nhap", khoi_luong: 30000, eta: "2026-12-05T08:00", etb: "2026-12-05T00:00", ten_hang: "Quặng cám quý xa" };
  it("khớp theo bến + hướng + khối lượng, ưu tiên cùng ngày ETA", () => { expect(timChuyenTBA(dong, cu).id).toBe(2); });
  it("bỏ qua tàu đã rời, tàu có tên, bến khác", () => { expect(timChuyenTBA({ ...dong, eta: "2026-11-30T08:00" }, cu).id).toBe(1); });
  it("mỗi chuyến cũ chỉ khớp một dòng trong một lần dán", () => {
    const dung = new Set([2]);
    expect(timChuyenTBA(dong, cu, dung).id).toBe(1);
    dung.add(1);
    expect(timChuyenTBA(dong, cu, dung)).toBeNull();
  });
  it("khác khối lượng hoặc hướng thì thêm mới", () => {
    expect(timChuyenTBA({ ...dong, khoi_luong: 35000 }, cu)).toBeNull();
    expect(timChuyenTBA({ ...dong, huong: "xuat" }, cu)).toBeNull();
  });
});

import { chuyenDaRoi } from "./linetime";
import { chuyenCanGhiATD } from "../pages/cang/TuGhiATD";
describe("ATD tự lấy theo ETD", () => {
  const now = new Date(2026, 10, 17, 10, 0).getTime();
  it("chưa ATD mà đã qua ETD thì coi là đã rời", () => {
    expect(chuyenDaRoi({ etd: "2026-11-16T12:00" }, now)).toBe(true);
    expect(chuyenDaRoi({ etd: "2026-11-18T12:00" }, now)).toBe(false);
    expect(chuyenDaRoi({ atd: "2026-11-20T12:00", etd: "2026-11-25T12:00" }, now)).toBe(true);
    expect(chuyenDaRoi({}, now)).toBe(false);
  });
  it("chuyến cần ghi ATD = ETD: bỏ chuyến hủy, đã có ATD, chưa tới ETD, ETD sớm hơn ATB", () => {
    const ds = [{ id: 1, etd: "2026-11-16T12:00" }, { id: 2, etd: "2026-11-16T12:00", huy: true }, { id: 3, etd: "2026-11-16T12:00", atd: "2026-11-16T13:00" }, { id: 4, etd: "2026-11-30T00:00" }, { id: 5, etd: "2026-11-16T12:00", atb: "2026-11-17T01:00" }, { id: 6 }];
    expect(chuyenCanGhiATD(ds, now).map((v) => v.id)).toEqual([1]);
  });
  it("dán lại tàu đã qua ETD: không khớp chuyến cũ (thành chuyến mới); TBA cũng vậy", () => {
    const cu = [{ id: 1, ten_tau: "TBA", ben_ma: "B06", huong: "nhap", khoi_luong: 30000, eta: "2026-11-10T00:00", etd: "2026-11-12T00:00" }];
    expect(timChuyenTBA({ ben_ma: "B06", huong: "nhap", khoi_luong: 30000 }, cu, new Set(), now)).toBeNull();
    expect(timChuyenTBA({ ben_ma: "B06", huong: "nhap", khoi_luong: 30000 }, cu, new Set(), new Date(2026, 10, 11).getTime()).id).toBe(1);
  });
});

import { cungLanCap, timChuyenCoTen } from "./danTau";
describe("dán đè không thêm trùng (tàu đã rời, TBA)", () => {
  const now = new Date(2026, 10, 19, 10, 0).getTime();
  // CSDL trả giờ UTC: 17/11 15:00 giờ VN = 08:00Z; 19/11 00:00 giờ VN = 18/11 17:00Z
  const roi = { id: 1, ten_tau: "MẶT TRỜI VIỆT 39", ben_ma: "B05", huong: "xuat", khoi_luong: 1171, eta: "2026-11-17T08:00:00+00:00", etb: "2026-11-17T17:00:00+00:00", etd: "2026-11-18T17:00:00+00:00", atd: "2026-11-18T17:00:00+00:00" };
  const dong = (o) => ({ ten_tau: "MẶT TRỜI VIỆT 39", ben_ma: "B05", huong: "xuat", khoi_luong: 1171, eta: new Date(2026, 10, 17, 15, 0).toISOString(), etb: new Date(2026, 10, 18, 0, 0).toISOString(), ...o });
  it("tàu đã rời, dòng dán còn trong bảng: khớp lại chuyến cũ, không thêm mới", () => {
    expect(timChuyenCoTen(dong(), [roi], now)?.id).toBe(1);
    expect(timChuyenCoTen(dong({ eta: "2026-11-19T00:00" }), [roi], now)?.id).toBe(1); // ETA lệch trong 3 ngày
  });
  it("lần cập sau của cùng tàu (ETA sau giờ rời, xa hơn 3 ngày) vẫn là chuyến mới", () => {
    expect(timChuyenCoTen(dong({ eta: "2026-12-05T00:00", etb: "2026-12-06T00:00" }), [roi], now)).toBeNull();
  });
  it("có cả chuyến cũ đã rời và chuyến mới: dòng của lần cập nào khớp đúng lần đó", () => {
    const moi = { id: 2, ten_tau: "MẶT TRỜI VIỆT 39", huong: "xuat", eta: "2026-12-05T00:00", etb: "2026-12-06T00:00", etd: "2026-12-08T00:00" };
    expect(timChuyenCoTen(dong(), [roi, moi], now)?.id).toBe(1);
    expect(timChuyenCoTen(dong({ eta: "2026-12-05T00:00", etb: "2026-12-06T00:00" }), [roi, moi], now)?.id).toBe(2);
  });
  it("cùng tàu dỡ hàng nhập rồi xuất đi luôn: khóa là tên + HƯỚNG nên là hai chuyến riêng", () => {
    const nhapCu = { id: 5, ten_tau: "MẶT TRỜI VIỆT 39", huong: "nhap", ben_ma: "B05", eta: "2026-11-17T15:00:00", etd: "2026-11-30T00:00" };
    expect(timChuyenCoTen(dong({ huong: "xuat" }), [nhapCu], now)).toBeNull(); // dòng xuất không khớp chuyến nhập của cùng tàu
    expect(timChuyenCoTen(dong({ huong: "nhap" }), [nhapCu], now)?.id).toBe(5);
  });
  it("ETA dời xa: chuyến chưa rời cùng tên vẫn được cập nhật", () => {
    const chua = { id: 3, ten_tau: "NEW ADMIRE", eta: "2026-11-25T00:00", etd: "2026-11-30T00:00" };
    expect(timChuyenCoTen({ ten_tau: "NEW ADMIRE", eta: "2026-12-20T00:00" }, [chua], now)?.id).toBe(3);
  });
  it("cungLanCap: cùng ngày giờ máy dù CSDL trả UTC", () => {
    expect(cungLanCap({ eta: "2026-11-20T17:00:00+00:00" }, { eta: new Date(2026, 10, 21, 0, 0).toISOString() })).toBe(true);
  });
  it("TBA đã rời bến mà còn dòng trong bảng (cùng ngày ETA): khớp lại, không thêm trùng", () => {
    const tba = [{ id: 9, ten_tau: "TBA", ben_ma: "B06", huong: "nhap", khoi_luong: 30000, eta: "2026-11-10T00:00", etb: "2026-11-11T00:00", etd: "2026-11-12T00:00", atd: "2026-11-12T00:00" }];
    const d = { ben_ma: "B06", huong: "nhap", khoi_luong: 30000, eta: new Date(2026, 10, 10).toISOString(), etb: new Date(2026, 10, 11).toISOString() };
    expect(timChuyenTBA(d, tba, new Set(), now)?.id).toBe(9);
    expect(timChuyenTBA({ ...d, eta: new Date(2026, 11, 1).toISOString(), etb: new Date(2026, 11, 2).toISOString() }, tba, new Set(), now)).toBeNull();
  });
  it("hai TBA cùng bến, cùng khối lượng, khác hàng: dán lại hai lần vẫn đúng hai chuyến (giờ UTC của CSDL)", () => {
    const cu = [
      { id: 16, ten_tau: "TBA", ben_ma: "B11", huong: "nhap", khoi_luong: 5000, eta: "2026-11-20T17:00:00+00:00", etb: "2026-11-21T17:00:00+00:00", ten_hang: "Nhập Than cám 2(Lam sơn)" },
      { id: 27, ten_tau: "TBA", ben_ma: "B11", huong: "nhap", khoi_luong: 5000, eta: "2026-11-20T17:00:00+00:00", etb: "2026-11-22T17:00:00+00:00", ten_hang: "Nhập Than cám 3( Lam Son)" },
    ];
    const r = (hang, etb) => ({ ben_ma: "B11", huong: "nhap", khoi_luong: 5000, eta: new Date(2026, 10, 21).toISOString(), etb: new Date(2026, 10, etb).toISOString(), ten_hang: hang });
    const dung = new Set();
    const a = timChuyenTBA(r("Nhập Than cám 3( Lam Son)", 23), cu, dung, now); dung.add(a.id);
    const b = timChuyenTBA(r("Nhập Than cám 2(Lam sơn)", 22), cu, dung, now);
    expect([a.id, b.id]).toEqual([27, 16]);
  });
});
