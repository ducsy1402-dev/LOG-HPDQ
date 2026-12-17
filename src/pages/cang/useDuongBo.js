import { useEffect, useState } from "react";
import { useApp } from "@/store";

// Số liệu đường bộ nhập / xuất của các tháng (SQL 36 + 37): undefined = đang tải · null = chưa chạy SQL 36 · { ngay, kh, coHuong }; tự tải lại khi có người lưu (D đổi)
// bat = false: không tải (trả null), dùng khi bảng không cần số đường bộ
export function useDuongBo(thangs, bat = true) {
  const { api, D } = useApp();
  const [kq, setKq] = useState(undefined);
  const khoa = thangs.join(",");
  useEffect(() => {
    if (!bat || !khoa) return undefined;
    let huy = false;
    api.docDuongBo(khoa.split(",")).then((r) => { if (!huy) setKq(r); }).catch(() => { if (!huy) setKq(null); });
    return () => { huy = true; };
  }, [api, khoa, D, bat]);
  return bat && khoa ? kq : null;
}
