import { describe, it, expect } from "vitest";
import { tongHopKho, canhBaoKho } from "./kho";

// anh Sỹ 22/12/2026: tồn bằng 0 không báo "tồn chỉ đủ cấp 0 ngày"; bãi đã xóa khỏi Danh mục không báo "hàng sai bãi"
const now = new Date(2026, 11, 22, 12).getTime();
const HH = [{ loai_hang: "Quặng trung hòa", nhom: "Quặng", ti_trong: 2 }];
const bai = [{ id: 1, ten_bai: "Bãi Q", ten_khu: "Q1", loai_kho: "nguyen_lieu", hang: "Quặng trung hòa", suc_chua_tay: 1000, tieu_thu_ngay: 100 }];
const dung = (khoTon, khoBai = bai) => tongHopKho({ khoBai, khoTon, giaoDich: [], hangHoa: HH, now });
const ma = (th) => canhBaoKho(th, { now }).map((c) => c.ma);

describe("cảnh báo kho: tồn bằng 0", () => {
  it("tồn đủ cấp thấp thì báo; tồn bằng 0 (hoặc dưới 0,05 t) thì KHÔNG báo", () => {
    expect(ma(dung([{ ten_bai: "Bãi Q", ten_khu: "Q1", hang: "Quặng trung hòa", so_lo: "", ton: 150 }]))).toContain("ton_thap");   // 1,5 ngày
    expect(ma(dung([{ ten_bai: "Bãi Q", ten_khu: "Q1", hang: "Quặng trung hòa", so_lo: "", ton: 0 }]))).not.toContain("ton_thap");
    expect(ma(dung([{ ten_bai: "Bãi Q", ten_khu: "Q1", hang: "Quặng trung hòa", so_lo: "", ton: 0.02 }]))).not.toContain("ton_thap");
    expect(ma(dung([]))).not.toContain("ton_thap");
  });
  it("tồn ở bãi đã xóa khỏi Danh mục: báo đúng nguyên nhân, không báo 'hàng sai bãi'; tồn bằng 0 thì không báo gì", () => {
    const co = dung([{ ten_bai: "Bãi đã xóa", ten_khu: "", hang: "Quặng trung hòa", so_lo: "", ton: 500 }]);
    expect(ma(co)).toContain("bai_da_xoa"); expect(ma(co)).not.toContain("sai_bai");
    expect(canhBaoKho(co, { now }).find((c) => c.ma === "bai_da_xoa").nd).toContain("không còn trong Danh mục");
    const khong = dung([{ ten_bai: "Bãi đã xóa", ten_khu: "", hang: "Quặng trung hòa", so_lo: "", ton: 0.01 }]);
    expect(ma(khong)).not.toContain("bai_da_xoa"); expect(ma(khong)).not.toContain("sai_bai");
  });
  it("bãi còn trong Danh mục nhưng không có bãi nhỏ nhận hàng vẫn báo sai bãi", () => {
    const th = dung([{ ten_bai: "Bãi Q", ten_khu: "", hang: "Sắt vụn", so_lo: "", ton: 500 }]);
    expect(ma(th)).toContain("sai_bai");
  });
});
