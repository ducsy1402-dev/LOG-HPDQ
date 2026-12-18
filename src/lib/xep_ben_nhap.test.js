import { describe, it, expect } from "vitest";
import { nhapMoi, ghiDoi, boDoi, themShift, boShift, phuLenChuyen, phuLenStops, keHoachApDung, soThayDoi, moTaDoi } from "./xepBenNhap";

const t = (d, h = 0) => new Date(2026, 11, d, h).toISOString();
const now = new Date(2026, 11, 19).getTime();
const v1 = { id: 1, ten_tau: "SEA STAR", ben_ma: "B05", ben_phu: null, etb: t(21), etd: t(24), vi_tri: 120 };
const v2 = { id: 2, ten_tau: "OCEAN KING", ben_ma: "B08", ben_phu: null, etb: t(22), etd: t(25) };

describe("xếp bến nháp", () => {
  it("ghi thay đổi vào phương án, giữ giá trị gốc; trả về y hệt thật thì tự bỏ", () => {
    let n = ghiDoi(nhapMoi(), v1, { ben_ma: "B06", etb: t(22), etd: t(25) });
    expect(soThayDoi(n)).toBe(1);
    expect(n.doi[1].goc.ben_ma).toBe("B05"); expect(n.doi[1].moi).toMatchObject({ ben_ma: "B06", etb: t(22) });
    n = ghiDoi(n, v1, { ben_ma: "B05", etb: t(21), etd: t(24) });
    expect(soThayDoi(n)).toBe(0);
    expect(soThayDoi(boDoi(ghiDoi(nhapMoi(), v1, { ben_ma: "B06" }), 1))).toBe(0);
  });
  it("phủ phương án lên chuyến hiển thị, không đổi chuyến thật", () => {
    const n = ghiDoi(nhapMoi(), v1, { ben_ma: "B06", etb: t(22) });
    const hien = phuLenChuyen([v1, v2], n);
    expect(hien[0]).toMatchObject({ ben_ma: "B06", etb: t(22), vi_tri: null }); expect(hien[1]).toBe(v2); expect(v1.ben_ma).toBe("B05");
  });
  it("chuyển bến trong phương án: thêm stop cho lịch, áp dụng ghi bến + shifting", () => {
    let n = ghiDoi(nhapMoi(), v1, { etb: t(21, 6) });
    n = themShift(n, 1, { ben_ma: "B08", den: t(22, 18) });
    const stops = phuLenStops(() => [], n, now)(1);
    expect(stops).toHaveLength(1); expect(stops[0]).toMatchObject({ loai: "shifting", ben_cu: "B05", ben_moi: "B08" });
    const { ops, xungDot } = keHoachApDung(n, [v1, v2], { now, coSql28: true });
    expect(xungDot).toEqual([]);
    expect(ops).toHaveLength(1);
    expect(ops[0].patch).toEqual({ etb: t(21, 6) }); // shift ở tương lai: bến chính chưa đổi
    expect(ops[0].shifts[0]).toMatchObject({ ben_cu: "B05", ben_ma: "B08" });
    // chuyển bến đã qua giờ thì bến hiện tại của chuyến là bến mới
    const qua = themShift(ghiDoi(nhapMoi(), v1, { etb: t(21, 6) }), 1, { ben_ma: "B08", den: t(22, 18) });
    expect(keHoachApDung(qua, [v1], { now: new Date(2026, 11, 23).getTime() }).ops[0].patch).toMatchObject({ ben_ma: "B08", vi_tri: null });
    expect(soThayDoi(boShift(n, 1, 0))).toBe(1); // còn đổi ETB
  });
  it("áp dụng: báo xung đột khi chuyến thật đã đổi kể từ lúc tạo phương án, hoặc chuyến không còn", () => {
    const n = ghiDoi(ghiDoi(nhapMoi(), v1, { ben_ma: "B06" }), v2, { etb: t(23) });
    const doi = { ...v1, etb: t(20) }; // ai đó đã đổi ETB của chuyến 1 trên web
    const k = keHoachApDung(n, [doi], { now });
    expect(k.xungDot.find((x) => x.id === "1").ly).toMatch(/ETB/);
    const khongTim = keHoachApDung(n, [v1], { now }).xungDot.find((x) => x.id === "2");
    expect(khongTim.ly).toMatch(/không còn/);
    const daDoiBen = keHoachApDung(n, [{ ...v1, ben_ma: "B09" }, v2], { now }).xungDot;
    expect(daDoiBen.find((x) => x.id === "1").ly).toMatch(/bến/);
  });
  it("mô tả thay đổi cho bảng so sánh", () => {
    const n = ghiDoi(nhapMoi(), v1, { ben_ma: "B06", etd: t(26) });
    expect(moTaDoi(n.doi[1]).map((x) => x.k)).toEqual(["Bến", "ETD"]);
  });
});
