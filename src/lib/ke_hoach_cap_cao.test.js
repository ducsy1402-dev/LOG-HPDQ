import { describe, it, expect } from "vitest";
import { capChaCua, gopTrungBinh, nhanTrungBinh, trungBinhNgay } from "./keHoachCapCao";

describe("kế hoạch cấp cao chia xuống", () => {
  it("kỳ cấp trên", () => {
    expect(capChaCua("nam", "2026")).toEqual([]);
    expect(capChaCua("quy", "2026-Q4")).toEqual([{ ky: "2026", chia: 4, nhan: "năm" }]);
    expect(capChaCua("thang", "2026-11")).toEqual([{ ky: "2026-Q4", chia: 3, nhan: "quý" }, { ky: "2026", chia: 12, nhan: "năm" }]);
    expect(capChaCua("thang", "2026-03")[0].ky).toBe("2026-Q1");
    expect(capChaCua("thang", "2026-07")[0].ky).toBe("2026-Q3");
  });
  it("năm ÷ 4, cộng các dòng trùng khóa", () => {
    const m = gopTrungBinh([{ chia: 4, nhan: "năm", rows: [{ k: "a", tan: 1000 }, { k: "a", tan: 200 }, { k: "b", tan: 400 }] }]);
    expect(m.get("a").tan).toBe(300);
    expect(m.get("b").tan).toBe(100);
    expect(nhanTrungBinh(m)).toBe("năm ÷ 4");
  });
  it("tháng: dòng có ở quý lấy quý ÷ 3, chỉ có ở năm lấy năm ÷ 12", () => {
    const m = gopTrungBinh([
      { chia: 3, nhan: "quý", rows: [{ k: "a", tan: 300 }] },
      { chia: 12, nhan: "năm", rows: [{ k: "a", tan: 1200 }, { k: "b", tan: 1200 }] },
    ]);
    expect(m.get("a")).toMatchObject({ tan: 100, nhan: "quý" });
    expect(m.get("b")).toMatchObject({ tan: 100, nhan: "năm" });
    expect(nhanTrungBinh(m)).toBe("quý ÷ 3 · năm ÷ 12");
  });
  it("bỏ dòng không có số", () => {
    expect(gopTrungBinh([{ chia: 4, nhan: "năm", rows: [{ k: "a", tan: 0 }] }]).size).toBe(0);
    expect(gopTrungBinh(null).size).toBe(0);
  });
  it("trung bình mỗi ngày: tháng, không có thì quý, rồi năm; lọc hướng và nhóm hàng", () => {
    const nguon = {
      thang: [{ huong: "xuat", loai_hang: "HRC", tan: 31000 }],
      quy: [{ huong: "xuat", loai_hang: "HRC", tan: 9200 }, { huong: "xuat", loai_hang: "Slab", tan: 9200 }, { huong: "nhap", loai_hang: "Than", tan: 920 }],
      nam: [{ huong: "xuat", loai_hang: "Phôi", tan: 36500 }],
    };
    const r = trungBinhNgay("2026-12", nguon, "xuat"); // HRC: tháng 31000 ÷ 31 = 1000; Slab: quý 9200 ÷ 92 = 100; Phôi: năm 36500 ÷ 365 = 100
    expect(Math.round(r.tan)).toBe(1200);
    expect(r.nhan).toBe("tháng ÷ 31 ngày · quý ÷ 92 ngày · năm ÷ 365 ngày");
    expect(Math.round(trungBinhNgay("2026-12", nguon, "xuat", "hrc").tan)).toBe(1000);
    expect(Math.round(trungBinhNgay("2026-12", nguon, "nhap").tan)).toBe(10);
    expect(trungBinhNgay("2026-12", {}, "xuat").tan).toBe(0);
  });
});
