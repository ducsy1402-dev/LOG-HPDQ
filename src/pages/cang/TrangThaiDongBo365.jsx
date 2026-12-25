import { useEffect, useState } from "react";
import { Cloud, CloudAlert, CloudDownload } from "lucide-react";
import { useApp } from "@/store";
import { cn } from "@/lib/utils";

// Trạng thái ĐỒNG BỘ TỰ ĐỘNG timeline tàu từ 365 (anh Sỹ 18/12/2026; script nền scripts/dong-bo-365, bảng dong_bo_365 của SQL 42). Chỉ hiện khi script đã chạy ít nhất một lần.
// Xanh = lần xử lý gần nhất thành công; đỏ = lần gần nhất lỗi (rê chuột / bấm thấy lý do và các dòng lỗi). Tự làm mới mỗi phút.
const gioPhut = (t) => (t ? new Date(t).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—");
const truoc = (t) => { const m = Math.max(0, Math.round((Date.now() - new Date(t).getTime()) / 60000)); return m < 1 ? "vừa xong" : m < 60 ? `${m} phút trước` : m < 1440 ? `${Math.round(m / 60)} giờ trước` : `${Math.round(m / 1440)} ngày trước`; };
export default function TrangThaiDongBo365() {
  const { api } = useApp();
  const [d, setD] = useState(null), [mo, setMo] = useState(false);
  useEffect(() => {
    let huy = false;
    const tai = () => api.docDongBo365?.().then((r) => { if (!huy) setD(r); }).catch(() => {});
    tai(); const h = setInterval(tai, 60000);
    return () => { huy = true; clearInterval(h); };
  }, [api]);
  if (!d || d.trang_thai === "chua_chay") return null;
  const loi = d.trang_thai === "loi", Ic = loi ? CloudAlert : d.bo_qua ? Cloud : CloudDownload, ct = d.chi_tiet || {};
  const tt = `Đồng bộ từ 365: ${loi ? "LỖI lần gần nhất" : "lần xử lý gần nhất thành công"}${d.thong_bao ? `\n${d.thong_bao}` : ""}\nKiểm tra lúc ${gioPhut(d.kiem_tra_luc)} · xử lý file lúc ${gioPhut(d.chay_luc)}\nFile ${d.file_ten || "—"}${d.file_sua_boi ? ` (sửa bởi ${d.file_sua_boi}, ${gioPhut(d.file_sua_luc)})` : ""}\nThêm ${d.them} · cập nhật ${d.sua} · bỏ qua ${d.bo_qua} dòng lỗi`;
  return (
    <div className="relative">
      <button type="button" onClick={() => setMo((v) => !v)} title={tt} aria-label="Trạng thái đồng bộ từ 365" aria-expanded={mo}
        className={cn("inline-flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors hover:bg-accent", loi ? "border-bad/50 text-bad" : d.bo_qua ? "border-warn/50 text-warn" : "text-muted-foreground")}>
        <Ic className="h-4 w-4" />365 · {truoc(d.kiem_tra_luc || d.chay_luc)}{!loi && (d.them || d.sua || ct.daXoa?.length) ? ` · +${d.them} ~${d.sua}${ct.daXoa?.length ? ` −${ct.daXoa.length}` : ""}` : ""}{d.bo_qua ? ` · ${d.bo_qua} lỗi` : ""}
      </button>
      {mo && (
        <div className="absolute right-0 top-10 z-30 w-[min(30rem,90vw)] rounded-md border bg-card p-3 text-xs shadow-lg" role="dialog" aria-label="Chi tiết đồng bộ 365">
          <div className="mb-1 font-semibold">Đồng bộ timeline tàu từ 365 (tự động)</div>
          <div className="grid gap-0.5 text-muted-foreground">
            <div>Kiểm tra lần cuối: <b className="text-foreground">{gioPhut(d.kiem_tra_luc)}</b> · xử lý file lần cuối: <b className="text-foreground">{gioPhut(d.chay_luc)}</b></div>
            <div>File: <b className="text-foreground">{d.file_ten || "—"}</b>{d.file_sua_boi ? ` · sửa bởi ${d.file_sua_boi} lúc ${gioPhut(d.file_sua_luc)}` : ""}</div>
            <div>Kết quả: thêm <b className="text-foreground">{d.them}</b> · cập nhật <b className="text-foreground">{d.sua}</b>{ct.giuNguyen ? <> · giữ nguyên <b className="text-foreground">{ct.giuNguyen}</b> (giống hệt file)</> : null} · bỏ qua <b className="text-foreground">{d.bo_qua}</b> dòng lỗi</div>
          </div>
          {d.thong_bao && <div className="mt-2 rounded border border-bad/40 bg-bad/5 px-2 py-1 text-bad">{d.thong_bao}</div>}
          {(ct.canhBaoXoa || []).length > 0 && <div className="mt-2 rounded border border-warn/40 bg-warn/5 px-2 py-1 text-warn">{ct.canhBaoXoa.map((x, i) => <div key={i}>{x}</div>)}</div>}
          {(ct.daXoa || []).length > 0 && <div className="mt-2"><div className="font-medium text-bad">Đã xóa khỏi web ở lần xử lý này (không còn trong file, chưa có dữ liệu thực tế): {ct.daXoa.length} chuyến</div>
            <ul className="mt-0.5 grid max-h-28 gap-0.5 overflow-auto">{ct.daXoa.slice(0, 20).map((x) => <li key={x.id}>{x.tau} ({x.ma}){x.ben ? ` · ${x.ben}` : ""}</li>)}</ul></div>}
          {(ct.moCoi || []).length > 0 && <div className="mt-2"><div className="font-medium text-warn">Chuyến còn trên web, file không có dòng nào nhận, nhưng ĐÃ CÓ DỮ LIỆU THỰC TẾ nên web không tự xóa (anh kiểm tra, hủy chuyến nếu không còn):</div>
            <ul className="mt-0.5 grid max-h-28 gap-0.5 overflow-auto">{ct.moCoi.slice(0, 12).map((x) => <li key={x.ma}>{x.tau} ({x.ma}){x.ben ? ` · ${x.ben}` : ""}</li>)}</ul></div>}
          {(ct.loi || []).length > 0 && <div className="mt-2"><div className="font-medium text-warn">Dòng bị bỏ qua (sửa trong file Excel, lần sau tự đọc lại):</div>
            <ul className="mt-0.5 grid gap-0.5">{ct.loi.slice(0, 12).map((x) => <li key={x.dong}>Dòng {x.dong}{x.tenTau ? ` (${x.tenTau})` : ""}: {x.loi.join("; ")}</li>)}</ul></div>}
          {(ct.ghi || []).length > 0 && <div className="mt-2"><div className="font-medium">Đã ghi:</div>
            <ul className="mt-0.5 grid max-h-40 gap-0.5 overflow-auto">{ct.ghi.map((x) => <li key={x.dong}>Dòng {x.dong}: {x.tau} → {x.viec}{x.ma ? ` (${x.ma})` : ""}{x.doi?.length ? ` · đổi: ${x.doi.join(", ")}` : ""}</li>)}</ul></div>}
          <div className="mt-2 text-muted-foreground">Chỉ thêm tàu mới và cập nhật các ô có nội dung trong file; chuyến không còn trong file mà chưa có dữ liệu thực tế (chưa NOR / ATB…, chưa có khoảng dừng, sự kiện, trả hàng, sổ kho) thì bị xóa; chuyến đã có dữ liệu thực tế không bị xóa; không đụng mốc giờ thực tế (ATB, ATD…).</div>
        </div>)}
    </div>
  );
}
