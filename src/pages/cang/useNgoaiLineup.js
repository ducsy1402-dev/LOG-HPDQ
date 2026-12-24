import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/store";

// Các chuyến tàu CÒN TRÊN WEB nhưng KHÔNG có dòng nào trong file Excel lineup trên 365 ở lần đồng bộ gần nhất (anh Sỹ 24/12/2026: "nhiều tàu không có trong lineup").
// Đồng bộ tự động không bao giờ xóa chuyến (quy tắc an toàn dữ liệu) nên tàu đã bị bỏ khỏi lineup vẫn nằm trên lịch; danh sách id do script ghi vào dong_bo_365.chi_tiet.moCoiId.
// Trả { ids: Set(id dạng chữ), luc: thời điểm đồng bộ xử lý file gần nhất, tuNguon }. Chưa có đồng bộ / bản demo không có thì rỗng.
export function useNgoaiLineup() {
  const { api } = useApp();
  const [d, setD] = useState(null);
  useEffect(() => {
    let huy = false;
    const tai = () => api.docDongBo365?.().then((r) => { if (!huy) setD(r); }).catch(() => {});
    tai(); const h = setInterval(tai, 60000);
    return () => { huy = true; clearInterval(h); };
  }, [api]);
  return useMemo(() => ({ ids: new Set((d?.chi_tiet?.moCoiId || []).map(String)), luc: d?.chay_luc || null }), [d]);
}
