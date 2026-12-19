import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";

// Điều hành TTP (anh Sỹ 19/12/2026): web "Kiểm tra tồn xuất / Logistics Control Center" của đồng nghiệp (web B), nhúng NGUYÊN mã trong khung riêng
// (public/ttp/, mã gốc chỉ đổi đường dẫn ảnh và bỏ phần cài ứng dụng riêng) nên thuật toán không bị đụng tới.
// ĐỘC LẬP với web chính: có đăng nhập riêng, Supabase riêng (lsc_*), không đọc / ghi dữ liệu của web chính.
// Khung được dựng MỘT lần khi mở lần đầu rồi chỉ ẩn / hiện: đóng hộp không làm mất dữ liệu đang nhập trong web B.
export const DUONG_DAN_TTP = "/ttp/index.html";
export default function DieuHanhTTP({ mo, onDong }) {
  const [daMo, setDaMo] = useState(false);
  useEffect(() => { if (mo) setDaMo(true); }, [mo]);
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
          <div className="truncate text-xs text-muted-foreground">Kiểm tra tồn xuất, order hàng, phân bổ tồn tàu / xe, kế hoạch xuất &amp; tồn (đăng nhập và dữ liệu riêng, độc lập với web chính)</div>
        </div>
      </div>
      <iframe title="Điều hành TTP" src={DUONG_DAN_TTP} className="min-h-0 w-full flex-1 border-0 bg-white" allow="clipboard-read; clipboard-write" />
    </div>
  );
}
