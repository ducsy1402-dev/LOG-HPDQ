import { useEffect, useMemo, useRef, useState } from "react";
import { ClipboardPaste, Download, Plus, Pencil, Check, X, Upload, RotateCcw, Trash2 } from "lucide-react";
import { useApp } from "@/store";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { ChonGo } from "@/components/ui/combobox";
import { Empty, MucIcon } from "@/components/common";
import { xuatExcel } from "@/lib/xuatExcel";
import { so, soGon, plain } from "@/lib/format";
import { tachBang, docSo } from "@/lib/paste";
import { cn } from "@/lib/utils";
import { cangCuaChuyen, KHONG_CANG } from "@/lib/cangTrucThuoc";
import { docNoiDung, tenNoiDung, maBen, docKg } from "@/lib/khaiThacTau";
import { useLoaiGoiY } from "./SanLuongTab";

// Bảng "Khai thác theo tàu" (anh Sỹ 09/12/2026, SQL 33): mỗi dòng một tàu của một THÁNG chốt khối lượng: Tên tàu · Nội dung (nhập / xuất) · Nhóm hàng · Bến · Khối lượng khai thác (kg).
// Nằm cạnh bảng Sản lượng thực tế Cảng nhập / xuất; biểu đồ "Cơ cấu sản lượng theo đơn vị Cảng" lấy số ở đây (cảng theo "Cảng trực thuộc" của bến).
// Nút sửa = bút chì sửa tại dòng. Dán nhanh / Excel ghi LUÔN (mặc định THAY cả bảng của tháng để dán lại không bị nhân đôi).

// Các dòng của các tháng (mảng "yyyy-mm"): undefined = đang tải · null = chưa chạy SQL 33 · mảng dòng; tự tải lại khi có người lưu
export function useKhaiThacTau(thangs) {
  const { api, D } = useApp();
  const [kq, setKq] = useState(undefined);
  const khoa = thangs.join(",");
  useEffect(() => {
    let huy = false;
    api.docKhaiThacTau(khoa.split(",")).then((r) => { if (!huy) setKq(r); }).catch(() => { if (!huy) setKq(null); });
    return () => { huy = true; };
  }, [api, khoa, D]);
  return kq;
}

const nhanThang = (t) => `${t.slice(5)}/${t.slice(0, 4)}`;
const RONG = { ten_tau: "", noi_dung: "nhap", nhom_hang: "", ben_ma: "", kg: "" };

export default function KhaiThacTau({ thang }) {
  const { D, api, run, toast, fail, quyen } = useApp();
  const nhap = quyen.sl("cang").nhapThucTe;
  const rows = useKhaiThacTau(useMemo(() => [thang], [thang]));
  const [moi, setMoi] = useState(RONG);
  const [dangSua, setDangSua] = useState(null); // { id, ...ô đang sửa }
  const [dan, setDan] = useState(false);
  const [chon, setChon] = useState(() => new Set()); // id các dòng đang tick để xóa nhanh
  const cang = useMemo(() => cangCuaChuyen(D.dmCot, D.berths), [D.dmCot, D.berths]);
  const tenCang = (r) => (cang ? cang({ ben_ma: r.ben_ma }) : "");
  const dsBen = useMemo(() => (D.berths || []).map((b) => String(b.ma)), [D.berths]);
  const goiYNhom = useLoaiGoiY("cang", useMemo(() => (rows || []).map((r) => r.nhom_hang).filter(Boolean), [rows]));
  const ds = useMemo(() => [...(rows || [])].sort((a, b) => a.id - b.id), [rows]);
  const tongKg = ds.reduce((s, r) => s + (+r.khoi_luong_kg || 0), 0);
  const theoCang = useMemo(() => { const m = new Map(); for (const r of ds) { const k = tenCang(r) || "—"; m.set(k, (m.get(k) || 0) + (+r.khoi_luong_kg || 0)); } return [...m].sort((a, b) => (a[0] === KHONG_CANG) - (b[0] === KHONG_CANG) || b[1] - a[1]); }, [ds, cang]); // eslint-disable-line react-hooks/exhaustive-deps

  if (rows === undefined) return <div className="py-6 text-sm text-muted-foreground">Đang tải…</div>;
  if (rows === null) return <div className="rounded-md border border-warn/40 bg-warn/5 px-3 py-2 text-sm">Chưa có bảng khai thác theo tàu: quản trị cần chạy <b>sql/33_khai_thac_tau.sql</b> trong Supabase (sau 01 … 32), rồi tải lại trang.</div>;

  const kiem = (f) => {
    if (!f.ten_tau.trim()) return "Nhập tên tàu";
    const kg = docKg(f.kg, docSo); if (kg == null) return `"${f.kg}" không phải số kg`;
    if (f.ben_ma && !dsBen.includes(f.ben_ma)) return `Bến "${f.ben_ma}" không có trong Danh mục`;
    return null;
  };
  const dong = (f) => ({ ten_tau: f.ten_tau.trim(), noi_dung: f.noi_dung, nhom_hang: f.nhom_hang.trim(), ben_ma: f.ben_ma || "", khoi_luong_kg: docKg(f.kg, docSo) });
  const them = async () => {
    const l = kiem(moi); if (l) return toast(l, "bad");
    if (await run(() => api.saveKhaiThacTau({ them: [{ thang, ...dong(moi) }] }), `Đã thêm ${moi.ten_tau.trim()}`)) setMoi({ ...RONG, noi_dung: moi.noi_dung });
  };
  const luuSua = async () => {
    const l = kiem(dangSua); if (l) return toast(l, "bad");
    if (await run(() => api.saveKhaiThacTau({ sua: [{ id: dangSua.id, ...dong(dangSua) }] }), "Đã lưu dòng")) setDangSua(null);
  };
  const xoaDong = async (r) => { if (window.confirm(`Xóa dòng "${r.ten_tau}" (${tenNoiDung(r.noi_dung)}, ${so(r.khoi_luong_kg, 0)} kg)?`)) await run(() => api.saveKhaiThacTau({ xoa: [r.id] }), "Đã xóa dòng"); };
  // Xóa nhanh (anh Sỹ 10/12/2026): tick nhiều dòng (hoặc tick ô đầu cột để chọn cả bảng) rồi bấm Xóa; có hỏi xác nhận, xóa một lần
  const idHien = new Set(ds.map((r) => r.id)), chonHien = [...chon].filter((id) => idHien.has(id));
  const tickTatCa = chonHien.length === ds.length && ds.length > 0;
  const doiChon = (id) => setChon((o) => { const m = new Set(o); if (m.has(id)) m.delete(id); else m.add(id); return m; });
  const xoaChon = async (ids, nhan) => {
    if (!ids.length || !window.confirm(`Xóa ${nhan} (${ids.length} dòng, ${so(ds.filter((r) => ids.includes(r.id)).reduce((s, r) => s + (+r.khoi_luong_kg || 0), 0), 0)} kg)? Không hoàn tác được.`)) return;
    if (await run(() => api.saveKhaiThacTau({ xoa: ids }), `Đã xóa ${ids.length} dòng`)) setChon(new Set());
  };
  const batSua = (r) => setDangSua({ id: r.id, ten_tau: r.ten_tau, noi_dung: r.noi_dung, nhom_hang: r.nhom_hang || "", ben_ma: r.ben_ma || "", kg: soGon(r.khoi_luong_kg) });
  const xuat = () => xuatExcel(`Khai-thac-theo-tau-${thang}`, [{ ten: `Khai thác tàu ${thang}`, hang: [["Tên tàu", "Nội dung", "Nhóm hàng", "Bến", "Cảng", "Tháng chốt khối lượng", "Khối lượng khai thác (kg)"], ...ds.map((r) => [r.ten_tau, tenNoiDung(r.noi_dung), r.nhom_hang || "", r.ben_ma || "", tenCang(r), nhanThang(thang), +r.khoi_luong_kg || 0]), ["Tổng", "", "", "", "", "", tongKg]] }], { toast, fail });
  const ONho = "h-8 text-xs";
  const oSua = (k, v) => setDangSua((o) => ({ ...o, [k]: v }));

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-semibold">Khai thác theo tàu · tháng {nhanThang(thang)}</h2>
        <span className="text-xs text-muted-foreground">Mỗi dòng một tàu · khối lượng tính bằng kg · biểu đồ Cơ cấu sản lượng theo đơn vị Cảng lấy số ở đây</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {nhap && chonHien.length > 0 && <Button size="sm" variant="outline" className="text-bad" onClick={() => xoaChon(chonHien, "các dòng đã chọn")} title="Xóa các dòng đã tick"><Trash2 />Xóa {chonHien.length} dòng đã chọn</Button>}
          {nhap && ds.length > 0 && <Button size="sm" variant="outline" className="px-2 text-bad" onClick={() => xoaChon(ds.map((r) => r.id), `TẤT CẢ dòng của tháng ${nhanThang(thang)}`)} title="Xóa toàn bộ các dòng của tháng này"><Trash2 />Xóa hết</Button>}
          <Button size="sm" variant="outline" onClick={xuat} disabled={!ds.length} title="Xuất bảng ra file Excel"><Download />Xuất Excel</Button>
          {nhap && <Button size="sm" variant="outline" onClick={() => setDan(true)} title="Dán bảng từ Excel hoặc chọn file Excel"><ClipboardPaste />Dán nhanh / Excel</Button>}
        </div>
      </div>
      {ds.length ? (
        <div className="scroll-x tfoot-cd cao-bang rounded-md border">
          <table className="tbl text-xs">
            <thead><tr>{nhap && <th className="w-8"><input type="checkbox" checked={tickTatCa} onChange={() => setChon(tickTatCa ? new Set() : new Set(ds.map((r) => r.id)))} title="Chọn / bỏ chọn tất cả dòng" aria-label="Chọn tất cả" /></th>}<th>Tên tàu</th><th>Nội dung</th><th>Nhóm hàng</th><th>Bến</th><th>Cảng trực thuộc</th><th>Tháng chốt khối lượng</th><th className="num">Khối lượng khai thác (kg)</th>{nhap && <th className="w-16" />}</tr></thead>
            <tbody>
              {ds.map((r) => {
                const s = dangSua?.id === r.id ? dangSua : null;
                return (
                  <tr key={r.id} className={cn(s && "bg-warn/5", chon.has(r.id) && "bg-bad/5")}>
                    {nhap && <td className="w-8"><input type="checkbox" checked={chon.has(r.id)} onChange={() => doiChon(r.id)} aria-label={`Chọn dòng ${r.ten_tau}`} /></td>}
                    <td className="whitespace-nowrap font-medium">{s ? <Input className={cn(ONho, "w-44")} value={s.ten_tau} onChange={(e) => oSua("ten_tau", e.target.value)} autoFocus onKeyDown={(e) => { if (e.key === "Enter") luuSua(); if (e.key === "Escape") setDangSua(null); }} aria-label="Tên tàu" /> : r.ten_tau}</td>
                    <td>{s ? <NativeSelect className={cn(ONho, "w-24")} value={s.noi_dung} onChange={(e) => oSua("noi_dung", e.target.value)} options={[["nhap", "Nhập"], ["xuat", "Xuất"]]} aria-label="Nội dung" /> : tenNoiDung(r.noi_dung)}</td>
                    <td>{s ? <ChonGo className="w-40" value={s.nhom_hang} onChange={(x) => oSua("nhom_hang", x)} options={goiYNhom} placeholder="Nhóm hàng" /> : r.nhom_hang || <span className="text-muted-foreground">(chưa ghi)</span>}</td>
                    <td>{s ? <NativeSelect className={cn(ONho, "w-24")} value={s.ben_ma} onChange={(e) => oSua("ben_ma", e.target.value)} placeholder="—" options={dsBen} aria-label="Bến" /> : r.ben_ma || <span className="text-muted-foreground">—</span>}</td>
                    <td className="text-muted-foreground">{cang ? tenCang(s || r) : "—"}</td>
                    <td className="tabular-nums text-muted-foreground">{nhanThang(thang)}</td>
                    <td className="num">{s ? <Input className={cn(ONho, "ml-auto w-32 text-right tabular-nums")} inputMode="decimal" value={s.kg} onChange={(e) => oSua("kg", e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") luuSua(); if (e.key === "Escape") setDangSua(null); }} aria-label="Khối lượng kg" /> : <span className="tabular-nums">{so(r.khoi_luong_kg, 0)}</span>}</td>
                    {nhap && <td className="w-16 whitespace-nowrap">
                      {s ? <><button type="button" className="rounded p-1 text-primary hover:bg-accent" onClick={luuSua} title="Lưu dòng (Enter)" aria-label="Lưu dòng"><Check className="h-4 w-4" /></button>
                        <button type="button" className="rounded p-1 text-muted-foreground hover:text-bad" onClick={() => setDangSua(null)} title="Hủy (Esc)" aria-label="Hủy sửa"><X className="h-4 w-4" /></button></>
                        : <><button type="button" className="rounded p-1 text-muted-foreground hover:text-primary" onClick={() => batSua(r)} title="Sửa dòng" aria-label={`Sửa dòng ${r.ten_tau}`}><Pencil className="h-4 w-4" /></button>
                          <button type="button" className="rounded p-1 text-muted-foreground hover:text-bad" onClick={() => xoaDong(r)} title="Xóa dòng" aria-label={`Xóa dòng ${r.ten_tau}`}><X className="h-4 w-4" /></button></>}
                    </td>}
                  </tr>);
              })}
            </tbody>
            <tfoot><tr className="font-semibold">{nhap && <td />}<td>Tổng {ds.length} dòng</td><td /><td /><td /><td /><td /><td className="num tabular-nums">{so(tongKg, 0)} kg<div className="text-[0.6875rem] font-normal text-muted-foreground">{so(tongKg / 1000)} tấn</div></td>{nhap && <td />}</tr></tfoot>
          </table>
        </div>
      ) : <Empty>Chưa có dòng nào của tháng {nhanThang(thang)}. {nhap ? "Thêm từng tàu ở ô bên dưới hoặc bấm Dán nhanh / Excel." : ""}</Empty>}
      {nhap && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border p-2">
          <span className="text-xs text-muted-foreground">Thêm tàu</span>
          <Input className="h-9 min-w-[150px] flex-1" value={moi.ten_tau} onChange={(e) => setMoi({ ...moi, ten_tau: e.target.value })} placeholder="Tên tàu" aria-label="Tên tàu" />
          <NativeSelect className="h-9 w-24" value={moi.noi_dung} onChange={(e) => setMoi({ ...moi, noi_dung: e.target.value })} options={[["nhap", "Nhập"], ["xuat", "Xuất"]]} aria-label="Nội dung" />
          <ChonGo className="min-w-[150px] flex-1" value={moi.nhom_hang} onChange={(x) => setMoi({ ...moi, nhom_hang: x })} options={goiYNhom} placeholder="Nhóm hàng (chọn hoặc gõ)" />
          <NativeSelect className="h-9 w-28" value={moi.ben_ma} onChange={(e) => setMoi({ ...moi, ben_ma: e.target.value })} placeholder="Bến" options={dsBen} aria-label="Bến" />
          <Input className="h-9 w-36 text-right tabular-nums" inputMode="decimal" value={moi.kg} onChange={(e) => setMoi({ ...moi, kg: e.target.value })} onKeyDown={(e) => e.key === "Enter" && them()} placeholder="Khối lượng (kg)" aria-label="Khối lượng kg" />
          <Button size="sm" variant="outline" disabled={!moi.ten_tau.trim() || !moi.kg.trim()} onClick={them}><Plus />Thêm</Button>
        </div>)}
      {theoCang.length > 0 && cang && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          <span className="text-muted-foreground">Theo cảng trực thuộc của bến:</span>
          {theoCang.map(([k, kg]) => <span key={k}><span className="text-muted-foreground">{k}</span> <b className="tabular-nums">{so(kg / 1000)} t</b></span>)}
        </div>)}
      {!cang && <p className="text-[0.6875rem] text-warn">Chưa có cột <b>Cảng trực thuộc</b> ở Danh mục › Cầu bến › Danh sách bến: chưa chia được theo cảng.</p>}
      {dan && <HopDanKhaiThac thang={thang} soDongCu={ds.length} berths={D.berths} onClose={() => setDan(false)} />}
    </div>
  );
}

// ---------- Dán nhanh / Excel ----------
// Dòng đầu là tiêu đề: Tên tàu · Nội dung · Nhóm hàng · Bến · Khối lượng khai thác (kg). Cột "Tháng chốt khối lượng" (nếu có) bỏ qua: số lưu vào đúng tháng đang mở.
const TRUONG = [
  ["thang", /thang/],
  ["ten_tau", /^ten tau|^tau$/],
  ["noi_dung", /noi dung|nhap.?xuat|huong/],
  ["nhom_hang", /nhom hang|loai hang|^hang/],
  ["ben", /^ben\b/],
  ["kg", /khoi luong|^kg$|\bkg\b/],
];
function HopDanKhaiThac({ thang, soDongCu, berths, onClose }) {
  const { api, run, toast, fail } = useApp();
  const [text, setText] = useState(""), [bang, setBang] = useState(null), [thay, setThay] = useState(true);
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
  const kq = useMemo(() => {
    if (!bang) return null;
    const dung = new Set(), cot = bang[0].map((h) => { const k = plain(String(h)); const t = TRUONG.find(([f, re]) => re.test(k))?.[0]; return t && !dung.has(t) ? (dung.add(t), t) : ""; });
    const thieu = ["ten_tau", "noi_dung", "kg"].filter((k) => !cot.includes(k));
    if (thieu.length) return { loiCot: `Dòng đầu phải là tiêu đề cột. Chưa thấy cột: ${thieu.map((k) => ({ ten_tau: "Tên tàu", noi_dung: "Nội dung (Nhập / Xuất)", kg: "Khối lượng khai thác (kg)" })[k]).join(", ")}.` };
    const ds = bang.slice(1).filter((r) => r.some((x) => x !== "" && x != null)).map((o) => {
      const r = {}; cot.forEach((k, i) => { if (k) r[k] = o[i]; });
      const loi = [], tenTau = String(r.ten_tau ?? "").trim(), nd = docNoiDung(r.noi_dung), kg = docKg(r.kg, docSo), ben = maBen(r.ben, berths);
      if (!tenTau) loi.push("Thiếu tên tàu");
      if (!nd) loi.push(`Nội dung "${r.noi_dung ?? ""}" phải là Nhập hoặc Xuất`);
      if (kg == null) loi.push(`Khối lượng "${r.kg ?? ""}" không hợp lệ`);
      if (String(r.ben ?? "").trim() && !ben) loi.push(`Bến "${r.ben}" không có trong Danh mục`);
      return { ten_tau: tenTau, noi_dung: nd, nhom_hang: String(r.nhom_hang ?? "").trim(), ben_ma: ben || "", benGoc: String(r.ben ?? "").trim(), khoi_luong_kg: kg, loi };
    });
    return { ds };
  }, [bang, berths]);
  const hopLe = kq?.ds?.filter((x) => !x.loi.length) || [];
  const tongKg = hopLe.reduce((s, x) => s + x.khoi_luong_kg, 0);
  const luu = async () => {
    const them = hopLe.map(({ ten_tau, noi_dung, nhom_hang, ben_ma, khoi_luong_kg }) => ({ thang, ten_tau, noi_dung, nhom_hang, ben_ma, khoi_luong_kg }));
    if (await run(() => api.saveKhaiThacTau({ them, thayThang: thay ? thang : null }), `Đã ${thay ? "thay bảng bằng" : "thêm"} ${them.length} dòng khai thác tháng ${nhanThang(thang)}`)) onClose();
  };
  const mau = "Tên tàu\tNội dung\tNhóm hàng\tBến\tTháng chốt khối lượng\tKhối lượng khai thác (kg)\nMẠNH THẮNG 28\tNhập\tĐá\t8\t1\t3919101\nPHƯƠNG NAM 98\tXuất\tThép HRC\t2\t1\t4606306";
  return (
    <Dialog onOpenChange={(o) => !o && onClose()} className="max-w-[min(900px,calc(100vw-24px))]" title={`Dán nhanh / Excel · khai thác theo tàu · tháng ${nhanThang(thang)}`}
      description="Chép bảng từ Excel (Ctrl+C) rồi dán (Ctrl+V), hoặc chọn file Excel. Dòng đầu là tiêu đề: Tên tàu · Nội dung (Nhập / Xuất) · Nhóm hàng · Bến · Khối lượng khai thác (kg). Cột Bến nhận mã bến (B08), số bến (8) hoặc tên khác trong Danh mục. Cột Tháng chốt khối lượng bỏ qua: số lưu vào tháng đang mở."
      footer={<>
        <span className="mr-auto text-sm text-muted-foreground">{kq?.ds ? `${hopLe.length} dòng hợp lệ (${so(tongKg / 1000)} tấn) · ${kq.ds.length - hopLe.length} dòng lỗi (bỏ qua)` : ""}</span>
        {bang && <Button variant="outline" onClick={() => setBang(null)}><RotateCcw />Dán lại</Button>}
        <Button disabled={!hopLe.length} onClick={luu}><Check />Lưu {hopLe.length} dòng</Button></>}>
      <div className="mb-2 flex flex-wrap items-center gap-3">
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => { if (e.target.files[0]) docFile(e.target.files[0]); e.target.value = ""; }} />
        <Button variant="outline" onClick={() => fileRef.current.click()}><Upload />Chọn file Excel</Button>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={thay} onChange={(e) => setThay(e.target.checked)} />
          Thay toàn bộ bảng của tháng {nhanThang(thang)}{soDongCu > 0 ? ` (xóa ${soDongCu} dòng đang có)` : ""} <span className="text-xs text-muted-foreground">· bỏ tick để thêm vào cuối</span></label>
      </div>
      {!bang ? (
        <div className="grid gap-2">
          <Textarea rows={9} className="font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} placeholder={mau}
            onPaste={(e) => { const t = e.clipboardData.getData("text"); setTimeout(() => docBang(tachBang(t)), 0); }} />
          <div><Button onClick={() => docBang(tachBang(text))} disabled={!text.trim()}><ClipboardPaste />Đọc bảng</Button></div>
        </div>
      ) : kq.loiCot ? <div className="flex gap-1.5 text-sm text-bad"><MucIcon muc="bad" className="mt-0.5" />{kq.loiCot}</div> : (
        <div className="scroll-x max-h-[50vh] rounded-md border">
          <table className="tbl text-xs">
            <thead><tr><th>Kết quả</th><th>Tên tàu</th><th>Nội dung</th><th>Nhóm hàng</th><th>Bến</th><th className="num">Khối lượng (kg)</th></tr></thead>
            <tbody>{kq.ds.map((x, i) => (
              <tr key={i}>
                <td className="min-w-[150px] align-top">{x.loi.length ? x.loi.map((l, j) => <div key={j} className="flex gap-1 text-bad"><MucIcon muc="bad" className="h-3 w-3" />{l}</div>) : <span className="text-ok">Hợp lệ</span>}</td>
                <td>{x.ten_tau}</td><td>{tenNoiDung(x.noi_dung)}</td><td>{x.nhom_hang}</td><td>{x.ben_ma || x.benGoc}</td><td className="num tabular-nums">{x.khoi_luong_kg != null ? so(x.khoi_luong_kg, 0) : ""}</td>
              </tr>))}</tbody>
          </table>
        </div>
      )}
    </Dialog>
  );
}
