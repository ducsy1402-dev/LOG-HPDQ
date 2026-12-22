import { describe, it, expect } from "vitest";
import { dungSoDo } from "./hspm";
import { boCuc3D, D3 } from "./hspm3d";

const so = dungSoDo([{ i: "C1", v: "HA01X01", t: 23, n: "2026-12-01", h: "HRC" }, { i: "C2", v: "HA01Y02", t: 23, n: "2026-12-01", h: "HRC" }], { homNay: "2026-12-22" });
const thuong = so.gian.filter((g) => !g.nam), rayCua = (g) => so.gian.find((r) => r.nam?.gian === g.ma) || null;
const bc = boCuc3D(thuong, rayCua);

describe("bố cục 3D", () => {
  it("mỗi ô của sơ đồ có đúng một toạ độ", () => {
    const tong = so.gian.reduce((s, g) => s + g.o, 0);
    expect(bc.cells).toHaveLength(tong); expect(new Set(bc.cells.map((c) => c.ma)).size).toBe(tong);
  });
  it("cuộn xếp tổ ong: Y02 nằm giữa X01 và X03, Z03 nằm giữa Y02 và Y04, mỗi lớp cao hơn 0,866", () => {
    const o = (ma) => bc.cells.find((c) => c.ma === ma);
    expect((o("HA01X01").x + o("HA01X03").x) / 2).toBeCloseTo(o("HA01Y02").x); expect((o("HA01Y02").x + o("HA01Y04").x) / 2).toBeCloseTo(o("HA01Z03").x);
    expect(o("HA01Y02").y - o("HA01X01").y).toBeCloseTo(D3.hang); expect(o("HA01Z03").y - o("HA01Y02").y).toBeCloseTo(D3.hang);
    expect(o("HA01X03").x - o("HA01X01").x).toBeCloseTo(1); expect(o("HA01X01").cuon.i).toBe("C1");
  });
  it("khu 1 ở bên phải khu 2 (như bản vẽ 2D); line 1 ở trên line 2 (z nhỏ hơn)", () => {
    const k = (so_) => bc.khuBox.find((b) => b.gian === "A" && b.so === so_);
    expect(k(1).x0).toBeGreaterThan(k(2).x1); expect(k(2).x0).toBeGreaterThan(k(3).x1);
    const l = (ma) => bc.lines.find((x) => x.ma === ma); expect(l("HA02").z).toBeGreaterThan(l("HA01").z);
  });
  it("gian A, B, C, D xếp từ trên xuống; Gian Ray nằm giữa gian A (sau line 2 của khu)", () => {
    expect(bc.nhanGian.map((g) => g.ma)).toEqual(["A", "B", "C", "D"]); expect(bc.nhanGian[1].z).toBeGreaterThan(bc.nhanGian[0].z);
    const l = (ma) => bc.lines.find((x) => x.ma === ma);
    expect(l("HAR01").ray).toBe(true); expect(l("HA02").z).toBeLessThan(l("HAR01").z); expect(l("HAR01").z).toBeLessThan(l("HA03").z);
    expect(bc.rayBox.map((b) => b.so)).toEqual([1, 2, 4]);                                  // Ray chỉ có ở khu 1, 2, 4
  });
});
