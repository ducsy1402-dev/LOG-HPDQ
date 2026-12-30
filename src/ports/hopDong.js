// HỢP ĐỒNG của lớp dữ liệu (Giai đoạn 1 kiến trúc Backend độc lập nhà cung cấp, 20/12/2026).
// Giao diện web chỉ được biết các hàm dưới đây, KHÔNG biết Supabase hay nhà cung cấp nào. Mỗi nhà cung cấp là một ADAPTER cài đặt đủ các hàm này:
//   src/adapters/supabase (hiện tại) · src/adapters/demo/chinh.js (?demo) · (sau này) adapters/http hoặc adapter PostgreSQL khác.
// Thêm / đổi hàm: sửa ở đây TRƯỚC, rồi cài ở mọi adapter; test src/ports/hop_dong.test.js kiểm tra khớp.
export const HOP_DONG = {
  // Phiên đăng nhập, vai trò, đổi mật khẩu
  phien: [
    "getSession", "layToken", "cauNoiTTP", "onAuth", "signIn", "signOut",
    "doiMatKhau", "dauVanTay", "getRole",
  ],
  // Tải dữ liệu ban đầu
  taiDuLieu: [
    "loadAll",
  ],
  // Cảng: chuyến tàu, khoảng dừng, trả hàng, sự kiện
  cang: [
    "loadEvents", "loadEventsMany", "loadAudit", "insertVoyages", "docMaChuyen",
    "updateVoyage", "deleteVoyage", "docChuyenCoLienKet", "deleteAllVoyages", "addEvent", "deleteEvent",
    "addTraHang", "deleteTraHang", "addStop", "updateStop", "deleteStop",
  ],
  // Sản lượng, mục tiêu, kế hoạch
  sanLuong: [
    "saveMucTieu", "docSanLuongThang", "saveMucTieuNhom", "docMucTieuKy", "saveMucTieuKy",
    "saveThucTe", "docKeHoachTH", "luuKhDong", "luuKhPhanXe", "luuKhPhanKho",
    "docKhaiThacTau", "saveKhaiThacTau", "docDuongBo", "saveDuongBo", "docKeHoachNgay",
    "saveKeHoachNgay",
  ],
  // Kho: sổ, lô, kế hoạch kho, phân loại tồn, CTH, tồn SAP
  kho: [
    "docCth", "saveCth", "saveKeHoachKho", "loadTonPhanLoai",
    "addTonPhanLoai", "deleteTonPhanLoai", "addGiaoDich", "updateGiaoDich", "deleteGiaoDich",
    "saveLo", "loadGiaoDichBai", "loadGiaoDichKhoang", "docTonCuonHSPM", "luuTonCuonHSPM", "docTonThepDai", "docTonThepDaiTT", "luuTonThepDai",
  ],
  // Danh mục dùng chung
  danhMuc: [
    "saveDmBang", "deleteDmBang", "upsertRows", "deleteRow", "deleteRows",
    "saveCot",
  ],
  // Phân quyền và tài khoản
  phanQuyen: [
    "listPhanQuyen", "setQuyenTaiKhoan", "setQuanTri",  "taoTaiKhoan",
    "suaTaiKhoan", "xoaTaiKhoan",
  ],
  // Trạng thái đồng bộ 365
  dongBo: [
    "docDongBo365",
  ],
};

// Hàm công khai của adapter Supabase nhưng CHỈ dùng nội bộ trong adapter (giao diện không gọi): không thuộc hợp đồng, adapter khác không cần có.
export const NOI_BO_ADAPTER = ["docTonSAP", "goiHamTaiKhoan"];

export const MOI_HAM = Object.values(HOP_DONG).flat();

// Hàm của hợp đồng mà api chưa có / hàm api có mà hợp đồng chưa khai báo
export const thieuHam = (api) => MOI_HAM.filter((h) => typeof api[h] !== "function");
export const thuaHam = (api) => Object.keys(api).filter((k) => typeof api[k] === "function" && !MOI_HAM.includes(k) && !NOI_BO_ADAPTER.includes(k));
