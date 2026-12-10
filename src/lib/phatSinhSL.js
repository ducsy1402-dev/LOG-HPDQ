import { tongTheoNhom } from "./bieuDoSanLuong";
import { khoaCot } from "./sanLuongTT";

// Sản lượng PHÁT SINH so với kế hoạch của một kỳ (Kế hoạch tổng hợp; anh Sỹ 09/12/2026).
// Cùng quy ước với Hộp phát sinh ở Sản lượng thực tế: mục (cột = hướng · loại · đơn vị · hàng) có số thực tế mà KHÔNG có mục tiêu > 0 trong kỳ là phát sinh.
// Trả { kh, ttKH, ps, muc }: kh = tổng mục tiêu kỳ; ttKH = thực tế của các mục có kế hoạch; ps = thực tế của các mục phát sinh; muc = danh sách mục phát sinh (lớn trước).
// Không đổi cách tính mục tiêu / thực tế: dùng tongTheoNhom như các biểu đồ khác.
export function phatSinhSL(kyInfo, du, nhom, loc = () => true) {
  const nhan = new Map();
  const m = tongTheoNhom(kyInfo, du, nhom, (x) => { const k = khoaCot(x); if (!nhan.has(k)) nhan.set(k, [x.loai, x.hang].filter(Boolean).join(" · ") || "(chưa ghi)"); return k; }, loc);
  let kh = 0, ttKH = 0, ps = 0; const muc = [];
  for (const [k, v] of m) {
    if (v.mt > 1e-9) { kh += v.mt; ttKH += v.tt; }
    else if (v.tt > 1e-9) { ps += v.tt; muc.push({ ten: nhan.get(k), tt: v.tt }); }
  }
  return { kh, ttKH, ps, muc: muc.sort((a, b) => b.tt - a.tt) };
}
