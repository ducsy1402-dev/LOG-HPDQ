import { useEffect, useState } from "react";
import { useApp } from "@/store";
import { ngayStr } from "@/lib/kho";
import { kyCuaNgay } from "@/lib/keHoachKy";

// Kế hoạch SẢN XUẤT (Kế hoạch tổng hợp › Kế hoạch dài hạn › Kế hoạch sản xuất) của tháng, quý, năm đang chứa hôm nay: nguồn "nhập mỗi ngày" khi hàng chưa có nhập thực tế
// (lib/tonLoaiHang.js › nhapSanXuat). Trả [{ ky, hang, tong }]; chưa chạy SQL 22 / lỗi thì mảng rỗng (bảng dự báo vẫn chạy như cũ).
// Bộ nhớ chung các khung (bảng Dự báo tồn, Diễn biến tồn, Tổng quan) giữ 60 giây để khỏi tải lặp; tự làm mới sau mỗi 5 phút.
const RONG = [], nho = new Map();
function lay(api, ky) {
  const c = nho.get(ky);
  if (c && c.api === api && Date.now() - c.t < 60000) return c.p;
  const p = Promise.resolve(api.docKeHoachTH?.(ky)).then((r) => (r?.th || []).filter((x) => x.loai === "san_xuat").map((x) => ({ ...x, ky: x.ky || ky }))).catch(() => []);
  nho.set(ky, { t: Date.now(), api, p });
  return p;
}
export function useKeHoachSanXuat() {
  const { api, D } = useApp();
  const homNay = ngayStr(D?.now ?? Date.now());
  const khoa = ["thang", "quy", "nam"].map((l) => kyCuaNgay(l, homNay)).join("|");
  const [rows, setRows] = useState(RONG);
  useEffect(() => {
    let huy = false;
    const tai = () => Promise.all(khoa.split("|").map((k) => lay(api, k))).then((rs) => {
      const moi = rs.flat();
      if (!huy) setRows((cu) => (JSON.stringify(cu) === JSON.stringify(moi) ? cu : moi.length ? moi : RONG));
    });
    tai();
    const t = setInterval(tai, 5 * 60 * 1000);
    return () => { huy = true; clearInterval(t); };
  }, [api, khoa]);
  return rows;
}
