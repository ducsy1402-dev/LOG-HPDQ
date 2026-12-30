import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

// Nạp public/ttp/chung.js (mã web B) với window giả để thử hàm nén dữ liệu khi lưu
const napNen = () => { const w = {}; new Function("window", "document", readFileSync("public/ttp/chung.js", "utf8"))(w, {}); return w.TTP_NEN; };
const hang = (i) => ({ plant: "1600", material: `TP${i % 40}`, id: `ID${100000 + i}`, qty: 2.5 + (i % 7), desc: "Thép cuộn cán nóng SAE1006 2.5mm", loc: `G${i % 9}`, storage: "1600", gianLo: `Gian HI Khu ${i % 9}`, market: i % 2 ? "Nội địa" : "Xuất khẩu", productionDate: "2026-12-01", batch: `B${i % 30}` });

describe("Điều hành TTP: nén dòng tồn / lệnh khi lưu (tránh quá thời gian của Supabase)", () => {
  const N = napNen(), rows = Array.from({ length: 2000 }, (_, i) => hang(i));
  it("nén rồi bung lại đúng từng dòng, vẫn là mảng", () => {
    const nen = N.nen(rows); expect(Array.isArray(nen)).toBe(true); expect(nen[0]).toHaveProperty("_cot"); expect(nen).toHaveLength(rows.length + 1);
    expect(N.mo(nen)).toEqual(rows);
  });
  it("nhỏ hơn rõ rệt (≥ 2 lần)", () => { expect(JSON.stringify(rows).length / JSON.stringify(N.nen(rows)).length).toBeGreaterThan(2); });
  it("dòng thiếu cột hoặc cột rỗng (null) bung ra không có cột đó; chuỗi rỗng giữ nguyên", () => {
    const r = [...rows.slice(0, 60)]; r[3] = { ...r[3], batch: undefined, extra: "x" }; r[4] = { ...r[4], loc: "" };
    const lai = N.mo(N.nen(r)); expect("batch" in lai[3]).toBe(false); expect(lai[3].extra).toBe("x"); expect(lai[4].loc).toBe("");
  });
  it("mảng nhỏ (dưới 50 dòng) và dữ liệu cũ chưa nén giữ nguyên", () => {
    const nho = rows.slice(0, 10); expect(N.nen(nho)).toBe(nho); expect(N.mo(nho)).toBe(nho); expect(N.mo(rows)).toBe(rows); expect(N.mo([])).toEqual([]);
  });
  it("nenTrang / moTrang chỉ đổi stock, orders, dispatch; các khóa khác giữ nguyên", () => {
    const p = { stock: rows, orders: rows.slice(0, 100), dispatch: rows.slice(0, 70), cargoRequests: [{ a: 1 }], stockTime: "30/12/2026", tonGianLo: { x: 1 }, demo: false };
    const n = N.nenTrang(p); expect(n.cargoRequests).toBe(p.cargoRequests); expect(n.tonGianLo).toBe(p.tonGianLo); expect(n.stock[0]).toHaveProperty("_cot");
    expect(N.moTrang(n)).toEqual(p); expect(Array.isArray(n.stock) && Array.isArray(n.orders)).toBe(true);
    expect(N.nenTrang({ demo: false }).demo).toBe(false);
  });
});
