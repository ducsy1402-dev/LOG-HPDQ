import { describe, it, expect } from "vitest";
import { dungSoDo } from "./hspm";
import { boCuc2D, oTaiDiem } from "./hspm2d";

const so = dungSoDo([{ i: "C1", v: "HA01X01", t: 23, n: "2026-12-01", h: "HRC" }, { i: "C2", v: "HA01Y02", t: 23, n: "2026-12-01", h: "HRC" }, { i: "C3", v: "HA01Z03", t: 23, n: "2026-12-01", h: "HRC" }], { homNay: "2026-12-22" });
const thuong = so.gian.filter((g) => !g.nam), rayCua = (g) => so.gian.find((r) => r.nam?.gian === g.ma) || null;
const lay = boCuc2D(thuong, rayCua, { d: 22, gapLine: 12 });

describe("bố cục 2D (Canvas)", () => {
  it("mỗi ô của sơ đồ có đúng một toạ độ", () => {
    const tong = so.gian.reduce((s, g) => s + g.o, 0);
    expect(lay.cells).toHaveLength(tong); expect(lay.cellByMa.size).toBe(tong);
  });
  it("tổ ong: Y02 nằm giữa X01 và X03, thấp hơn Z và cao hơn X 0,866 × đường kính", () => {
    const o = (ma) => lay.cells[lay.cellByMa.get(ma)];
    expect((o("HA01X01").cx + o("HA01X03").cx) / 2).toBeCloseTo(o("HA01Y02").cx);
    expect(o("HA01X01").cy - o("HA01Y02").cy).toBeCloseTo(0.866 * 22); expect(o("HA01Y02").cy - o("HA01Z03").cy).toBeCloseTo(0.866 * 22);
  });
  it("khu 1 ở bên phải khu 2; gian A trên gian B; line 1 trên line 2", () => {
    const k = (g, s) => lay.khus.find((z) => z.gian === g && z.so === s);
    expect(k("A", 1).x).toBeGreaterThan(k("A", 2).x); expect(k("A", 2).x).toBeGreaterThan(k("A", 3).x);
    expect(lay.gians.map((g) => g.ma)).toEqual(["A", "B", "C", "D"]); expect(lay.gians[1].y).toBeGreaterThan(lay.gians[0].y + lay.gians[0].h - 1);
    const l = (ma) => lay.lines.find((x) => x.ma === ma); expect(l("HA02").y).toBeGreaterThan(l("HA01").y);
  });
  it("Gian Ray nằm giữa gian A: dưới line 2, trên line 3; chỉ có ở khu 1, 2, 4", () => {
    const l = (ma) => lay.lines.find((x) => x.ma === ma);
    expect(l("HAR01").ray).toBe(true); expect(l("HA02").y).toBeLessThan(l("HAR01").y); expect(l("HAR01").y).toBeLessThan(l("HA03").y);
    expect(lay.rays).toHaveLength(3);
  });
  it("khu KHÔNG có dãy Ray (khu 3 gian A) không chừa khoảng trống: các line nối liền, khu thấp bằng khu có ray", () => {
    const l = (ma) => lay.lines.find((x) => x.ma === ma), buoc = l("HA02").y - l("HA01").y;
    expect(l("HA21").y - l("HA20").y).toBeCloseTo(buoc);                                  // line 20 → 21 của khu 3 liền nhau (trước đây cách một khoảng bằng dãy ray)
    expect(l("HA30").y + 0).toBeGreaterThan(l("HA19").y);
    const k = (so_) => lay.khus.find((z) => z.gian === "A" && z.so === so_);
    expect(Math.abs(k(3).h - k(1).h)).toBeLessThan(buoc * 3);                              // khu 3 (12 line) cao gần bằng khu 1 (9 line + dãy ray 3 line)
  });
  it("tìm cuộn dưới con trỏ", () => {
    const i = lay.cellByMa.get("HA01Y02"), c = lay.cells[i];
    expect(oTaiDiem(lay, c.cx, c.cy)).toBe(i); expect(oTaiDiem(lay, c.cx + 1, c.cy - 1)).toBe(i); expect(oTaiDiem(lay, -50, -50)).toBe(-1);
    expect(lay.cells[oTaiDiem(lay, c.cx, c.cy)].cuon.i).toBe("C2");
  });
  it("không có ô nào chồng khít lên nhau (các cuộn cùng line chỉ chạm nhau)", () => {
    const m = new Set(lay.cells.map((c) => `${c.cx.toFixed(2)}|${c.cy.toFixed(2)}`)); expect(m.size).toBe(lay.cells.length);
  });
});
