import { useEffect, useMemo, useState } from "react";
import { ClipboardPaste, Download, Save, Trash2, X } from "lucide-react";
import { useApp } from "@/store";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Empty } from "@/components/common";
import { xuatExcel, ngayVN } from "@/lib/xuatExcel";
import { so, soGon, pct } from "@/lib/format";
import { tachBang, docNgayGio, doanThuTuNgay, docSo } from "@/lib/paste";
import { ngayDia } from "@/lib/keHoachNgay";
import { ngayCuaThang } from "@/lib/sanLuongTT";
import { HUONG_DB, huongCua, tenHuongDB, tongTheoNhomDB, khoaNhomDB, docBangDuongBo } from "@/lib/xuatDuongBo";
import { useDuongBo } from "./useDuongBo";
import { cn } from "@/lib/utils";

// Sản lượng thực tế ĐƯỜNG BỘ NHẬP / XUẤT (anh Sỹ 17/12/2026, SQL 36 + 37): làm giống bảng thực tế nhập / xuất của cảng: mỗi ngày một dòng (tấn), các cột là NHÓM HÀNG CÓ TRONG KẾ HOẠCH ĐƯỜNG BỘ của tháng
// (cột Đường bộ ở Kế hoạch dài hạn › Kế hoạch nhập hàng / xuất hàng), chia hai nhóm cột Nhập đường bộ / Xuất đường bộ; cuối bảng có Cộng tháng, Kế hoạch tháng, Đạt.
// Nhóm hàng chưa có kế hoạch nhưng đã có số thực tế (hoặc vừa dán vào) vẫn hiện cột, ghi "chưa có KH". Số ở đây KHÔNG cộng vào sản lượng qua cảng và không đổi biểu đồ nào có sẵn.
const THU = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const kO = (ngay, k) => `${ngay}|${k}`; // khóa ô: ngày | hướng|nhóm

export default function DuongBoThucTe({ thang }) {
  const { D, api, run, toast, fail, quyen } = useApp();
  const nhap = quyen.sl("cang").nhapThucTe;
  const kq = useDuongBo([thang]);
  const [sua, setSua] = useState({}); // ô đã gõ: khóa ô -> chữ
  const [extra, setExtra] = useState([]); // cột thêm khi dán (nhóm hàng chưa có kế hoạch)
  const [dan, setDan] = useState(false), [danText, setDanText] = useState("");
  useEffect(() => { setSua({}); setExtra([]); }, [thang]); // đổi tháng thì bỏ số đang gõ dở
  const ngays = useMemo(() => ngayCuaThang(thang), [thang]);
  const homNay = useMemo(() => ngayDia(D.now), [D.now]);

  // Cột = nhóm hàng có kế hoạch đường bộ > 0 + nhóm có số thực tế / vừa dán; số đã lưu của từng ô; chữ nhóm hàng đang lưu trong CSDL của từng ô
  const { cot, goc, dongO } = useMemo(() => {
    const m = new Map(), g = {}, dO = {};
    for (const [h] of HUONG_DB) for (const [nk, o] of tongTheoNhomDB(kq?.kh, h)) if (o.tan > 0) m.set(`${h}|${nk}`, { huong: h, nhom: o.nhom, mt: o.tan, coKH: true });
    for (const r of kq?.ngay || []) {
      const h = huongCua(r), ck = `${h}|${khoaNhomDB(r.nhom_hang)}`, key = kO(String(r.ngay).slice(0, 10), ck);
      g[key] = (g[key] || 0) + (+r.tan || 0); (dO[key] = dO[key] || []).push(r.nhom_hang);
      if (!m.has(ck) && (+r.tan || 0) > 0) m.set(ck, { huong: h, nhom: String(r.nhom_hang).trim(), mt: 0, coKH: false });
    }
    for (const x of extra) { const ck = `${x.huong}|${khoaNhomDB(x.nhom)}`; if (!m.has(ck)) m.set(ck, { huong: x.huong, nhom: x.nhom, mt: 0, coKH: false }); }
    const tt = HUONG_DB.map(([h]) => h);
    const ds = [...m.entries()].map(([k, x]) => ({ ...x, k })).sort((a, b) => tt.indexOf(a.huong) - tt.indexOf(b.huong) || b.mt - a.mt || a.nhom.localeCompare(b.nhom, "vi"));
    return { cot: ds, goc: g, dongO: dO };
  }, [kq, extra]);
  const cotCua = useMemo(() => new Map(cot.map((x) => [x.k, x])), [cot]);
  const fmt = (n) => (n == null ? "" : soGon(n));
  const giaTri = (key) => (key in sua ? docSo(sua[key]) || 0 : goc[key] || 0);
  const hienThi = (key) => (key in sua ? sua[key] : key in goc ? fmt(goc[key]) : "");
  const kDirty = Object.keys(sua).filter((key) => (sua[key] || "").trim() !== (key in goc ? fmt(goc[key]) : ""));
  const tongCot = (k) => ngays.reduce((s, n) => s + giaTri(kO(n, k)), 0);
  const tongNgay = (n) => cot.reduce((s, x) => s + giaTri(kO(n, x.k)), 0);
  const nC = HUONG_DB.map(([h, ten]) => ({ h, ten, n: cot.filter((x) => x.huong === h).length })).filter((x) => x.n);

  if (kq === undefined) return <div className="py-6 text-sm text-muted-foreground">Đang tải…</div>;
  if (kq === null) return <div className="rounded-md border border-warn/40 bg-warn/5 px-3 py-2 text-sm">Chưa có bảng đường bộ: quản trị cần chạy <b>sql/36_xuat_duong_bo.sql</b> rồi <b>sql/37_duong_bo_nhap_xuat.sql</b> trong Supabase, rồi tải lại trang.</div>;
  if (!kq.coHuong) return <div className="rounded-md border border-warn/40 bg-warn/5 px-3 py-2 text-sm">Đường bộ nhập / xuất cần chạy <b>sql/37_duong_bo_nhap_xuat.sql</b> trong Supabase, rồi tải lại trang.</div>;

  const luu = async () => {
    const ghi = [], xoa = [];
    for (const key of kDirty) {
      const ngay = key.slice(0, 10), col = cotCua.get(key.slice(11)), t = (sua[key] || "").trim(), v = t ? docSo(t) : null, luuTru = dongO[key] || [];
      if (t && !(v >= 0)) return toast(`Ngày ${ngay.slice(8)}/${ngay.slice(5, 7)} ${col.nhom}: "${t}" không phải số tấn`, "bad");
      if (!t) { for (const s of luuTru) xoa.push({ ngay, nhom_hang: s, huong: col.huong }); continue; }
      ghi.push({ ngay, nhom_hang: col.nhom, huong: col.huong, tan: v });
      for (const s of luuTru) if (s !== col.nhom) xoa.push({ ngay, nhom_hang: s, huong: col.huong }); // dòng cũ viết khác hoa thường / dấu: gộp về một dòng
    }
    if (!ghi.length && !xoa.length) { setSua({}); return; }
    if (await run(() => api.saveDuongBo({ ghi, xoa }), `Đã lưu sản lượng đường bộ (${kDirty.length} ô)`)) setSua({});
  };
  // Xóa nhanh: đánh dấu xóa nhiều ô (cả cột, cả ngày, hoặc mọi ô); chưa ghi, bấm Lưu số liệu mới xóa, Bỏ thay đổi để hoàn tác
  const xoaNhieu = (keys) => {
    const ds = keys.filter((k) => (k in goc) || ((sua[k] || "").trim() !== ""));
    if (!ds.length) return toast("Không có ô nào có số để xóa", "bad");
    setSua((o) => ({ ...o, ...Object.fromEntries(ds.map((k) => [k, ""])) }));
  };
  const xoaCot = (k) => xoaNhieu(ngays.map((n) => kO(n, k))), xoaNgayCua = (n) => xoaNhieu(cot.map((x) => kO(n, x.k))), xoaHet = () => xoaNhieu(ngays.flatMap((n) => cot.map((x) => kO(n, x.k))));
  // Dán nhanh: mỗi dòng "Ngày · Hướng · Nhóm hàng · Tấn" (dán từ Excel); các dòng cùng ô được cộng lại; nhóm chưa có cột thì thêm cột; đưa số vào bảng, bấm Lưu mới ghi
  const apDungDan = () => {
    const b = tachBang(danText).filter((r) => r.some((x) => x !== "" && x != null));
    if (!b.length) return toast("Chưa có dữ liệu để đọc", "warn");
    const thuTu = doanThuTuNgay(b.map((r) => r[0])), docNgay = (s) => { const t = docNgayGio(s, Date.now(), { thuTu }); return t ? ngayDia(new Date(t).getTime()) : null; };
    const { ok, loi } = docBangDuongBo(b, docNgay, (s) => (typeof s === "number" ? s : docSo(String(s))), thang);
    const moi = {}, them = [];
    for (const x of ok) {
      const ck = `${x.huong}|${khoaNhomDB(x.nhom)}`, key = kO(x.ngay, ck);
      if (!cotCua.has(ck) && !them.some((y) => `${y.huong}|${khoaNhomDB(y.nhom)}` === ck)) them.push({ huong: x.huong, nhom: x.nhom });
      moi[key] = (moi[key] || 0) + x.tan;
    }
    if (them.length) setExtra((o) => [...o, ...them]);
    if (ok.length) setSua((o) => ({ ...o, ...Object.fromEntries(Object.entries(moi).map(([k, v]) => [k, fmt(v) || "0"])) }));
    if (loi.length) toast(`${loi.length} dòng bỏ qua: ${loi.slice(0, 2).join("; ")}${loi.length > 2 ? "…" : ""}`, ok.length ? "warn" : "bad");
    if (ok.length) { toast(`Đã đưa ${ok.length} dòng vào bảng, bấm Lưu số liệu để ghi`); setDan(false); setDanText(""); }
  };
  const tenCot = (x) => `${x.huong === "nhap" ? "Nhập" : "Xuất"} đường bộ · ${x.nhom}`;
  const xuat = () => {
    const tongAll = cot.reduce((s, x) => s + tongCot(x.k), 0), mtAll = cot.reduce((s, x) => s + x.mt, 0);
    const hang = [["Ngày", ...cot.map((x) => (x.coKH ? tenCot(x) : `${tenCot(x)} (chưa có KH)`)), "Tổng ngày"]];
    for (const n of ngays) hang.push([ngayVN(n), ...cot.map((x) => giaTri(kO(n, x.k)) || ""), tongNgay(n) || ""]);
    hang.push(["Cộng tháng", ...cot.map((x) => tongCot(x.k)), tongAll], ["Kế hoạch tháng", ...cot.map((x) => x.mt || ""), mtAll || ""], ["Đạt (%)", ...cot.map((x) => (x.mt ? Math.round((tongCot(x.k) / x.mt) * 10000) / 100 : "")), mtAll ? Math.round((tongAll / mtAll) * 10000) / 100 : ""]);
    return xuatExcel(`Duong-bo-nhap-xuat-${thang}`, [{ ten: `Đường bộ ${thang.slice(5)}-${thang.slice(0, 4)}`, hang }], { toast, fail });
  };
  const stk = (left) => ({ position: "sticky", left, zIndex: 2 });
  const tongC = cot.reduce((s, x) => s + tongCot(x.k), 0), mtAll = cot.reduce((s, x) => s + x.mt, 0);

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-semibold">Sản lượng đường bộ nhập / xuất tháng {thang.slice(5)}/{thang.slice(0, 4)} theo ngày (tấn)</h2>
        <span className="text-xs text-muted-foreground">Mỗi ngày một dòng · không qua cảng, không cộng vào sản lượng qua cảng</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {kDirty.length > 0 && <Button size="sm" variant="outline" onClick={() => setSua({})}>Bỏ thay đổi</Button>}
          {nhap && cot.length > 0 && <Button size="sm" variant="outline" className="px-2 text-bad" onClick={() => { if (window.confirm("Đánh dấu xóa TẤT CẢ số đang hiện trong bảng? Chưa xóa thật, bấm Lưu số liệu mới xóa; Bỏ thay đổi để hoàn tác.")) xoaHet(); }} title="Xóa hết số đang hiện (chưa xóa thật cho tới khi bấm Lưu số liệu)"><Trash2 />Xóa hết</Button>}
          <Button size="sm" variant="outline" onClick={xuat} title="Xuất bảng ra file Excel"><Download />Xuất Excel</Button>
          {nhap && <Button size="sm" variant="outline" onClick={() => setDan((o) => !o)} title="Dán bảng từ Excel: Ngày, Hướng, Nhóm hàng, Tấn"><ClipboardPaste />Dán nhanh</Button>}
          {nhap && <Button size="sm" disabled={!kDirty.length} onClick={luu}><Save />Lưu số liệu{kDirty.length ? ` (${kDirty.length} ô)` : ""}</Button>}
        </div>
      </div>
      {dan && nhap && (
        <div className="grid gap-2 rounded-md border p-2">
          <div className="text-xs text-muted-foreground">Dán từ Excel: mỗi dòng 4 cột <b>Ngày · Hướng (Nhập / Xuất) · Nhóm hàng · Tấn</b> (dòng tiêu đề được bỏ qua). Chỉ nhận ngày trong tháng {thang.slice(5)}/{thang.slice(0, 4)}; nhóm hàng chưa có kế hoạch sẽ thêm cột "chưa có KH"; đưa số vào bảng, bấm Lưu số liệu mới ghi.</div>
          <Textarea rows={5} value={danText} onChange={(e) => setDanText(e.target.value)} placeholder={"Ngày\tHướng\tNhóm hàng\tTấn\n01/12/2026\tNhập\tThan\t1250\n02/12/2026\tXuất\tHRC\t980"} className="font-mono text-xs" />
          <div className="flex gap-2"><Button size="sm" disabled={!danText.trim()} onClick={apDungDan}>Đưa vào bảng</Button><Button size="sm" variant="outline" onClick={() => { setDan(false); setDanText(""); }}>Đóng</Button></div>
        </div>)}
      {cot.length ? (
        <div className="scroll-x tfoot-cd cao-bang rounded-md border">
          <table className="tbl text-xs" style={{ borderCollapse: "separate", borderSpacing: 0 }}>
            <thead>
              <tr style={{ position: "sticky", top: 0, zIndex: 4 }} className="bg-card">
                <th rowSpan={2} style={{ ...stk(0), minWidth: 84, zIndex: 5 }} className="bg-card">Ngày</th>
                {nC.map((g) => <th key={g.h} colSpan={g.n} className="border-l bg-muted/40 text-center">{g.ten} đường bộ</th>)}
                <th rowSpan={2} className="num border-l bg-card">Tổng ngày</th>
              </tr>
              <tr style={{ position: "sticky", top: 28, zIndex: 4 }} className="bg-card">
                {cot.map((x, i) => (
                  <th key={x.k} className={cn("num group min-w-[96px] bg-card", (i === 0 || cot[i - 1].huong !== x.huong) && "border-l")}>
                    {nhap && <button type="button" className="float-left -ml-0.5 rounded p-0.5 text-muted-foreground opacity-40 hover:bg-bad/10 hover:text-bad hover:opacity-100 group-hover:opacity-100" title="Xóa cả cột (chưa xóa thật cho tới khi bấm Lưu số liệu)" aria-label={`Xóa cả cột ${x.nhom}`} onClick={() => xoaCot(x.k)}><X className="h-3 w-3" /></button>}
                    {x.nhom}
                    {x.mt > 0 ? <div className="text-[0.6875rem] font-normal text-muted-foreground">KH {so(x.mt)}</div> : <div className="text-[0.6875rem] font-normal text-warn">chưa có KH</div>}
                  </th>))}
              </tr>
            </thead>
            <tbody>
              {ngays.map((n) => {
                const d = new Date(n + "T00:00:00"), cn0 = d.getDay() === 0, hn = n === homNay;
                const nen = hn ? "bg-primary/10" : cn0 ? "bg-muted/60" : "bg-card";
                return (
                  <tr key={n}>
                    <td style={stk(0)} className={cn("group whitespace-nowrap border-t font-semibold tabular-nums", nen)}>
                      {nhap && <button type="button" className="mr-1 inline-flex rounded p-0.5 align-middle text-muted-foreground opacity-40 hover:bg-bad/10 hover:text-bad hover:opacity-100 group-hover:opacity-100" title="Xóa cả ngày (chưa xóa thật cho tới khi bấm Lưu số liệu)" aria-label={`Xóa cả ngày ${n.slice(8)}`} onClick={() => xoaNgayCua(n)}><X className="h-3 w-3" /></button>}
                      {n.slice(8)}/{n.slice(5, 7)}<span className={cn("ml-1.5 text-[0.6875rem] font-normal", cn0 ? "text-bad" : "text-muted-foreground")}>{THU[d.getDay()]}{hn ? " · nay" : ""}</span></td>
                    {cot.map((x, j) => {
                      const key = kO(n, x.k), co = key in sua && sua[key].trim() !== (key in goc ? fmt(goc[key]) : "");
                      return (
                        <td key={x.k} className={cn("num border-t p-0.5", (j === 0 || cot[j - 1].huong !== x.huong) && "border-l", co && "bg-warn/10", hn && !co && "bg-primary/5")}>
                          {nhap
                            ? <input className="h-7 w-24 rounded border border-transparent bg-transparent px-1.5 text-right tabular-nums hover:border-input focus:border-ring focus:bg-background focus:outline-none" inputMode="decimal" value={hienThi(key)} onChange={(e) => setSua((o) => ({ ...o, [key]: e.target.value }))} aria-label={`Ngày ${n.slice(8)} ${tenHuongDB(x.huong)} đường bộ ${x.nhom}`} />
                            : <span className="px-1.5">{hienThi(key)}</span>}
                        </td>);
                    })}
                    <td className="num border-l border-t font-semibold tabular-nums">{tongNgay(n) ? so(tongNgay(n)) : ""}</td>
                  </tr>);
              })}
            </tbody>
            <tfoot style={{ position: "sticky", bottom: 0, zIndex: 4 }}>
              <tr className="bg-card font-semibold"><td style={{ ...stk(0), zIndex: 5 }} className="border-t bg-card">Cộng tháng</td>{cot.map((x) => <td key={x.k} className="num border-t bg-card tabular-nums">{so(tongCot(x.k))}</td>)}<td className="num border-l border-t bg-card tabular-nums">{so(tongC)}</td></tr>
              <tr className="bg-card"><td style={{ ...stk(0), zIndex: 5 }} className="bg-card">Kế hoạch tháng</td>{cot.map((x) => <td key={x.k} className="num bg-card tabular-nums">{x.mt ? so(x.mt) : "—"}</td>)}<td className="num border-l bg-card tabular-nums text-muted-foreground">{mtAll ? so(mtAll) : "—"}</td></tr>
              <tr className="bg-card font-semibold"><td style={{ ...stk(0), zIndex: 5 }} className="bg-card">Đạt</td>{cot.map((x) => { const t = tongCot(x.k); return <td key={x.k} className={cn("num bg-card tabular-nums", x.mt > 0 && t >= x.mt && "text-ok")}>{x.mt ? pct(t / x.mt) : ""}</td>; })}<td className="num border-l bg-card tabular-nums">{mtAll ? pct(tongC / mtAll) : ""}</td></tr>
            </tfoot>
          </table>
        </div>) : <Empty>Chưa có nhóm hàng nào có kế hoạch đường bộ trong tháng. Đặt cột <b>Đường bộ</b> ở Kế hoạch dài hạn › Kế hoạch nhập hàng / Kế hoạch xuất hàng{nhap ? ", hoặc dùng Dán nhanh để đưa số vào." : "."}</Empty>}
      <p className="text-[0.6875rem] text-muted-foreground">{nhap ? "Gõ số tấn của cả ngày vào ô (vd 1.250), bấm Lưu số liệu. Xóa số trong ô là xóa số của ngày đó; dấu × ở đầu cột / đầu dòng xóa cả cột / cả ngày. Cột là các nhóm hàng có kế hoạch đường bộ trong tháng." : "Bạn chỉ xem được; cần quyền Sản lượng thực tế để nhập."}</p>
    </div>
  );
}
