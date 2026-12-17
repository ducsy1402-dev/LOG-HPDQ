// Kế hoạch cấp cao chia xuống kỳ thấp (anh Sỹ 17/12/2026): có kế hoạch NĂM thì bảng kế hoạch QUÝ hiện thêm cột "Trung bình" (năm ÷ 4);
// có kế hoạch QUÝ thì bảng THÁNG hiện trung bình (quý ÷ 3), tháng nào quý chưa có dòng đó thì lấy từ năm (năm ÷ 12). Chia ĐỀU.
// Cột trung bình chỉ để đối chiếu, nằm riêng cạnh cột kế hoạch của chính kỳ đó (hai số độc lập, không tự đổi theo nhau); dòng chỉ có ở kỳ cao thì tự hiện thành dòng.

// Các kỳ cấp trên của một kỳ, gần nhất trước: [{ ky, chia, nhan }]
export function capChaCua(kyLoai, ky) {
  const k = String(ky || "");
  if (kyLoai === "quy") return [{ ky: k.slice(0, 4), chia: 4, nhan: "năm" }];
  if (kyLoai === "thang") {
    const y = k.slice(0, 4), m = +k.slice(5, 7);
    if (!(m >= 1 && m <= 12)) return [];
    return [{ ky: `${y}-Q${Math.floor((m - 1) / 3) + 1}`, chia: 3, nhan: "quý" }, { ky: y, chia: 12, nhan: "năm" }];
  }
  return [];
}

// nguon: [{ chia, nhan, rows: [{ k, ...thông tin dòng, tan }] }] xếp từ kỳ cấp trên GẦN NHẤT. Mỗi dòng (khóa k) lấy theo kỳ gần nhất có số > 0.
// Trả Map k -> { ...thông tin dòng, tan: trung bình, nhan, chia }
export function gopTrungBinh(nguon) {
  const m = new Map();
  for (const g of nguon || []) {
    const tong = new Map();
    for (const r of g.rows || []) { const o = tong.get(r.k) || { ...r, tan: 0 }; o.tan += +r.tan || 0; tong.set(r.k, o); }
    for (const [k, o] of tong) if (!m.has(k) && o.tan > 0) m.set(k, { ...o, tan: o.tan / g.chia, nhan: g.nhan, chia: g.chia });
  }
  return m;
}

// Ghi chú nguồn theo danh sách kỳ cấp trên (dùng khi chưa có số nào để chia): "quý ÷ 3 · năm ÷ 12"
export const nhanCapCao = (ds) => (ds || []).map((g) => `${g.nhan} ÷ ${g.chia}`).join(" · ");

// Ghi chú nguồn của cột: "quý ÷ 3 · năm ÷ 12"
export function nhanTrungBinh(m) {
  const co = new Map();
  for (const o of m.values()) co.set(o.nhan, o.chia);
  return [...co].map(([n, c]) => `${n} ÷ ${c}`).join(" · ");
}

// ---- Trung bình MỖI NGÀY từ mục tiêu (dòng Trung bình ngày ở Kế hoạch Cảng, anh Sỹ 17/12/2026) ----
const soNgayKy = (loai, ky) => {
  if (loai === "thang") { const [y, m] = ky.split("-").map(Number); return new Date(y, m, 0).getDate(); }
  if (loai === "quy") { const [y, q] = ky.split("-Q").map(Number); return [0, 1, 2].reduce((s, i) => s + new Date(y, (q - 1) * 3 + i + 1, 0).getDate(), 0); }
  const y = +ky; return new Date(y, 1, 29).getMonth() === 1 ? 366 : 365;
};
const phang = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().trim();
// nguon = { thang, quy, nam }: mỗi kỳ là danh sách dòng mục tiêu { huong, loai_hang, tan } của kỳ ĐANG xem (thang) và các kỳ cấp trên.
// Với mỗi dòng (hướng + nhóm hàng): tháng > 0 thì tháng ÷ số ngày của tháng; không thì quý ÷ số ngày của quý; không thì năm ÷ số ngày của năm.
// Chỉ tính hướng `huong` và nhóm hàng `nhom` (trống = mọi nhóm). Trả { tan: trung bình mỗi ngày, nhan: "tháng ÷ 31 ngày" | "quý ÷ 92 ngày" … }
export function trungBinhNgay(thang, nguon, huong, nhom = "") {
  const lop = [["thang", thang, nguon?.thang], ["quy", `${thang.slice(0, 4)}-Q${Math.floor((+thang.slice(5, 7) - 1) / 3) + 1}`, nguon?.quy], ["nam", thang.slice(0, 4), nguon?.nam]];
  const tong = lop.map(([loai, ky, rows]) => {
    const m = new Map();
    for (const r of rows || []) { if (r.huong !== huong || (nhom && phang(r.loai_hang) !== phang(nhom))) continue; m.set(phang(r.loai_hang), (m.get(phang(r.loai_hang)) || 0) + (+r.tan || 0)); }
    return { loai, ky, m, n: soNgayKy(loai, ky) };
  });
  const khoa = new Set(tong.flatMap((x) => [...x.m.keys()])), nhan = new Map();
  let tan = 0;
  for (const k of khoa) {
    const x = tong.find((y) => (y.m.get(k) || 0) > 0);
    if (x) { tan += x.m.get(k) / x.n; nhan.set(x.loai, x.n); }
  }
  const ten = { thang: "tháng", quy: "quý", nam: "năm" };
  return { tan, nhan: [...nhan].map(([l, n]) => `${ten[l]} ÷ ${n} ngày`).join(" · ") };
}
