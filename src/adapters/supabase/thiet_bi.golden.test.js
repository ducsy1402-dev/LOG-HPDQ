// Adapter Supabase của Thiết bị cơ giới: chuỗi gọi từng hàm giống bản chụp vàng (chụp từ mã gốc trước khi chuyển vào adapters/, 20/12/2026).
// Cập nhật có chủ đích: CAP_NHAT_GOLDEN=1 npx vitest run src/adapters/supabase/thiet_bi.golden.test.js
import { describe, it, expect, vi } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { giaSupabase, chayTatCa, MAU_THIET_BI } from "./__thu__/chuoi_goi.js";

const ghi = [];
vi.mock("./client", () => ({ supabase: () => giaSupabase(ghi) }));
const DUONG = "src/adapters/supabase/__golden__/thiet_bi.json";

describe("Adapter Supabase Thiết bị cơ giới", () => {
  it("mọi hàm của adapter đều có ca mẫu (và ngược lại)", async () => {
    const { makeThietBiApi } = await import("./thietBi.js");
    const api = makeThietBiApi();
    const ten = Object.keys(api).filter((k) => typeof api[k] === "function").sort();
    expect(ten).toEqual([...new Set(Object.keys(MAU_THIET_BI).map((k) => k.split("#")[0]))].sort());
  });
  it("chuỗi lệnh từng hàm giống bản chụp vàng", async () => {
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-20T00:00:00Z"));
    const { makeThietBiApi } = await import("./thietBi.js");
    const kq = await chayTatCa(makeThietBiApi(), ghi, MAU_THIET_BI);
    vi.useRealTimers();
    if (process.env.CAP_NHAT_GOLDEN) { writeFileSync(DUONG, JSON.stringify(kq, null, 1)); return; }
    const vang = JSON.parse(readFileSync(DUONG, "utf8"));
    expect(Object.keys(kq)).toEqual(Object.keys(vang));
    for (const k of Object.keys(vang)) expect(kq[k], `hàm ${k}`).toEqual(vang[k]);
  });
});
