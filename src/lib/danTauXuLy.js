// Xử lý bảng tàu (Dán nhanh bảng tàu VÀ đồng bộ tự động từ 365): MỘT nơi duy nhất cho phần "đọc dòng → khớp chuyến cũ → ghi CSDL", dùng chung cho
// hộp Dán nhanh (pages/cang/DanNhanh.jsx) và script đồng bộ nền (scripts/dong-bo-365). Quy tắc đọc cột, khớp chuyến: src/lib/danTau.js.
import { docDongTau, thuTuNgayBangTau, timChuyenTBA, timChuyenCoTen } from "./danTau";
import { timBen } from "./checks";
import { maChuyenMoi, chuyenDaRoi } from "./linetime";
import { plain, ms } from "./format";

// Ghi tàu của nhiều chuyến vào danh mục tàu bằng MỘT lệnh; cùng tên tàu thì gộp, giá trị có ưu tiên hơn ô trống. Lỗi danh mục không chặn việc lưu chuyến.
export async function ghiDanhMucNhieu(api, vs) {
  const m = new Map();
  for (const v of vs) {
    if (!v.ten_tau || v.ten_tau === "TBA") continue;
    const o = m.get(v.ten_tau) || { ten: v.ten_tau, dwt: null, loa: null, draft: null };
    m.set(v.ten_tau, { ten: o.ten, dwt: v.dwt ?? o.dwt, loa: v.loa ?? o.loa, draft: v.draft ?? o.draft });
  }
  try { if (m.size) await api.upsertRows("vessels", [...m.values()], "ten"); } catch { /* bỏ qua */ }
}

// dong: các dòng dữ liệu (mảng ô chữ, không gồm tiêu đề); cot: khóa cột theo thứ tự ô. Trả mỗi dòng một phần tử: null (dòng trống / không có tên tàu) hoặc { v, loi, trong, ghiChu, goc, doiTen }
//   goc = chuyến cũ khớp (cập nhật), không có = thêm mới (đã cấp sẵn ma_chuyen tạm); doiTen = chuyến TBA được đổi tên.
export function tinhKetQuaDan({ dong, cot, berths = [], voyages = [], now = Date.now(), hangHoa = [], coSql19 = true, coSql28 = true }) {
  // Nhóm hàng: danh mục hàng hóa; hàng chỉ có ở chuyến cũ thì lấy loại hàng của chuyến đó
  const nhomCua = (ten) => hangHoa.find((h) => plain(h.loai_hang) === plain(ten))?.nhom || voyages.find((x) => x.ten_hang && x.loai_hang && plain(x.ten_hang) === plain(ten))?.loai_hang || null;
  const moi = [], thuTu = thuTuNgayBangTau(dong, cot), dungTBA = new Set(); // dd/mm hay mm/dd: theo cả cột; dungTBA: chuyến TBA đã khớp một dòng
  return dong.map((o) => {
    if (o.every((c) => !String(c ?? "").trim())) return null;
    const kq = docDongTau(o, cot, { berthOf: (x) => timBen(berths, x), now, nhomCua, thuTu });
    if (!kq) return null; // không có tên tàu: bỏ qua
    const { v } = kq;
    if (!coSql28) delete v.ben_phu; // chưa chạy SQL 28: chưa lưu được bến phụ
    if (!coSql19) { delete v.hang_ds; }
    // Tàu có tên: khớp theo tên; tàu TBA: khớp theo bến + hướng + khối lượng (xem timChuyenTBA), mỗi chuyến cũ chỉ khớp một dòng
    // Dán đè KHÔNG thêm trùng (19/11): dòng dán khớp cả chuyến ĐÃ RỜI nếu là cùng lần cập (cùng ngày ETA / ETB…, xem cungLanCap); chỉ khi ETA nằm sau giờ rời của chuyến cũ mới là chuyến mới
    let goc = v.ten_tau !== "TBA" ? timChuyenCoTen(v, voyages, now) : timChuyenTBA(v, voyages, dungTBA, now), doiTen = false;
    // Tàu có tên mới mà chưa chuyến nào mang tên đó: nếu có chuyến TBA khớp (bến + hướng + khối lượng) thì ĐỔI TÊN chuyến TBA đó, không thêm chuyến mới
    if (!goc && v.ten_tau !== "TBA") { goc = timChuyenTBA(v, voyages, dungTBA, now); doiTen = !!goc; }
    if (goc && (v.ten_tau === "TBA" || doiTen)) dungTBA.add(goc.id);
    if (!goc) {
      const nam = new Date(ms(v.etb || v.eta) || Date.now()).getFullYear();
      v.ma_chuyen = maChuyenMoi(v.ten_tau, nam, [...voyages, ...moi]);
      moi.push(v);
    }
    return { ...kq, goc, doiTen: !!goc && goc.ten_tau === "TBA" && v.ten_tau !== "TBA" };
  });
}

// Chuyến TBA cũ (chưa cập bến, chưa hủy) KHÔNG còn dòng nào trong bảng vừa dán (thường do dòng đó đã đổi bến / khối lượng nên thành chuyến mới và chuyến cũ còn sót lại)
export function tbaCuCua(dsDong, voyages, now = Date.now()) {
  if (!dsDong.length) return [];
  const dung = new Set(dsDong.filter((x) => x.goc).map((x) => x.goc.id));
  return voyages.filter((x) => String(x.ten_tau || "").trim().toUpperCase() === "TBA" && !x.huy && !x.atb && !chuyenDaRoi(x, now) && !dung.has(x.id));
}

// Ghi các dòng đã tính (dsDong: kết quả không null và không có lỗi). api cần: docMaChuyen, insertVoyages, updateVoyage, upsertRows, deleteVoyage (nếu có xoaTBA).
// Trả { them, sua, xoa } (số chuyến). Không bao giờ xóa chuyến nào ngoài danh sách xoaTBA người gọi đưa vào.
export async function ghiKetQuaDan(api, { dsDong, voyages = [], xoaTBA = [] }) {
  const them = dsDong.filter((x) => !x.goc).map((x) => x.v), sua = dsDong.filter((x) => x.goc);
  // Lưu NHANH (anh Sỹ 19/11/2026): mọi việc không phụ thuộc nhau chạy cùng lúc thay vì nối đuôi từng dòng
  const dsMa = [...them, ...sua.filter((x) => x.doiTen).map((x) => x.v)]; // chuyến mới và chuyến TBA được đổi tên đều cấp mã theo tên mới
  if (dsMa.length) {
    // Cấp lại mã chuyến theo số lớn nhất ĐANG CÓ trong CSDL (web chỉ tải chuyến gần đây, hoặc có người vừa thêm): tránh lỗi trùng mã voyages_ma_chuyen_key; mỗi (tàu, năm) hỏi CSDL một lần, các lần hỏi chạy cùng lúc
    const khoa = new Map();
    for (const v of dsMa) { const ten = String(v.ten_tau || "TBA").trim().toUpperCase(), nam = new Date(ms(v.etb || v.eta) || Date.now()).getFullYear(); khoa.set(ten + "|" + nam, [ten, nam]); }
    const daCo = new Map(await Promise.all([...khoa].map(async ([k, [ten, nam]]) => [k, (await api.docMaChuyen(ten, nam)).map((ma_chuyen) => ({ ma_chuyen }))])));
    for (const v of dsMa) {
      const ten = String(v.ten_tau || "TBA").trim().toUpperCase(), nam = new Date(ms(v.etb || v.eta) || Date.now()).getFullYear(), k = ten + "|" + nam;
      v.ma_chuyen = maChuyenMoi(ten, nam, [...voyages, ...daCo.get(k)]);
      daCo.get(k).push({ ma_chuyen: v.ma_chuyen });
    }
  }
  const viec = [
    ...(them.length ? [() => api.insertVoyages(them)] : []),
    ...[...sua.reduce((m, x) => { const patch = { ...x.v }; if (!x.doiTen) { delete patch.ma_chuyen; delete patch.ten_tau; } if (Object.keys(patch).length) m.set(x.goc.id, patch); return m; }, new Map())].map(([id, patch]) => () => api.updateVoyage(id, patch)), // một chuyến chỉ ghi một lần (dòng sau thắng)
    () => ghiDanhMucNhieu(api, dsDong.map((x) => x.v)),
    ...xoaTBA.map((x) => () => api.deleteVoyage(x.id)),
  ];
  for (let i = 0; i < viec.length; i += 8) await Promise.all(viec.slice(i, i + 8).map((f) => f())); // tối đa 8 lệnh một lượt
  return { them: them.length, sua: sua.length, xoa: xoaTBA.length };
}
