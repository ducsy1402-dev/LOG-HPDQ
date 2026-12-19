import { describe, it, expect } from "vitest";
import { docChungTTP, luuDuongBoTTP, NHOM_TTP } from "./ttpChung";

const api = (over = {}) => ({
  docSanLuongThang: async () => ({ thucTe: [
    { ngay: "2026-12-01", ca: "CA 1", huong: "xuat", loai_hang: "Thép thành phẩm", tan: 100 },
    { ngay: "2026-12-01", ca: "CA 2", huong: "xuat", loai_hang: "thep thanh pham", tan: 50 },
    { ngay: "2026-12-01", ca: "CA 1", huong: "nhap", loai_hang: "Thép thành phẩm", tan: 999 },
    { ngay: "2026-12-02", ca: "CA 1", huong: "xuat", loai_hang: "HRC", tan: 777 },
  ], mucTieu: [{ thang: "2026-12", huong: "xuat", loai_hang: "Thép thành phẩm", tan: 5000 }] }),
  docDuongBo: async () => ({ coHuong: true, ngay: [{ ngay: "2026-12-01", nhom_hang: NHOM_TTP, huong: "xuat", tan: 30 }], kh: [{ thang: "2026-12", nhom_hang: NHOM_TTP, huong: "xuat", tan: 1200 }] }),
  saveDuongBo: async function (x) { this.da = x; },
  ...over,
});

describe("Điều hành TTP ↔ web chính", () => {
  it("đọc số dùng chung: đường biển = sản lượng cảng xuất, đường bộ = Đường bộ xuất, chỉ nhóm Thép thành phẩm", async () => {
    const r = await docChungTTP(api(), "2026-12", { dong: [{ loai: "thanh_pham", sucChua: 1000 }, { loai: "thanh_pham", sucChua: 500 }, { loai: "nguyen_lieu", sucChua: 9999 }] });
    expect(r.cangXuat).toEqual({ "2026-12-01": 150 });
    expect(r.boXuat).toEqual({ "2026-12-01": 30 });
    expect(r.cangKH).toBe(5000); expect(r.boKH).toBe(1200); expect(r.sucChua).toBe(1500);
  });
  it("ghi đường bộ sang web chính: chỉ ngày chưa có, giữ số đã nhập ở web chính", async () => {
    const a = api();
    const r = await luuDuongBoTTP(a, { thang: "2026-12", ngay: { "2026-12-01": 99, "2026-12-02": 40, "2026-12-03": 0 }, kh: 800 });
    expect(a.da.ghi).toEqual([{ ngay: "2026-12-02", nhom_hang: NHOM_TTP, huong: "xuat", tan: 40 }]);
    expect(a.da.kh).toEqual([]);                       // kế hoạch tháng đã có ở web chính: giữ
    expect(r).toEqual({ ghi: 1, giuNguyen: 2, kh: "giu" });
  });
  it("chưa chạy SQL 37 thì báo rõ, không ghi", async () => {
    await expect(luuDuongBoTTP(api({ docDuongBo: async () => ({ coHuong: false, ngay: [], kh: [] }) }), { thang: "2026-12", ngay: { "2026-12-02": 1 } })).rejects.toThrow(/SQL 37/);
  });
});
