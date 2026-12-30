import { describe, it, expect } from "vitest";
import { luotTonSAP } from "./ttpTon";
import { tongHopKho } from "./kho";

const khoBai = [
  { id: 1, ten_bai: "Kho F", ten_khu: "F01", hang: "Thép cuộn", loai_kho: "thanh_pham", kieu_bai: "co_dinh_hang", dien_tich: 100 },
  { id: 2, ten_bai: "Kho F", ten_khu: "F02", hang: null, loai_kho: "thanh_pham", kieu_bai: "tu_do", dien_tich: 100 },
  { id: 3, ten_bai: "Kho G", ten_khu: "F01", hang: "Thép thanh", loai_kho: "thanh_pham", kieu_bai: "co_dinh_hang", dien_tich: 100 },
];
const tonSAP = { ngay: "2026-12-10", rows: [
  { bai: "Kho F", gianLo: "F01", desc: "Thép cuộn tròn phi 6", kg: 100000 },
  { bai: "Kho F", gianLo: "F01", desc: "Thép cuộn tròn phi 8", kg: 50000 },
  { bai: "Kho F", gianLo: "F02", desc: "Thép thanh D10", kg: 20000 },
  { bai: "", gianLo: "F01", desc: "x", kg: 1000 },      // trùng tên ở hai bãi, không ghi bãi
  { bai: "Kho H", gianLo: "H1", desc: "y", kg: 5000 },    // chưa khai báo
] };

describe("Tồn SAP theo Gian/lô → tồn đầu kỳ của sổ kho", () => {
  it("gộp theo gian / lô, gian cố định hàng dùng tên hàng đã khai; dòng không khớp được báo", () => {
    const { luot, chuaKhop } = luotTonSAP(tonSAP, khoBai);
    const f01 = luot.find((l) => l.ten_khu === "F01");
    expect(f01).toMatchObject({ ten_bai: "Kho F", hang: "Thép cuộn", loai: "dau_ky", so_luong: 150, do_thuc_te: 150, ngay: "2026-12-10" });
    expect(luot.find((l) => l.ten_khu === "F02")).toMatchObject({ hang: "Thép thanh D10", so_luong: 20 });
    expect(chuaKhop.map((c) => c.gianLo).sort()).toEqual(["F01", "H1"]);
  });
  it("chưa có cột Gian/lô hoặc chưa nhập file thì không có lượt nào", () => {
    expect(luotTonSAP({ ngay: "2026-12-10", rows: [{ gianLo: "", desc: "x", kg: 5 }] }, khoBai).luot).toEqual([]);
    expect(luotTonSAP(null, khoBai).luot).toEqual([]);
  });
  it("vào bộ máy tồn: SAP là tồn đầu; nhập sau ngày SAP cộng thêm; khai tồn đầu sổ kho mới hơn thay số SAP; lượt cũ hơn SAP bị bỏ", () => {
    const { luot } = luotTonSAP(tonSAP, khoBai);
    const so = [
      { id: 1, ngay: "2026-12-05", loai: "nhap", ten_bai: "Kho F", ten_khu: "F01", hang: "Thép cuộn", so_luong: 999 },     // cũ hơn SAP: bỏ
      { id: 2, ngay: "2026-12-12", loai: "nhap", ten_bai: "Kho F", ten_khu: "F01", hang: "Thép cuộn", so_luong: 30 },      // sau SAP: cộng
      { id: 3, ngay: "2026-12-13", loai: "xuat", ten_bai: "Kho F", ten_khu: "F01", hang: "Thép cuộn", so_luong: 10 },
    ];
    const tonF01 = (gd) => tongHopKho({ khoBai, giaoDichDay: gd, hangHoa: [] }).dong.find((d) => d.ten_bai === "Kho F" && d.ten === "F01")?.ton;
    expect(tonF01([...so, ...luot])).toBeCloseTo(170, 6);        // 150 + 30 − 10
    const khai = [...so, ...luot, { id: 4, ngay: "2026-12-14", loai: "dau_ky", ten_bai: "Kho F", ten_khu: "F01", hang: "Thép cuộn", so_luong: 0, do_thuc_te: 200, so_sach: 0 }];
    expect(tonF01(khai)).toBeCloseTo(200, 6);                      // khai ở sổ kho mới hơn → lấy sổ kho
    expect(tonF01(so)).toBeCloseTo(1019, 6);                       // chưa có SAP: sổ như cũ (999 + 30 − 10)
  });
  it("hàng TÊN KHÁC trong sổ kho của cùng gian / lô được đặt về 0 tại ngày SAP (không cộng trùng); nhập sau ngày SAP vẫn cộng", () => {
    const so = [
      { id: 1, ngay: "2026-12-01", loai: "dau_ky", ten_bai: "Kho F", ten_khu: "F02", hang: "Thép thanh", so_luong: 100, do_thuc_te: 100, so_sach: 0 },
      { id: 2, ngay: "2026-12-12", loai: "nhap", ten_bai: "Kho F", ten_khu: "F02", hang: "Thép thanh", so_luong: 7 },
    ];
    const tonF02 = (gd) => tongHopKho({ khoBai, giaoDichDay: gd, hangHoa: [] }).dong.find((d) => d.ten_bai === "Kho F" && d.ten === "F02")?.ton;
    const cu = luotTonSAP(tonSAP, khoBai).luot, moi = luotTonSAP(tonSAP, khoBai, { giaoDich: so, hangHoa: [] }).luot;
    expect(tonF02([...so, ...cu])).toBeCloseTo(127, 6);   // SAP "Thép thanh D10" 20 + sổ 107: cộng trùng
    expect(tonF02([...so, ...moi])).toBeCloseTo(27, 6);   // SAP 20 + 7 nhập sau ngày SAP
  });
});
