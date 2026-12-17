import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/store";

// Dữ liệu ĐIỀU HÀNH KHO BÃI CTH (SQL 40): ba bảng riêng cth_ccdc, cth_chi_tieu, cth_lich. Hoàn toàn độc lập với sổ kho, kế hoạch kho, mục tiêu sản lượng của web chính
// (không dùng bộ nhớ chung D, không làm tải lại dữ liệu chính: `saveCth` nằm trong KHONG_LAM_MOI của store).
// d: undefined = đang tải · null = chưa chạy SQL 40 · { ccdc, chiTieu, lich }
export function useCth() {
  const { api, run, quyen } = useApp();
  const [d, setD] = useState(undefined);
  const tai = useCallback(() => api.docCth().then(setD).catch(() => setD(null)), [api]);
  useEffect(() => { tai(); }, [tai]);
  // Ghi một bảng rồi tải lại ba bảng; trả true nếu ghi được
  const luu = useCallback(async (bang, opt, msg) => { const r = await run(() => api.saveCth(bang, opt), msg); if (r) await tai(); return !!r; }, [api, run, tai]);
  return { d, tai, luu, sua: quyen.kho.theoLoai("thanh_pham") };
}
export const ChuaSqlCth = () => (
  <div className="rounded-md border border-warn/40 bg-warn/5 px-3 py-2 text-sm">Chưa có bảng dữ liệu của phần này: quản trị chạy <b>sql/40_cth_dieu_hanh.sql</b> trong Supabase › SQL Editor rồi tải lại web (Ctrl+F5).</div>
);
