import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

// Nạp public/ttp/chung.js (mã web B) với window giả để thử hàm tomTatXuat
function napChung() {
  const w = {}; new Function("window", "document", readFileSync("public/ttp/chung.js", "utf8"))(w, {});
  return w.TTP_CHUNG;
}
const stock = [
  { id: "C1", gianLo: "Gian HI Khu 22/Z22", bai: "", desc: "Thép cuộn tròn phi 10" },
  { id: "C2", gianLo: "Gian HI Khu 22/Z22", bai: "", desc: "Thép cuộn tròn phi 10" },
  { id: "C3", gianLo: "Gian EF khu 1/YEF", bai: "Kho F", desc: "Thép thanh D12" },
  { id: "C4", gianLo: "", desc: "Không có gian" },
];
const xuat = (id, day, qty, desc) => ({ id, day, qty, desc: desc || "", doc: "D1", material: "M1" });

describe("Xuất kho thực tế SAP → theo Gian/lô (web B tra ID cuộn/bó trong tồn SAP)", () => {
  it("cộng theo gian / lô + hàng, đếm riêng dòng không tra được ID", () => {
    const r = napChung().tomTatXuat([xuat("C1", "2026-12-19", 2500), xuat("C2", "2026-12-19", 2400), xuat("C3", "2026-12-19", 1000), xuat("C9", "2026-12-19", 700), xuat("C4", "2026-12-19", 300), xuat("C1", "2026-12-19", 0)], stock, {});
    expect(r["2026-12-19"].rows).toEqual([
      { bai: "", gianLo: "Gian HI Khu 22/Z22", desc: "Thép cuộn tròn phi 10", kg: 4900 },
      { bai: "Kho F", gianLo: "Gian EF khu 1/YEF", desc: "Thép thanh D12", kg: 1000 },
    ]);
    expect(r["2026-12-19"].chuaTim).toEqual({ dong: 2, kg: 1000 });   // C9 không có trong tồn, C4 không có gian / lô
  });
  it("nhập lại một ngày thì thay số ngày đó, giữ các ngày khác", () => {
    const cu = { "2026-12-18": { rows: [{ bai: "", gianLo: "G", desc: "x", kg: 5 }], chuaTim: { dong: 0, kg: 0 } }, "2026-12-19": { rows: [{ bai: "", gianLo: "G", desc: "x", kg: 9 }], chuaTim: { dong: 0, kg: 0 } } };
    const r = napChung().tomTatXuat([xuat("C3", "2026-12-19", 1000)], stock, cu);
    expect(Object.keys(r).sort()).toEqual(["2026-12-18", "2026-12-19"]);
    expect(r["2026-12-18"]).toBe(cu["2026-12-18"]);
    expect(r["2026-12-19"].rows).toHaveLength(1); expect(r["2026-12-19"].rows[0].kg).toBe(1000);
  });
});
