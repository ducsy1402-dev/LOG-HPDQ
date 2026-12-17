import { useEffect, useMemo, useState } from "react";
import { ClipboardPaste, Download, Save, Trash2 } from "lucide-react";
import { useApp } from "@/store";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { ChonGo } from "@/components/ui/combobox";
import { Empty } from "@/components/common";
import { xuatExcel, ngayVN } from "@/lib/xuatExcel";
import { so, soGon, pct } from "@/lib/format";
import { tachBang, docNgayGio, doanThuTuNgay, docSo } from "@/lib/paste";
import { ngayDia } from "@/lib/keHoachNgay";
import { ngayCuaThang } from "@/lib/sanLuongTT";
import { useThietBi } from "@/thietbi/Host";
import { tongHopDuongBo, docDongDuongBo, HUONG_DB, huongCua, tenHuongDB } from "@/lib/xuatDuongBo";
import { useDuongBo } from "./useDuongBo";
import { cn } from "@/lib/utils";

// Sản lượng thực tế ĐƯỜNG BỘ NHẬP / XUẤT (anh Sỹ 17/12/2026, SQL 36 + 37; làm lại từ tab "Xuất đường bộ" 16/12): sản lượng nhập hoặc xuất bằng xe theo NGÀY của một nhóm hàng (mặc định HRC), mỗi ngày một dòng.
// Nằm cạnh Cảng nhập / xuất, Khai thác theo tàu, Vận tải trong hộp Sản lượng thực tế. KẾ HOẠCH THÁNG không nhập ở đây nữa mà ở Kế hoạch dài hạn › Kế hoạch nhập hàng / Kế hoạch xuất hàng (mục Đường bộ);
// ở đây chỉ HIỆN kế hoạch đó để so. Số ở đây KHÔNG cộng vào sản lượng qua cảng và không đổi biểu đồ nào có sẵn.
const THU = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const docHuong = () => { try { const h = localStorage.getItem("lg-db-huong"); return h === "nhap" ? "nhap" : "xuat"; } catch { return "xuat"; } };

export default function DuongBoThucTe({ thang }) {
  const { D, api, run, toast, fail, quyen } = useApp();
  const nhap = quyen.sl("cang").nhapThucTe;
  const kq = useDuongBo([thang]);
  const hanghoa = useThietBi()?.D?.hanghoa;
  const [huong, setHuong] = useState(docHuong);
  const [nhom, setNhom] = useState("HRC");
  const [sua, setSua] = useState({}); // ô đã gõ: ngày -> chữ
  const [dan, setDan] = useState(false), [danText, setDanText] = useState("");
  // Đổi tháng, hướng hoặc nhóm hàng thì bỏ số đang gõ dở
  useEffect(() => { setSua({}); }, [thang, nhom, huong]);
  const doiHuong = (h) => { setHuong(h); try { localStorage.setItem("lg-db-huong", h); } catch { /* bỏ qua */ } };
  const ngays = useMemo(() => ngayCuaThang(thang), [thang]);
  const homNay = useMemo(() => ngayDia(D.now), [D.now]);
  const nhan = tenHuongDB(huong);
  const dsNhom = useMemo(() => [...new Set(["HRC", ...(kq?.ngay || []).map((r) => r.nhom_hang), ...(kq?.kh || []).map((r) => r.nhom_hang), ...(hanghoa || []).map((h) => h.nhom)].filter(Boolean))], [kq, hanghoa]);
  const goc = useMemo(() => new Map((kq?.ngay || []).filter((r) => r.nhom_hang === nhom && huongCua(r) === huong).map((r) => [String(r.ngay).slice(0, 10), +r.tan])), [kq, nhom, huong]);
  const khGoc = (kq?.kh || []).find((r) => r.nhom_hang === nhom && huongCua(r) === huong)?.tan ?? null; // kế hoạch tháng: chỉ xem (nhập ở Kế hoạch dài hạn)
  const giaTri = (n) => (n in sua ? docSo(sua[n]) || 0 : goc.get(n) || 0);
  const hienThi = (n) => (n in sua ? sua[n] : goc.has(n) ? soGon(goc.get(n)) : "");
  const tanMap = useMemo(() => new Map(ngays.map((n) => [n, giaTri(n)])), [ngays, sua, goc]); // eslint-disable-line react-hooks/exhaustive-deps
  const tk = useMemo(() => tongHopDuongBo({ ngays, tan: tanMap, keHoach: khGoc != null ? +khGoc : null, homNay }), [ngays, tanMap, khGoc, homNay]);
  const dirty = ngays.filter((n) => n in sua && sua[n].trim() !== (goc.has(n) ? soGon(goc.get(n)) : ""));
  const soThayDoi = dirty.length;

  if (kq === undefined) return <div className="py-6 text-sm text-muted-foreground">Đang tải…</div>;
  if (kq === null) return <div className="rounded-md border border-warn/40 bg-warn/5 px-3 py-2 text-sm">Chưa có bảng đường bộ: quản trị cần chạy <b>sql/36_xuat_duong_bo.sql</b> rồi <b>sql/37_duong_bo_nhap_xuat.sql</b> trong Supabase, rồi tải lại trang.</div>;
  if (!kq.coHuong) return <div className="rounded-md border border-warn/40 bg-warn/5 px-3 py-2 text-sm">Đường bộ nhập / xuất cần chạy <b>sql/37_duong_bo_nhap_xuat.sql</b> trong Supabase, rồi tải lại trang.</div>;

  const luu = async () => {
    const ghi = [], xoa = [];
    for (const n of dirty) {
      const t = sua[n].trim();
      if (!t) { if (goc.has(n)) xoa.push({ ngay: n, nhom_hang: nhom, huong }); continue; }
      const v = docSo(t); if (!(v >= 0)) return toast(`Ngày ${n.slice(8)}/${n.slice(5, 7)}: "${t}" không phải số tấn`, "bad");
      ghi.push({ ngay: n, nhom_hang: nhom, huong, tan: v });
    }
    if (await run(() => api.saveDuongBo({ ghi, xoa }), `Đã lưu đường bộ ${nhan} ${nhom} (${ghi.length} ngày${xoa.length ? `, xóa ${xoa.length}` : ""})`)) setSua({});
  };
  // Xóa nhanh: đánh dấu xóa mọi ngày đang có số của nhóm hàng và hướng này (chưa ghi, bấm Lưu mới xóa; Bỏ thay đổi để hoàn tác)
  const xoaHet = () => {
    const co = ngays.filter((n) => goc.has(n) || (n in sua && sua[n].trim()));
    if (!co.length) return toast("Không có ngày nào có số để xóa", "bad");
    if (window.confirm(`Đánh dấu xóa số của ${co.length} ngày (${nhom}, ${nhan})? Chưa xóa thật, bấm Lưu số liệu mới xóa; Bỏ thay đổi để hoàn tác.`)) setSua((o) => ({ ...o, ...Object.fromEntries(co.map((n) => [n, ""])) }));
  };
  // Dán nhanh: mỗi dòng "ngày ⇆ tấn" (dán từ Excel); đưa số vào bảng, bấm Lưu mới ghi
  const apDungDan = () => {
    const b = tachBang(danText).filter((r) => r.some((x) => x !== "" && x != null));
    if (!b.length) return toast("Chưa có dữ liệu để đọc", "warn");
    const thuTu = doanThuTuNgay(b.map((r) => r[0])), docNgay = (s) => { const t = docNgayGio(s, Date.now(), { thuTu }); return t ? ngayDia(new Date(t).getTime()) : null; };
    const { ok, loi } = docDongDuongBo(b, docNgay, (s) => (typeof s === "number" ? s : docSo(String(s))), thang);
    if (ok.length) setSua((o) => ({ ...o, ...Object.fromEntries(ok.map((x) => [x.ngay, soGon(x.tan)])) }));
    if (loi.length) toast(`${loi.length} dòng bỏ qua: ${loi.slice(0, 2).join("; ")}${loi.length > 2 ? "…" : ""}`, ok.length ? "warn" : "bad");
    if (ok.length) { toast(`Đã đưa ${ok.length} ngày vào bảng, bấm Lưu số liệu để ghi`); setDan(false); setDanText(""); }
  };
  const xuat = () => xuatExcel(`Duong-bo-${huong}-${nhom}-${thang}`, [{ ten: `Đường bộ ${nhan} ${nhom} ${thang.slice(5)}-${thang.slice(0, 4)}`, hang: [["Ngày", `Tấn ${nhan} đường bộ`, "Lũy kế (t)"],
    ...ngays.map((n, i) => [ngayVN(n), giaTri(n) || "", tk.luyKe[i] || ""]), ["Cộng tháng", tk.tong, ""], ["Kế hoạch tháng", tk.keHoach ?? "", ""], ["Đạt (%)", tk.pct != null ? Math.round(tk.pct * 10000) / 100 : "", ""]] }], { toast, fail });

  const The = ({ ten, gt, phu, tone }) => (
    <div className="rounded-lg border bg-card/60 px-3 py-2"><div className="text-[0.6875rem] text-muted-foreground">{ten}</div>
      <div className={cn("text-lg font-bold leading-tight tabular-nums", tone)}>{gt}</div><div className="text-[0.6875rem] text-muted-foreground">{phu}</div></div>);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold">Đường bộ · tháng {thang.slice(5)}/{thang.slice(0, 4)}</span>
        <div className="inline-flex rounded-md border p-0.5" role="group" aria-label="Hướng đường bộ">
          {HUONG_DB.map(([k, t]) => <Button key={k} size="xs" variant={huong === k ? "secondary" : "ghost"} className={cn(huong === k && "text-primary")} aria-pressed={huong === k} onClick={() => doiHuong(k)}>{t}</Button>)}
        </div>
        <ChonGo className="w-44" value={nhom} onChange={(v) => setNhom(String(v || "HRC").trim() || "HRC")} options={dsNhom} placeholder="Nhóm hàng" />
        <span className="text-xs text-muted-foreground">Số {nhan} bằng xe, không qua cảng; không cộng vào sản lượng qua cảng</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {soThayDoi > 0 && <Button size="sm" variant="outline" onClick={() => setSua({})}>Bỏ thay đổi</Button>}
          {nhap && <Button size="sm" variant="outline" className="px-2 text-bad" onClick={xoaHet} title="Xóa hết số của nhóm hàng và hướng này trong tháng (chưa xóa thật cho tới khi bấm Lưu số liệu)"><Trash2 />Xóa hết</Button>}
          <Button size="sm" variant="outline" onClick={xuat}><Download />Xuất Excel</Button>
          {nhap && <Button size="sm" variant="outline" onClick={() => setDan((o) => !o)}><ClipboardPaste />Dán nhanh</Button>}
          {nhap && <Button size="sm" disabled={!soThayDoi} onClick={luu}><Save />Lưu số liệu{soThayDoi ? ` (${soThayDoi})` : ""}</Button>}
        </div>
      </div>
      <div className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]">
        <The ten="Kế hoạch tháng (t)" gt={khGoc != null ? so(khGoc, 0) : "Chưa lập"} phu={`đặt ở Kế hoạch dài hạn › Kế hoạch ${nhan} hàng`} />
        <The ten={`Lũy kế ${nhan} đường bộ (t)`} gt={so(tk.tong, 0)} phu={tk.keHoach ? `${pct(tk.pct, 1)} kế hoạch` : "chưa có kế hoạch"} tone={tk.vuotKH ? "text-ok" : undefined} />
        <The ten="Còn lại so kế hoạch (t)" gt={tk.conLai != null ? so(tk.conLai, 0) : "—"} phu={tk.vuotKH ? "đã vượt kế hoạch" : ""} />
        <The ten={`Cần ${nhan} mỗi ngày còn lại (t)`} gt={tk.canMoiNgay != null ? so(tk.canMoiNgay, 0) : "—"} phu={tk.ngayConLai ? `${tk.ngayConLai} ngày còn lại` : "hết tháng"} />
      </div>
      {dan && nhap && (
        <div className="grid gap-2 rounded-md border p-2">
          <div className="text-xs text-muted-foreground">Dán từ Excel: mỗi dòng một ngày và số tấn {nhan} (cột Ngày, cột Tấn; dòng tiêu đề được bỏ qua). Chỉ nhận ngày trong tháng {thang.slice(5)}/{thang.slice(0, 4)}; đưa số vào bảng, bấm Lưu số liệu mới ghi.</div>
          <Textarea rows={5} value={danText} onChange={(e) => setDanText(e.target.value)} placeholder={"Ngày\tTấn\n01/12/2026\t1250\n02/12/2026\t980"} className="font-mono text-xs" />
          <div className="flex gap-2"><Button size="sm" disabled={!danText.trim()} onClick={apDungDan}>Đưa vào bảng</Button><Button size="sm" variant="outline" onClick={() => { setDan(false); setDanText(""); }}>Đóng</Button></div>
        </div>)}
      {ngays.length ? (
        <div className="scroll-x max-h-[52vh] max-w-[640px] overflow-auto rounded-md border">
          <table className="tbl text-xs">
            <thead className="sticky top-0 z-10 bg-card"><tr><th>Ngày</th><th className="num">{nhan[0].toUpperCase() + nhan.slice(1)} đường bộ (t)</th><th className="num">Lũy kế (t)</th></tr></thead>
            <tbody>
              {ngays.map((n, i) => {
                const d = new Date(n + "T00:00:00"), hn = n === homNay, co = n in sua && sua[n].trim() !== (goc.has(n) ? soGon(goc.get(n)) : "");
                return (
                  <tr key={n} className={cn(hn && "bg-primary/10", d.getDay() === 0 && !hn && "bg-muted/50")}>
                    <td className="whitespace-nowrap font-semibold tabular-nums">{n.slice(8)}/{n.slice(5, 7)}<span className={cn("ml-1.5 text-[0.6875rem] font-normal", d.getDay() === 0 ? "text-bad" : "text-muted-foreground")}>{THU[d.getDay()]}{hn ? " · nay" : ""}</span></td>
                    <td className={cn("num p-0.5", co && "bg-warn/10")}>{nhap
                      ? <input className="h-7 w-32 rounded border border-transparent bg-transparent px-1.5 text-right tabular-nums hover:border-input focus:border-ring focus:bg-background focus:outline-none" inputMode="decimal" value={hienThi(n)} onChange={(e) => setSua((o) => ({ ...o, [n]: e.target.value }))} aria-label={`Ngày ${n.slice(8)} ${nhan} đường bộ`} />
                      : <span className="px-1.5">{hienThi(n)}</span>}</td>
                    <td className="num tabular-nums text-muted-foreground">{tk.luyKe[i] ? so(tk.luyKe[i], 0) : ""}</td>
                  </tr>);
              })}
            </tbody>
          </table>
        </div>) : <Empty>Không có ngày nào.</Empty>}
    </div>
  );
}
