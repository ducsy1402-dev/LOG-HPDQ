import { describe, it, expect } from "vitest";
import { phanTichViTri, viTriLop, sucChuaLine, CUON_MOI_PALLET, chuanNgay, soNgay, bacTuoi, doanCot, docCuon, dungSoDo, cuonTonLau, canhBaoViTri, nhomViTriKhac, doiSoatCuon } from "./hspm";

const HOM_NAY = "2026-12-22";
describe("mã vị trí HSPM", () => {
  it("đọc HA01X01 và các cách viết khác", () => {
    expect(phanTichViTri("HA01X01")).toMatchObject({ gian: "A", line: 1, lop: "X", vt: 1, ma: "HA01X01" });
    expect(phanTichViTri(" ha1y2 ")).toMatchObject({ ma: "HA01Y02" });
    expect(phanTichViTri("H-B-12-Z-05").ma).toBe("HB12Z05");
    expect(phanTichViTri("A01X01")).toBeNull(); expect(phanTichViTri("KB03X05")).toBeNull();   // thiếu chữ H: kho khác (K…, N…)
    expect(phanTichViTri("HAR01X05")).toMatchObject({ gian: "AR", line: 1, lop: "X", vt: 5, ma: "HAR01X05" });   // gian Ray
    expect(phanTichViTri("hd18Y82")).toMatchObject({ ma: "HD18Y82" });
    expect(phanTichViTri("Z22.B32")).toBeNull(); expect(phanTichViTri("HC4.02")).toBeNull(); expect(phanTichViTri("NF02")).toBeNull(); expect(phanTichViTri("")).toBeNull(); expect(phanTichViTri("HA00X01")).toBeNull();
  });
  it("số vị trí mỗi lớp của line p pallet (kim tự tháp)", () => {
    expect(viTriLop("X", 12)).toHaveLength(12); expect(viTriLop("X", 12).at(-1)).toBe(23);   // X01…X23
    expect(viTriLop("Y", 12)).toEqual([2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22]);              // Y02…Y22
    expect(viTriLop("Z", 12)).toEqual([3, 5, 7, 9, 11, 13, 15, 17, 19, 21]);                  // Z03…Z21
    expect(sucChuaLine(16)).toBe(16 + 15 + 14);
    expect(sucChuaLine(16 * CUON_MOI_PALLET)).toBe(141);                         // A1: 16 pallet × 3 cột → 141 cuộn/line (bảng sức chứa: 1.269 cuộn / 9 line)
  });
});
describe("ngày và tuổi lưu chứa", () => {
  it("chuẩn hóa ngày", () => {
    expect(chuanNgay("07/11/2026")).toBe("2026-11-07"); expect(chuanNgay("2026-11-7")).toBe("2026-11-07");
    expect(chuanNgay(new Date(2026, 10, 7))).toBe("2026-11-07"); expect(chuanNgay(46333)).toBe("2026-11-07"); expect(chuanNgay("abc")).toBeNull();
  });
  it("số ngày và bậc tuổi", () => {
    expect(soNgay("2026-11-22", HOM_NAY)).toBe(30); expect(soNgay(null, HOM_NAY)).toBeNull();
    expect([5, 30, 59, 60, 89, 90, 400].map((t) => bacTuoi(t))).toEqual([0, 1, 1, 2, 2, 3, 3]); expect(bacTuoi(null)).toBeNull();
  });
});
describe("đọc file tồn SAP", () => {
  it("đoán cột theo tiêu đề và đổi kg → tấn", () => {
    const td = ["Plant", "ID Cuộn Bó", "Vị trí", "Khối lượng", "Ngày nhập kho", "Material Description"];
    const a = doanCot(td); expect(a).toMatchObject({ id: 1, viTri: 2, kg: 3, ngay: 4, hang: 5 });   // "Material Description" được chọn, không phải cột "Material"
    expect(doanCot(["Material", "Material Description", "Nhóm", "ID Cuộn Bó", "Vị trí", "Khối lượng", "Ngày sản xuất"])).toMatchObject({ id: 3, viTri: 4, kg: 5, ngay: 6, hang: 1 });   // đúng tiêu đề file SAP HSPM
    const c = docCuon([["1000", "C1", "HA01X01", 23100, "01/11/2026", "Thép cuộn cán nóng SAE1006"], ["1000", "", "", 0, "", ""]], a);
    expect(c).toEqual([{ i: "C1", v: "HA01X01", k: 23100, n: "2026-11-01", h: "Thép cuộn cán nóng SAE1006", t: 23.1 }]);
    expect(docCuon([["x", "C2", "HA01X03", 23.5, "", ""]], a)[0].t).toBe(23.5);   // đã là tấn
  });
});
describe("dựng sơ đồ", () => {
  const cu = (i, v, n, t = 23) => ({ i, v, t, n, h: "HRC" });
  const so = dungSoDo([
    cu("C1", "HA01X01", "2026-12-20"), cu("C2", "HA01Y02", "2026-10-01"), cu("C3", "HA01X03", "2026-11-10"),
    cu("D1", "HA01X05", "2026-12-01"), cu("D2", "HA01X05", "2026-12-02"),       // trùng vị trí
    cu("E1", "HZ99X01", "2026-12-01"),                                           // gian / line ngoài cấu trúc
    cu("F1", "HA01X02", "2026-12-01"),                                           // X chẵn: không có trong sơ đồ
    cu("G1", "rác", "2026-12-01"), cu("H1", "", "2026-12-01"), cu("N1", "HA01Z03", null),
  ], { homNay: HOM_NAY });
  const g = so.gian[0], l1 = g.khu[0].lines[0];
  it("khung theo bảng sức chứa: số line, số vị trí", () => {
    expect(g.khu.map((k) => k.lines.length)).toEqual([9, 9, 12, 9]);
    expect(l1.ma).toBe("HA01"); expect(l1.soO).toBe(141);                        // A1: 16 pallet × 3 cột: 48 + 47 + 46
    expect(g.khu[2].lines[0].soO).toBe(71);                                       // A3 chỉ có hai lớp: 36 + 35 (bảng sức chứa: 852 / 12 line)
    expect(so.gian.find((x) => x.ma === "AR").khu.map((k) => k.lines[0].soO)).toEqual([95, 89, 77]);   // Gian Ray: 285 / 267 / 231 cuộn ÷ 3 line
    expect(g.khu[1].lines[0].line).toBe(10);                                      // đánh số liên tiếp
    expect(so.gian.slice(0, 4).map((x) => x.ma)).toEqual(["A", "B", "C", "D"]);   // A–D từ trên xuống
  });
  it("ô có cuộn, trống, tuổi", () => {
    expect(l1.o.X[0].cuon.i).toBe("C1"); expect(l1.o.X[0].cuon.bac).toBe(0);
    expect(l1.o.Y[0].cuon).toMatchObject({ i: "C2", tuoi: 82, bac: 2 });
    expect(l1.o.X[3].cuon).toBeNull();                                            // X07 trống
    expect(l1.o.Z[0].cuon.bac).toBeNull();                                        // không có ngày
    expect(l1.coCuon).toBe(5); expect(l1.lau).toBe(0);
  });
  it("vị trí trùng, sai quy định, kho khác, không vị trí được tách riêng", () => {
    expect(so.trung.map((t) => [t.ma, t.cuon.length])).toEqual([["HA01X05", 2]]); expect(l1.o.X[2].trung).toBe(1);
    expect(so.ngoai.map((x) => x.i)).toEqual(["F1"]);                              // giống mã HSPM nhưng X chẵn
    expect(so.khac.map((x) => x.i)).toEqual(["G1", "H1"]);                         // "rác": không phải mã HSPM (kho khác) → chỉ báo số lượng; H1 chưa có vị trí: theo ID xếp vào HRC1 / HRC2 (anh Sỹ 29/12/2026), không thuộc HSPM
    expect(so.khongViTri).toEqual([]);
    expect(dungSoDo([cu("Q", "HB05X548", null)], { homNay: HOM_NAY }).ngoai).toHaveLength(1);   // vị trí quá lớn: ghi sai, không làm sơ đồ giãn ra
  });
  it("vị trí ngoài cấu trúc: sơ đồ tự mở rộng, không mất cuộn", () => {
    const z = so.gian.find((x) => x.ma === "Z"); expect(z.tuDuLieu).toBe(true);
    expect(z.khu[0].lines[0]).toMatchObject({ line: 99, coCuon: 1 });
    expect(so.tong.coCuon).toBe(6);                                                // C1 C2 C3 D1 E1 N1 (D2 trùng vị trí D1 nên nằm ở danh sách trùng)
  });
  it("tổng, tìm theo ID, cuộn tồn lâu", () => {
    expect(so.tong.theoBac[0] + so.tong.theoBac[1] + so.tong.theoBac[2] + so.tong.theoBac[3] + so.tong.khongNgay).toBe(so.tong.coCuon);
    expect(so.theoId.get("c2").vt.ma).toBe("HA01Y02");
    const lau = dungSoDo([cu("L1", "HA02X01", "2026-01-01"), cu("L2", "HA02X03", "2026-06-01"), cu("M", "HA02X05", "2026-12-01")], { homNay: HOM_NAY });
    expect(cuonTonLau(lau).map((x) => [x.i, x.tuoi])).toEqual([["L1", 355], ["L2", 204]]);
  });
});
describe("danh sách cảnh báo vị trí", () => {
  const cu = (i, v, n = "2026-12-01") => ({ i, v, t: 23, n, h: "HRC" });
  const so = dungSoDo([
    cu("D1", "HA01X05"), cu("D2", "HA01X05"),                                   // trùng
    cu("S1", "HB05Y41"), cu("S2", "HB05Z01"), cu("S3", "HB05X548"),            // sai quy định
    cu("B1", "HA02X01"), cu("B2", "HA02X03"), cu("OK", "HA02Y02"),             // Y02 đủ hai ô đỡ X01, X03 → không cảnh báo
    cu("L1", "HA03Y02"),                                                        // lơ lửng: HA03X01, HA03X03 trống
    cu("N1", ""), cu("K1", "KB03X05"), cu("K2", "HC4.02"),
  ], { homNay: "2026-12-22" });
  const cb = canhBaoViTri(so), theo = (l) => cb.filter((x) => x.loai === l).map((x) => x.i).sort();
  it("phân loại đúng từng loại cảnh báo", () => {
    expect(theo("trung")).toEqual(["D1", "D2"]); expect(theo("sai")).toEqual(["S1", "S2", "S3"]); expect(theo("luLung")).toEqual(["L1"]);
    expect(theo("khongViTri")).toEqual([]); expect(theo("khac")).toEqual(["K1", "K2", "N1"]);   // N1 chưa có vị trí: thuộc HRC1 / HRC2 theo ID
  });
  it("gợi ý ô gần nhất hợp lệ và ô trống gần nhất", () => {
    const g = (i) => cb.find((x) => x.i === i && x.loai !== "luLung").goiY;
    expect(g("S1")).toContain("Y40 hoặc Y42"); expect(g("S2")).toContain("Z03");   // Z01 không hợp lệ → chỉ gợi ý Z03
    expect(g("S3")).toContain("tối đa 119"); expect(g("D2")).toMatch(/Ô trống gần nhất: HA01X0[37]/);
    expect(cb.find((x) => x.i === "D1" && x.loai === "trung").lyDo).toContain("đang vẽ trên sơ đồ");
  });
  it("gom vị trí khác theo dạng mã", () => {
    expect(nhomViTriKhac(so.khac).map((x) => x.dang).sort()).toEqual(["(trống)", "A9.9", "A9A9"]);     // KB03X05 → A9A9 · HC4.02 → A9.9 · chưa có vị trí → (trống)
  });
});

describe("đối soát số cuộn", () => {
  const cu = (i, v, t = 20) => ({ i, v, t, n: "2026-12-01", h: "HRC" });
  const so = dungSoDo([cu("A", "HA01X01"), cu("B", "HA01X03"), cu("C", "HA01X03", 21), cu("D", "HA01X03", 22), cu("E", "HB05Y41"), cu("F", "KB03X05"), cu("G", "HC4.02"), cu("H", ""), cu("I", "HA02X05")], { homNay: "2026-12-22" });
  it("mọi cuộn đọc được thuộc đúng một nhóm: tổng các nhóm = số cuộn lấy vào", () => {
    const r = doiSoatCuon(so), n = Object.fromEntries(r.nhom.map((x) => [x.k, x.n]));
    expect(r.tong).toBe(9); expect(r.khop).toBe(true);
    expect(n).toEqual({ ve: 3, trung: 2, sai: 1, khac: 3, khongViTri: 0 });   // A, B(đại diện ô X03), I vẽ được; C, D cùng ô X03
    expect(r.tongTan).toBeCloseTo(20 * 7 + 21 + 22, 5);                         // cộng tấn mọi nhóm = tấn mọi cuộn
  });
  it("số cuộn 'đã vẽ' bằng số cuộn của tổng toàn kho (không lệch với số cuộn có vị trí đúng quy định)", () => {
    const r = doiSoatCuon(so);
    expect(r.nhom[0].n).toBe(so.tong.coCuon);
    const dungDang = 5;   // A, B, C, D, I khớp dạng mã HA..X..; E sai quy định, F/G kho khác, H không vị trí
    expect(r.nhom[0].n + r.nhom[1].n).toBe(dungDang);
  });
});

