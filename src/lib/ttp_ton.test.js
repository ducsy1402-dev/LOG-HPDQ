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
  it("hàng TÊN KHÁC trong sổ kho của cùng gian / lô được đặt về 0 tại ngày SAP (không cộng trùng) khi gian / lô DÙNG SAP; có sổ kho từ ngày SAP thì lấy sổ kho", () => {
    const tonF02 = (gd) => tongHopKho({ khoBai, giaoDichDay: gd, hangHoa: [] }).dong.find((d) => d.ten_bai === "Kho F" && d.ten === "F02")?.ton;
    const cu = [{ id: 1, ngay: "2026-12-01", loai: "dau_ky", ten_bai: "Kho F", ten_khu: "F02", hang: "Thép thanh", so_luong: 100, do_thuc_te: 100, so_sach: 0 }]; // sổ cũ hơn SAP, hàng tên khác
    expect(tonF02([...cu, ...luotTonSAP(tonSAP, khoBai).luot])).toBeCloseTo(120, 6);                                   // không có giaoDich: SAP 20 + sổ 100 (cộng trùng)
    expect(tonF02([...cu, ...luotTonSAP(tonSAP, khoBai, { giaoDich: cu, hangHoa: [] }).luot])).toBeCloseTo(20, 6);      // dùng SAP: hàng tên khác về 0 → chỉ còn SAP
    const moi = [...cu, { id: 2, ngay: "2026-12-12", loai: "nhap", ten_bai: "Kho F", ten_khu: "F02", hang: "Thép thanh", so_luong: 7 }];
    expect(tonF02([...moi, ...luotTonSAP(tonSAP, khoBai, { giaoDich: moi, hangHoa: [] }).luot])).toBeCloseTo(107, 6);   // có sổ kho sau ngày SAP: lấy sổ kho (100 + 7), SAP bỏ
  });
});

describe("LẤY MỘT TRONG HAI, KHÔNG CỘNG DỒN: tồn SAP (Sơ đồ cuộn) hoặc sổ kho (anh Sỹ 30/12/2026)", () => {
  const tonF01 = (gd) => tongHopKho({ khoBai, giaoDichDay: gd, hangHoa: [] }).dong.find((d) => d.ten_bai === "Kho F" && d.ten === "F01")?.ton;
  const tonF02 = (gd) => tongHopKho({ khoBai, giaoDichDay: gd, hangHoa: [] }).dong.find((d) => d.ten_bai === "Kho F" && d.ten === "F02")?.ton;
  const so = [
    { id: 1, ngay: "2026-12-05", loai: "nhap", ten_bai: "Kho F", ten_khu: "F01", hang: "Thép cuộn", so_luong: 999 },     // cũ hơn SAP
    { id: 2, ngay: "2026-12-12", loai: "nhap", ten_bai: "Kho F", ten_khu: "F01", hang: "Thép cuộn", so_luong: 30 },      // sau SAP
    { id: 3, ngay: "2026-12-13", loai: "xuat", ten_bai: "Kho F", ten_khu: "F01", hang: "Thép cuộn", so_luong: 10 },
  ];
  it("gian / lô có ghi sổ kho SAU ngày SAP: dùng SỔ KHO, bỏ hẳn SAP của gian / lô đó (không còn 150 + 30 − 10)", () => {
    const { luot, dungSoKho } = luotTonSAP(tonSAP, khoBai, { giaoDich: so });
    expect(luot.find((l) => l.ten_khu === "F01")).toBeUndefined();                  // không có lượt SAP cho F01
    expect(dungSoKho.map((x) => x.gianLo)).toEqual(["F01", "F01"]);                // hai dòng SAP của F01 được nhường cho sổ kho
    expect(tonF01([...so, ...luot])).toBeCloseTo(999 + 30 - 10, 6);                 // chỉ số của sổ kho
    expect(luot.find((l) => l.ten_khu === "F02")).toMatchObject({ so_luong: 20 });  // gian / lô khác không có sổ kho mới: vẫn dùng SAP
    expect(tonF02([...so, ...luot])).toBeCloseTo(20, 6);
  });
  it("gian / lô chỉ có sổ kho CŨ HƠN ngày SAP: dùng SAP (số sổ kho cũ không cộng vào)", () => {
    const { luot, dungSoKho } = luotTonSAP(tonSAP, khoBai, { giaoDich: [so[0]] });
    expect(dungSoKho).toEqual([]); expect(tonF01([so[0], ...luot])).toBeCloseTo(150, 6);
  });
  it("sổ kho ghi ĐÚNG NGÀY tồn SAP cũng tính là có sổ kho: lấy sổ kho, không cộng vào SAP", () => {
    const cungNgay = [{ id: 9, ngay: "2026-12-10", loai: "nhap", ten_bai: "Kho F", ten_khu: "F01", hang: "Thép cuộn", so_luong: 5 }];
    const { luot, dungSoKho } = luotTonSAP(tonSAP, khoBai, { giaoDich: cungNgay });
    expect(dungSoKho).toHaveLength(2); expect(tonF01([...cungNgay, ...luot])).toBeCloseTo(5, 6);
  });
  it("gian / lô đang lấy sổ kho không bị trừ xuất thực tế SAP; gian / lô dùng SAP vẫn bị trừ", () => {
    const sap = { ...tonSAP, xuat: { "2026-12-11": { rows: [{ bai: "Kho F", gianLo: "F01", desc: "Thép cuộn tròn phi 6", kg: 8000 }, { bai: "Kho F", gianLo: "F02", desc: "Thép thanh D10", kg: 2000 }], chuaTim: { dong: 0, kg: 0 } } } };
    const { luot, xuat } = luotTonSAP(sap, khoBai, { giaoDich: so });
    expect(luot.filter((l) => l.loai === "xuat").map((l) => [l.ten_khu, l.so_luong])).toEqual([["F02", 2]]);
    expect(xuat.tBoQua).toBeCloseTo(8, 6); expect(tonF02([...so, ...luot])).toBeCloseTo(18, 6);
  });
  it("màn hình Đối chiếu cần SAP nguyên số: khongNhuongSoKho giữ cả gian / lô đã có sổ kho mới", () => {
    const { luot, dungSoKho } = luotTonSAP(tonSAP, khoBai, { giaoDich: so, khongNhuongSoKho: true });
    expect(luot.find((l) => l.ten_khu === "F01")).toMatchObject({ so_luong: 150 }); expect(dungSoKho).toEqual([]);
  });
});

