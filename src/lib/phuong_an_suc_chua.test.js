import { describe, it, expect } from "vitest";
import { soSanhPA, kiemTraPA, gianLoCuaBai } from "./phuongAnSucChua";

const kho = [{ ten_bai: "Bãi C1 CTH", ten_khu: "C1-01" }, { ten_bai: "Bãi C1 CTH", ten_khu: "C1-02" }, { ten_bai: "Kho F", ten_khu: "F1" }];
const suc = (r) => ({ tan: r.ten_khu === "C1-01" ? 1000 : r.ten_khu === "C1-02" ? 500 : null });

describe("phương án sức chứa", () => {
  it("tìm gian / lô cùng kho / bãi, không phân biệt hoa thường, dấu", () => {
    expect(gianLoCuaBai(kho, "bai c1 cth")).toHaveLength(2);
    expect(gianLoCuaBai(kho, "C1")).toHaveLength(0);
  });
  it("so sánh với tổng sức chứa khả dụng của bãi", () => {
    const r = soSanhPA({ ten_bai: "Bãi C1 CTH", suc_chua: 1800 }, kho, suc);
    expect(r).toMatchObject({ soGianLo: 2, tongKhaDung: 1500, chenh: 300, sucChuaPA: 1800 });
  });
  it("bãi chưa khớp hoặc thiếu số thì không báo chênh", () => {
    expect(soSanhPA({ ten_bai: "C1", suc_chua: 1000 }, kho, suc).chenh).toBeNull();
    expect(soSanhPA({ ten_bai: "Kho F", suc_chua: 1000 }, kho, suc).chenh).toBeNull();
    expect(soSanhPA({ ten_bai: "Bãi C1 CTH", suc_chua: null }, kho, suc).chenh).toBeNull();
  });
  it("kiểm tra mã trùng, thiếu bãi / hàng", () => {
    expect(kiemTraPA([{ ma_pa: "PA1", ten_bai: "A", hang: "HRC" }])).toBeNull();
    expect(kiemTraPA([{ ma_pa: "PA1", ten_bai: "A", hang: "HRC" }, { ma_pa: "pa1", ten_bai: "B", hang: "HRC" }])).toMatch(/trùng/);
    expect(kiemTraPA([{ ma_pa: "PA1", ten_bai: "", hang: "HRC" }])).toMatch(/kho \/ bãi/);
    expect(kiemTraPA([{ ma_pa: "PA1", ten_bai: "A", hang: "" }])).toMatch(/loại hàng/);
    expect(kiemTraPA([{ ma_pa: "PA1", ten_bai: "A", hang: "HRC", suc_chua: -5 }])).toMatch(/số/);
  });
});
