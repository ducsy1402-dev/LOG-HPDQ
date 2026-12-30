import { useEffect, useState } from "react";
import { ArrowLeft, Factory, Scale } from "lucide-react";
import { useApp } from "@/store";
import { DEMO } from "@/config";
import { docChungTTP, luuDuongBoTTP } from "@/lib/ttpChung";
import { cn } from "@/lib/utils";
import DoiChieuSAP from "./DoiChieuSAP";

// Điều hành TTP (anh Sỹ 19/12/2026): web B (Kiểm tra tồn xuất / Logistics Control Center, thép dài) của đồng nghiệp, chạy trong khung riêng
// (public/ttp/, mã gốc, thuật toán KHÔNG đổi) nhưng DÙNG CHUNG với web chính: đăng nhập, phân quyền (mục chỉnh sửa "ttp") và CSDL
// (bảng ttp_trang_thai, SQL 44). Web B lấy phiên đăng nhập qua cầu nối window.__lgTTP (cùng tên miền nên khung đọc được): không có đăng nhập, Supabase hay tài khoản riêng.
// Khung được dựng MỘT lần khi mở lần đầu rồi chỉ ẩn / hiện: đóng hộp không làm mất dữ liệu đang nhập trong web B.
export const DUONG_DAN_TTP = "/ttp/index.html";
export default function DieuHanhTTP({ mo, onDong, kho }) {
  const { api, user, quyen } = useApp();
  const [daMo, setDaMo] = useState(false);
  const [xemSAP, setXemSAP] = useState(false); // màn Đối chiếu tồn SAP nằm trong Điều hành TTP (20/12/2026); khung web B vẫn giữ nguyên, chỉ ẩn
  useEffect(() => { if (mo) setDaMo(true); }, [mo]);
  // Gán ngay lúc vẽ (không đợi effect) để khung con đọc được ngay khi tải; gán lại mỗi lần vẽ nên quyền mới có hiệu lực ở lần web B hỏi tiếp theo
  if (typeof window !== "undefined") {
    const cau = api.cauNoiTTP(); // địa chỉ + khóa công khai + hàm lấy mã đăng nhập: do adapter cung cấp, giao diện không biết nhà cung cấp
    window.__lgTTP = {
      url: cau.url, key: cau.key,
      layToken: () => cau.layToken(),
      nguoiDung: () => ({ id: user?.id, email: user?.email, sua: !!quyen.ttp }),
      docTon: () => api.docTonThepDai(), // tồn thép dài dùng chung (SQL 48): nhập ở Sơ đồ cuộn, TTP chỉ đọc
      // Số liệu dùng chung với web chính (nhóm hàng TTP: NHOM_TTP): xem lib/ttpChung.js
      docChung: (thang) => docChungTTP(api, thang, kho),
      luuDuongBo: (x) => luuDuongBoTTP(api, x),
    };
  }
  useEffect(() => {
    if (!mo) return;
    const phim = (e) => { if (e.key === "Escape") onDong(); };
    window.addEventListener("keydown", phim);
    return () => window.removeEventListener("keydown", phim);
  }, [mo, onDong]);
  if (!daMo) return null;
  return (
    <div role="dialog" aria-label="Điều hành TTP" hidden={!mo} className="fixed inset-0 z-50 flex flex-col bg-background" style={mo ? undefined : { display: "none" }}>
      <div className="flex shrink-0 items-center gap-2 border-b bg-card px-2 py-1.5 sm:px-3">
        <button type="button" onClick={onDong} aria-label="Quay lại" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-accent"><ArrowLeft className="h-5 w-5" /></button>
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-semibold leading-snug">Điều hành TTP</div>
          <div className="truncate text-xs text-muted-foreground">Kiểm tra tồn xuất, order hàng, phân bổ tồn tàu / xe, kế hoạch xuất &amp; tồn · dùng chung đăng nhập, phân quyền và cơ sở dữ liệu của web{quyen.ttp ? "" : " · chỉ xem (cần mục chỉnh sửa Điều hành TTP để nhập)"}</div>
        </div>
        <div className="flex shrink-0 items-center gap-1 rounded-lg border bg-muted/40 p-0.5" role="tablist" aria-label="Màn hình">
          {[[false, Factory, "Điều hành"], [true, Scale, "Đối chiếu tồn SAP"]].map(([v, Icon, ten]) => (
            <button key={ten} type="button" role="tab" aria-selected={xemSAP === v} onClick={() => setXemSAP(v)}
              title={v ? "Đối chiếu tồn SAP (file tồn kho của Điều hành TTP) với sổ kho theo gian / lô" : "Kiểm tra tồn xuất, order hàng, phân bổ, kế hoạch xuất và tồn"}
              className={cn("inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors", xemSAP === v ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-accent hover:text-foreground")}>
              <Icon className="h-4 w-4" /><span className="hidden sm:inline">{ten}</span>
            </button>
          ))}
        </div>
      </div>
      {xemSAP && <div className="min-h-0 flex-1 overflow-auto p-3 sm:p-4"><DoiChieuSAP kho={kho} /></div>}
      {DEMO
        ? <div className={cn("grid flex-1 place-items-center p-6 text-center text-sm text-muted-foreground", xemSAP && "hidden")}>Bản demo (?demo) không có cơ sở dữ liệu nên chưa mở được Điều hành TTP. Hãy mở web thật.</div>
        : <iframe title="Điều hành TTP" src={DUONG_DAN_TTP} className={cn("min-h-0 w-full flex-1 border-0 bg-white", xemSAP && "hidden")} allow="clipboard-read; clipboard-write" />}
    </div>
  );
}
