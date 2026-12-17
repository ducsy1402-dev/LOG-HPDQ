import { useEffect, useState } from "react";
import { useApp } from "@/store";

// Số liệu đường bộ nhập / xuất của các tháng (SQL 36 + 37): undefined = đang tải · null = chưa chạy SQL 36 · { ngay, kh, coHuong }; tự tải lại khi có người lưu (D đổi)
export function useDuongBo(thangs) {
  const { api, D } = useApp();
  const [kq, setKq] = useState(undefined);
  const khoa = thangs.join(",");
  useEffect(() => {
    let huy = false;
    api.docDuongBo(khoa.split(",")).then((r) => { if (!huy) setKq(r); }).catch(() => { if (!huy) setKq(null); });
    return () => { huy = true; };
  }, [api, khoa, D]);
  return kq;
}
