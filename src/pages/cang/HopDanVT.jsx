import { useMemo, useRef, useState } from "react";
import { ClipboardPaste, Upload, RotateCcw, Check } from "lucide-react";
import { useApp } from "@/store";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { MucIcon } from "@/components/common";
import { useThietBi } from "@/thietbi/Host";
import { taoTraHang, doiVeLoai } from "@/lib/tenHang";
import { tachBang } from "@/lib/paste";
import { so } from "@/lib/format";
import { HUONG_NGAN } from "@/lib/sanLuongTT";
import { COT_DAN_VT, MAU_DAN_VT, docBangMucTieuVT, thanhDongDonVi, gopDongDonVi } from "@/lib/mucTieuVT";

// Dán nhanh / Excel mục tiêu vận tải theo form bảng Excel của anh Sỹ: Loại hàng · Hướng · Loại xe · ĐVT · Tổng · Hòa Phát · Thuê ngoài · Ghi chú (không có Stt).
// Bấm Lưu ở hộp này là GHI LUÔN vào mục tiêu của kỳ đang mở (anh Sỹ 17/11/2026), không cần bấm Lưu lần nữa ở bảng. Dòng trùng khóa được cộng lại. Quy tắc đọc cột: lib/mucTieuVT.js.
export default function HopDanVT({ onApDung, onClose }) {
  const { toast, fail } = useApp();
  const [text, setText] = useState("");
  const [bang, setBang] = useState(null);
  const fileRef = useRef();
  const docBang = (b) => { if (!b.length) return toast("Chưa có dữ liệu để đọc", "warn"); const n = Math.max(...b.map((r) => r.length)); setBang(b.map((r) => [...r, ...Array(n - r.length).fill("")])); };
  const docFile = async (file) => {
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer());
      const aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: "" }).filter((r) => r.some((c) => c !== "" && c != null));
      docBang(aoa.map((r) => r.map((c) => (typeof c === "number" ? c : String(c)))));
    } catch (e) { fail(e); }
  };
  // Cột hàng nhận tên hàng / loại hàng / nhóm hàng; đổi về LOẠI HÀNG của Danh mục (chữ lạ giữ nguyên, kèm cảnh báo vàng, không chặn)
  const hanghoa = useThietBi()?.D?.hanghoa;
  const tra = useMemo(() => (hanghoa ? taoTraHang(hanghoa) : null), [hanghoa]);
  const kq = useMemo(() => {
    const k = bang ? docBangMucTieuVT(bang) : null;
    if (!k?.ds) return k;
    return { ...k, ds: k.ds.map((x) => { const d = doiVeLoai(tra, x.hang); return { ...x, hang: d.loai, canh: [...(x.canh || []), ...(d.canh ? [d.canh] : [])] }; }) };
  }, [bang, tra]);
  const hopLe = kq?.ds?.filter((x) => !x.loi.length) || [];
  const [luu, setLuu] = useState(false);
  // Tổng đọc được theo hướng (Hòa Phát + Thuê ngoài) để đối chiếu với file trước khi lưu; dòng trùng khóa sẽ được cộng lại
  const gop = useMemo(() => gopDongDonVi(thanhDongDonVi(hopLe)), [kq]); // eslint-disable-line react-hooks/exhaustive-deps
  const tongHuong = (h) => gop.ds.filter((x) => x.huong === h).reduce((s, x) => s + x.tan, 0);
  // Cột Tổng trong file (nếu có) theo hướng, để đối chiếu với Hòa Phát + Thuê ngoài
  const tongFile = (h) => hopLe.filter((x) => x.huong === h && x.tong != null).reduce((a, x) => a + x.tong, 0);
  const ghiHuong = (h, ten) => { const t = tongHuong(h), f = tongFile(h); return `${ten} ${so(t)} t${f && Math.abs(f - t) > 0.5 ? ` (cột Tổng của file: ${so(f)} t)` : ""}`; };
  const nhomKey = new Set(gop.ds.map((x) => `${x.huong}|${x.loai.toLowerCase()}|${(x.hang || "").toLowerCase()}|${(x.nv || "").toLowerCase()}`)).size;
  return (
    <Dialog onOpenChange={(o) => !o && onClose()} className="max-w-[min(1000px,calc(100vw-24px))]" title="Dán nhanh / Excel · mục tiêu vận tải"
      description={`Chép bảng từ Excel (Ctrl+C) rồi dán (Ctrl+V), hoặc chọn file Excel. Dòng đầu là tiêu đề: ${COT_DAN_VT.map(([, t]) => t).join(" · ")}. Không cần cột Stt; ô trống hoặc "-" là không có số.`}
      footer={<>
        <span className="mr-auto text-sm text-muted-foreground">{kq?.ds ? `${hopLe.length} dòng hợp lệ · ${kq.ds.length - hopLe.length} dòng lỗi (bỏ qua) · ${ghiHuong("phuc_vu_cang", "PVC")} · ${ghiHuong("phuc_vu_san_xuat", "PVSX")}${gop.trung ? ` · ${gop.trung} dòng trùng khóa được cộng lại` : ""}` : ""}</span>
        {bang && <Button variant="outline" onClick={() => setBang(null)}><RotateCcw />Dán lại</Button>}
        <Button disabled={!hopLe.length || luu} onClick={async () => { setLuu(true); const ok = await onApDung(gop.ds); setLuu(false); if (ok) onClose(); }}><Check />{luu ? "Đang lưu…" : `Lưu ${hopLe.length} dòng`}</Button></>}>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => { if (e.target.files[0]) docFile(e.target.files[0]); e.target.value = ""; }} />
        <Button variant="outline" onClick={() => fileRef.current.click()}><Upload />Chọn file Excel</Button>
      </div>
      {!bang ? (
        <div className="grid gap-2">
          <Textarea rows={9} className="font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} placeholder={MAU_DAN_VT}
            onPaste={(e) => { const t = e.clipboardData.getData("text"); setTimeout(() => docBang(tachBang(t)), 0); }} />
          <div><Button onClick={() => docBang(tachBang(text))} disabled={!text.trim()}><ClipboardPaste />Đọc bảng</Button></div>
        </div>
      ) : kq.loiCot ? <div className="flex gap-1.5 text-sm text-bad"><MucIcon muc="bad" className="mt-0.5" />{kq.loiCot}</div> : (
        <div className="scroll-x max-h-[50vh] rounded-md border">
          <table className="tbl text-xs">
            <thead><tr><th>Kết quả</th><th>Loại hàng</th><th>Hướng</th><th>Nghiệp vụ</th><th>Loại xe</th><th>ĐVT</th><th className="num">Tổng</th><th className="num">Hòa Phát</th><th className="num">Thuê ngoài</th><th>Ghi chú</th></tr></thead>
            <tbody>{kq.ds.map((x, i) => (
              <tr key={i}>
                <td className="min-w-[180px] align-top">
                  {x.loi.length ? x.loi.map((l, j) => <div key={j} className="flex gap-1 text-bad"><MucIcon muc="bad" className="h-3 w-3" />{l}</div>) : <span className="text-ok">Hợp lệ</span>}
                  {x.canh.map((l, j) => <div key={"c" + j} className="flex gap-1 text-warn"><MucIcon muc="warn" className="h-3 w-3" />{l}</div>)}
                </td>
                <td>{x.hang || "Mọi hàng"}</td><td>{HUONG_NGAN[x.huong] || ""}</td><td>{x.nv}</td><td>{x.loai}</td><td>Tấn</td>
                <td className="num">{x.tong != null ? so(x.tong) : ""}</td><td className="num">{x.hp != null ? so(x.hp) : ""}</td><td className="num">{x.tn != null ? so(x.tn) : ""}</td><td>{x.ghi_chu}</td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
    </Dialog>
  );
}
