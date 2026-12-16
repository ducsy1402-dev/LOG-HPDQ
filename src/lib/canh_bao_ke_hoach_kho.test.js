import { describe, it, expect } from "vitest";
import { tongHopKho, canhBaoKeHoachKho } from "./kho";

const now = new Date(2026, 11, 16, 12).getTime();
const HH = [{ loai_hang: "HRC", nhom: "Thép", ti_trong: 1.5 }];
const dung = (ton, sucTay = 1000) => tongHopKho({
  khoBai: [{ id: 1, ten_bai: "Kho G", ten_khu: "G1", loai_kho: "thanh_pham", hang: "HRC", suc_chua_tay: sucTay }],
  khoTon: [{ ten_bai: "Kho G", ten_khu: "G1", hang: "HRC", so_lo: "", ton }], giaoDich: [], hangHoa: HH, now,
});
const kh = (huong, khoi_luong) => ({ ten_bai: "Kho G", ten_khu: "G1", hang: "HRC", huong, loai_ky: "thang", ky: "2026-12", khoi_luong });

describe("cảnh báo theo kế hoạch kho", () => {
  it("kế hoạch nhập làm vượt sức chứa", () => {
    const th = dung(500), cb = canhBaoKeHoachKho(th, [kh("nhap", 3100)], { now });
    expect(cb.map((c) => c.ma)).toEqual(["kh_vuot"]);
  });
  it("kế hoạch xuất vượt tồn dự kiến", () => {
    const th = dung(100), cb = canhBaoKeHoachKho(th, [kh("xuat", 3100)], { now });
    expect(cb.map((c) => c.ma)).toEqual(["kh_xuat_vuot"]);
  });
  it("trong sức chứa, không có kế hoạch, hoặc đã vượt sẵn thì không báo", () => {
    expect(canhBaoKeHoachKho(dung(500), [kh("nhap", 100)], { now })).toEqual([]);
    expect(canhBaoKeHoachKho(dung(500), [], { now })).toEqual([]);
    expect(canhBaoKeHoachKho(dung(1500), [kh("nhap", 3100)], { now })).toEqual([]);
  });
});
