// Bảo đảm adapter Supabase (đã tách theo miền) GỌI ĐÚNG NHƯ TRƯỚC: so chuỗi lệnh (bảng, thao tác, tham số) của từng hàm với bản chụp vàng __golden__/api_chinh.json
// (chụp từ mã gốc trước khi tách, ngày 20/12/2026). Hàm mới thêm vào adapter phải có ca mẫu trong __thu__/chuoi_goi.js rồi chụp lại có chủ đích:
//   CAP_NHAT_GOLDEN=1 npx vitest run src/adapters/supabase/api_chinh.golden.test.js
import { describe, it, expect, vi } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import { giaSupabase, chayTatCa, MAU_GOI } from "./__thu__/chuoi_goi.js";

const ghi = [];
vi.mock("./client", () => ({ supabase: () => giaSupabase(ghi) }));
const DUONG = "src/adapters/supabase/__golden__/api_chinh.json";

describe("Adapter Supabase: chuỗi gọi không đổi sau khi tách theo miền", () => {
  it("mọi hàm của adapter đều có ca mẫu (và ngược lại)", async () => {
    const { makeSupabaseApi } = await import("./index.js");
    const ten = Object.keys(makeSupabaseApi()).filter((k) => typeof makeSupabaseApi()[k] === "function").sort();
    const mau = [...new Set(Object.keys(MAU_GOI).map((k) => k.split("#")[0]))].sort();
    expect(ten).toEqual(mau);
  });
  it("chuỗi lệnh từng hàm giống bản chụp vàng", async () => {
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-20T00:00:00Z"));
    const { makeSupabaseApi } = await import("./index.js");
    const kq = await chayTatCa(makeSupabaseApi(), ghi);
    vi.useRealTimers();
    if (process.env.CAP_NHAT_GOLDEN) { writeFileSync(DUONG, JSON.stringify(kq, null, 1)); return; }
    const vang = JSON.parse(readFileSync(DUONG, "utf8"));
    expect(Object.keys(kq)).toEqual(Object.keys(vang));
    for (const k of Object.keys(vang)) expect(kq[k], `hàm ${k}`).toEqual(vang[k]);
  });
});
