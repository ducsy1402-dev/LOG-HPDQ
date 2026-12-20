import { describe, it, expect, vi } from "vitest";
import { HOP_DONG, MOI_HAM, thieuHam, thuaHam } from "./hopDong";
import { giaSupabase } from "../adapters/supabase/__thu__/chuoi_goi.js";

vi.mock("../adapters/supabase/client", () => ({ supabase: () => giaSupabase([]) }));

describe("Hợp đồng lớp dữ liệu (ports)", () => {
  it("không khai báo trùng hàm", () => { expect(new Set(MOI_HAM).size).toBe(MOI_HAM.length); });
  it("adapter Supabase cài ĐỦ và KHÔNG THỪA so với hợp đồng", async () => {
    const { makeSupabaseApi } = await import("../adapters/supabase/index.js");
    const api = makeSupabaseApi();
    expect(thieuHam(api)).toEqual([]);
    expect(thuaHam(api)).toEqual([]);
  });
  it("adapter demo (?demo) cài đủ hợp đồng", async () => {
    const { makeDemoApi } = await import("../adapters/demo/chinh.js");
    const api = makeDemoApi();
    expect(thieuHam(api)).toEqual([]);
  });
  it("hợp đồng chia theo miền", () => { expect(Object.keys(HOP_DONG)).toEqual(["phien", "taiDuLieu", "cang", "sanLuong", "kho", "danhMuc", "phanQuyen", "dongBo"]); });
});

import { HOP_DONG_THIET_BI, thieuHamTB, thuaHamTB } from "./hopDongThietBi";
describe("Hợp đồng lớp dữ liệu Thiết bị cơ giới", () => {
  it("không khai báo trùng hàm", () => { expect(new Set(HOP_DONG_THIET_BI).size).toBe(HOP_DONG_THIET_BI.length); });
  it("adapter Supabase cài ĐỦ và KHÔNG THỪA", async () => {
    const { makeThietBiApi } = await import("../adapters/supabase/thietBi.js");
    const api = makeThietBiApi();
    expect(thieuHamTB(api)).toEqual([]); expect(thuaHamTB(api)).toEqual([]);
  });
  it("adapter demo cài đủ hợp đồng", async () => {
    vi.stubGlobal("location", { search: "?demo", hash: "", href: "http://localhost/?demo" }); // demo đọc ?demo từ địa chỉ trang
    const { demoApi } = await import("../adapters/demo/thietBi.js");
    expect(thieuHamTB(await demoApi())).toEqual([]);
  });
});
