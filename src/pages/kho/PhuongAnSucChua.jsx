import { lazy, Suspense, useMemo, useState } from "react";
import { Pencil } from "lucide-react";
import { useApp } from "@/store";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import { useThietBi } from "@/thietbi/Host";
import { sucChua } from "@/lib/kho";
import { soSanhPA, KHOA_PA } from "@/lib/phuongAnSucChua";
import { so } from "@/lib/format";
import { cn } from "@/lib/utils";

const PhuongAnSoanThao = lazy(() => import("../DanhMuc").then((m) => ({ default: m.PhuongAnSoanThao }))); // bảng thêm / sửa / import (nằm ở DanhMuc.jsx, tải khi bấm nút)

// Tab Phương án sức chứa của Khai thác kho bãi (anh Sỹ 16/12/2026): bày như tab "Định mức phương án" của web CTH (Danh mục phương án sức chứa: Mã PA · Bãi · Hàng · Phương án / thiết bị · Gốc · Đã quy đổi · Trạng thái),
// lọc theo bãi, ghi chú các phương án không cộng dồn. Thêm / sửa / import bằng nút "Thêm / sửa phương án" ngay tại tab này (cần quyền sửa Danh mục kho bãi); dữ liệu lưu ở bảng danh_muc_bang 'pa_suc_chua'.
// Khác web CTH: KHÔNG có nút "Chọn PA cho bãi" (anh Sỹ chốt phương án chỉ để tham khảo, không đổi sức chứa khả dụng / % lấp đầy); thay vào đó cột "So với khai báo" đối chiếu với sức chứa khả dụng của các gian / lô cùng kho / bãi.
const Chip = ({ children, warn }) => <span className={cn("inline-flex rounded-md border px-1.5 py-0.5 text-[0.6875rem] font-medium", warn ? "border-warn/50 bg-warn/10 text-warn" : "border-ok/40 bg-ok/10 text-ok")}>{children}</span>;

export default function PhuongAnSucChua() {
  const { D, quyen } = useApp();
  const hanghoa = useThietBi()?.D?.hanghoa;
  const [bai, setBai] = useState(""), [soan, setSoan] = useState(false);
  const rows = useMemo(() => (D.dmBang || []).filter((r) => r.bang === KHOA_PA).map((r) => ({ id: r.id, ...r.data })), [D.dmBang]);
  const dsBai = useMemo(() => [...new Set(rows.map((r) => r.ten_bai).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi", { numeric: true })), [rows]);
  const ds = rows.filter((r) => !bai || r.ten_bai === bai);
  const sc = (r) => sucChua(r, hanghoa || []);

  return (
    <div className="mt-3 space-y-3">
      <Card><CardContent className="pt-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-base font-semibold">Danh mục phương án sức chứa <span className="font-normal text-muted-foreground">({ds.length})</span></h2>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">Lọc theo bãi
            <NativeSelect className="h-8 w-44" value={bai} onChange={(e) => setBai(e.target.value)} placeholder="Tất cả bãi" options={dsBai} />
          </label>
          <Button size="sm" variant={soan ? "secondary" : "outline"} aria-pressed={soan} onClick={() => setSoan(!soan)} title={quyen.suaDmKho ? "Mở bảng thêm / sửa / import phương án" : "Bạn chỉ xem được; cần quyền sửa Danh mục kho bãi để thêm / sửa"}><Pencil />{soan ? "Đóng bảng sửa" : "Thêm / sửa phương án"}</Button>
        </div>
        <div className="mt-3 rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-xs">Các phương án khác nhau của cùng một bãi <b>không cộng dồn</b> (mỗi phương án là một cách xếp). Số liệu chỉ để tham khảo, không đổi sức chứa khả dụng và % lấp đầy của kho bãi.</div>
        {ds.length ? (
          <div className="scroll-x mt-3 max-h-[68vh]">
            <table className="tbl">
              <thead><tr><th>Mã PA</th><th>Bãi</th><th>Hàng</th><th>Phương án / thiết bị</th><th className="text-right">Gốc (tấn)</th><th className="text-right">Đã quy đổi (tấn)</th><th>Trạng thái</th><th>So với khai báo</th></tr></thead>
              <tbody>{ds.map((r) => {
                const k = soSanhPA(r, D.khoBai, sc), tt = String(r.trang_thai || "").trim();
                return (
                  <tr key={r.id ?? r.ma_pa}>
                    <td className="whitespace-nowrap font-semibold">{r.ma_pa}</td><td className="whitespace-nowrap">{r.ten_bai}</td><td>{r.hang}</td>
                    <td className="min-w-[14rem]">{r.phuong_an}<small className="block text-muted-foreground">{[r.thiet_bi, r.nguon].filter(Boolean).join(" · ")}</small></td>
                    <td className="text-right tabular-nums">{r.suc_chua_goc != null && r.suc_chua_goc !== "" ? so(r.suc_chua_goc, 0) : "—"}</td>
                    <td className="text-right tabular-nums"><b>{r.suc_chua != null && r.suc_chua !== "" ? so(r.suc_chua, 0) : "—"}</b>{+r.so_cuon > 0 && <small className="block text-muted-foreground">{so(r.so_cuon, 0)} cuộn</small>}</td>
                    <td>{tt ? <Chip warn={/cho|tham dinh|chua/i.test(tt.normalize("NFD").replace(/[̀-ͯ]/g, ""))}>{tt}</Chip> : "—"}</td>
                    <td className="min-w-[10rem] text-xs">{k.soGianLo ? (k.tongKhaDung != null ? <>{so(k.tongKhaDung, 0)} t · {k.soGianLo} gian / lô{k.chenh != null && <small className={cn("block", k.chenh < 0 ? "text-warn" : "text-muted-foreground")}>{k.chenh >= 0 ? "PA hơn" : "PA kém"} {so(Math.abs(k.chenh), 0)} t</small>}</> : `${k.soGianLo} gian / lô chưa có sức chứa`) : <span className="text-muted-foreground">chưa khai báo kho / bãi</span>}</td>
                  </tr>);
              })}</tbody>
            </table>
          </div>
        ) : <div className="py-10 text-center text-sm text-muted-foreground">Chưa có phương án sức chứa nào. Bấm "Thêm / sửa phương án" để nhập.</div>}
      </CardContent></Card>
      {soan && <Suspense fallback={<div className="py-4 text-sm text-muted-foreground">Đang tải…</div>}><PhuongAnSoanThao /></Suspense>}
    </div>
  );
}
