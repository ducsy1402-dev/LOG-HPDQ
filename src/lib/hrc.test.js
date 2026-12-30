import { describe, it, expect } from "vitest";
import { dungSoDo, doiSoatCuon, canhBaoViTri, khoTheoId } from "./hspm";
import { KHO_HRC1, KHO_HRC2, DS_KHO, khoTheoMa, BO_CUC_HRC1, BO_CUC_HRC2 } from "./hrc";
import { boCucKho } from "./hspm2d";

const cu = (i, v, n = "2026-12-01") => ({ i, v, t: 23, n, h: "HRC" });
const HN = "2026-12-22";

describe("kho HRC: chọn kho cho cuộn chưa có vị trí theo chữ đầu của ID", () => {
  it("A, C, D → HRC1; còn lại → HRC2", () => {
    expect(["A1", "C1", "D1", "a1"].map(khoTheoId)).toEqual(["HRC1", "HRC1", "HRC1", "HRC1"]);
    expect(["K1", "I1", "E1", "H1", "N1", "", null].map(khoTheoId)).toEqual(Array(7).fill("HRC2"));
  });
  it("cuộn không vị trí chỉ nằm ở MỘT kho, không bao giờ ở HSPM", () => {
    const ds = [cu("A9", ""), cu("K9", "")];
    expect(dungSoDo(ds, { homNay: HN, kho: KHO_HRC1 }).khongViTri.map((x) => x.i)).toEqual(["A9"]);
    expect(dungSoDo(ds, { homNay: HN, kho: KHO_HRC2 }).khongViTri.map((x) => x.i)).toEqual(["K9"]);
    expect(dungSoDo(ds, { homNay: HN }).khongViTri).toEqual([]);
  });
});

describe("kho HRC2: khu N, 3 lớp, sức chứa theo bản vẽ", () => {
  const so = dungSoDo([cu("K1", "NB01X05"), cu("K2", "NB01Y06"), cu("K3", "NB01Z07"), cu("K4", "NB01X05"), cu("K5", "NB01X02"), cu("K6", "NB02X99")], { homNay: HN, kho: KHO_HRC2 });
  const nb1 = so.lineCua("NB", 1), nb2 = so.lineCua("NB", 2);
  it("line NB01 ghi 69 cuộn (2 lớp) = 35 cột; NB02 ghi 77 = 39 cột; thêm lớp Z", () => {
    expect([nb1.p, nb2.p]).toEqual([35, 39]);
    expect([nb1.o.X.length, nb1.o.Y.length, nb1.o.Z.length]).toEqual([35, 34, 33]); expect(nb1.o.X.length + nb1.o.Y.length).toBe(69);
    expect(nb2.o.X.length + nb2.o.Y.length).toBe(77);
  });
  it("mỗi line dài theo sức chứa riêng (không cân bằng như HSPM)", () => { expect(nb1.p).not.toBe(nb2.p); });
  it("cuộn đúng vị trí được vẽ, trùng và sai quy định tách riêng", () => {
    expect(so.theoMa.get("NB01X05").i).toBe("K1"); expect(so.theoId.get("k2").vt.ma).toBe("NB01Y06");
    expect(so.trung.map((t) => [t.ma, t.cuon.length])).toEqual([["NB01X05", 2]]);
    expect(so.ngoai.map((x) => x.i).sort()).toEqual(["K5", "K6"]);                       // X02 chẵn; NB02X99 vượt sức chứa (tối đa X77)
    expect(so.ngoai.find((x) => x.i === "K6").lyDo).toContain("vượt sức chứa");
    expect(so.theoId.get("k6").vt).toBeUndefined();                                      // cuộn sai không được định vị vào ô
  });
  it("ray: một line một lớp X, số cột bằng line dài nhất của gian; mã NDRAYX101, NF Ray21, RAY NG07", () => {
    const r = dungSoDo([cu("K1", "NDRAYX101"), cu("K2", "NF Ray21"), cu("K3", "RAY NG07"), cu("K4", "NGray09"), cu("K5", "NDRAYY05")], { homNay: HN, kho: KHO_HRC2 });
    expect(r.theoMa.get("NDRAYX101").i).toBe("K1"); expect(r.theoMa.get("NFRAYX21").i).toBe("K2"); expect(r.theoMa.get("NGRAYX07").i).toBe("K3"); expect(r.theoMa.get("NGRAYX09").i).toBe("K4");
    expect(r.ngoai.map((x) => x.i)).toEqual(["K5"]);                                      // ray chỉ có lớp X
    const nd = r.gian.find((g) => g.ma === "NDRAY"); expect(nd.nam).toEqual({ gian: "ND" });
    expect(nd.khu[0].lines).toHaveLength(1); expect(nd.khu[0].lines[0].p).toBe(66); expect(nd.o).toBe(66);
    expect(r.gian.find((g) => g.ma === "NFRAY").o).toBe(46);
  });
  it("mã chỉ ghi tới line (ND02), hậu tố (…CXL), vị trí không giống mã kho nào (HC4.02, A2, B1) → Sai quy định của kho theo ID", () => {
    const ds = [cu("K1", "ND02"), cu("K2", "NB05Y32 CXL"), cu("K3", "HC4.02"), cu("A1", "A2"), cu("D1", "B1"), cu("K4", "HDKVT16H05")];
    const h2 = dungSoDo(ds, { homNay: HN, kho: KHO_HRC2 }), h1 = dungSoDo(ds, { homNay: HN, kho: KHO_HRC1 });
    expect(h2.ngoai.map((x) => x.i).sort()).toEqual(["K1", "K2", "K3", "K4"]); expect(h1.ngoai.map((x) => x.i).sort()).toEqual(["A1", "D1"]);
    expect(h2.tong.coCuon).toBe(0);
  });
  it("vị trí thuộc kho khác là 'kho / khu khác'", () => {
    const r = dungSoDo([cu("X1", "KB03X05"), cu("X2", "HA01X01")], { homNay: HN, kho: KHO_HRC2 });
    expect(r.khac.map((x) => x.i)).toEqual(["X1", "X2"]); expect(r.ngoai).toEqual([]);
  });
});

describe("kho HRC1: gian KA, KB, KC, KB4 và ray", () => {
  const so = dungSoDo([cu("A1", "KA10X03"), cu("A2", "KA10Y04"), cu("A3", "KA10Z05"), cu("A4", "KB19X01"), cu("A5", "KC01X27")], { homNay: HN, kho: KHO_HRC1 });
  it("p = số 'lớp 1' của bản vẽ: KA10 → 23 cột (X 23 + Y 22 + Z 21 = 66)", () => {
    const l = so.lineCua("KA", 10); expect(l.p).toBe(23); expect([l.o.X.length, l.o.Y.length, l.o.Z.length]).toEqual([23, 22, 21]); expect(l.soO).toBe(66);
    expect(so.lineCua("KB", 24).p).toBe(8); expect(so.lineCua("KB", 12).p).toBe(21); expect(so.lineCua("KA", 1).p).toBe(4);
  });
  it("khu 2 của KA và KC là nhà máy: KA10–KA18 và KC10–KC18 là khu 3", () => {
    for (const g of ["KA", "KC"]) expect(so.gian.find((x) => x.ma === g).khu.map((k) => k.so)).toEqual([1, 3]);
    expect(so.gian.find((x) => x.ma === "KB").khu.map((k) => k.so)).toEqual([1, 2, 3]);
  });
  it("sức chứa theo bản vẽ: KA01 = 9 (3 lớp), KA05 = 57; KC01X27 vượt sức chứa → Sai quy định", () => {
    expect(so.lineCua("KA", 1).soO).toBe(9); expect(so.lineCua("KA", 5).soO).toBe(57); expect(so.lineCua("KB", 24).soO).toBe(21);
    expect(so.ngoai.map((x) => x.i)).toEqual(["A5"]); expect(so.tong.coCuon).toBe(4);
  });
  it("cuộn ở khu K đúng nguyên tắc vẽ vào HRC1 dù ID bắt đầu chữ nào", () => {
    const r = dungSoDo([cu("E1", "KB03X05"), cu("K1", "KC12X01")], { homNay: HN, kho: KHO_HRC1 }); expect(r.tong.coCuon).toBe(2);
  });
  it("KB4: 6 dòng × 17 ô, cuộn chỉ ghi KB4 xếp lần lượt; hết lớp 1 thì lên lớp trên và có cảnh báo", () => {
    const b4 = Array.from({ length: 105 }, (_, i) => cu(`D${i}`, "KB4"));
    const r = dungSoDo(b4, { homNay: HN, kho: KHO_HRC1 }), g = r.gian.find((x) => x.ma === "KB4");
    expect(g.nam).toEqual({ gian: "KB" }); expect(g.khu[0].lines).toHaveLength(6); expect(g.khu[0].lines[0].o.X).toHaveLength(17);
    expect(r.theoId.get("d0").vt.ma).toBe("KB4.1X01"); expect(r.theoId.get("d17").vt.ma).toBe("KB4.2X01"); expect(r.theoId.get("d101").vt.ma).toBe("KB4.6X33");
    expect(r.theoId.get("d102").vt).toMatchObject({ lop: "Y", line: 1, vt: 2 });
    expect(r.vuot.map((x) => x.i)).toEqual(["D102", "D103", "D104"]);
    expect(canhBaoViTri(r).filter((x) => x.loai === "vuot")).toHaveLength(3); expect(r.tong.coCuon).toBe(105); expect(doiSoatCuon(r).khop).toBe(true);
    expect(dungSoDo([cu("D1", "KB4")], { homNay: HN, kho: KHO_HRC1 }).vuot).toEqual([]);   // 7 cuộn thực tế (SAP 30/11) nằm gọn trong lớp 1
  });
  it("ray HRC1: KA02RAY = gian KA, ray, khu 02; mỗi khu một line một lớp X, số cột bằng khu đó; xếp lần lượt", () => {
    const ds = [cu("A1", "KB03RAY"), cu("A2", "KB03Ray"), cu("A3", "KA02RAY"), cu("A4", "KA03RAY"), cu("A5", "KB02RAYX05"), cu("A6", "KB03RAYY05")];
    const r = dungSoDo(ds, { homNay: HN, kho: KHO_HRC1 }), kb = r.gian.find((g) => g.ma === "KBRAY");
    expect(kb.nam).toEqual({ gian: "KB" }); expect(kb.khu.map((k) => [k.so, k.lines[0].p])).toEqual([[1, 20], [2, 21], [3, 20]]);      // = số cột lớn nhất của khu KB1, KB2, KB3
    expect(r.theoId.get("a1").vt.ma).toBe("KB03RAYX01"); expect(r.theoId.get("a2").vt.ma).toBe("KB03RAYX03"); expect(r.theoId.get("a3").vt.ma).toBe("KA02RAYX01");
    expect(r.theoId.get("a4").vt.ma).toBe("KA03RAYX01"); expect(r.theoMa.get("KB02RAYX05").i).toBe("A5");
    expect(r.ngoai.map((x) => x.i)).toEqual(["A6"]);                                                                                 // ray chỉ có lớp X
    expect(r.gian.find((g) => g.ma === "KCRAY").o).toBe(61); expect(r.gian.find((g) => g.ma === "KARAY").o).toBe(61);                  // ray KA, KC có số cột bằng KB: 20 + 21 + 20
    const day = dungSoDo(Array.from({ length: 22 }, (_, i) => cu(`D${i}`, "KB03RAY")), { homNay: HN, kho: KHO_HRC1 });
    expect(day.ngoai).toHaveLength(2); expect(day.ngoai[0].lyDo).toContain("đã đầy");                                                // ray chỉ 20 ô lớp 1
  });
  it("đối soát: mọi cuộn thuộc đúng một nhóm ở cả 3 kho", () => {
    const ds = [cu("A1", "KA10X03"), cu("K1", "NB01X05"), cu("H1", "HA01X01"), cu("A2", ""), cu("K2", ""), cu("A3", "B1"), cu("K3", "ND02"), cu("A4", "KB4"), cu("A5", "KA10X03")];
    for (const kho of DS_KHO) { const r = doiSoatCuon(dungSoDo(ds, { homNay: HN, kho })); expect(r.tong).toBe(9); expect(r.khop).toBe(true); }
  });
});

describe("bố cục mặt bằng HRC", () => {
  const ds = [cu("A1", "KA10X03"), cu("A2", "KB19X01"), cu("A3", "KB4"), cu("A9", "KB03RAY"), cu("K1", "NB01X05"), cu("K2", "NDRAYX101"), cu("K3", "NG03X01")];
  const s1 = dungSoDo(ds, { homNay: HN, kho: KHO_HRC1 }), s2 = dungSoDo(ds, { homNay: HN, kho: KHO_HRC2 });
  const l1 = boCucKho(s1.gian, BO_CUC_HRC1, { d: 22, gapLine: 12 }), l2 = boCucKho(s2.gian, BO_CUC_HRC2, { d: 22, gapLine: 12 });
  it("mỗi ô của sơ đồ có đúng một toạ độ", () => {
    for (const [lay, sd] of [[l1, s1], [l2, s2]]) { const tong = sd.gian.reduce((s, g) => s + g.o, 0); expect(lay.cells).toHaveLength(tong); expect(lay.cellByMa.size).toBe(tong); }
  });
  it("HRC1: gian KC, KB, KA từ trên xuống; khu 1 bên TRÁI rồi 2, 3, 4 sang phải; ray ngay DƯỚI khu cùng số", () => {
    expect(l1.gians.map((g) => g.ma)).toEqual(["KC", "KB", "KA"]); expect(l1.gians[1].y).toBeGreaterThan(l1.gians[0].y); expect(l1.gians[2].y).toBeGreaterThan(l1.gians[1].y);   // KC trên, KA dưới
    const k = (g, so) => l1.khus.find((z) => z.gian === g && z.so === so);
    expect(k("KB", 1).x).toBeLessThan(k("KB", 2).x); expect(k("KB", 2).x).toBeLessThan(k("KB", 3).x); expect(k("KB", 3).x).toBeLessThan(k("KB4", 4).x);   // 1 · 2 · 3 · 4 từ trái sang phải
    const ray = (so) => l1.khus.find((z) => z.gian === "KBRAY" && z.so === so); expect(l1.khus.filter((z) => z.gian === "KBRAY")).toHaveLength(3);
    for (const so of [1, 2, 3]) { expect(ray(so).x).toBe(k("KB", so).x); expect(ray(so).w).toBe(k("KB", so).w); expect(ray(so).y).toBeGreaterThan(k("KB", so).y + k("KB", so).h - 1); }   // ray khu n ngay DƯỚI khu n
    expect(l1.nhan.filter((n) => n.loai === "tt").map((n) => n.ten)).toEqual(["NHÀ MÁY\nSKIN", "NHÀ MÁY\nRECOIL"]);
    expect(l1.gians[1].coCuon).toBe(3);                                                     // KB gồm cả KB4 và ray của nó
  });
  it("HRC2 xoay 180°: NA ở góc DƯỚI PHẢI; hàng trên NF · NE · NC · NB, bàn con lăn giữa, hàng dưới NG · ND · NA; ray nằm DƯỚI gian; cửa 01↔09, 02↔08, 03↔07", () => {
    const k = (g) => l2.khus.find((z) => z.gian === g), bang = l2.nhan.find((n) => n.loai === "bang");
    expect(bang.ten).toBe("BÀN CON LĂN"); for (const g of ["NF", "NE", "NC", "NB"]) expect(k(g).y).toBeLessThan(bang.y); for (const g of ["NG", "ND", "NA"]) expect(k(g).y).toBeGreaterThan(bang.y);
    expect(k("NG").x).toBeLessThan(k("ND").x); expect(k("ND").x).toBeLessThan(k("NA").x);                                           // hàng dưới: NG · ND · NA (NA ngoài cùng bên phải)
    expect(k("NF").x).toBeLessThan(k("NE").x); expect(k("NE").x).toBeLessThan(k("NC").x); expect(k("NC").x).toBeLessThan(k("NB").x);   // hàng trên: NF · NE · NC · NB
    for (const g of ["ND", "NG"]) { expect(k(`${g}RAY`).x).toBe(k(g).x); expect(k(`${g}RAY`).y).toBeGreaterThan(k(g).y + k(g).h - 1); }
    expect(k("NFRAY").y).toBeLessThan(k("NF").y); expect(k("NFRAY").x).toBe(k("NF").x);   // ray NF nằm TRÊN khu NF
    expect(l2.nhan.filter((n) => n.loai === "cua")).toHaveLength(6); expect(l2.gians).toEqual([]);
    const cua = (t) => l2.nhan.find((n) => n.ten === `CỬA SỐ\n${t}`);
    for (const [tren, duoi] of [["01", "09"], ["02", "08"], ["03", "07"]]) { expect(cua(tren).x).toBe(cua(duoi).x); expect(cua(tren).y).toBeLessThan(cua(duoi).y); }   // cửa đối xứng trên / dưới
    expect(bang.x).toBe(cua("08").x); expect(bang.x + bang.w).toBe(cua("07").x + cua("07").w);                         // bàn con lăn chỉ dài từ cửa 08 đến cửa 07
    expect(k("NA").x).toBeGreaterThan(cua("07").x); expect(k("NB").x).toBeGreaterThan(cua("03").x); expect(k("ND").x).toBeGreaterThan(cua("08").x);
  });
  it("xem riêng một gian: chỉ khối của gian đó (kèm ray, KB4), bỏ chú thích", () => {
    const kb = boCucKho(s1.gian, BO_CUC_HRC1, { d: 22, chiGian: "KB" }); expect([...new Set(kb.khus.map((k) => k.gian))].sort()).toEqual(["KB", "KB4", "KBRAY"]); expect(kb.nhan).toEqual([]);
    const nd = boCucKho(s2.gian, BO_CUC_HRC2, { d: 22, chiGian: "ND" }); expect(nd.khus.map((k) => k.gian).sort()).toEqual(["ND", "NDRAY"]);
  });
  it("HRC1: khu cùng số ở KA, KB, KC nằm cùng cột và cùng bề rộng (đối xứng)", () => {
    const k = (g, so) => l1.khus.find((z) => z.gian === g && z.so === so);
    for (const so of [1, 3]) { const xs = ["KA", "KB", "KC"].map((g) => k(g, so)).filter(Boolean); expect(xs).toHaveLength(3); expect(new Set(xs.map((z) => z.x)).size).toBe(1); expect(new Set(xs.map((z) => z.w)).size).toBe(1); }
    expect(k("KB4", 4).x).toBeGreaterThan(k("KB", 3).x);
    for (const [ten, g] of [["NHÀ MÁY\nRECOIL", "KA"], ["NHÀ MÁY\nSKIN", "KC"]]) { const nm = l1.nhan.find((n) => n.ten === ten); expect(nm.x).toBe(k("KB", 2).x); expect(nm.w).toBe(k("KB", 2).w); expect(k(g, 2)).toBeUndefined(); const ray2 = l1.khus.find((z) => z.gian === `${g}RAY` && z.so === 2); expect(nm.y + nm.h).toBeLessThan(ray2.y + 1); expect(ray2.x).toBe(nm.x); expect(ray2.y).toBeGreaterThan(nm.y); }   // nhà máy = khu 2, đối xứng khu 2 của KB, ray khu 2 ở trên
    const ray = (g, so) => l1.khus.find((z) => z.gian === `${g}RAY` && z.so === so); expect(ray("KB", 1).x).toBe(k("KA", 1).x);
  });
  it("HRC2: khối đứng một mình trong cột được kéo dài cho bằng cột (ND và ray ND không trống bên phải)", () => {
    const nho = boCucKho(s2.gian, BO_CUC_HRC2, { d: 6, gapLine: 12 }), k = (g) => nho.khus.find((z) => z.gian === g), nc = k("NC"), ne = k("NE");   // cỡ "Toàn cảnh": hàng trên (NE + dây chuyền + NC) rộng hơn ND
    expect(k("ND").x).toBeCloseTo(ne.x); expect(k("ND").x + k("ND").w).toBeCloseTo(nc.x + nc.w);                          // ND kéo dài đúng bằng cột giữa
    expect(k("ND").w).toBeGreaterThan(6 * 66 + 100); expect(k("NDRAY").w).toBe(k("ND").w); expect(k("NDRAY").x).toBe(k("ND").x);
    expect(k("NB").w).toBe(k("NA").w);
    const dong = nho.lines.find((l) => l.ma === "ND01"); expect(dong.lblX).toBeGreaterThan(k("ND").x + k("ND").w - 100);   // số line dạt về mép phải khối
  });
  it("số line đánh từ DƯỚI lên trên (HRC1 và HRC2): line 01 nằm dưới cùng của khu", () => {
    const y = (lay, ma) => lay.lines.find((l) => l.ma === ma).y;
    expect(y(l1, "KB10")).toBeGreaterThan(y(l1, "KB11")); expect(y(l1, "KB11")).toBeGreaterThan(y(l1, "KB18")); expect(y(l1, "KB4.1")).toBeGreaterThan(y(l1, "KB4.6")); expect(y(l1, "KA01")).toBeGreaterThan(y(l1, "KA09"));
    expect(y(l2, "ND01")).toBeGreaterThan(y(l2, "ND06")); expect(y(l2, "NF01")).toBeGreaterThan(y(l2, "NF09"));
  });
  it("hồ sơ kho theo mã", () => { expect(khoTheoMa("HRC1")).toBe(KHO_HRC1); expect(khoTheoMa("khác").ma).toBe("HSPM"); });
});
