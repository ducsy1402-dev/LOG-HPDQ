import { useMemo, useState } from "react";
import { Check, CheckCircle2, Download, Gauge, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { xuatExcel } from "@/lib/xuatExcel";
import { useApp } from "@/store";
import { Input, NativeSelect } from "@/components/ui/input";
import { ChonGo } from "@/components/ui/combobox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { so, soGon, plain, pct } from "@/lib/format";
import { docSo } from "@/lib/paste";
import { cn } from "@/lib/utils";
import { TEN_BAI_CTH, tenBaiCth, khoaBai, namCua, thangCua, trangThaiDot, conLaiDot, dotThat, thongKeChiTieu, thongKeThang, timChiTieu, canhBaoVuot, chiaDeu12, so12, phuongAnTheoHang, ccdcCuaBai } from "@/lib/cthKeHoach";
import { KHOA_PA } from "@/lib/phuongAnSucChua";
import cthSeed from "@/data/cthSeed.json";
import { useCth, ChuaSqlCth } from "./useCth";

// Tab "Kế hoạch kho bãi CTH" của web CTH đồng nghiệp, thiết kế lại trong hộp "Điều hành kho bãi CTH" (anh Sỹ 17/12/2026). ĐỘC LẬP với sổ kho, kế hoạch kho và mục tiêu sản lượng của web chính:
// dữ liệu ở hai bảng riêng cth_chi_tieu, cth_lich (SQL 40), nạp sẵn từ file Excel của họ; không ghi, không đọc tồn kho thật.
//   • Lịch nhập – xuất: từng đợt điều độ (ngày, bãi, hàng, chiều, khối lượng, tiến độ, phương án / thiết bị / CCDC), đối chiếu chỉ tiêu tháng; dòng "tham chiếu Excel" của họ KHÔNG tính vào điều độ.
//   • Chỉ tiêu năm & tháng: chỉ tiêu theo (bãi, hàng, chiều), chia 12 tháng, còn phải lập kế hoạch năm = chỉ tiêu năm − tổng kế hoạch đã xếp lịch trong năm.
const CHIEU = ["Nhập", "Xuất"];
const sl = (v) => (v == null ? "—" : so(v, 0));
const MAU = { "Hoàn thành": "ok", "Đang thực hiện": "warn", "Kế hoạch": "info" };
const homNay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const dotRong = (nam, thang, bai) => ({ ngay: (Number(thang) ? `${nam}-${String(thang).padStart(2, "0")}-01` : (homNay().startsWith(String(nam)) ? homNay() : `${nam}-01-01`)), ngay_den: "", ngay_xuat: "", bai: bai || "", hang: "", chieu: "Nhập", khoi_luong: "", pa: "", thiet_bi: "", ccdc: "", ghi_chu: "" });

export default function KeHoachCth() {
  const { d, luu, sua } = useCth();
  const { toast, fail, D } = useApp();
  const [muc, setMuc] = useState(() => { try { return localStorage.getItem("lg-cth-kh-muc") === "chi-tieu" ? "chi-tieu" : "lich"; } catch { return "lich"; } });
  const doiMuc = (m) => { setMuc(m); try { localStorage.setItem("lg-cth-kh-muc", m); } catch { /* bỏ qua */ } };
  const [nam, setNam] = useState(() => Math.max(2026, new Date().getFullYear()));
  const [bai, setBai] = useState(""), [thang, setThang] = useState(""), [tim, setTim] = useState("");
  const [dot, setDot] = useState(null);        // hộp sửa / thêm đợt: { ...dòng }
  const [tienDo, setTienDo] = useState(null);   // hộp cập nhật tiến độ: { r, v }
  const [ctSua, setCtSua] = useState(null);     // hộp sửa chỉ tiêu
  const lich = d?.lich || [], cts = d?.chiTieu || [];
  const dsNam = useMemo(() => [...new Set([2026, 2027, 2028, 2029, 2030, 2031, nam, ...cts.map((x) => x.nam), ...lich.map((r) => namCua(r.ngay))])].filter((y) => y >= 2026 && y <= 2100).sort((a, b) => a - b), [cts, lich, nam]);
  const dsBai = useMemo(() => { const m = new Map(); for (const k of Object.keys(TEN_BAI_CTH)) m.set(khoaBai(k), tenBaiCth(k)); for (const x of [...cts.map((c) => c.bai), ...lich.map((r) => r.bai)]) if (!m.has(khoaBai(x))) m.set(khoaBai(x), x); return [...m.values()]; }, [cts, lich]);
  const dsHang = useMemo(() => [...new Set([...cts.map((c) => c.hang), ...lich.map((r) => r.hang)].filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi")), [cts, lich]);
  const khop = (r) => (!bai || khoaBai(r.bai) === khoaBai(bai)) && (!tim || plain(r.hang).includes(plain(tim)));
  const dots = useMemo(() => dotThat(lich).filter((r) => namCua(r.ngay) === nam && (!thang || thangCua(r.ngay) === +thang) && khop(r)).sort((a, b) => String(a.ngay).localeCompare(String(b.ngay)) || a.id - b.id), [lich, nam, thang, bai, tim]); // eslint-disable-line react-hooks/exhaustive-deps
  const refs = useMemo(() => lich.filter((r) => r.tham_chieu && namCua(r.ngay) === nam && (!thang || thangCua(r.ngay) === +thang) && khop(r)), [lich, nam, thang, bai, tim]); // eslint-disable-line react-hooks/exhaustive-deps
  const ctLoc = useMemo(() => cts.filter((x) => x.nam === nam && khop(x)), [cts, nam, bai, tim]); // eslint-disable-line react-hooks/exhaustive-deps
  // Phương án gợi ý cho hộp Thêm / Sửa đợt: chỉ các phương án của loại hàng đang chọn (bảng Phương án sức chứa + các đợt đã lập)
  const paRows = useMemo(() => (D?.dmBang || []).filter((r) => r.bang === KHOA_PA).map((r) => r.data || {}), [D?.dmBang]);
  const dsPA = useMemo(() => (dot ? phuongAnTheoHang({ paRows, lich, hang: dot.hang }) : []), [dot?.hang, !!dot, paRows, lich]); // eslint-disable-line react-hooks/exhaustive-deps
  if (d === null) return <ChuaSqlCth />;
  if (d === undefined) return <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><RefreshCw className="h-4 w-4 animate-spin" />Đang tải kế hoạch kho bãi CTH…</div>;

  const tong = (h, f) => dots.filter((r) => r.chieu === h).reduce((s, r) => s + f(r), 0);
  const the = [["Số đợt", dots.length, ""], ["KH nhập", tong("Nhập", (r) => +r.khoi_luong || 0), " t"], ["KH xuất", tong("Xuất", (r) => +r.khoi_luong || 0), " t"], ["Đã thực hiện", dots.reduce((s, r) => s + (+r.da_thuc_hien || 0), 0), " t"], ["Còn phải làm", dots.reduce((s, r) => s + conLaiDot(r), 0), " t"]];

  // ---- đợt điều độ ----
  const canhBao = dot ? canhBaoVuot(cts, lich, { ...dot, khoi_luong: docSo(String(dot.khoi_luong ?? "")) || 0 }) : [];
  const luuDot = async () => {
    const kl = docSo(String(dot.khoi_luong ?? "").trim());
    if (!dot.ngay || !String(dot.bai).trim() || !String(dot.hang).trim()) return toast("Nhập ngày, kho / bãi và loại hàng", "bad");
    if (!(kl > 0)) return toast("Khối lượng kế hoạch phải là số tấn lớn hơn 0", "bad");
    if (dot.ngay_den && dot.ngay_den < dot.ngay) return toast("Đến ngày không được trước ngày bắt đầu", "bad");
    if (canhBao.length && !confirm(`CẢNH BÁO:\n${canhBao.join("\n")}\n\nVẫn lưu đợt này?`)) return;
    const r = { ...(dot.id != null ? { id: dot.id } : {}), ngay: dot.ngay, ngay_den: dot.ngay_den || null, ...(dot.ngay_xuat || "ngay_xuat" in dot ? { ngay_xuat: dot.ngay_xuat || null } : {}), bai: String(dot.bai).trim(), hang: String(dot.hang).trim(), chieu: dot.chieu, khoi_luong: kl, pa: String(dot.pa || "").trim(), thiet_bi: String(dot.thiet_bi || "").trim(), ccdc: String(dot.ccdc || "").trim(), ghi_chu: String(dot.ghi_chu || "").trim(), tham_chieu: false };
    if (await luu("cth_lich", { ghi: [r] }, "Đã lưu đợt điều độ")) { setNam(namCua(r.ngay) || nam); setDot(null); }
  };
  const luuTienDo = async () => {
    const v = docSo(String(tienDo.v ?? "").trim());
    if (!(v >= 0)) return toast("Số đã thực hiện phải là số tấn", "bad");
    if (await luu("cth_lich", { ghi: [{ id: tienDo.r.id, da_thuc_hien: v, hoan_thanh: v >= (+tienDo.r.khoi_luong || 0) && v > 0 ? true : tienDo.r.hoan_thanh && v >= (+tienDo.r.khoi_luong || 0) }] }, "Đã cập nhật tiến độ")) setTienDo(null);
  };
  const hoanThanh = (r) => luu("cth_lich", { ghi: [{ id: r.id, hoan_thanh: true, da_thuc_hien: Math.max(+r.da_thuc_hien || 0, +r.khoi_luong || 0) }] }, "Đã hoàn thành đợt");
  const xoaDot = (r) => { if (confirm(`Xóa đợt ${r.ngay} · ${r.bai} · ${r.hang}?`)) luu("cth_lich", { xoa: [r.id] }, "Đã xóa"); };
  const lapTuRef = (r) => setDot({ ngay: r.ngay, ngay_den: "", ngay_xuat: "", bai: r.bai, hang: r.hang, chieu: r.chieu, khoi_luong: String(r.khoi_luong || ""), pa: r.pa || "", thiet_bi: "", ccdc: "", ghi_chu: `Từ tham chiếu Excel · đợt ${r.dot ?? ""}` });
  const napRef = async () => {
    if (!confirm("Nạp lại các dòng tham chiếu Excel theo dữ liệu mẫu của web CTH? (Chỉ thay dòng tham chiếu, không đụng các đợt điều độ anh đã lập.)")) return;
    await luu("cth_lich", { thay: true, ghi: cthSeed.lich.map((r) => ({ ...r, hoan_thanh: false, da_thuc_hien: 0, thiet_bi: "", ccdc: "", ngay_den: null })) }, "Đã nạp lại tham chiếu Excel");
  };

  // ---- chỉ tiêu ----
  const luuCt = async () => {
    const c = ctSua, annual = docSo(String(c.chi_tieu_nam ?? "").trim()) || 0, t12 = c.thang.map((x) => docSo(String(x ?? "").trim()) || 0);
    if (!String(c.bai).trim() || !String(c.hang).trim()) return toast("Nhập kho / bãi và loại hàng", "bad");
    if (annual < 0 || t12.some((x) => x < 0)) return toast("Chỉ tiêu phải là số tấn không âm", "bad");
    const trungDong = timChiTieu(cts, { nam: +c.nam, bai: c.bai, hang: c.hang, chieu: c.chieu });
    if (trungDong && trungDong.id !== c.id) return toast(`Đã có chỉ tiêu ${c.chieu.toLowerCase()} ${c.hang} của ${c.bai} năm ${c.nam}: bấm Sửa ở dòng đó`, "bad");
    if (annual > 0 && t12.reduce((s, x) => s + x, 0) > annual + 1e-7 && !confirm("Tổng 12 tháng lớn hơn chỉ tiêu năm. Vẫn lưu?")) return;
    const r = { ...(c.id != null ? { id: c.id } : {}), nam: +c.nam, bai: String(c.bai).trim(), hang: String(c.hang).trim(), chieu: c.chieu, chi_tieu_nam: annual, thang: t12, ghi_chu: String(c.ghi_chu || "").trim() };
    if (await luu("cth_chi_tieu", { ghi: [r] }, "Đã lưu chỉ tiêu")) { setNam(r.nam); setCtSua(null); }
  };
  const xoaCt = (c) => { if (confirm(`Xóa chỉ tiêu ${c.chieu.toLowerCase()} ${c.hang} · ${c.bai} năm ${c.nam}?`)) luu("cth_chi_tieu", { xoa: [c.id] }, "Đã xóa chỉ tiêu"); };
  const ctMoi = () => setCtSua({ nam, bai: bai || "", hang: "", chieu: "Nhập", chi_tieu_nam: "", thang: Array(12).fill(""), ghi_chu: "" });

  const xuat = () => (muc === "lich"
    ? xuatExcel(`Lich-nhap-xuat-CTH-${nam}`, [{ ten: `Lịch nhập xuất ${nam}`, hang: [["Ngày", "Đến ngày", "Ngày xuất", "Kho / bãi", "Loại hàng", "Chiều", "KH (t)", "Đã thực hiện (t)", "Còn lại (t)", "Tình trạng", "Phương án", "Thiết bị", "CCDC", "Ghi chú"], ...dots.map((r) => [r.ngay, r.ngay_den || "", r.ngay_xuat || "", r.bai, r.hang, r.chieu, +r.khoi_luong || 0, +r.da_thuc_hien || 0, conLaiDot(r), trangThaiDot(r), r.pa, r.thiet_bi, r.ccdc, r.ghi_chu])] }], { toast, fail })
    : xuatExcel(`Chi-tieu-CTH-${nam}`, [{ ten: `Chỉ tiêu ${nam}`, hang: [["Kho / bãi", "Loại hàng", "Chiều", "Chỉ tiêu năm (t)", ...Array.from({ length: 12 }, (_, i) => `T${i + 1}`), "Đã chia tháng", "Còn lập KH năm", "Đã xếp lịch", "Đã thực hiện", "KH còn làm"], ...ctLoc.map((c) => { const s = thongKeChiTieu(c, lich); return [c.bai, c.hang, c.chieu, s.annual, ...s.t12, s.chia, s.conLap ?? "Chưa giao", s.daXep, s.thucHien, s.conLam]; })] }], { toast, fail }));

  const o = (k, v) => setDot((x) => ({ ...x, [k]: v }));
  // Chọn / gõ phương án: trúng một phương án trong danh sách thì thiết bị và CCDC tự nhảy theo (vẫn sửa tay được); gõ chữ lạ thì giữ nguyên thiết bị / CCDC đang có
  const chonPA = (ten) => setDot((x) => {
    const p = dsPA.find((q) => q.ten === ten);
    if (!p) return { ...x, pa: ten };
    const bai = p.bai || x.bai;
    return { ...x, pa: ten, thiet_bi: p.thiet_bi, ccdc: ccdcCuaBai(d?.ccdc, bai, x.hang || p.hang, p.thiet_bi), bai: x.bai || bai };
  });
  return (
    <div className="mt-3 grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex gap-0.5 rounded-md bg-muted p-0.5 text-sm" role="tablist" aria-label="Kế hoạch kho bãi CTH">
          {[["lich", "Lịch nhập – xuất"], ["chi-tieu", "Chỉ tiêu năm & tháng"]].map(([k, t]) => (
            <button key={k} type="button" role="tab" aria-selected={muc === k} onClick={() => doiMuc(k)} className={cn("rounded px-3 py-1 font-medium transition-colors", muc === k ? "bg-card text-foreground shadow-sm dark:bg-accent" : "text-muted-foreground hover:text-foreground")}>{t}</button>))}
        </div>
        <NativeSelect className="h-7 w-32 text-xs" value={String(nam)} onChange={(e) => setNam(+e.target.value)} options={dsNam.map((y) => [String(y), `Năm ${y}`])} aria-label="Năm kế hoạch" />
        <NativeSelect className="h-7 w-48 text-xs" value={bai} onChange={(e) => setBai(e.target.value)} placeholder="Tất cả kho / bãi" options={dsBai} aria-label="Lọc kho / bãi" />
        <NativeSelect className="h-7 w-40 text-xs" value={thang} onChange={(e) => setThang(e.target.value)} placeholder="Tất cả tháng" options={Array.from({ length: 12 }, (_, i) => [String(i + 1), `Tháng ${i + 1}`])} aria-label="Lọc tháng" />
        <Input className="h-7 w-40 text-xs" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm loại hàng…" aria-label="Tìm loại hàng" />
        <div className="ml-auto flex gap-2">
          <Button size="sm" variant="outline" onClick={xuat}><Download />Xuất Excel</Button>
          {sua && (muc === "lich"
            ? <Button size="sm" onClick={() => setDot(dotRong(nam, thang, bai))}><Plus />Thêm đợt điều độ</Button>
            : <Button size="sm" onClick={ctMoi}><Plus />Thêm chỉ tiêu</Button>)}
        </div>
      </div>

      {muc === "lich" && <>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {the.map(([t, v, dv]) => <div key={t} className="rounded-md border bg-card px-3 py-2"><div className="text-[0.6875rem] text-muted-foreground">{t}</div><div className="text-base font-semibold tabular-nums">{so(v, 0)}{dv}</div></div>)}
        </div>
        <div className="scroll-x max-h-[50vh] rounded-md border">
          <table className="tbl text-xs">
            <thead><tr><th>Ngày</th><th>Kho / bãi</th><th>Loại hàng</th><th>Chiều</th><th className="num">KH (t)</th><th className="num">Đã thực hiện</th><th className="num">Còn lại</th><th>Tình trạng</th><th>Phương án / Thiết bị / CCDC</th><th>Đối chiếu chỉ tiêu tháng</th>{sua && <th className="w-28" />}</tr></thead>
            <tbody>
              {dots.map((r) => {
                const tt = trangThaiDot(r), ct = timChiTieu(cts, { nam: namCua(r.ngay), bai: r.bai, hang: r.hang, chieu: r.chieu }), ts = ct ? thongKeThang(ct, lich, thangCua(r.ngay)) : null;
                return (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap">{r.ngay}{r.ngay_den && r.ngay_den !== r.ngay ? ` → ${r.ngay_den}` : ""}{r.ngay_xuat && <small className="block text-muted-foreground">Xuất: {r.ngay_xuat}</small>}</td>
                    <td className="font-medium">{r.bai}</td><td>{r.hang}</td>
                    <td><Badge tone={r.chieu === "Nhập" ? "info" : "warn"}>{r.chieu}</Badge></td>
                    <td className="num tabular-nums">{sl(r.khoi_luong)}</td><td className="num tabular-nums">{sl(r.da_thuc_hien)}</td><td className="num tabular-nums">{sl(conLaiDot(r))}</td>
                    <td><Badge tone={MAU[tt]}>{tt}</Badge></td>
                    <td className="min-w-[150px]">{[r.pa, r.thiet_bi && `Thiết bị: ${r.thiet_bi}`, r.ccdc && `CCDC: ${r.ccdc}`].filter(Boolean).join(" · ") || "—"}{r.ghi_chu && <div className="text-muted-foreground">{r.ghi_chu}</div>}</td>
                    <td className="whitespace-nowrap">{!ts ? <span className="text-muted-foreground">Chưa có chỉ tiêu</span> : ts.mucTieu > 0 ? <span className={cn(ts.conLai < 0 && "font-semibold text-bad")}>đã xếp {sl(ts.daXep)} / {sl(ts.mucTieu)} t{ts.conLai < 0 ? " · VƯỢT" : ""}</span> : <span className="text-muted-foreground">Tháng chưa giao</span>}</td>
                    {sua && <td className="whitespace-nowrap">
                      <button type="button" className="rounded p-1 text-muted-foreground hover:text-primary" onClick={() => setDot({ ...r, ngay_den: r.ngay_den || "", ngay_xuat: r.ngay_xuat || "", khoi_luong: String(r.khoi_luong ?? "") })} title="Sửa đợt" aria-label={`Sửa đợt ${r.hang} ${r.ngay}`}><Pencil className="h-4 w-4" /></button>
                      {tt !== "Hoàn thành" && <button type="button" className="rounded p-1 text-muted-foreground hover:text-primary" onClick={() => setTienDo({ r, v: String(r.da_thuc_hien ?? 0) })} title="Cập nhật tiến độ" aria-label={`Tiến độ ${r.hang} ${r.ngay}`}><Gauge className="h-4 w-4" /></button>}
                      {tt !== "Hoàn thành" && <button type="button" className="rounded p-1 text-muted-foreground hover:text-ok" onClick={() => hoanThanh(r)} title="Hoàn thành đợt" aria-label={`Hoàn thành ${r.hang} ${r.ngay}`}><CheckCircle2 className="h-4 w-4" /></button>}
                      <button type="button" className="rounded p-1 text-muted-foreground hover:text-bad" onClick={() => xoaDot(r)} title="Xóa đợt" aria-label={`Xóa đợt ${r.hang} ${r.ngay}`}><Trash2 className="h-4 w-4" /></button></td>}
                  </tr>);
              })}
              {!dots.length && <tr><td colSpan={sua ? 11 : 10} className="py-6 text-center text-muted-foreground">Chưa có đợt điều độ nào trong năm {nam}{bai || thang || tim ? " ứng với bộ lọc" : ""}.{sua && " Bấm Thêm đợt điều độ để lập."}</td></tr>}
            </tbody>
          </table>
        </div>
        <details className="rounded-md border">
          <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">Tham chiếu Excel năm {nam} ({refs.length} dòng) — không tính vào điều độ</summary>
          <div className="grid gap-2 border-t p-2">
            <div className="flex items-center gap-2"><span className="text-xs text-muted-foreground">Nguồn: {cthSeed.nguon}. Chỉ là số tham khảo; muốn đưa vào điều độ thì bấm "Lập đợt".</span>{sua && <Button size="xs" variant="outline" className="ml-auto" onClick={napRef}><RefreshCw />Nạp lại tham chiếu Excel</Button>}</div>
            <div className="scroll-x rounded-md border"><table className="tbl text-xs">
              <thead><tr><th>Ngày</th><th>Đợt</th><th>Kho / bãi</th><th>Loại hàng</th><th>Chiều</th><th className="num">KL (t)</th><th>Phương án</th>{sua && <th className="w-24" />}</tr></thead>
              <tbody>
                {refs.map((r) => <tr key={r.id}><td className="whitespace-nowrap">{r.ngay}</td><td>{r.dot ?? "—"}</td><td className="font-medium">{r.bai}</td><td>{r.hang}</td><td>{r.chieu}</td><td className="num tabular-nums">{sl(r.khoi_luong)}</td><td>{r.pa || "—"}</td>
                  {sua && <td className="whitespace-nowrap"><Button size="xs" variant="outline" onClick={() => lapTuRef(r)}>Lập đợt</Button>
                    <button type="button" className="rounded p-1 text-muted-foreground hover:text-bad" onClick={() => { if (confirm("Xóa dòng tham chiếu này?")) luu("cth_lich", { xoa: [r.id] }, "Đã xóa"); }} title="Xóa dòng tham chiếu" aria-label={`Xóa tham chiếu ${r.hang} ${r.ngay}`}><Trash2 className="h-4 w-4" /></button></td>}</tr>)}
                {!refs.length && <tr><td colSpan={sua ? 8 : 7} className="py-4 text-center text-muted-foreground">Không có dòng tham chiếu.</td></tr>}
              </tbody></table></div>
          </div>
        </details>
      </>}

      {muc === "chi-tieu" && <>
        <p className="text-[0.6875rem] text-muted-foreground">T1–T12 là chỉ tiêu được giao, không phải lịch nhập / xuất. <b>Còn lập KH năm</b> = chỉ tiêu năm − tổng kế hoạch đã xếp lịch trong năm (không trừ phân bổ tháng). <b>Đã thực hiện</b> = số thực hiện của các đợt; <b>KH còn làm</b> chỉ tính đợt chưa hoàn thành.{thang ? ` Cột cuối: tháng ${thang} đã xếp / chỉ tiêu tháng.` : " Chọn một tháng để xem đã xếp / chưa xếp của tháng đó."}</p>
        <div className="scroll-x max-h-[55vh] rounded-md border">
          <table className="tbl text-xs">
            <thead><tr><th>Kho / bãi</th><th>Loại hàng</th><th>Chiều</th><th className="num">Chỉ tiêu năm (t)</th>{Array.from({ length: 12 }, (_, i) => <th key={i} className={cn("num", +thang === i + 1 && "bg-primary/10")}>T{i + 1}</th>)}<th className="num">Đã chia tháng</th><th className="num">Còn lập KH năm</th><th className="num">Đã xếp lịch</th><th className="num">Đã thực hiện</th><th className="num">KH còn làm</th>{thang && <th>T{thang}: đã xếp / chỉ tiêu</th>}{sua && <th className="w-16" />}</tr></thead>
            <tbody>
              {ctLoc.map((c) => {
                const s = thongKeChiTieu(c, lich), ts = thang ? thongKeThang(c, lich, +thang) : null;
                return (
                  <tr key={c.id}>
                    <td className="font-medium">{c.bai}</td><td>{c.hang}</td><td><Badge tone={c.chieu === "Nhập" ? "info" : "warn"}>{c.chieu}</Badge></td>
                    <td className="num tabular-nums">{s.giao ? sl(s.annual) : <span className="text-muted-foreground">Chưa giao</span>}</td>
                    {s.t12.map((n, i) => <td key={i} className={cn("num tabular-nums", +thang === i + 1 && "bg-primary/10")}>{n ? sl(n) : "—"}</td>)}
                    <td className="num tabular-nums" title={s.giao ? (s.chuaChia < 0 ? `Chia vượt chỉ tiêu năm ${sl(-s.chuaChia)} t` : `Chưa chia tháng ${sl(s.chuaChia)} t`) : "Chưa giao chỉ tiêu năm"}>{sl(s.chia)}</td>
                    <td className={cn("num font-semibold tabular-nums", s.conLap != null && s.conLap < 0 && "text-bad")}>{s.conLap == null ? <span className="font-normal text-muted-foreground">Chưa giao</span> : s.conLap < 0 ? `Vượt ${sl(-s.conLap)}` : sl(s.conLap)}</td>
                    <td className="num tabular-nums">{sl(s.daXep)}</td><td className="num tabular-nums">{sl(s.thucHien)}</td><td className="num tabular-nums">{sl(s.conLam)}</td>
                    {thang && <td className="whitespace-nowrap">{ts.mucTieu > 0 ? <span className={cn(ts.conLai < 0 && "font-semibold text-bad")}>{sl(ts.daXep)} / {sl(ts.mucTieu)} t</span> : <span className="text-muted-foreground">Chưa giao</span>}</td>}
                    {sua && <td className="whitespace-nowrap"><button type="button" className="rounded p-1 text-muted-foreground hover:text-primary" onClick={() => setCtSua({ ...c, chi_tieu_nam: String(c.chi_tieu_nam ?? ""), thang: so12(c.thang).map((x) => (x ? String(x) : "")) })} title="Sửa chỉ tiêu" aria-label={`Sửa chỉ tiêu ${c.hang} ${c.bai}`}><Pencil className="h-4 w-4" /></button>
                      <button type="button" className="rounded p-1 text-muted-foreground hover:text-bad" onClick={() => xoaCt(c)} title="Xóa chỉ tiêu" aria-label={`Xóa chỉ tiêu ${c.hang} ${c.bai}`}><Trash2 className="h-4 w-4" /></button></td>}
                  </tr>);
              })}
              {!ctLoc.length && <tr><td colSpan={20} className="py-6 text-center text-muted-foreground">Chưa có chỉ tiêu năm {nam}{bai || tim ? " ứng với bộ lọc" : ""}.{sua && " Bấm Thêm chỉ tiêu để đăng ký."}</td></tr>}
            </tbody>
          </table>
        </div>
      </>}
      <p className="text-[0.6875rem] text-muted-foreground">Kế hoạch kho bãi CTH lưu ở bảng riêng (SQL 40), độc lập với sổ kho, Kế hoạch xuất / nhập kho và mục tiêu sản lượng của web: lập kế hoạch ở đây không đổi tồn kho thật và không đổi biểu đồ nào khác.</p>

      {dot && (
        <Dialog nho="40rem" onOpenChange={(x) => !x && setDot(null)} title={dot.id != null ? "Sửa đợt điều độ" : "Thêm đợt điều độ"} description="Lịch nhập – xuất CTH (độc lập với kế hoạch kho của web)"
          footer={<><Button variant="outline" onClick={() => setDot(null)}>Hủy</Button><Button onClick={luuDot}><Check />Lưu đợt</Button></>}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
              <label className="grid gap-1 text-xs">Ngày bắt đầu<Input type="date" value={dot.ngay} onChange={(e) => o("ngay", e.target.value)} /></label>
              <label className="grid gap-1 text-xs">Đến ngày (tùy chọn)<Input type="date" value={dot.ngay_den || ""} onChange={(e) => o("ngay_den", e.target.value)} /></label>
              <label className="grid gap-1 text-xs">Ngày xuất (tùy chọn)<Input type="date" value={dot.ngay_xuat || ""} onChange={(e) => o("ngay_xuat", e.target.value)} /></label>
            </div>
            <label className="grid gap-1 text-xs">Kho / bãi<ChonGo value={dot.bai} onChange={(x) => o("bai", x)} options={dsBai} placeholder="Chọn hoặc gõ" /></label>
            <label className="grid gap-1 text-xs">Loại hàng<ChonGo value={dot.hang} onChange={(x) => o("hang", x)} options={dsHang} placeholder="Chọn hoặc gõ" /></label>
            <label className="grid gap-1 text-xs">Chiều<NativeSelect value={dot.chieu} onChange={(e) => o("chieu", e.target.value)} options={CHIEU} /></label>
            <label className="grid gap-1 text-xs">Khối lượng kế hoạch (t)<Input inputMode="decimal" value={dot.khoi_luong} onChange={(e) => o("khoi_luong", e.target.value)} className="text-right tabular-nums" /></label>
            <label className="grid gap-1 text-xs sm:col-span-2">Phương án<ChonGo value={dot.pa || ""} onChange={chonPA} options={dsPA.map((p) => p.ten)} placeholder={dot.hang ? (dsPA.length ? "Chọn phương án của loại hàng này" : "Chưa có phương án cho loại hàng này, gõ tay") : "VD C1 | Slab | Cổng trục [5]"} /></label>
            <label className="grid gap-1 text-xs">Thiết bị<Input value={dot.thiet_bi || ""} onChange={(e) => o("thiet_bi", e.target.value)} /></label>
            <label className="grid gap-1 text-xs">CCDC<Input value={dot.ccdc || ""} onChange={(e) => o("ccdc", e.target.value)} /></label>
            <label className="grid gap-1 text-xs sm:col-span-2">Ghi chú<Input value={dot.ghi_chu || ""} onChange={(e) => o("ghi_chu", e.target.value)} /></label>
          </div>
          {canhBao.length > 0 && <div className="mt-3 rounded-md border border-warn/40 bg-warn/5 px-3 py-2 text-xs">{canhBao.map((t) => <div key={t}>⚠ {t}</div>)}</div>}
        </Dialog>)}

      {tienDo && (
        <Dialog nho="26rem" onOpenChange={(x) => !x && setTienDo(null)} title="Cập nhật tiến độ" description={`${tienDo.r.bai} · ${tienDo.r.hang} · ${tienDo.r.chieu} · KH ${sl(tienDo.r.khoi_luong)} t`}
          footer={<><Button variant="outline" onClick={() => setTienDo(null)}>Hủy</Button><Button onClick={luuTienDo}><Check />Lưu</Button></>}>
          <label className="grid gap-1 text-xs">Đã thực hiện lũy kế (t)<Input autoFocus inputMode="decimal" className="text-right tabular-nums" value={tienDo.v} onChange={(e) => setTienDo({ ...tienDo, v: e.target.value })} onKeyDown={(e) => e.key === "Enter" && luuTienDo()} /></label>
          <p className="mt-2 text-[0.6875rem] text-muted-foreground">Số đã thực hiện đạt khối lượng kế hoạch thì đợt tự thành Hoàn thành. Số này chỉ ghi ở kế hoạch CTH, không ghi vào sổ kho.</p>
        </Dialog>)}

      {ctSua && (
        <Dialog nho="46rem" onOpenChange={(x) => !x && setCtSua(null)} title={ctSua.id != null ? "Sửa chỉ tiêu" : "Thêm chỉ tiêu"} description="Chỉ tiêu năm và 12 tháng theo kho / bãi, loại hàng, chiều"
          footer={<><Button variant="outline" onClick={() => setCtSua(null)}>Hủy</Button><Button onClick={luuCt}><Check />Lưu chỉ tiêu</Button></>}>
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="grid gap-1 text-xs">Năm<NativeSelect value={String(ctSua.nam)} onChange={(e) => setCtSua({ ...ctSua, nam: +e.target.value })} options={dsNam.map((y) => [String(y), String(y)])} /></label>
            <label className="grid gap-1 text-xs sm:col-span-2">Kho / bãi<ChonGo value={ctSua.bai} onChange={(x) => setCtSua({ ...ctSua, bai: x })} options={dsBai} placeholder="Chọn hoặc gõ" /></label>
            <label className="grid gap-1 text-xs">Chiều<NativeSelect value={ctSua.chieu} onChange={(e) => setCtSua({ ...ctSua, chieu: e.target.value })} options={CHIEU} /></label>
            <label className="grid gap-1 text-xs sm:col-span-2">Loại hàng<ChonGo value={ctSua.hang} onChange={(x) => setCtSua({ ...ctSua, hang: x })} options={dsHang} placeholder="Chọn hoặc gõ" /></label>
            <label className="grid gap-1 text-xs sm:col-span-2">Chỉ tiêu năm (t)<Input inputMode="decimal" className="text-right tabular-nums" value={ctSua.chi_tieu_nam} onChange={(e) => setCtSua({ ...ctSua, chi_tieu_nam: e.target.value })} /></label>
          </div>
          <div className="mt-3 flex items-center gap-2 text-xs"><b>Chỉ tiêu từng tháng (t)</b><Button size="xs" variant="outline" onClick={() => setCtSua({ ...ctSua, thang: chiaDeu12(docSo(String(ctSua.chi_tieu_nam ?? "")) || 0).map((x) => (x ? soGon(x).replace(/\./g, "") : "")) })}>Chia đều 12 tháng</Button>
            <span className="ml-auto text-muted-foreground">Tổng {sl(ctSua.thang.reduce((s, x) => s + (docSo(String(x ?? "")) || 0), 0))} t{(docSo(String(ctSua.chi_tieu_nam ?? "")) || 0) > 0 ? ` · ${pct(ctSua.thang.reduce((s, x) => s + (docSo(String(x ?? "")) || 0), 0) / docSo(String(ctSua.chi_tieu_nam)))} chỉ tiêu năm` : ""}</span></div>
          <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
            {ctSua.thang.map((v, i) => <label key={i} className="grid gap-0.5 text-[0.6875rem] text-muted-foreground">T{i + 1}<Input inputMode="decimal" className="h-8 text-right tabular-nums text-foreground" value={v} onChange={(e) => setCtSua({ ...ctSua, thang: ctSua.thang.map((x, j) => (j === i ? e.target.value : x)) })} aria-label={`Chỉ tiêu tháng ${i + 1}`} /></label>)}
          </div>
          <label className="mt-3 grid gap-1 text-xs">Ghi chú<Input value={ctSua.ghi_chu || ""} onChange={(e) => setCtSua({ ...ctSua, ghi_chu: e.target.value })} /></label>
        </Dialog>)}
    </div>
  );
}
