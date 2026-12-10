import { describe, it, expect } from "vitest";
import { docNoiDung, maBen, tongTheoCang, thangCuaKy, docKg } from "./khaiThacTau";
import { docSo } from "./format";

const berths = [{ ma: "TL", ten_khac: ["1A", "BTL"] }, { ma: "B01", ten_khac: ["1", "B1"] }, { ma: "B08", ten_khac: ["8"] }, { ma: "B10", ten_khac: [] }, { ma: "6CTH", ten_khac: "6" }];

describe("khối lượng khai thác theo tàu", () => {
  it("đọc nội dung nhập / xuất", () => {
    expect(docNoiDung("Nhập")).toBe("nhap");
    expect(docNoiDung("Xuất")).toBe("xuat");
    expect(docNoiDung(" hàng xuất ")).toBe("xuat");
    expect(docNoiDung("khác")).toBeNull();
  });
  it("đổi chữ ở cột Bến về mã bến", () => {
    expect(maBen("B08", berths)).toBe("B08");
    expect(maBen("8", berths)).toBe("B08");   // tên khác "8"
    expect(maBen("10", berths)).toBe("B10");  // số đơn thuần -> B10
    expect(maBen("1A", berths)).toBe("TL");
    expect(maBen("6", berths)).toBe("6CTH");  // tên khác dạng chữ
    expect(maBen("99", berths)).toBeNull();
    expect(maBen("", berths)).toBeNull();
  });
  it("đọc số kg", () => {
    expect(docKg("3919101", docSo)).toBe(3919101);
    expect(docKg("3.919.101", docSo)).toBe(3919101);
    expect(docKg("abc", docSo)).toBeNull();
    expect(docKg(-5, docSo)).toBeNull();
  });
  it("gom theo cảng: kg đổi sang tấn, lọc hướng và nhóm hàng, tỉ lệ tháng", () => {
    const cang = (r) => ({ B08: "Cảng chuyên dùng", B02: "Cảng tổng hợp" })[r.ben_ma] || "(chưa khai báo)";
    const rows = [
      { thang: "2026-12", noi_dung: "nhap", nhom_hang: "Đá", ben_ma: "B08", khoi_luong_kg: 3919101 },
      { thang: "2026-12", noi_dung: "xuat", nhom_hang: "Thép HRC", ben_ma: "B02", khoi_luong_kg: 4606306 },
      { thang: "2026-12", noi_dung: "nhap", nhom_hang: "Đá", ben_ma: "B08", khoi_luong_kg: 1000000 },
      { thang: "2026-12", noi_dung: "nhap", nhom_hang: "Quặng", ben_ma: "B99", khoi_luong_kg: 500000 },
      { thang: "2026-11", noi_dung: "nhap", nhom_hang: "Đá", ben_ma: "B08", khoi_luong_kg: 9000000 },
    ];
    const ty = new Map([["2026-12", 1]]);
    const r = tongTheoCang(rows, cang, { tyLe: ty });
    expect(r.ds.map((o) => o.ten)).toEqual(["Cảng chuyên dùng", "Cảng tổng hợp", "(chưa khai báo)"]);
    expect(r.ds[0].tong).toBeCloseTo(4919.101, 3);
    expect(r.dsLoai).toEqual(["Đá", "Quặng", "Thép HRC"]);
    expect(tongTheoCang(rows, cang, { tyLe: ty, huong: "xuat" }).ds).toHaveLength(1);
    expect(tongTheoCang(rows, cang, { tyLe: ty, loaiLoc: "quang" }).ds[0].tong).toBeCloseTo(500, 3);
    expect(tongTheoCang(rows, cang, { tyLe: new Map([["2026-12", 0.5]]), huong: "xuat" }).ds[0].tong).toBeCloseTo(2303.153, 3);
  });
  it("các tháng giao với kỳ", () => {
    const tu = new Date(2026, 11, 1).getTime(), den = new Date(2027, 0, 1).getTime();
    expect(thangCuaKy(tu, den).thangs).toEqual(["2026-12"]);
    const q = thangCuaKy(new Date(2026, 9, 1).getTime(), den);
    expect(q.thangs).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(q.tyLe.get("2026-11")).toBe(1);
  });
});
