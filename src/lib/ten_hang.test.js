import { describe, it, expect } from "vitest";
import { taoTraHang, lyDoThieu, doiVeLoai, gomTheoO, suaTayO, thayO } from "./tenHang";

const HH = [
  { loai_hang: "Quặng cám Roy Hill-Úc", loai: "Quặng cám", nhom: "Quặng" },
  { loai_hang: "Quặng cỡ Glencore", loai: "Quặng cỡ", nhom: "Quặng" },
  { loai_hang: "Than HCC Mabu", loai: "Than nguyên liệu", nhom: "Than" },
  { loai_hang: "Hàng thiếu loại", loai: "", nhom: "Khác" },
  { loai_hang: "Hàng thiếu nhóm", loai: "Đá vôi", nhom: "" },
];
describe("tra tên hàng / loại hàng / nhóm hàng khi dán", () => {
  const tra = taoTraHang(HH);
  it("tên hàng -> nhóm, nhớ tên gốc và loại (không phân biệt hoa thường, dấu)", () => {
    const r = tra("QUẶNG CÁM ROY HILL-ÚC"); expect(r).toMatchObject({ kieu: "ten", ten: "Quặng cám Roy Hill-Úc", loai: "Quặng cám", nhom: "Quặng", thieu: [] });
    expect(tra("quang cam roy hill-uc").nhom).toBe("Quặng");
  });
  it("loại hàng và nhóm hàng cũng đổi về nhóm", () => {
    expect(tra("Quặng cỡ")).toMatchObject({ kieu: "loai", nhom: "Quặng", ten: "" });
    expect(tra("Than")).toMatchObject({ kieu: "nhom", nhom: "Than" });
  });
  it("tên chưa có trong danh mục, thiếu nhóm hoặc thiếu loại: báo thiếu để khai báo ngay", () => {
    expect(tra("Quặng lạ").thieu).toEqual(["ten"]);
    expect(tra("Hàng thiếu loại").thieu).toEqual(["loai"]);
    expect(tra("Hàng thiếu nhóm").thieu).toEqual(["nhom"]);
    expect(lyDoThieu(tra("Quặng lạ"), "Quặng lạ")).toMatch(/chưa có trong Danh mục/);
    expect(lyDoThieu(tra("Hàng thiếu loại"), "Hàng thiếu loại")).toMatch(/chưa có loại hàng/);
  });
  it("nhóm đang dùng ở bảng (chưa có trong danh mục) vẫn hợp lệ; khai báo ngay trong hộp có hiệu lực tức thì", () => {
    expect(taoTraHang(HH, { nhomCo: ["Phế"] })("phe")).toMatchObject({ kieu: "nhom", nhom: "Phế" });
    const kb = new Map([["quang la", { loai: "Quặng cám", nhom: "Quặng" }]]);
    expect(taoTraHang(HH, { khaiBao: kb })("Quặng lạ")).toMatchObject({ kieu: "ten", nhom: "Quặng", loai: "Quặng cám", thieu: [] });
  });
  it("danh mục chưa có cột Loại hàng (chưa chạy SQL 30) thì không đòi loại", () => {
    const cu = [{ loai_hang: "A", nhom: "Quặng" }];
    expect(taoTraHang(cu)("A").thieu).toEqual([]);
  });
});
describe("gom dòng dán theo ô, cộng cùng nhóm", () => {
  it("cùng ngày + nhóm cộng lại, giữ chi tiết theo tên hàng", () => {
    const ds = [{ k: "1", tenHang: "A", tan: 100 }, { k: "1", tenHang: "B", tan: 50 }, { k: "1", tenHang: "A", tan: 20 }, { k: "2", tenHang: "", tan: 5 }];
    const m = gomTheoO(ds, (x) => x.k);
    expect([...m.get("1")]).toEqual([["A", 120], ["B", 50]]); expect(m.get("2").get("")).toBe(5);
  });
});
describe("sửa tay ô có chi tiết theo tên hàng", () => {
  const ex = [{ ca: "CA 1", ten_hang: "A", tan: 100 }, { ca: "CA 1", ten_hang: "B", tan: 50 }, { ca: "CA 1", ten_hang: "", tan: 10 }, { ca: "CA 2", ten_hang: "", tan: 7 }];
  it("tăng tổng: giữ chi tiết, phần dư vào dòng chung, bỏ dòng ca cũ", () => {
    const r = suaTayO(ex, 200, "CA 1"); expect(r.ghi).toEqual([{ ca: "CA 1", tenHang: "", tan: 50 }]); expect(r.xoa).toEqual([{ ca: "CA 2", tenHang: "" }]);
  });
  it("giảm dưới tổng chi tiết: bỏ chi tiết, ghi cả số vào dòng chung", () => {
    const r = suaTayO(ex, 120, "CA 1"); expect(r.ghi).toEqual([{ ca: "CA 1", tenHang: "", tan: 120 }]);
    expect(r.xoa.map((x) => `${x.ca}|${x.tenHang}`).sort()).toEqual(["CA 1|A", "CA 1|B", "CA 2|"]);
  });
  it("bằng đúng tổng chi tiết: không còn dòng chung; xóa ô: xóa hết", () => {
    const r = suaTayO(ex, 150, "CA 1"); expect(r.ghi).toEqual([]); expect(r.xoa.map((x) => `${x.ca}|${x.tenHang}`).sort()).toEqual(["CA 1|", "CA 2|"]);
    expect(suaTayO(ex, null, "CA 1").xoa.length).toBe(4);
  });
});
describe("dán thay cả ô", () => {
  it("ghi dòng mới theo tên hàng, xóa dòng cũ không còn", () => {
    const ex = [{ ca: "CA 1", ten_hang: "A", tan: 1 }, { ca: "CA 1", ten_hang: "", tan: 9 }, { ca: "CA 2", ten_hang: "A", tan: 3 }];
    const r = thayO(ex, new Map([["A", 40], ["B", 10]]), "CA 1");
    expect(r.ghi).toEqual([{ ca: "CA 1", tenHang: "A", tan: 40 }, { ca: "CA 1", tenHang: "B", tan: 10 }]);
    expect(r.xoa.map((x) => `${x.ca}|${x.tenHang}`).sort()).toEqual(["CA 1|", "CA 2|A"]);
  });
});

describe("đổi về LOẠI HÀNG cho Kế hoạch vận tải / sản xuất", () => {
  const tra = taoTraHang(HH);
  it("tên hàng -> loại hàng (kèm ghi chú); loại hàng giữ nguyên", () => {
    expect(doiVeLoai(tra, "than hcc mabu")).toMatchObject({ loai: "Than nguyên liệu", ten: "Than HCC Mabu" });
    expect(doiVeLoai(tra, "Than HCC Mabu").canh).toContain("loại hàng");
    expect(doiVeLoai(tra, "quặng cám")).toEqual({ loai: "Quặng cám", ten: "", canh: "" });
  });
  it("nhóm hàng hoặc chữ lạ: giữ nguyên chữ và cảnh báo, không chặn", () => {
    expect(doiVeLoai(tra, "Quặng")).toMatchObject({ loai: "Quặng" }); expect(doiVeLoai(tra, "Quặng").canh).toContain("nhóm hàng");
    expect(doiVeLoai(tra, "Hàng lạ")).toMatchObject({ loai: "Hàng lạ" }); expect(doiVeLoai(tra, "Hàng lạ").canh).toContain("chưa có trong Danh mục");
    expect(doiVeLoai(tra, "Hàng thiếu loại").canh).toContain("chưa có loại hàng");
  });
  it("trống hoặc chưa tải danh mục: giữ nguyên", () => {
    expect(doiVeLoai(tra, "")).toEqual({ loai: "", ten: "", canh: "" });
    expect(doiVeLoai(null, "HRC")).toEqual({ loai: "HRC", ten: "", canh: "" });
  });
});
