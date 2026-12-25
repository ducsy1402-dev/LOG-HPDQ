import { describe, it, expect } from "vitest";
import { chuanBang, timTieuDe, lapKeHoach, dongBoBang } from "./dongBoTau";
import { COT_TAU } from "./danTau";
import { anhFile } from "./danTauXuLy";

const TD = COT_TAU.map((c) => c.ten);
const n = COT_TAU.length, vt = (k) => COT_TAU.findIndex((c) => c.k === k);
const hang = (o) => { const r = Array(n).fill(""); for (const [k, v] of Object.entries(o)) r[vt(k)] = v; return r; };
const berths = [{ ma: "B05", ten: "Bến 5" }, { ma: "B08", ten: "Bến 8" }];
const dong = (o = {}) => hang({ ben: "B05", ten_tau: "SEA STAR", hang_nhap: "Than", khoi_luong: "50,000", eta: "20/12/2026", etb: "21/12/2026", etd: "24/12/2026", ...o });
const apiGia = () => { const g = { them: [], sua: [], dm: [] }; return { g, docMaChuyen: async () => [], insertVoyages: async (r) => { g.them.push(...r); return r; }, updateVoyage: async (id, p) => { g.sua.push([id, p]); }, upsertRows: async (b, r) => { g.dm.push(...r); }, deleteVoyage: async () => { throw new Error("không được xóa"); } }; };

describe("đồng bộ bảng tàu từ Excel 365", () => {
  it("chuẩn hóa ô, tìm tiêu đề dưới vài dòng tiêu đề trang", () => {
    expect(chuanBang([[" a\nb ", null, 3]])).toEqual([["a; b", "", "3"]]);
    const bang = [["BẢNG TÀU CẬP", "", ""], [], TD, dong()];
    expect(timTieuDe(chuanBang(bang)).vt).toBe(2);
    expect(timTieuDe([["x", "y"], ["1", "2"]])).toBeNull();
  });
  it("thêm tàu mới, báo cáo đúng số lượng", () => {
    const kh = lapKeHoach({ bang: [TD, dong(), dong({ ten_tau: "OCEAN KING", ben: "B08" })], berths, voyages: [], now: new Date(2026, 11, 18).getTime() });
    expect(kh.loi).toEqual([]);
    expect(kh.them).toBe(2); expect(kh.sua).toBe(0);
    expect(kh.dsHopLe[0].dongFile).toBe(2);
  });
  it("dòng lỗi bị bỏ qua và báo lại, dòng tốt vẫn ghi", () => {
    const kh = lapKeHoach({ bang: [TD, dong(), dong({ ten_tau: "LOI", khoi_luong: "abc" })], berths, voyages: [], now: new Date(2026, 11, 18).getTime() });
    expect(kh.dsHopLe.length).toBe(1);
    expect(kh.dsLoi.length).toBe(1); expect(kh.dsLoi[0]).toMatchObject({ dong: 3, tenTau: "LOI" });
  });
  it("sai cấu trúc thì không ghi gì", () => {
    expect(lapKeHoach({ bang: [["a", "b"], ["1", "2"]], berths, voyages: [] }).loi.length).toBe(1);
    const thieuCot = TD.filter((t) => !/ETD/.test(t));
    expect(lapKeHoach({ bang: [thieuCot, thieuCot.map(() => "x")], berths, voyages: [] }).loi.length).toBe(1);
    expect(lapKeHoach({ bang: [TD, dong()], berths, voyages: [], coCotDan: false }).loi.length).toBe(1);
  });
  it("giới hạn số chuyến thêm mới một lần", () => {
    const nhieu = Array.from({ length: 5 }, (_, i) => dong({ ten_tau: `TAU ${i}` }));
    const kh = lapKeHoach({ bang: [TD, ...nhieu], berths, voyages: [], now: new Date(2026, 11, 18).getTime(), gioiHanThem: 3 });
    expect(kh.dsHopLe).toEqual([]); expect(kh.loi.length).toBe(1);
  });
  it("ghi: thêm mới, cập nhật tàu cũ chỉ các ô có nội dung, không xóa", async () => {
    const cu = { id: 7, ma_chuyen: "SEA STAR / 2026 / 0001", ten_tau: "SEA STAR", ben_ma: "B05", huong: "nhap", khoi_luong: 40000, eta: new Date(2026, 11, 20).toISOString(), etb: new Date(2026, 11, 21).toISOString(), etd: new Date(2026, 11, 23).toISOString(), atb: null, atd: null, huy: false };
    const api = apiGia();
    const kq = await dongBoBang({ api, bang: [TD, dong(), dong({ ten_tau: "OCEAN KING", ben: "B08" })], berths, voyages: [cu], now: new Date(2026, 11, 18).getTime() });
    expect(kq).toMatchObject({ trangThai: "ok", them: 1, sua: 1, boQua: 0 });
    expect(api.g.them.length).toBe(1); expect(api.g.them[0].ten_tau).toBe("OCEAN KING");
    expect(api.g.sua.length).toBe(1); expect(api.g.sua[0][0]).toBe(7);
    expect(api.g.sua[0][1]).not.toHaveProperty("atb"); expect(api.g.sua[0][1]).not.toHaveProperty("ten_tau");
    expect(api.g.sua[0][1].khoi_luong).toBe(50000);
    // chỉ ghi trường THẬT SỰ KHÁC: khối lượng và ETD đổi, còn bến / hướng / ETA / ETB giống hệt thì không ghi lại
    expect(api.g.sua[0][1].etd).toBeDefined();
    for (const k of ["ben_ma", "huong", "eta", "etb"]) expect(api.g.sua[0][1]).not.toHaveProperty(k);
  });
  it("chuyến giống hệt file thì GIỮ NGUYÊN: không gọi ghi, chỉ đếm giuNguyen", async () => {
    const now = new Date(2026, 11, 18).getTime();
    const moi = lapKeHoach({ bang: [TD, dong()], berths, voyages: [], now }).dsHopLe[0].v;
    // chuyến đã có = đúng như file, nhưng kiểu dữ liệu như CSDL trả về (số dạng chữ, giờ khác định dạng, khóa jsonb đảo thứ tự)
    const cu = { id: 9, ...moi, khoi_luong: String(moi.khoi_luong), eta: moi.eta.replace("Z", "+00:00"), hang_ds: moi.hang_ds.map((h) => Object.fromEntries(Object.entries(h).reverse())), atb: null, atd: null, huy: false, ma_chuyen: "SEA STAR / 2026 / 0001" };
    const api = apiGia();
    const kq = await dongBoBang({ api, bang: [TD, dong()], berths, voyages: [cu], now });
    expect(kq).toMatchObject({ trangThai: "ok", them: 0, sua: 0, giuNguyen: 1 });
    expect(api.g.sua.length).toBe(0); expect(api.g.them.length).toBe(0); expect(api.g.dm.length).toBe(0);
    expect(kq.chiTiet.ghi).toEqual([]); expect(kq.chiTiet.giuNguyen).toBe(1);
  });
  it("hai dòng file cùng khớp một chuyến: chỉ ghi dòng có ETA gần nhất, dòng kia báo bỏ qua", async () => {
    const now = new Date(2026, 11, 18).getTime();
    const moi = lapKeHoach({ bang: [TD, dong()], berths, voyages: [], now }).dsHopLe[0].v;
    const cu = { id: 9, ...moi, atb: null, atd: null, huy: false, ma_chuyen: "SEA STAR / 2026 / 0001", khoi_luong: 1 };
    const api = apiGia();
    const lan2 = dong({ khoi_luong: "70,000", eta: "21/12/2026", etb: "22/12/2026", etd: "26/12/2026" }); // cùng tàu, ETA lệch 1 ngày
    const kq = await dongBoBang({ api, bang: [TD, dong({ khoi_luong: "50,000" }), lan2], berths, voyages: [cu], now });
    expect(kq).toMatchObject({ trangThai: "ok", them: 0, sua: 1, boQua: 1 });
    expect(api.g.sua.length).toBe(1); expect(api.g.sua[0][1].khoi_luong).toBe(50000); // dòng 2 (ETA trùng chuyến) thắng
    expect(kq.chiTiet.loi[0]).toMatchObject({ dong: 3 }); expect(kq.chiTiet.loi[0].loi[0]).toMatch(/Trùng chuyến/);
  });
  it("chuyến khác một trường (ETB đổi): ghi đúng trường đó và nêu trong chi tiết", async () => {
    const now = new Date(2026, 11, 18).getTime();
    const moi = lapKeHoach({ bang: [TD, dong()], berths, voyages: [], now }).dsHopLe[0].v;
    const cu = { id: 9, ...moi, etb: new Date(2026, 11, 19).toISOString(), atb: null, atd: null, huy: false, ma_chuyen: "SEA STAR / 2026 / 0001" };
    const api = apiGia();
    const kq = await dongBoBang({ api, bang: [TD, dong()], berths, voyages: [cu], now });
    expect(kq).toMatchObject({ them: 0, sua: 1, giuNguyen: 0 });
    expect(Object.keys(api.g.sua[0][1])).toEqual(["etb"]);
    expect(kq.chiTiet.ghi[0]).toMatchObject({ viec: "cập nhật", doi: ["ETB"] });
  });
  it("bảng lỗi cấu trúc: trangThai loi, không gọi API ghi", async () => {
    const api = apiGia();
    const kq = await dongBoBang({ api, bang: [["x"]], berths, voyages: [] });
    expect(kq.trangThai).toBe("loi"); expect(api.g.them.length + api.g.sua.length).toBe(0);
  });

  describe("luật mới 18/12: gõ nhầm tên, nhập / xuất cùng tàu, NHÁP, SHIFT", () => {
    const now = new Date(2026, 11, 18).getTime();
    const luu = (o) => ({ id: 9, ma_chuyen: "SEA STR / 2026 / 0001", ten_tau: "SEA STR", ben_ma: "B05", huong: "nhap", khoi_luong: 50000, eta: new Date(2026, 11, 20).toISOString(), etb: new Date(2026, 11, 21).toISOString(), etd: new Date(2026, 11, 24).toISOString(), atb: null, atd: null, huy: false, ...o });
    it("gõ nhầm tên (SEA STR → SEA STAR): đổi tên chuyến cũ, không thêm chuyến mới", async () => {
      const api = apiGia();
      const kq = await dongBoBang({ api, bang: [TD, dong()], berths, voyages: [luu()], now });
      expect(kq).toMatchObject({ them: 0, sua: 1 });
      expect(api.g.them.length).toBe(0);
      expect(api.g.sua[0][0]).toBe(9); expect(api.g.sua[0][1].ten_tau).toBe("SEA STAR");
      expect(kq.chiTiet.ghi[0].viec).toBe("đổi tên");
    });
    it("tên khác hẳn (không phải gõ nhầm) dù cùng bến, hướng, khối lượng: là chuyến mới, không đổi tên", async () => {
      const api = apiGia();
      const kq = await dongBoBang({ api, bang: [TD, dong()], berths, voyages: [luu({ ten_tau: "HẢI MINH 19", ma_chuyen: "HẢI MINH 19 / 2026 / 0001" })], now });
      expect(kq.them).toBe(1); expect(api.g.sua.length).toBe(0);
      expect(kq.chiTiet.moCoi.map((m) => m.tau)).toEqual(["HẢI MINH 19"]);
      expect(kq.chiTiet.moCoiId).toEqual([9]);   // id đầy đủ để web đánh dấu "ngoài lineup 365" trên Linetime
    });
    it("không chắc (hai chuyến mồ côi cùng bến, hướng, khối lượng): không đoán, thêm chuyến mới", async () => {
      const api = apiGia();
      const kq = await dongBoBang({ api, bang: [TD, dong()], berths, voyages: [luu(), luu({ id: 10, ten_tau: "SEA STY", ma_chuyen: "SEA STY / 2026 / 0001" })], now });
      expect(kq.them).toBe(1); expect(api.g.sua.length).toBe(0);
    });
    it("cùng tàu một dòng nhập, một dòng xuất: hai chuyến riêng, chuyến xuất được thêm mới", async () => {
      const api = apiGia();
      const nhapCu = luu({ ten_tau: "SEA STAR", ma_chuyen: "SEA STAR / 2026 / 0001", ten_hang: "Than", hang_ds: [{ ten_hang: "Than", loai_hang: "Than", khoi_luong: null }], loai_hang: "Than" });
      const kq = await dongBoBang({ api, bang: [TD, dong(), dong({ hang_nhap: "", hang_xuat: "Thép", khoi_luong: "20,000", eta: "22/12/2026", etb: "23/12/2026", etd: "25/12/2026" })], berths, voyages: [nhapCu], now });
      expect(kq.them).toBe(1); expect(api.g.them[0].huong).toBe("xuat");
      expect(kq.boQua).toBe(0); // không còn báo "trùng chuyến"
    });
    it("dòng NHÁP bị bỏ qua hẳn (không thêm, không sửa, không báo lỗi) và được đếm", () => {
      const kh = lapKeHoach({ bang: [TD, dong(), dong({ ben: "B08" , loai_dong: "NHÁP" })], berths, voyages: [], now });
      expect(kh.them).toBe(1); expect(kh.dsLoi.length).toBe(0); expect(kh.nhap).toBe(1);
      const sai = lapKeHoach({ bang: [TD, dong({ loai_dong: "KHAC" })], berths, voyages: [], now });
      expect(sai.dsLoi[0].loi[0]).toMatch(/LOẠI DÒNG/);
    });
    it("dòng SHIFT: ghi thành chuyển bến của chuyến chính (chuyến mới), không thêm chuyến; chạy lại không nhân đôi", async () => {
      const bang = [TD, dong({ etb: "21/12/2026 06:00", etd: "24/12/2026" }), dong({ ben: "B08", etb: "22/12/2026 18:00" , loai_dong: "SHIFT" })];
      const api = apiGia(); const stopsGhi = []; api.addStop = async (r) => { stopsGhi.push(r); return r; }; api.insertVoyages = async (r) => r.map((v, i) => ({ ...v, id: 100 + i }));
      const kq = await dongBoBang({ api, bang, berths, voyages: [], now, stops: [] });
      expect(kq).toMatchObject({ trangThai: "ok", them: 1 }); expect(kq.shift).toBe(1);
      expect(stopsGhi[0]).toMatchObject({ voyage_id: 100, loai: "shifting", ben_cu: "B05", ben_moi: "B08" });
      expect(new Date(stopsGhi[0].den).getTime()).toBe(new Date(2026, 11, 22, 18).getTime());
      // lần sau: chuyến và chuyển bến đã có → giữ nguyên, không ghi gì
      const cu = lapKeHoach({ bang, berths, voyages: [], now }).dsHopLe[0].v;
      const voy = { id: 100, ...cu, atb: null, atd: null, huy: false };
      const stop = { id: 7, voyage_id: 100, loai: "shifting", ben_moi: "B08", tu: stopsGhi[0].tu, den: stopsGhi[0].den };
      const api2 = apiGia(); api2.addStop = async () => { throw new Error("không được ghi lại"); };
      const kq2 = await dongBoBang({ api: api2, bang, berths, voyages: [voy], now, stops: [stop] });
      expect(kq2).toMatchObject({ them: 0, sua: 0, giuNguyen: 1 });
    });
    it("dòng SHIFT đặt ĐÂU CŨNG ĐƯỢC: phía trên, xa dòng chính, giữa các tàu khác; gắn theo tên tàu và khoảng ETB–ETD", () => {
      const shift = dong({ ben: "B08", etb: "22/12/2026 18:00", loai_dong: "SHIFT" });
      const chinh = dong({ etb: "21/12/2026 06:00", etd: "24/12/2026" });
      for (const bang of [[TD, shift, chinh], [TD, chinh, dong({ ten_tau: "OCEAN KING" }), dong({ ten_tau: "THIÊN PHÚC 27", ben: "B08" }), shift]]) {
        const kh = lapKeHoach({ bang, berths, voyages: [], now });
        const sea = kh.dsHopLe.find((a) => a.v.ten_tau === "SEA STAR");
        expect(kh.dsLoi.length).toBe(0); expect(sea.shifts.length).toBe(1); expect(sea.shifts[0]).toMatchObject({ ben_cu: "B05", ben_ma: "B08" });
      }
    });
    it("cùng tàu có hai chuyến (nhập rồi xuất): dòng SHIFT gắn vào chuyến có khoảng ETB–ETD chứa giờ chuyển bến", () => {
      const nhap = dong({ etb: "21/12/2026", etd: "23/12/2026" });
      const xuat = dong({ hang_nhap: "", hang_xuat: "Thép", etb: "27/12/2026", etd: "30/12/2026", eta: "26/12/2026" });
      const shift = dong({ ben: "B08", etb: "28/12/2026 10:00", loai_dong: "SHIFT" });
      const kh = lapKeHoach({ bang: [TD, shift, nhap, xuat], berths, voyages: [], now });
      expect(kh.dsHopLe.find((a) => a.v.huong === "xuat").shifts.length).toBe(1);
      expect(kh.dsHopLe.find((a) => a.v.huong === "nhap").shifts.length).toBe(0);
    });
    it("dòng SHIFT không có dòng chính: KHÔNG báo lỗi; ETB của SHIFT ngoài khoảng ETB–ETD của chuyến vẫn ghi chuyển bến (anh Sỹ 25/12/2026)", () => {
      const a = lapKeHoach({ bang: [TD, dong({ ben: "B08", etb: "22/12/2026" , loai_dong: "SHIFT" }), dong({ ten_tau: "OCEAN KING" })], berths, voyages: [], now });
      expect(a.dsLoi).toEqual([]); expect(a.them).toBe(1);   // web không có chuyến SEA STAR: bỏ qua dòng SHIFT, không lỗi
      const b = lapKeHoach({ bang: [TD, dong(), dong({ ben: "B08", etb: "30/12/2026" , loai_dong: "SHIFT" })], berths, voyages: [], now });   // sau ETD (24/12)
      expect(b.dsLoi).toEqual([]); const sea = b.dsHopLe[0];
      expect(sea.shifts.length).toBe(1); expect(sea.shifts[0]).toMatchObject({ ben_cu: "B05", ben_ma: "B08" }); expect(sea.ghiChu.join(" ")).toMatch(/ngoài khoảng ETB – ETD/);
      const c = lapKeHoach({ bang: [TD, dong(), dong({ ben: "B08", etb: "19/12/2026" , loai_dong: "SHIFT" })], berths, voyages: [], now });   // trước ETB (21/12)
      expect(c.dsLoi).toEqual([]); expect(c.dsHopLe[0].shifts.length).toBe(1); expect(+new Date(c.dsHopLe[0].shifts[0].tu)).toBeLessThan(+new Date(c.dsHopLe[0].shifts[0].den));
      const d = lapKeHoach({ bang: [TD, dong({ etb: "21/12/2026", etd: "23/12/2026" }), dong({ hang_nhap: "", hang_xuat: "Thép", etb: "27/12/2026", etd: "30/12/2026", eta: "26/12/2026" }), dong({ ben: "B08", etb: "25/12/2026", loai_dong: "SHIFT" })], berths, voyages: [], now });   // ngoài cả hai chuyến: gắn chuyến có ETB gần nhất (27/12)
      expect(d.dsHopLe.find((x) => x.v.huong === "xuat").shifts.length).toBe(1); expect(d.dsHopLe.find((x) => x.v.huong === "nhap").shifts.length).toBe(0);
    });
    it("báo chuyến còn trên web mà file không dòng nào nhận (không xóa)", async () => {
      const api = apiGia();
      const mo = luu({ id: 30, ten_tau: "OLD SHIP", ma_chuyen: "OLD SHIP / 2026 / 0001", ben_ma: "B08", khoi_luong: 1 });
      const kq = await dongBoBang({ api, bang: [TD, dong()], berths, voyages: [mo], now });
      expect(kq.chiTiet.moCoi.map((x) => x.tau)).toEqual(["OLD SHIP"]);
      expect(kq.chiTiet.moCoiId).toHaveLength(1);
    });
  });

  describe("ba chiều (SQL 43): chỉ lấy ô file đổi kể từ lần đồng bộ trước", () => {
    const now = new Date(2026, 11, 18).getTime();
    const goc = () => lapKeHoach({ bang: [TD, dong()], berths, voyages: [], now }).dsHopLe[0].v;
    const voy = (o = {}) => ({ id: 9, ...goc(), atb: null, atd: null, huy: false, ma_chuyen: "SEA STAR / 2026 / 0001", ...o });
        it("web sửa tay ETB, file không đổi ETB → giữ ETB của web; file đổi ETD → ghi ETD, kèm ảnh file mới", async () => {
      const snap = anhFile(goc());
      const cu = voy({ etb: new Date(2026, 11, 22).toISOString(), file_goc: snap });
      const api = apiGia();
      const kq = await dongBoBang({ api, bang: [TD, dong({ etd: "26/12/2026" })], berths, voyages: [cu], now, coFileGoc: true });
      expect(kq).toMatchObject({ them: 0, sua: 1 });
      const p = api.g.sua[0][1];
      expect(p).not.toHaveProperty("etb"); expect(p.etd).toBeDefined(); expect(p.file_goc.etd).toBe(new Date(2026, 11, 26).toISOString());
    });
    it("lần đầu (chưa có file_goc): file thắng ô khác web; ảnh file được lưu", async () => {
      const cu = voy({ etb: new Date(2026, 11, 22).toISOString() });
      const api = apiGia();
      const kq = await dongBoBang({ api, bang: [TD, dong()], berths, voyages: [cu], now, coFileGoc: true });
      expect(kq.sua).toBe(1); expect(api.g.sua[0][1].etb).toBe(new Date(2026, 11, 21).toISOString()); expect(api.g.sua[0][1].file_goc).toBeDefined();
    });
    it("chuyến giống hệt file nhưng chưa có ảnh: chỉ ghi ảnh, vẫn tính là giữ nguyên", async () => {
      const api = apiGia();
      const kq = await dongBoBang({ api, bang: [TD, dong()], berths, voyages: [voy()], now, coFileGoc: true });
      expect(kq).toMatchObject({ them: 0, sua: 0, giuNguyen: 1 });
      expect(Object.keys(api.g.sua[0][1])).toEqual(["file_goc"]);
      // lần sau đã có ảnh: không ghi gì
      const api2 = apiGia();
      await dongBoBang({ api: api2, bang: [TD, dong()], berths, voyages: [voy({ file_goc: api.g.sua[0][1].file_goc })], now, coFileGoc: true });
      expect(api2.g.sua.length).toBe(0);
    });
    it("chuyến mới ghi kèm ảnh file; chưa chạy SQL 43 (coFileGoc false) thì không đụng cột file_goc", async () => {
      const a = apiGia(); await dongBoBang({ api: a, bang: [TD, dong()], berths, voyages: [], now, coFileGoc: true });
      expect(a.g.them[0].file_goc).toBeDefined(); expect(a.g.them[0].file_goc).not.toHaveProperty("ma_chuyen");
      const b = apiGia(); await dongBoBang({ api: b, bang: [TD, dong()], berths, voyages: [], now, coFileGoc: false });
      expect(b.g.them[0]).not.toHaveProperty("file_goc");
    });
  });

  it("ô BẾN chỉ có một bến mà chuyến trên web còn bến phụ cũ (B03/HH3): xóa bến phụ", async () => {
    const now = new Date(2026, 11, 18).getTime();
    const moi = lapKeHoach({ bang: [TD, dong({ ben: "B05" })], berths, voyages: [], now }).dsHopLe[0].v;
    const cu = { id: 9, ...moi, ben_phu: "B08", atb: null, atd: null, huy: false, ma_chuyen: "SEA STAR / 2026 / 0001" };
    const api = apiGia();
    const kq = await dongBoBang({ api, bang: [TD, dong({ ben: "B05" })], berths, voyages: [cu], now });
    expect(kq.sua).toBe(1); expect(api.g.sua[0][1]).toEqual({ ben_phu: null });
    expect(kq.chiTiet.ghi[0].doi).toEqual(["bến phụ"]);
  });
});

describe("dòng SHIFT không có dòng chính trong file", () => {
  const now = new Date(2026, 11, 18).getTime();
  const webV = (o = {}) => ({ id: 9, ma_chuyen: "SEA STAR / 2026 / 0001", ten_tau: "SEA STAR", ben_ma: "B05", huong: "nhap", khoi_luong: 50000, eta: new Date(2026, 11, 20).toISOString(), etb: new Date(2026, 11, 21).toISOString(), etd: new Date(2026, 11, 24).toISOString(), huy: false, ...o });
  const shift = (o = {}) => dong({ ben: "B08", etb: "22/12/2026 10:00", loai_dong: "SHIFT", ...o });
  const khac = dong({ ten_tau: "OCEAN KING", ben: "B08" });
  it("có chuyến cùng tên tàu trên web: ghi chuyển bến vào chuyến đó, chuyến đó không bị coi là mồ côi", () => {
    const kh = lapKeHoach({ bang: [TD, shift(), khac], berths, voyages: [webV()], now, stops: [] });
    expect(kh.dsLoi).toEqual([]); const x = kh.dsHopLe.find((e) => e.goc?.id === 9);
    expect(x.shiftGhi).toHaveLength(1); expect(x.shiftGhi[0].s).toMatchObject({ ben_cu: "B05", ben_ma: "B08" }); expect(x.patch).toEqual({});
    expect(kh.moCoiId).toEqual([]);
  });
  it("chạy lại khi chuyển bến đã ghi rồi: không ghi thêm, không sửa", () => {
    const luc = (h) => new Date(2026, 11, 22, h).toISOString();
    const stops = [{ id: 5, voyage_id: 9, loai: "shifting", ben_cu: "B05", ben_moi: "B08", tu: luc(9), den: luc(10) }];
    const kh = lapKeHoach({ bang: [TD, shift(), khac], berths, voyages: [webV({ ben_ma: "B08" })], now, stops });
    expect(kh.dsLoi).toEqual([]); expect(kh.dsHopLe.find((e) => e.goc?.id === 9)?.shiftGhi || []).toEqual([]);
  });
  it("web cũng không có chuyến nào của tàu: bỏ qua dòng SHIFT, không lỗi, không thêm chuyến", () => {
    const kh = lapKeHoach({ bang: [TD, shift({ ten_tau: "TAU LA" }), khac], berths, voyages: [webV()], now, stops: [] });
    expect(kh.dsLoi).toEqual([]); expect(kh.them).toBe(1);
  });
  it("vẫn báo lỗi khi dòng SHIFT thiếu BẾN hoặc ETB", () => {
    const kh = lapKeHoach({ bang: [TD, shift({ ben: "" }), khac], berths, voyages: [webV()], now, stops: [] });
    expect(kh.dsLoi[0].loi[0]).toMatch(/thiếu BẾN/);
  });
});

