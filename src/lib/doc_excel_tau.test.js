import { describe, it, expect } from "vitest";
import * as XLSX from "xlsx";
import { docBangTuExcel } from "../../scripts/dong-bo-365/doc-excel.mjs";
import { layToken, maHoaLienKet, thongTinFile, taiFile } from "../../scripts/dong-bo-365/graph.mjs";
import { lapKeHoach } from "./dongBoTau";
import { COT_TAU } from "./danTau";

const taoFile = (hang, sheets = ["Timeline"]) => { const wb = XLSX.utils.book_new(); for (const s of sheets) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(hang), s); return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }); };

describe("đọc file Excel 365", () => {
  it("đọc chữ đang hiển thị: ngày, số, ô nhiều dòng", () => {
    const ws = XLSX.utils.aoa_to_sheet([["BẾN", "TÊN TÀU", "NGÀY"], ["B05", "SEA STAR", ""]]);
    ws.C2 = { t: "n", v: 46376, z: "dd/mm/yyyy", w: "20/12/2026" };
    ws.B2 = { t: "s", v: "SEA STAR\nPhụ" };
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "S1");
    const { bang, tenSheet } = docBangTuExcel(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
    expect(tenSheet).toBe("S1");
    expect(bang[1][2]).toMatch(/20\/12\/2026|12\/20\/26/); // chữ hiển thị theo định dạng của ô
  });
  it("chọn sheet theo tên, báo lỗi nếu thiếu", () => {
    const f = taoFile([["a"]], ["Tổng", "Timeline"]);
    expect(docBangTuExcel(f, { tenSheet: "timeline" }).tenSheet).toBe("Timeline");
    expect(() => docBangTuExcel(f, { tenSheet: "Khác" })).toThrow(/Khác/);
  });
  it("file Excel mẫu chạy suốt tới kế hoạch đồng bộ", () => {
    const td = COT_TAU.map((c) => c.ten), r = COT_TAU.map(() => ""); const at = (k, v) => { r[COT_TAU.findIndex((c) => c.k === k)] = v; };
    at("ben", "B05"); at("ten_tau", "SEA STAR"); at("hang_nhap", "Than"); at("khoi_luong", "50000"); at("eta", "20/12/2026"); at("etb", "21/12/2026"); at("etd", "24/12/2026");
    const { bang } = docBangTuExcel(taoFile([["TIMELINE TÀU CẬP"], td, r]));
    const kh = lapKeHoach({ bang, berths: [{ ma: "B05", ten: "Bến 5" }], voyages: [], now: new Date(2026, 11, 18).getTime() });
    expect(kh.loi).toEqual([]); expect(kh.them).toBe(1);
  });
});

describe("Microsoft Graph", () => {
  it("mã hóa liên kết chia sẻ", () => { expect(maHoaLienKet("https://a.b/c?d=1")).toMatch(/^u![A-Za-z0-9_-]+$/); expect(maHoaLienKet("x")).toBe("u!eA"); });
  it("lấy token, thông tin và nội dung file qua fetch giả", async () => {
    const goi = [];
    const fetchGia = async (url, opt) => {
      goi.push(String(url));
      if (String(url).includes("/oauth2/v2.0/token")) return { ok: true, status: 200, json: async () => ({ access_token: "TOK" }) };
      if (String(url).includes("/content")) return { ok: true, status: 200, arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer };
      return { ok: true, status: 200, json: async () => ({ id: "I1", name: "tau.xlsx", eTag: "E1", parentReference: { driveId: "D1" }, lastModifiedDateTime: "2026-12-18T01:00:00Z" }) };
    };
    const t = await layToken({ tenant: "T", clientId: "C", clientSecret: "S" }, fetchGia);
    const info = await thongTinFile(t, { nguoiDung: "chung@cty.vn", duongDan: "/Điều độ/Timeline tàu.xlsx" }, fetchGia);
    expect(info).toMatchObject({ id: "I1", driveId: "D1", eTag: "E1" });
    expect(goi.find((u) => u.includes("/users/chung%40cty.vn/drive/root:/"))).toContain("%C4%90i%E1%BB%81u%20%C4%91%E1%BB%99/Timeline%20t%C3%A0u.xlsx");
    expect((await taiFile(t, info, fetchGia)).length).toBe(3);
  });
  it("báo lỗi dễ hiểu khi thiếu quyền", async () => {
    const fetchGia = async () => ({ ok: false, status: 403, json: async () => ({ error: { message: "Access denied" } }) });
    await expect(thongTinFile("T", { lienKet: "https://x" }, fetchGia)).rejects.toThrow(/Files\.Read\.All/);
    await expect(layToken({ tenant: "T", clientId: "C", clientSecret: "S" }, async () => ({ ok: false, status: 401, json: async () => ({ error_description: "bad secret" }) }))).rejects.toThrow(/bad secret/);
  });
});
