import { describe, it, expect } from "vitest";
import { soSanhPA, kiemTraPA, gianLoCuaBai, chuanHoaTenBai, tenBaiChuaKhop } from "./phuongAnSucChua";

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
  it("đổi mã bãi CTH sang tên Danh mục, không ghép bãi không chắc", () => {
    const ds = ["Bãi C1 CTH", "Kho G", "Kho F", "Bãi A CTH"];
    expect(chuanHoaTenBai("C1", ds)).toMatchObject({ ten: "Bãi C1 CTH", khop: true, doi: true });
    expect(chuanHoaTenBai("kho g", ds)).toMatchObject({ ten: "Kho G", khop: true });
    expect(chuanHoaTenBai("Bãi C1 CTH", ds)).toMatchObject({ khop: true, doi: false });
    expect(chuanHoaTenBai("G", ds).ten).toBe("Kho G");
    expect(chuanHoaTenBai("A1", ds)).toMatchObject({ ten: "A1", khop: false });
    expect(chuanHoaTenBai("H2", ds).khop).toBe(false);
    expect(chuanHoaTenBai("D1", ds).khop).toBe(false); // Danh mục không có Bãi D1 CTH
    expect(tenBaiChuaKhop([{ ten_bai: "C1" }, { ten_bai: "H1" }, { ten_bai: "H1" }, { ten_bai: "BTP B6" }], ds)).toEqual(["H1", "BTP B6"]);
  });
});
