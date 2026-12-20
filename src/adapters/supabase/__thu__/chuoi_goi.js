// Bộ "chụp chuỗi gọi" để chứng minh việc tách lớp (Giai đoạn 1) KHÔNG đổi hành vi: gọi từng hàm của adapter Supabase với một client GIẢ ghi lại
// mọi lệnh (bảng, thao tác, tham số) rồi so với bản chụp vàng (__golden__) lấy từ mã TRƯỚC khi tách. Không cần mạng, không chạm CSDL thật.
const KQ = { data: [], error: null, count: null };

// Client giả: mọi chuỗi .from("x").select().eq()… được ghi lại; await thì trả KQ (danh sách rỗng, không lỗi)
export function giaSupabase(ghi) {
  const chuoi = (dau) => {
    const ops = [dau];
    const p = new Proxy(function () {}, {
      get(_, k) {
        if (k === "then") return (res, rej) => { ghi.push(ops.map((o) => [o[0], o[1]])); return Promise.resolve(KQ).then(res, rej); };
        return (...args) => { ops.push([String(k), args]); return p; };
      },
    });
    return p;
  };
  return {
    from: (t) => chuoi(["from", [t]]),
    rpc: (n, a) => chuoi(["rpc", [n, a]]),
    auth: {
      getSession: async () => ({ data: { session: { access_token: "TOKEN" } } }),
      signInWithPassword: async (x) => { ghi.push([["auth.signInWithPassword", [{ ...x, password: "***" }]]]); return { data: { session: { access_token: "TOKEN" } }, error: null }; },
      updateUser: async (x) => { ghi.push([["auth.updateUser", [{ ...x, password: "***" }]]]); return { data: {}, error: null }; },
      signOut: async () => { ghi.push([["auth.signOut", []]]); return { error: null }; },
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
    functions: { invoke: async (ten, o) => { ghi.push([["functions.invoke", [ten, o]]]); return { data: { ok: true }, error: null }; } },
  };
}

const R1 = { id: 1, ten_bai: "Kho F", ten_khu: "F01", hang: "Thép", so_luong: 5, ngay: "2026-12-01", loai: "nhap" };
const NHOM_SL = (huongVT) => [
  { thang: "2026-12", huong: "nhap", loai: "Hàng A", donVi: "hoa_phat", hang: "HRC", nv: "Nhập tàu", tan: 100, ghi_chu: "g" },
  { thang: "2026-12", huong: "xuat", loai: "Hàng B", donVi: "nha_thau", hang: "", nv: "", tan: null },
  ...(huongVT ? [] : []),
];
// Mỗi mục: [tên hàm, [tham số…]]. Có thể nhiều ca cho một hàm (tên_hàm#2). Hàm mới thêm vào adapter PHẢI có ca mẫu ở đây (test kiểm).
export const MAU_GOI = {
  "getSession": [], "layToken": [], "onAuth": [() => {}], "signIn": ["a@b.c", "mk"], "signOut": [],
  "doiMatKhau": ["a@b.c", "cu", "moimoimoi"], "dauVanTay": [], "getRole": ["uid-1"],
  "loadAll": [{ tu: "2026-12-01T00:00:00.000Z", xemTien: false }],
  "loadAll#nhe": [{ tu: "2026-12-01T00:00:00.000Z", xemTien: true, nhe: true }],
  "loadAll#kho": [{ tu: "2026-12-01T00:00:00.000Z", xemTien: false, phan: "kho" }],
  "loadEvents": [7], "loadEventsMany": [[1, 2, 3]], "loadAudit": [7],
  "insertVoyages": [[{ ma_chuyen: "A / 2026 / 0001", ten_tau: "A", huong: "nhap" }, { ma_chuyen: "B / 2026 / 0001", ten_tau: "B", huong: "xuat", kieu_tp: "x" }]],
  "docMaChuyen": ["TÀU A", 2026], "updateVoyage": [7, { ten_tau: "Z" }],
  "saveMucTieu": [[{ thang: "2026-12", huong: "nhap", loai_hang: "HRC", tan: 10, ghi_chu: "x" }, { thang: "2026-12", huong: "xuat", loai_hang: "Phôi", tan: null }]],
  "docSanLuongThang": ["cang", "2026-12"], "docSanLuongThang#vt": ["van_tai", "2026-12"],
  "saveMucTieuNhom": ["cang", NHOM_SL()], "saveMucTieuNhom#vt": ["van_tai", NHOM_SL()],
  "docMucTieuKy": ["cang", "2026-Q4"], "docMucTieuKy#vt": ["van_tai", "2026"],
  "saveMucTieuKy": ["cang", NHOM_SL()], "saveMucTieuKy#vt": ["van_tai", NHOM_SL()],
  "saveThucTe": ["cang", [{ ngay: "2026-12-01", ca: "CA 1", huong: "nhap", loai: "HRC", tan: 5 }, { ngay: "2026-12-02", ca: "CA 1", huong: "xuat", loai: "HRC", tan: null }]],
  "saveThucTe#vt": ["van_tai", [{ ngay: "2026-12-01", ca: "CA 1", huong: "pvc", loai: "Xe ben", donVi: "hoa_phat", hang: "HRC", tan: 5, tenHang: "X" }, { ngay: "2026-12-02", ca: "CA 1", huong: "pvc", loai: "Xe ben", donVi: "nha_thau", hang: "", tan: null, tenHang: "" }]],
  "docKeHoachTH": ["2026-12"], "luuKhDong": ["san_xuat", "2026-12", { ghi: [{ hang: "HRC", bo: 1, bien: 2, tong: 3 }], xoa: ["Phôi"] }],
  "luuKhPhanXe": ["san_xuat", "2026-12", "HRC", "bo", [{ loai_xe: "ben", don_vi: "hoa_phat", tan: 3 }, { loai_xe: "", don_vi: "x", tan: 0 }]],
  "luuKhPhanKho": ["san_xuat", "2026-12", "HRC", [{ ten_bai: "Kho F", ten_khu: "F01", tan: 3 }]],
  "docKhaiThacTau": [["2026-11", "2026-12"]],
  "saveKhaiThacTau": [{ them: [{ thang: "2026-12", ten_tau: "A", noi_dung: "Nhập", nhom_hang: "HRC", ben_ma: "B01", khoi_luong_kg: 1000 }], sua: [{ id: 3, khoi_luong_kg: 5 }], xoa: [9], thayThang: "2026-12" }],
  "docDuongBo": [["2026-11", "2026-12", "2026-Q4", "2026"]],
  "saveDuongBo": [{ ghi: [{ ngay: "2026-12-01", nhom_hang: "HRC", huong: "xuat", tan: 5 }], xoa: [{ ngay: "2026-12-02", nhom_hang: "HRC", huong: "xuat" }], kh: [{ thang: "2026-12", nhom_hang: "HRC", huong: "xuat", tan: 9 }, { thang: "2026-11", nhom_hang: "HRC", huong: "nhap", tan: null }] }],
  "docTonSAP": [], "docDongBo365": [], "docCth": [],
  "saveCth": ["cth_lich", { ghi: [{ id: 3, ten: "a" }, { ten: "b" }], xoa: [8], thay: true }],
  "docKeHoachNgay": ["2026-12-01", "2026-12-31"],
  "saveKeHoachNgay": [[{ voyage_id: 1, ngay: "2026-12-01", khoi_luong: 5, ghi_chu: "ben:1|2" }, { voyage_id: 1, ngay: "2026-12-02", khoi_luong: null }]],
  "saveKeHoachKho": [{ them: [{ ten_bai: "Kho F", hang: "T", ky: "2026-12", loai_ky: "thang", huong: "nhap", so_luong: 1 }], sua: [{ id: 4, so_luong: 2 }], xoa: [5] }],
  "saveDmBang": ["pa_suc_chua", [{ id: 1, a: 1 }, { b: 2 }]], "deleteDmBang": [[1, 2]],
  "loadTonPhanLoai": [], "addTonPhanLoai": [[{ ngay: "2026-12-01", hang: "T", phan_loai: "dau_co", so_luong: 1 }]], "deleteTonPhanLoai": [3],
  "addGiaoDich": [[R1, { ...R1, id: 2 }]], "updateGiaoDich": [4, { so_luong: 9 }], "deleteGiaoDich": [4],
  "saveLo": [[{ so_lo: "L1", hang: "T" }]],
  "loadGiaoDichBai": [["Kho F", "Kho G", ""]], "loadGiaoDichKhoang": ["2026-11-01", "2026-12-20"],
  "deleteVoyage": [7], "deleteAllVoyages": [],
  "addEvent": [{ voyage_id: 1, loai: "x" }], "deleteEvent": [2],
  "addTraHang": [{ voyage_id: 1, khoi_luong: 3 }], "deleteTraHang": [2],
  "addStop": [{ voyage_id: 1, loai: "stop" }], "updateStop": [2, { den: "x" }], "deleteStop": [2],
  "upsertRows": ["berths", [{ ma: "B01", ten: "x" }], "ma"], "upsertRows#id": ["kho_bai", [{ id: 1, ten_bai: "a" }, { ten_bai: "b" }], "id"],
  "deleteRow": ["berths", "ma", "B01"], "deleteRows": ["berths", "ma", ["B01", "B02"]],
  "saveCot": ["vehicles", [{ ma: "c1", ten: "Cột 1" }]],
  "listPhanQuyen": [], "setQuyenTaiKhoan": ["uid-1", { xem: ["tat_ca"], sua: ["linetime"], coVaiTro: false }], "setQuanTri": ["uid-1", true],
  "goiHamTaiKhoan": [{ hanh_dong: "xoa", user_id: "u" }], "taoTaiKhoan": [{ ten: "abc", mat_khau: "***" }],
  "suaTaiKhoan": ["uid-1", { ho_ten: "A", ten: "moi", vaiTro: "xem" }], "xoaTaiKhoan": ["uid-1"],
};

const rutGon = (v) => { try { return JSON.parse(JSON.stringify(v ?? null, (k, x) => (typeof x === "function" ? "[hàm]" : x))); } catch { return "[không tuần tự hóa được]"; } };

// Gọi mọi ca mẫu trên `api`, trả { "tên#ca": { truyVan: [[ [op,args]… ]…], loi, ketQua } }; `ghi` là mảng dùng chung với giaSupabase
export async function chayTatCa(api, ghi) {
  const out = {};
  for (const [khoa, args] of Object.entries(MAU_GOI)) {
    const ten = khoa.split("#")[0];
    ghi.length = 0;
    let loi = null, kq = null;
    try {
      if (typeof api[ten] !== "function") throw new Error("KHÔNG CÓ HÀM " + ten);
      kq = await api[ten](...args);
    } catch (e) { loi = String(e?.message || e); }
    out[khoa] = { truyVan: rutGon(ghi), loi, ketQua: rutGon(kq) };
  }
  return out;
}
