// Xuất đường bộ (anh Sỹ 16/12/2026; gộp từ web HRC của đồng nghiệp): sản lượng xuất bán bằng đường bộ theo ngày + kế hoạch tháng, tính lũy kế, % đạt, cần xuất mỗi ngày còn lại.
// Bảng xuat_duong_bo / ke_hoach_duong_bo (SQL 36). Không đụng vào sản lượng qua cảng (san_luong_cang) hay các biểu đồ có sẵn.

// ngays: các ngày yyyy-mm-dd của tháng (theo thứ tự); tan: Map ngày -> tấn (ô trống = chưa có số); keHoach: tấn của tháng (null = chưa lập); homNay: yyyy-mm-dd
export function tongHopDuongBo({ ngays, tan, keHoach = null, homNay }) {
  let lk = 0; const luyKe = [];
  for (const n of ngays) { lk += +tan.get(n) || 0; luyKe.push(lk); }
  const tong = lk, kh = keHoach != null && keHoach > 0 ? +keHoach : null;
  // Ngày còn lại: từ hôm nay (hôm nay chưa chốt nên còn tính) tới hết tháng; tháng đã qua = 0; tháng chưa tới = cả tháng
  const conNgay = ngays.filter((n) => n >= homNay).length, conLai = kh != null ? Math.max(0, kh - tong) : null;
  return { tong, luyKe, keHoach: kh, pct: kh != null ? tong / kh : null, conLai, ngayConLai: conNgay, canMoiNgay: conLai != null && conNgay > 0 ? conLai / conNgay : null, vuotKH: kh != null && tong > kh + 1e-9 };
}

// Dán nhanh: các dòng "ngày <tab / khoảng trắng / ;> tấn" -> [{ ngay, tan }] chỉ ngày thuộc tháng; docNgay(ô) trả yyyy-mm-dd hoặc null, docTan(ô) trả số hoặc null
export function docDongDuongBo(bang, docNgay, docTan, thang) {
  const ok = [], loi = [];
  for (const r of bang) {
    const o = r.filter((x) => x !== "" && x != null); if (o.length < 2) { if (o.length) loi.push(`"${o.join(" ")}": thiếu ngày hoặc số tấn`); continue; }
    const ngay = docNgay(o[0]), tan = docTan(o[1]);
    if (!ngay) { if (/\d/.test(String(o[0]))) loi.push(`Ngày "${o[0]}" không đọc được`); continue; } // dòng tiêu đề (không có số) bỏ qua
    if (ngay.slice(0, 7) !== thang) { loi.push(`Ngày ${ngay.slice(8)}/${ngay.slice(5, 7)} ngoài tháng ${thang.slice(5)}/${thang.slice(0, 4)}`); continue; }
    if (tan == null || !(tan >= 0)) { loi.push(`Ngày ${ngay.slice(8)}/${ngay.slice(5, 7)}: số tấn "${o[1]}" không hợp lệ`); continue; }
    ok.push({ ngay, tan });
  }
  return { ok, loi };
}
