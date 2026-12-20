import { describe, it, expect } from "vitest";
import { tonTheoLoaiHang, duBaoDay, duBaoTonDiem, nhapSanXuat, hangKeHoachChuaKhop } from "./tonLoaiHang";

// Kho hàng kiện: loại hàng = nhóm hàng (21/11/2026)
const NOW = new Date("2026-11-21T10:00:00").getTime();
const nhomOf = (h) => (String(h).startsWith("HRC") ? "HRC" : String(h).startsWith("Thanh") ? "Thép thanh" : "");
const dong = (key, sucChua, kieu, hang, chua) => ({ key, loai: "thanh_pham", saiBai: false, sucChua, kieu, hang, chua, ten_bai: "B" + key });
const kho = {
  dong: [dong("k1", 1000, "co_dinh_hang", "HRC 1", [{ hang: "HRC 1", ton: 400 }]), dong("k2", 600, "tu_do", "", [{ hang: "HRC 2", ton: 100 }, { hang: "Thanh A", ton: 300 }]), dong("k3", 500, "co_dinh_hang", "Thanh A", [])],
  cap: [{ key: "k1", loai: "thanh_pham", hang: "HRC 1", ton: 400 }, { key: "k2", loai: "thanh_pham", hang: "HRC 2", ton: 100 }, { key: "k2", loai: "thanh_pham", hang: "Thanh A", ton: 300 }],
  gan: (bai) => String(bai).replace("B", ""),
};

describe("tồn theo loại hàng", () => {
  it("gộp theo nhóm, chia sức chứa gian / lô tự do theo tỉ lệ tồn, gian cố định hàng tính trọn", () => {
    const r = tonTheoLoaiHang({ kho, loai: "thanh_pham", nhomOf });
    const hrc = r.find((x) => x.ten === "HRC"), thanh = r.find((x) => x.ten === "Thép thanh");
    expect(hrc.ton).toBe(500);
    expect(hrc.sucChua).toBe(1000 + 150); // k1 trọn + 100/400 của k2 (600)
    expect(thanh.ton).toBe(300);
    expect(thanh.sucChua).toBe(450 + 500); // 300/400 của k2 + k3 trống nhưng cố định hàng
    expect(r[0].ten).toBe("HRC"); // xếp theo tồn giảm dần
  });
});

describe("dự báo đầy nếu không xuất bán", () => {
  it("bình quân nhập 30 ngày: còn trống ÷ nhập mỗi ngày; xu hướng trừ cả xuất", () => {
    const gd = [
      { ngay: "2026-11-10", loai: "nhap", ten_bai: "Bk1", hang: "HRC 1", so_luong: 300 },
      { ngay: "2026-11-12", loai: "xuat", ten_bai: "Bk1", hang: "HRC 1", so_luong: 150 },
      { ngay: "2026-09-01", loai: "nhap", ten_bai: "Bk1", hang: "HRC 1", so_luong: 9999 }, // ngoài 30 ngày
    ];
    const hrc = duBaoDay({ kho, loai: "thanh_pham", nhomOf, giaoDich: gd, now: NOW }).find((x) => x.ten === "HRC");
    expect(hrc.nhapNgay).toBe(10); expect(hrc.xuatNgay).toBe(5); expect(hrc.nguonNhap).toBe("binh_quan");
    expect(hrc.conTrong).toBe(650); // 1150 - 500
    expect(hrc.ngayDay).toBe(65); // 650 / 10
    expect(hrc.ngayDayXuHuong).toBe(130); // 650 / (10 - 5)
    expect(hrc.trangThai).toBe("on"); expect(hrc.ngayDuKien).toBe("2027-01-25");
  });
  it("kế hoạch nhập đang có hiệu lực hôm nay được ưu tiên; không nhập thì không có ngày đầy; đã đầy thì 0 ngày", () => {
    const kh = [{ huong: "nhap", hang: "HRC 1", ten_bai: "Bk1", ten_khu: null, khoi_luong: 3000, loai_ky: "thang", ky: "2026-11" }];
    const r = duBaoDay({ kho, loai: "thanh_pham", nhomOf, giaoDich: [], keHoach: kh, now: NOW });
    const hrc = r.find((x) => x.ten === "HRC");
    if (hrc.nguonNhap === "ke_hoach") { expect(hrc.nhapNgay).toBe(100); expect(hrc.ngayDay).toBe(6.5); expect(hrc.trangThai).toBe("gap"); }
    const thanh = r.find((x) => x.ten === "Thép thanh");
    expect(thanh.nhapNgay).toBe(0); expect(thanh.ngayDay).toBeNull(); expect(thanh.trangThai).toBe("khong_nhap");
    const day = duBaoDay({ kho: { ...kho, cap: [{ key: "k1", loai: "thanh_pham", hang: "HRC 1", ton: 1000 }], dong: [dong("k1", 1000, "co_dinh_hang", "HRC 1", [{ hang: "HRC 1", ton: 1000 }])] }, loai: "thanh_pham", nhomOf, now: NOW })[0];
    expect(day.trangThai).toBe("da_day"); expect(day.ngayDay).toBe(0);
  });
});

describe("dự báo tồn các điểm còn lại của kỳ (Diễn biến tồn)", () => {
  const ngays = ["2026-11-21", "2026-11-22", "2026-11-23", "2026-11-24", "2026-11-25"];
  const kyInfo = { ngays, buoc: "ngay", homNay: "2026-11-22" };
  const c = { diem: ngays.map((dau) => ({ dau })), ds: [{ k: "hrc", ten: "HRC", hienTai: 500, ton: [450, 500, null, null, null] }] };
  const nomOfHRC = () => "HRC";
  it("theo kế hoạch: nhập / xuất mỗi ngày chia đều theo kỳ kế hoạch, nối với điểm thực tế cuối", () => {
    const keHoach = [{ khu_key: "k1", huong: "nhap", khoi_luong: 200, hang: "HRC 1", loai_ky: "ngay", ky: "2026-11-23" }, { khu_key: "k1", huong: "xuat", khoi_luong: 50, hang: "HRC 1", loai_ky: "ngay", ky: "2026-11-24" }];
    const r = duBaoTonDiem(kyInfo, { c, kho, loai: "thanh_pham", nhomOf: nomOfHRC, keHoach, che: "kh", now: NOW });
    expect(r.theo.get("hrc")).toEqual([null, 500, 700, 650, 650]);
    expect(r.tongNhap).toBe(200); expect(r.tongXuat).toBe(50); expect(r.coSo).toBe(true);
  });
  it("theo trung bình thực tế 30 ngày: nhập / xuất bình quân mỗi ngày cộng dồn", () => {
    const gd = [{ ngay: "2026-11-10", loai: "nhap", ten_bai: "Bk1", hang: "HRC 1", so_luong: 300 }, { ngay: "2026-11-12", loai: "xuat", ten_bai: "Bk1", hang: "HRC 1", so_luong: 60 }]; // nhập 10 / ngày, xuất 2 / ngày
    const r = duBaoTonDiem(kyInfo, { c, kho, loai: "thanh_pham", nhomOf: nomOfHRC, giaoDich: gd, che: "bq", now: NOW });
    expect(r.theo.get("hrc")).toEqual([null, 500, 508, 516, 524]);
  });
  it("tự chọn nguồn từng hàng: có kế hoạch còn hiệu lực thì theo kế hoạch, không có thì trung bình thực tế", () => {
    const keHoach = [{ khu_key: "k1", huong: "nhap", khoi_luong: 200, hang: "HRC 1", loai_ky: "ngay", ky: "2026-11-23" }];
    const gd = [{ ngay: "2026-11-10", loai: "nhap", ten_bai: "Bk1", hang: "HRC 1", so_luong: 300 }];
    const r = duBaoTonDiem(kyInfo, { c, kho, loai: "thanh_pham", nhomOf: nomOfHRC, keHoach, giaoDich: gd, now: NOW });
    expect(r.nguon.get("hrc")).toBe("kh"); expect(r.theo.get("hrc")).toEqual([null, 500, 700, 700, 700]);
    const r2 = duBaoTonDiem(kyInfo, { c, kho, loai: "thanh_pham", nhomOf: nomOfHRC, keHoach: [], giaoDich: gd, now: NOW }); // không kế hoạch -> trung bình 30 ngày (nhập 10 / ngày)
    expect(r2.nguon.get("hrc")).toBe("bq"); expect(r2.theo.get("hrc")).toEqual([null, 500, 510, 520, 530]);
    const cu = [{ khu_key: "k1", huong: "nhap", khoi_luong: 200, hang: "HRC 1", loai_ky: "ngay", ky: "2026-11-20" }]; // kế hoạch đã qua hết -> coi như không có
    expect(duBaoTonDiem(kyInfo, { c, kho, loai: "thanh_pham", nhomOf: nomOfHRC, keHoach: cu, giaoDich: gd, now: NOW }).nguon.get("hrc")).toBe("bq");
  });
  it("hàng không có nhập thực tế: nhập mỗi ngày = Kế hoạch sản xuất chia đều theo ngày của kỳ (nguồn \"sx\"); có nhập thực tế thì không dùng", () => {
    const sx = [{ loai: "san_xuat", ky: "2026-11", hang: "HRC 1", tong: 300 }]; // tháng 11 có 30 ngày: 10 t / ngày
    const r = duBaoTonDiem(kyInfo, { c, kho, loai: "thanh_pham", nhomOf: nomOfHRC, keHoachSX: sx, now: NOW });
    expect(r.nguon.get("hrc")).toBe("sx"); expect(r.theo.get("hrc")).toEqual([null, 500, 510, 520, 530]); expect(r.tongNhap).toBe(30);
    const gd = [{ ngay: "2026-11-10", loai: "nhap", ten_bai: "Bk1", hang: "HRC 1", so_luong: 600 }]; // nhập thực 20 / ngày → bình quân, bỏ qua kế hoạch sản xuất
    const r2 = duBaoTonDiem(kyInfo, { c, kho, loai: "thanh_pham", nhomOf: nomOfHRC, keHoachSX: sx, giaoDich: gd, now: NOW });
    expect(r2.nguon.get("hrc")).toBe("bq"); expect(r2.theo.get("hrc")).toEqual([null, 500, 520, 540, 560]);
  });
  it("không xuống dưới 0 và kỳ đã qua thì không dự báo", () => {
    const keHoach = [{ khu_key: "k1", huong: "xuat", khoi_luong: 900, hang: "HRC 1", loai_ky: "ngay", ky: "2026-11-23" }];
    expect(duBaoTonDiem(kyInfo, { c, kho, loai: "thanh_pham", nhomOf: nomOfHRC, keHoach, che: "kh", now: NOW }).theo.get("hrc")).toEqual([null, 500, 0, 0, 0]);
    expect(duBaoTonDiem({ ...kyInfo, homNay: "2026-11-25" }, { c, kho, loai: "thanh_pham", nhomOf: nomOfHRC, keHoach, che: "kh", now: NOW }).theo.size).toBe(0);
  });
});

// Nhập theo KẾ HOẠCH SẢN XUẤT khi chưa có nhập thực tế (anh Sỹ 20/12/2026): tổng của kỳ ÷ số ngày của kỳ
describe("nhập theo Kế hoạch sản xuất chia đều", () => {
  const NOW_T12 = new Date("2026-12-20T10:00:00").getTime();
  const sxHrc = (ky, tong, hang = "HRC 1") => ({ loai: "san_xuat", ky, hang, tong });
  const hrc = (o) => duBaoDay({ kho, loai: "thanh_pham", nhomOf, now: NOW_T12, ...o }).find((x) => x.ten === "HRC");

  it("nhapSanXuat: lấy kỳ NGẮN NHẤT phủ ngày (tháng, rồi quý, rồi năm); tháng chưa lập hoặc bằng 0 thì xuống quý", () => {
    const f = nhapSanXuat([sxHrc("2026-12", 3100), sxHrc("2026-Q4", 9200), sxHrc("2026", 36500), sxHrc("2026-11", 0)], nhomOf);
    expect(f("hrc", "2026-12-20")).toMatchObject({ ky: "2026-12", soNgay: 31, moiNgay: 100 });          // 3.100 ÷ 31
    expect(f("hrc", "2026-11-20")).toMatchObject({ ky: "2026-Q4", soNgay: 92, moiNgay: 100 });          // tháng 11 = 0 → quý 9.200 ÷ 92
    expect(f("hrc", "2027-01-05")).toBeNull();                                                          // năm 2027 chưa lập
    expect(nhapSanXuat([sxHrc("2026", 36500)], nhomOf)("hrc", "2026-03-01")).toMatchObject({ ky: "2026", soNgay: 365, moiNgay: 100 });
  });
  it("bỏ qua kế hoạch xuất bán / nhập mua và dòng không có số; cộng các hàng cùng nhóm", () => {
    const f = nhapSanXuat([{ loai: "xuat_ban", ky: "2026-12", hang: "HRC 1", tong: 9999 }, sxHrc("2026-12", 0), sxHrc("2026-12", 620, "HRC 1"), sxHrc("2026-12", 310, "HRC 2")], nhomOf);
    expect(f("hrc", "2026-12-20").moiNgay).toBe(30);   // (620 + 310) ÷ 31, cùng nhóm HRC
  });
  it("hàng KHÔNG có nhập thực tế: nhập mỗi ngày = kế hoạch sản xuất ÷ số ngày của kỳ; đầy sau = còn trống ÷ số đó", () => {
    const r = hrc({ keHoachSX: [sxHrc("2026-12", 3100)] });   // 100 t/ngày
    expect(r.nguonNhap).toBe("san_xuat"); expect(r.nhapNgay).toBe(100);
    expect(r.kySX).toMatchObject({ ky: "2026-12", tong: 3100, soNgay: 31 });
    expect(r.conTrong).toBe(650); expect(r.ngayDay).toBe(6.5);   // 650 ÷ 100
    expect(r.trangThai).toBe("gap");                              // đầy trong ≤ 7 ngày
  });
  it("có nhập thực tế (bình quân 30 ngày) thì KHÔNG dùng kế hoạch sản xuất", () => {
    const gd = [{ ngay: "2026-12-10", loai: "nhap", ten_bai: "Bk1", hang: "HRC 1", so_luong: 300 }];
    const r = hrc({ giaoDich: gd, keHoachSX: [sxHrc("2026-12", 3100)] });
    expect(r.nguonNhap).toBe("binh_quan"); expect(r.nhapNgay).toBe(10); expect(r.kySX).toBeNull();
  });
  it("kế hoạch nhập kho đang hiệu lực vẫn được ưu tiên hơn kế hoạch sản xuất", () => {
    const kh = [{ ten_bai: "Bk1", ten_khu: null, hang: "HRC 1", huong: "nhap", loai_ky: "thang", ky: "2026-12", khoi_luong: 620 }];
    const r = hrc({ keHoach: kh, keHoachSX: [sxHrc("2026-12", 3100)] });
    expect(r.nguonNhap).toBe("ke_hoach");
  });
  it("không có kế hoạch sản xuất thì giữ cách tính cũ (không nhập → không có ngày đầy)", () => {
    const r = hrc({ keHoachSX: [] });
    expect(r.nguonNhap).toBe("binh_quan"); expect(r.nhapNgay).toBe(0); expect(r.ngayDay).toBeNull(); expect(r.trangThai).toBe("khong_nhap");
  });
  it("báo hàng của Kế hoạch sản xuất không khớp tên hàng nào trong kho (đang phủ hôm nay, có số)", () => {
    const rows = [sxHrc("2026-12", 3100, "HRC 1"), sxHrc("2026-12", 500, "Cuộn cán nóng"), sxHrc("2026-11", 900, "Cuộn cán nóng"), sxHrc("2026-12", 0, "Hàng không số")];
    const r = hangKeHoachChuaKhop(rows, kho, nhomOf, "2026-12-20");
    expect(r.map((x) => x.hang)).toEqual(["Cuộn cán nóng"]);                  // HRC 1 khớp nhóm HRC; kỳ 11 đã qua; số 0 bỏ qua
    expect(r[0]).toMatchObject({ ky: "2026-12", tong: 500 });
  });
});

describe("Kế hoạch sản xuất ghi theo NHÓM / LOẠI hàng (tự hiểu qua Danh mục hàng hóa)", () => {
  const NOW_T12 = new Date("2026-12-20T10:00:00").getTime();
  const sx = (hang, tong, ky = "2026-12") => ({ loai: "san_xuat", ky, hang, tong });
  const nhomRong = (h) => h;   // chế độ xem theo từng tên hàng; tên hàng KHÔNG chứa chữ nhóm → chỉ Danh mục hàng hóa mới nối được
  const hangHoa = [
    { loai_hang: "THÉP CUỘN HRC", loai: "Thép cuộn", nhom: "HRC" },
    { loai_hang: "HRC DÀY", loai: "Thép cuộn", nhom: "HRC" },
    { loai_hang: "THÉP THANH", loai: "Thép thanh", nhom: "Thanh" },
  ];
  const mk = (chua) => ({
    dong: [{ key: "k1", loai: "thanh_pham", saiBai: false, sucChua: 1000, kieu: "tu_do", hang: "", chua, ten_bai: "B1" }],
    cap: chua.map((c) => ({ key: "k1", loai: "thanh_pham", hang: c.hang, ton: c.ton })), gan: () => "1", hangHoa,
  });
  const ngay = (k, f) => f(k, "2026-12-20");

  it("kế hoạch ghi nhóm 'HRC' → áp cho hàng 'THÉP CUỘN HRC' thuộc nhóm đó", () => {
    const kh = mk([{ hang: "THÉP CUỘN HRC", ton: 275 }]);
    const r = duBaoDay({ kho: kh, loai: "thanh_pham", nhomOf: nhomRong, now: NOW_T12, keHoachSX: [sx("HRC", 3100)] }).find((x) => x.ten === "THÉP CUỘN HRC");
    expect(r.nguonNhap).toBe("san_xuat"); expect(r.nhapNgay).toBe(100);
    expect(r.kySX).toMatchObject({ tenKH: "HRC", muc: 2, tong: 3100 });
  });
  it("kế hoạch ghi LOẠI 'Thép cuộn' cũng áp được", () => {
    const kh = mk([{ hang: "THÉP CUỘN HRC", ton: 275 }]);
    const f = nhapSanXuat([sx("Thép cuộn", 620)], nhomRong, { hangHoa, ds: [{ k: "k", ten: "THÉP CUỘN HRC", ton: 275 }] });
    expect(ngay("k", f)).toMatchObject({ moiNgay: 20, muc: 1 });
    expect(hangKeHoachChuaKhop([sx("Thép cuộn", 620)], kh, nhomRong, "2026-12-20")).toEqual([]);
  });
  it("nhóm có nhiều hàng: chia kế hoạch theo tỉ lệ tồn", () => {
    const ds = [{ k: "a", ten: "THÉP CUỘN HRC", ton: 300 }, { k: "b", ten: "HRC DÀY", ton: 100 }];
    const f = nhapSanXuat([sx("HRC", 3100)], nhomRong, { hangHoa, ds });   // 100 t/ngày chia 3 : 1
    expect(ngay("a", f).moiNgay).toBe(75); expect(ngay("b", f).moiNgay).toBe(25);
  });
  it("kế hoạch ghi ĐÚNG TÊN hàng thì ưu tiên hơn kế hoạch ghi nhóm", () => {
    const ds = [{ k: "a", ten: "THÉP CUỘN HRC", ton: 300 }, { k: "b", ten: "HRC DÀY", ton: 100 }];
    const f = nhapSanXuat([sx("HRC", 3100), sx("HRC DÀY", 620)], nhomRong, { hangHoa, ds });
    expect(ngay("b", f)).toMatchObject({ moiNgay: 20, muc: 0 });
    expect(ngay("a", f)).toMatchObject({ moiNgay: 100, muc: 2 });   // hàng còn lại nhận trọn kế hoạch nhóm
  });
  it("hàng không thuộc nhóm / loại nào của kế hoạch thì không nhận", () => {
    const ds = [{ k: "t", ten: "THÉP THANH", ton: 50 }];
    expect(ngay("t", nhapSanXuat([sx("HRC", 3100)], nhomRong, { hangHoa, ds }))).toBeNull();
  });
  it("cảnh báo 'chưa khớp' chỉ còn khi tên không là tên / loại / nhóm của hàng nào trong kho", () => {
    const kh = mk([{ hang: "THÉP CUỘN HRC", ton: 275 }]);
    const r = hangKeHoachChuaKhop([sx("HRC", 3100), sx("Gạch men", 500)], kh, nhomRong, "2026-12-20");
    expect(r.map((x) => x.hang)).toEqual(["Gạch men"]);
  });
});
