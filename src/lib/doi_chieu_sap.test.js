import { describe, it, expect } from "vitest";
import { doiChieuSAP } from "./doiChieuSAP";
import { luotTonSAP } from "./ttpTon";
import { tongHopKho } from "./kho";

const khoBai = [
  { id: 1, ten_bai: "Kho F", ten_khu: "F01", hang: "Thép cuộn", loai_kho: "thanh_pham", kieu_bai: "co_dinh_hang", dien_tich: 100 },
  { id: 2, ten_bai: "Kho F", ten_khu: "F02", hang: null, loai_kho: "thanh_pham", kieu_bai: "tu_do", dien_tich: 100 },
  { id: 3, ten_bai: "Kho F", ten_khu: "Gian CD khu 1/F03", hang: null, loai_kho: "thanh_pham", kieu_bai: "tu_do", dien_tich: 100 },
  { id: 4, ten_bai: "Kho F", ten_khu: "F04", hang: null, loai_kho: "thanh_pham", kieu_bai: "tu_do", dien_tich: 100 },
];
const sổ = (o) => ({ id: Math.random(), ca: null, nguon: null, ghi_chu: null, ...o });
const giaoDichAll = [
  sổ({ ngay: "2026-12-01", loai: "dau_ky", ten_bai: "Kho F", ten_khu: "F01", hang: "Thép cuộn", so_luong: 150, do_thuc_te: 150, so_sach: 0 }),
  sổ({ ngay: "2026-12-01", loai: "dau_ky", ten_bai: "Kho F", ten_khu: "F02", hang: "Thép thanh", so_luong: 100, do_thuc_te: 100, so_sach: 0 }),
  sổ({ ngay: "2026-12-01", loai: "dau_ky", ten_bai: "Kho F", ten_khu: "F04", hang: "Thép thanh", so_luong: 40, do_thuc_te: 40, so_sach: 0 }),
  sổ({ ngay: "2026-12-12", loai: "nhap", ten_bai: "Kho F", ten_khu: "F02", hang: "Thép thanh", so_luong: 7 }),
];
const tonSAP = { ngay: "2026-12-10", rows: [
  { bai: "Kho F", gianLo: "F01", desc: "Thép cuộn tròn phi 6", kg: 150200 },       // lệch 0,2 t: khớp
  { bai: "Kho F", gianLo: "F02", desc: "Thép thanh D10", kg: 90000 },               // sổ 107 sau khi nhập thêm → "sau SAP"
  { bai: "Kho F", gianLo: "Gian CD khu 1/F03", desc: "Thép thanh D12", kg: 30000 },  // sổ chưa có → lệch 30 t
  { bai: "Kho H", gianLo: "Gian IJ Khu 22/H1", desc: "y", kg: 5000 },              // chưa khai báo
  { bai: "Kho F", gianLo: "Gian XY Khu 9/F03", desc: "z", kg: 2000 },              // chưa khai báo nhưng gần giống F03
], xuat: {
  "2026-12-11": { rows: [{ bai: "Kho F", gianLo: "F01", desc: "Thép cuộn tròn phi 6", kg: 20000 }, { bai: "Kho F", gianLo: "F02", desc: "Thép thanh D10", kg: 10000 }, { bai: "", gianLo: "Gian IJ Khu 22/H1", desc: "y", kg: 1000 }], chuaTim: { dong: 2, kg: 3000 } },
  "2026-12-05": { rows: [{ bai: "Kho F", gianLo: "F01", desc: "x", kg: 99000 }], chuaTim: { dong: 0, kg: 0 } },   // trước ngày SAP: bỏ
} };
const soXuat = [sổ({ ngay: "2026-12-11", loai: "xuat", ten_bai: "Kho F", ten_khu: "F02", hang: "Thép thanh", so_luong: 4 })]; // sổ kho đã điền xuất F02 ngày 11

function chay() {
  const gdAll = [...giaoDichAll, ...soXuat];
  const goc = tongHopKho({ khoBai, giaoDichDay: gdAll, hangHoa: [], now: Date.parse("2026-12-19") });
  const kho = tongHopKho({ khoBai, giaoDichDay: [...gdAll, ...luotTonSAP(tonSAP, goc.dong, { giaoDich: gdAll, hangHoa: [] }).luot], hangHoa: [], now: Date.parse("2026-12-19") });
  return doiChieuSAP({ tonSAP, kho, giaoDichAll: gdAll });
}

describe("Đối chiếu tồn SAP với sổ kho", () => {
  const r = chay();
  it("tổng hợp: số dòng, tấn SAP, tấn đã khớp và chưa khớp", () => {
    expect(r.coSAP).toBe(true); expect(r.ngay).toBe("2026-12-10"); expect(r.soDong).toBe(5);
    expect(r.tongSAP).toBeCloseTo(277.2, 3); expect(r.tongKhop).toBeCloseTo(270.2, 3); expect(r.tongChuaKhop).toBeCloseTo(7, 3);
  });
  it("trạng thái từng gian / lô", () => {
    const t = (k) => r.rows.find((x) => x.ten === k);
    expect(t("F01")).toMatchObject({ tt: "khop", sap: 150.2, so: 150, xuat: 20, hien: 130.2 });   // xuất SAP ngày 11 trừ 20 t
    expect(t("F02")).toMatchObject({ tt: "sau_sap", sap: 90, so: 103, xuat: 0, hien: 103 });      // F02 có sổ kho sau ngày SAP → hiện tại LẤY SỔ KHO (100 + 7 − 4 = 103), không cộng vào SAP; so với SAP 90 là "sau SAP"
    expect(t("Gian CD khu 1/F03")).toMatchObject({ tt: "lech", sap: 30, so: 0 });
    expect(t("F04")).toMatchObject({ tt: "khong_sap", sap: null, so: 40 });
    expect(r.dem).toEqual({ khop: 1, lech: 1, sau_sap: 1, khong_sap: 1 });
    expect(r.rows[0].tt).toBe("lech");  // gian / lô lệch xếp đầu
  });
  it("dòng chưa khớp được gộp và có gợi ý gian / lô gần giống", () => {
    expect(r.chuaKhop.map((c) => c.gianLo).sort()).toEqual(["Gian IJ Khu 22/H1", "Gian XY Khu 9/F03"]);
    expect(r.chuaKhop.find((c) => c.gianLo === "Gian XY Khu 9/F03").goiY[0]).toBe("Kho F › Gian CD khu 1/F03");
    expect(r.chuaKhop.find((c) => c.gianLo === "Gian IJ Khu 22/H1").goiY).toEqual([]);
  });
  it("xuất kho thực tế SAP: trừ vào tồn, bỏ ngày trước ngày SAP, bỏ gian / lô sổ kho đã điền xuất, báo dòng chưa khớp / không thấy ID", () => {
    expect(r.xuat).toMatchObject({ co: true, ngay: ["2026-12-11"], t: 20, tBoQua: 10, tChuaKhop: 1, chuaTimDong: 2, chuaTimT: 3 });
    expect(r.xuat.chuaKhop[0].gianLo).toBe("Gian IJ Khu 22/H1");
  });
  it("chưa nhập file SAP có Gian/lô thì báo chưa có", () => {
    expect(doiChieuSAP({ tonSAP: null, kho: null, giaoDichAll: [] }).coSAP).toBe(false);
  });
});
