import { describe, it, expect } from "vitest";
import { khoaBai, trangThaiDot, conLaiDot, daXep, thongKeChiTieu, thongKeThang, canhBaoVuot, chiaDeu12, thietBiTuPA, phuongAnTheoHang, ccdcCuaBai, khoaBaiPA } from "./cthKeHoach";

const ct = { id: 1, nam: 2026, bai: "Kho G", hang: "HRC", chieu: "Nhập", chi_tieu_nam: 120000, thang: Array(12).fill(10000) };
const dot = (o) => ({ id: 1, ngay: "2026-11-05", bai: "G", hang: "hrc", chieu: "Nhập", khoi_luong: 8000, da_thuc_hien: 0, hoan_thanh: false, tham_chieu: false, ...o });

describe("Điều hành kho bãi CTH", () => {
  it("khóa bãi không phân biệt Kho / Bãi / hoa thường", () => {
    expect(khoaBai("Kho G")).toBe(khoaBai("G"));
    expect(khoaBai("Bãi C1")).toBe(khoaBai("c1"));
    expect(khoaBai("Kho F")).not.toBe(khoaBai("Kho G"));
  });
  it("trạng thái và còn lại của đợt", () => {
    expect(trangThaiDot(dot({}))).toBe("Kế hoạch");
    expect(trangThaiDot(dot({ da_thuc_hien: 100 }))).toBe("Đang thực hiện");
    expect(trangThaiDot(dot({ da_thuc_hien: 8000 }))).toBe("Hoàn thành");
    expect(trangThaiDot(dot({ hoan_thanh: true }))).toBe("Hoàn thành");
    expect(conLaiDot(dot({ da_thuc_hien: 3000 }))).toBe(5000);
    expect(conLaiDot(dot({ hoan_thanh: true }))).toBe(0);
  });
  it("chỉ tính đợt thật, không tính tham chiếu Excel", () => {
    const lich = [dot({}), dot({ id: 2, khoi_luong: 5000, tham_chieu: true })];
    expect(daXep(lich, { nam: 2026, bai: "Kho G", hang: "HRC", chieu: "Nhập" })).toBe(8000);
    expect(daXep(lich, { nam: 2026, thang: 12, bai: "Kho G", hang: "HRC", chieu: "Nhập" })).toBe(0);
    expect(daXep(lich, { nam: 2027, bai: "Kho G", hang: "HRC", chieu: "Nhập" })).toBe(0);
    expect(daXep(lich, { nam: 2026, bai: "Kho G", hang: "HRC", chieu: "Xuất" })).toBe(0);
  });
  it("thống kê chỉ tiêu năm và tháng", () => {
    const lich = [dot({ da_thuc_hien: 2000 }), dot({ id: 3, ngay: "2026-12-02", khoi_luong: 4000, hoan_thanh: true, da_thuc_hien: 4000 })];
    const s = thongKeChiTieu(ct, lich);
    expect(s).toMatchObject({ giao: true, annual: 120000, chia: 120000, chuaChia: 0, daXep: 12000, conLap: 108000, thucHien: 6000, conLam: 6000 });
    expect(thongKeThang(ct, lich, 11)).toEqual({ mucTieu: 10000, daXep: 8000, conLai: 2000 });
    expect(thongKeChiTieu({ ...ct, chi_tieu_nam: 0 }, lich).conLap).toBeNull();
  });
  it("cảnh báo vượt chỉ tiêu tháng / năm", () => {
    const lich = [dot({})];
    expect(canhBaoVuot([ct], lich, dot({ id: 9, khoi_luong: 1000 }))).toEqual([]);
    expect(canhBaoVuot([ct], lich, dot({ id: 9, khoi_luong: 3000 })).length).toBe(1); // tháng 11: 8000 + 3000 > 10000
    expect(canhBaoVuot([ct], lich, dot({ id: 1, khoi_luong: 9000 }))).toEqual([]); // sửa chính đợt đó: không tính hai lần
    expect(canhBaoVuot([], lich, dot({ id: 9 }))).toEqual([]);
  });
  it("chia đều 12 tháng", () => { expect(chiaDeu12(120000)).toEqual(Array(12).fill(10000)); });
  it("đọc thiết bị từ phương án và khớp tên bãi CTH", () => {
    expect(thietBiTuPA("C1 | Slab | Cổng trục [5]")).toBe("Cổng trục");
    expect(thietBiTuPA("cầu trục + xe nâng")).toBe("cầu trục + xe nâng");
    expect(thietBiTuPA("")).toBe("");
    expect(khoaBaiPA("Bãi C1 CTH")).toBe(khoaBaiPA("C1"));
    expect(khoaBaiPA("Kho G")).toBe(khoaBaiPA("Bãi G"));
  });
  it("phương án chỉ gợi ý theo loại hàng đã chọn", () => {
    const paRows = [{ ma_pa: "PA1", ten_bai: "Bãi C1 CTH", hang: "Slab", phuong_an: "C1 | Slab | Cổng trục [5]", thiet_bi: "Cổng trục" }, { ma_pa: "PA2", ten_bai: "Kho F", hang: "Wire Rod", phuong_an: "Kho F | Wire Rod | Khu thép cuộn [57]", thiet_bi: "" }];
    const lich = [{ bai: "D1", hang: "Slab", pa: "D1 | Slab | Cổng trục [7]", thiet_bi: "" }, { bai: "Kho G", hang: "Wire Rod", pa: "cầu trục + xe nâng", thiet_bi: "" }, { bai: "C1", hang: "Slab", pa: "C1 | Slab | Cổng trục [5]" }];
    expect(phuongAnTheoHang({ paRows, lich, hang: "Slab" }).map((x) => x.ten)).toEqual(["C1 | Slab | Cổng trục [5]", "D1 | Slab | Cổng trục [7]"]);
    expect(phuongAnTheoHang({ paRows, lich, hang: "slab" })[1].thiet_bi).toBe("Cổng trục");
    expect(phuongAnTheoHang({ paRows, lich, hang: "Wire Rod" }).map((x) => x.thiet_bi)).toEqual(["cầu trục + xe nâng", "Khu thép cuộn"]);
    expect(phuongAnTheoHang({ paRows, lich, hang: "" }).length).toBe(4);
    expect(phuongAnTheoHang({ paRows, lich, hang: "HRC" })).toEqual([]);
  });
  it("CCDC của bãi: bỏ cổng trục, ưu tiên công năng đúng loại hàng", () => {
    const ccdc = [
      { nhom: "bai", khu: "C1", ten: "Cổng trục 40T, khẩu độ ray 40m", cong_nang: "Hàng tổng hợp" },
      { nhom: "bai", khu: "C1", ten: "Móc U", cong_nang: "Làm hàng HRC" },
      { nhom: "bai", khu: "C1", ten: "Móc C", cong_nang: "Làm hàng HRC" },
      { nhom: "bai", khu: "C1", ten: "Giá cẩu phôi", cong_nang: "Làm hàng phôi tấm" },
      { nhom: "bai", khu: "F", ten: "Mâm từ đơn KMD", cong_nang: "" },
      { nhom: "cang", khu: "Hàng rời", ten: "Gầu X", cong_nang: "" }];
    expect(ccdcCuaBai(ccdc, "Bãi C1 CTH", "HRC", "Cổng trục")).toBe("Móc U, Móc C");
    expect(ccdcCuaBai(ccdc, "Bãi C1", "Slab", "Cổng trục")).toBe("Móc U, Móc C, Giá cẩu phôi");
    expect(ccdcCuaBai(ccdc, "Kho F", "Wire Rod", "")).toBe("Mâm từ đơn KMD");
    expect(ccdcCuaBai(ccdc, "", "HRC", "")).toBe("");
  });
});
