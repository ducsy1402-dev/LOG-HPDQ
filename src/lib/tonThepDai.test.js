import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { goiYCot, timDongTieuDe, nhanDangFileTon, docBangTonThepDai, tomTatGianLo, nenDong, bungDong, ngaySX } from "./tonThepDai";

// Tiêu đề thật của hai file SAP anh Sỹ gửi (30/12/2026)
const TD_DAI = ["Plant", "Material", "Storage Location", "Material Description", "ID Cuộn Bó", "Vị trí", "Khối lượng", "Đơn vị tính", "Ngày sản xuất", "Mác thép", "Batch", "Lô Phôi", "Nhóm", "Đường kính", "Ca", "Gian1"];
const TD_HRC = ["Material", "Material Description", "Nhóm", "ID Cuộn Bó", "Vị trí", "Khối lượng", "Ngày sản xuất", "Ca", "SO Mapping", "Customer N", "Batch", "Size SX", "SO Item Ma", "Int Diameter", "Ext Diameter"];

describe("tồn SAP thép dài: nhận dạng file và ghép cột (giống web B)", () => {
  it("tự nhận file thép dài và file HRC theo tiêu đề", () => { expect(nhanDangFileTon(TD_DAI)).toBe("thep_dai"); expect(nhanDangFileTon(TD_HRC)).toBe("hrc"); expect(nhanDangFileTon(["a", "b"])).toBeNull(); });
  it("ghép cột đúng tên: Gian1 ưu tiên hơn Gian, Material không khớp đầu từ", () => {
    const m = goiYCot(TD_DAI); expect(m).toMatchObject({ plant: 0, material: 1, storage: 2, desc: 3, id: 4, loc: 5, qty: 6, productionDate: 8, grade: 9, batch: 10, diameter: 13, gianLo: 15 });
    expect(goiYCot(["Material", "Gian", "Gian1", "Khối lượng"]).gianLo).toBe(2);
  });
  it("tìm hàng tiêu đề lệch xuống", () => { const r = timDongTieuDe([["Báo cáo tồn"], [], TD_DAI, ["x"]]); expect(r.row).toBe(2); expect(r.score).toBeGreaterThan(5); });
});

describe("đọc dòng tồn thép dài", () => {
  const anhXa = goiYCot(TD_DAI), dong = (o = {}) => { const r = Array(TD_DAI.length).fill(""); Object.entries({ 0: "1000", 1: "M1", 2: "1515", 3: "Thép D16", 4: "3100001", 5: "Z22.B32", 6: 2500, 8: 46000, 9: "CB400", 10: "0012", 15: "Gian HI Khu 22/Z22", ...o }).forEach(([i, v]) => { r[i] = v; }); return r; };
  it("dòng hợp lệ ra đúng dạng dòng của web B; khối lượng nhân đơn vị; ngày sản xuất dd/mm/yyyy", () => {
    const { data, errors, skipped } = docBangTonThepDai([dong()], anhXa, { donVi: 1 });
    expect(errors).toEqual([]); expect(skipped).toBe(0);
    expect(data[0]).toEqual({ plant: "1000", material: "M1", id: "3100001", qty: 2500, desc: "Thép D16", loc: "Z22.B32", storage: "1515", gianLo: "Gian HI Khu 22/Z22", bai: "", mill: "", door: "", diameter: "", market: "", steelType: "", grade: "CB400", productionDate: "09/12/2025", batch: "0012" });
    expect(docBangTonThepDai([dong()], anhXa, { donVi: 1000 }).data[0].qty).toBe(2500000);
  });
  it("bỏ qua dòng không có Material và khối lượng trống / 0; báo lỗi dòng có Material mà thiếu hoặc sai khối lượng", () => {
    const r = docBangTonThepDai([dong({ 1: "", 6: "" }), dong({ 1: "", 6: 0 }), dong({ 6: "" }), dong({ 6: "abc" }), dong({ 6: -5 }), dong()], anhXa, { dongTieuDe: 0 });
    expect(r.skipped).toBe(2); expect(r.data).toHaveLength(1); expect(r.errors).toHaveLength(3); expect(r.errors[0]).toContain("Hàng 4"); expect(r.errors[0]).toContain("trống khối lượng");
  });
  it("số dạng chữ theo định dạng chọn; batch đọc theo ô giữ số 0 đầu", () => {
    expect(docBangTonThepDai([dong({ 6: "1,234.5" })], anhXa, { kieuSo: "en" }).data[0].qty).toBe(1234.5);
    expect(docBangTonThepDai([dong({ 6: "1.234,5" })], anhXa, { kieuSo: "vi" }).data[0].qty).toBe(1234.5);
    expect(docBangTonThepDai([dong({ 10: 12 })], anhXa, { layBatch: () => "0012" }).data[0].batch).toBe("0012");
  });
  it("ngày sản xuất: số Excel, ISO, dd/mm/yyyy, Date", () => { expect(ngaySX(46000)).toBe("09/12/2025"); expect(ngaySX("2026-12-01T00:00:00")).toBe("01/12/2026"); expect(ngaySX("1/2/2026")).toBe("01/02/2026"); expect(ngaySX(new Date(2026, 11, 5))).toBe("05/12/2026"); expect(ngaySX("")).toBe(""); expect(ngaySX("n/a")).toBe("n/a"); });
});

describe("tóm tắt tồn theo Gian/lô (tồn đầu kỳ của sổ kho)", () => {
  it("cộng kg theo (bãi, gian/lô, tên hàng); bỏ dòng không có gian/lô hoặc khối lượng 0", () => {
    const r = tomTatGianLo([{ gianLo: "G1", bai: "B", desc: "A", qty: 1000 }, { gianLo: "G1", bai: "B", desc: "A", qty: 500.1234 }, { gianLo: "", desc: "A", qty: 9 }, { gianLo: "G2", desc: "C", qty: 0 }, { gianLo: "G2", desc: "C", qty: 7 }], "2026-12-30");
    expect(r).toEqual({ ngay: "2026-12-30", rows: [{ bai: "B", gianLo: "G1", desc: "A", kg: 1500.123 }, { bai: "", gianLo: "G2", desc: "C", kg: 7 }] });
  });
  it("cùng kết quả với hàm cũ của web B (public/ttp/chung.js › tomTatGianLo)", () => {
    const w = {}; new Function("window", "document", readFileSync("public/ttp/chung.js", "utf8"))(w, {});
    const rows = Array.from({ length: 300 }, (_, i) => ({ gianLo: `G${i % 7}`, bai: i % 2 ? "B" : "", desc: `H${i % 5}`, qty: 100 + i }));
    expect(tomTatGianLo(rows, "2026-12-30")).toEqual(w.TTP_CHUNG.tomTatGianLo(rows, "2026-12-30"));
  });
});

describe("nén / bung dòng tồn khi lưu", () => {
  const rows = Array.from({ length: 500 }, (_, i) => ({ plant: "1000", material: `M${i % 20}`, id: `ID${i}`, qty: 100 + i, desc: `Hàng ${i % 20}`, gianLo: `G${i % 6}`, batch: `0${i % 9}` }));
  it("bung lại đúng từng dòng, nhỏ hơn nhiều", () => { const n = nenDong(rows); expect(bungDong(n)).toEqual(rows); expect(JSON.stringify(rows).length / JSON.stringify(n).length).toBeGreaterThan(3); expect(Array.isArray(n)).toBe(true); });
  it("mảng nhỏ và dữ liệu chưa nén giữ nguyên", () => { const nho = rows.slice(0, 10); expect(nenDong(nho)).toBe(nho); expect(bungDong(rows)).toBe(rows); });
  it("cùng dạng với bản nén của Điều hành TTP (bên TTP bung được)", () => {
    const w = {}; new Function("window", "document", readFileSync("public/ttp/chung.js", "utf8"))(w, {});
    expect(w.TTP_NEN.mo(nenDong(rows))).toEqual(rows); expect(bungDong(w.TTP_NEN.nen(rows))).toEqual(rows);
  });
});
