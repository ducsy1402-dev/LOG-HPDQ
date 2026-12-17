import { describe, it, expect } from "vitest";
import { huongCua, tongTheoNhomDB, docBangDuongBo, docHuongDB } from "./xuatDuongBo";

describe("đường bộ nhập / xuất", () => {
  it("dòng cũ chưa có hướng là xuất", () => { expect(huongCua({ tan: 1 })).toBe("xuat"); expect(huongCua({ huong: "nhap" })).toBe("nhap"); });
  it("cộng theo nhóm hàng, không phân biệt hoa thường / dấu, tách theo hướng", () => {
    const rows = [{ nhom_hang: "HRC", tan: 10, huong: "xuat" }, { nhom_hang: "hrc", tan: 5 }, { nhom_hang: "HRC", tan: 7, huong: "nhap" }, { nhom_hang: "Phôi", tan: 3, huong: "xuat" }];
    const x = tongTheoNhomDB(rows, "xuat"), n = tongTheoNhomDB(rows, "nhap");
    expect(x.get("hrc").tan).toBe(15); expect(x.get("hrc").nhom).toBe("HRC"); expect(x.get("phoi").tan).toBe(3); expect(n.get("hrc").tan).toBe(7); expect(n.size).toBe(1);
  });
  it("đọc hướng gõ tay", () => { expect(docHuongDB("Nhập")).toBe("nhap"); expect(docHuongDB("xuat")).toBe("xuat"); expect(docHuongDB("X")).toBe("xuat"); expect(docHuongDB("khác")).toBeNull(); });
  it("dán nhanh 4 cột: bỏ dòng tiêu đề, báo lỗi dòng thiếu cột / sai hướng / ngoài tháng / số xấu", () => {
    const ngay = (s) => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s); return m ? `${m[3]}-${m[2]}-${m[1]}` : null; }, tan = (s) => (Number.isFinite(+s) ? +s : null);
    const b = [["Ngày", "Hướng", "Nhóm hàng", "Tấn"], ["01/12/2026", "Nhập", "Than", "120"], ["02/12/2026", "Xuất", "HRC", "80"], ["03/12/2026", "Xuất", "HRC"], ["04/12/2026", "Ra", "HRC", "5"], ["05/01/2027", "Xuất", "HRC", "5"], ["06/12/2026", "Xuất", "HRC", "abc"]];
    const { ok, loi } = docBangDuongBo(b, ngay, tan, "2026-12");
    expect(ok).toEqual([{ ngay: "2026-12-01", huong: "nhap", nhom: "Than", tan: 120 }, { ngay: "2026-12-02", huong: "xuat", nhom: "HRC", tan: 80 }]);
    expect(loi.length).toBe(4);
  });
});
