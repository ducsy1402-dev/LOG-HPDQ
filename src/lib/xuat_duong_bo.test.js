import { describe, it, expect } from "vitest";
import { tongHopDuongBo, docDongDuongBo, huongCua, tongTheoNhomDB, bangDuongBo } from "./xuatDuongBo";

const ngays = Array.from({ length: 10 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`);

describe("xuất đường bộ", () => {
  it("lũy kế, % đạt, cần xuất mỗi ngày còn lại", () => {
    const tan = new Map([["2026-12-01", 100], ["2026-12-02", 50], ["2026-12-04", 25]]);
    const r = tongHopDuongBo({ ngays, tan, keHoach: 500, homNay: "2026-12-06" });
    expect(r.tong).toBe(175); expect(r.luyKe[0]).toBe(100); expect(r.luyKe[3]).toBe(175); expect(r.luyKe[9]).toBe(175);
    expect(r.pct).toBeCloseTo(0.35, 9); expect(r.conLai).toBe(325);
    expect(r.ngayConLai).toBe(5); expect(r.canMoiNgay).toBe(65);
  });
  it("chưa có kế hoạch thì không có %; vượt kế hoạch; tháng đã qua", () => {
    expect(tongHopDuongBo({ ngays, tan: new Map(), keHoach: null, homNay: "2026-12-01" })).toMatchObject({ pct: null, conLai: null, canMoiNgay: null });
    expect(tongHopDuongBo({ ngays, tan: new Map([["2026-12-01", 600]]), keHoach: 500, homNay: "2026-12-01" })).toMatchObject({ vuotKH: true, conLai: 0 });
    expect(tongHopDuongBo({ ngays, tan: new Map(), keHoach: 500, homNay: "2027-01-05" }).canMoiNgay).toBeNull();
  });
  it("đọc dòng dán: bỏ tiêu đề, báo ngày ngoài tháng, số sai", () => {
    const docNgay = (s) => { const m = String(s).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : null; };
    const docTan = (s) => { const v = Number(String(s).replace(",", ".")); return Number.isFinite(v) ? v : null; };
    const r = docDongDuongBo([["Ngày", "Tấn"], ["01/12/2026", "120,5"], ["02/12/2026", "x"], ["03/01/2027", "5"], ["lẻ"]], docNgay, docTan, "2026-12");
    expect(r.ok).toEqual([{ ngay: "2026-12-01", tan: 120.5 }]);
    expect(r.loi).toHaveLength(3);
  });
});

describe("đường bộ nhập / xuất", () => {
  it("dòng cũ chưa có hướng là xuất", () => { expect(huongCua({ tan: 1 })).toBe("xuat"); expect(huongCua({ huong: "nhap" })).toBe("nhap"); });
  it("cộng theo nhóm hàng, không phân biệt hoa thường / dấu, tách theo hướng", () => {
    const rows = [{ nhom_hang: "HRC", tan: 10, huong: "xuat" }, { nhom_hang: "hrc", tan: 5 }, { nhom_hang: "HRC", tan: 7, huong: "nhap" }, { nhom_hang: "Phôi", tan: 3, huong: "xuat" }];
    const x = tongTheoNhomDB(rows, "xuat"), n = tongTheoNhomDB(rows, "nhap");
    expect(x.get("hrc").tan).toBe(15); expect(x.get("phoi").tan).toBe(3); expect(n.get("hrc").tan).toBe(7); expect(n.size).toBe(1);
  });
  it("bảng kế hoạch / thực hiện: nhóm chỉ có thực tế thì kh = null, có kế hoạch thì tính % đạt", () => {
    const b = bangDuongBo({ kh: [{ nhom_hang: "HRC", tan: 100, huong: "xuat" }, { nhom_hang: "Than", tan: 50, huong: "nhap" }], ngay: [{ nhom_hang: "HRC", tan: 40, huong: "xuat" }, { nhom_hang: "Phôi", tan: 8, huong: "xuat" }] }, "xuat");
    expect(b.map((r) => r.nhom)).toEqual(["HRC", "Phôi"]);
    expect(b[0]).toMatchObject({ kh: 100, tt: 40, dat: 0.4 }); expect(b[1]).toMatchObject({ kh: null, tt: 8, dat: null });
  });
});
