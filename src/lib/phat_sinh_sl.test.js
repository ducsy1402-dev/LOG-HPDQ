import { describe, it, expect } from "vitest";
import { phatSinhSL } from "./phatSinhSL";

const ky = { ngays: ["2026-12-01", "2026-12-02", "2026-12-03"] };
const du = {
  mucTieu: [{ thang: "2026-12", huong: "xuat", loai_hang: "HRC", tan: 300 }],
  mucTieuKy: [],
  thucTe: [
    { ngay: "2026-12-01", huong: "xuat", loai_hang: "HRC", tan: 50 },
    { ngay: "2026-12-02", huong: "xuat", loai_hang: "HRC", tan: 25 },
    { ngay: "2026-12-02", huong: "xuat", loai_hang: "Slab", tan: 40 },
    { ngay: "2026-12-03", huong: "nhap", loai_hang: "Quặng", tan: 10 },
    { ngay: "2027-01-01", huong: "xuat", loai_hang: "Slab", tan: 999 },
  ],
};
describe("phatSinhSL", () => {
  it("tách thực tế có kế hoạch và phát sinh", () => {
    const r = phatSinhSL(ky, du, "cang");
    expect(r.kh).toBeCloseTo(300 * 3 / 31);
    expect(r.ttKH).toBe(75);
    expect(r.ps).toBe(50);
    expect(r.muc.map((x) => x.ten)).toEqual(["Slab", "Quặng"]);
  });
  it("lọc theo hướng", () => {
    const r = phatSinhSL(ky, du, "cang", (x) => x.huong === "nhap");
    expect(r.kh).toBe(0); expect(r.ps).toBe(10);
  });
});
