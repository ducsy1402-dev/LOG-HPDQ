import { useEffect, useMemo, useState } from "react";
import { Pencil, Check, X, Plus, Trash2 } from "lucide-react";
import { useApp } from "@/store";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ChonGo } from "@/components/ui/combobox";
import { useThietBi } from "@/thietbi/Host";
import { so, soGon, pct } from "@/lib/format";
import { docSo } from "@/lib/paste";
import { khoangKy, thangTrongKy } from "@/lib/ky";
import { bangDuongBo, tenHuongDB } from "@/lib/xuatDuongBo";
import { cn } from "@/lib/utils";
import { useDuongBo } from "./useDuongBo";

// Kế hoạch ĐƯỜNG BỘ nằm trong hai mục "Kế hoạch nhập hàng" / "Kế hoạch xuất hàng" của hộp Kế hoạch dài hạn (anh Sỹ 17/12/2026, SQL 37): nhập / xuất bằng xe, không qua cảng.
//   • Kỳ Tháng: kế hoạch từng nhóm hàng của tháng, sửa tại dòng (bút chì → ✓ / ✗), thêm nhóm hàng, xóa; cột Thực hiện = cộng sản lượng đường bộ đã nhập theo ngày (Sản lượng thực tế › Đường bộ nhập/xuất).
//   • Kỳ Quý / Năm: cộng kế hoạch và thực hiện các tháng trong kỳ, chỉ xem (nhập kế hoạch ở kỳ Tháng).
// Số này KHÔNG cộng vào sản lượng qua cảng và không đổi biểu đồ nào có sẵn. Quyền sửa = Kế hoạch dài hạn (quyen.sl("cang").datMucTieu).
export default function KeHoachDuongBo({ huong, kyLoai, ky }) {
  const { api, run, toast, quyen } = useApp();
  const hanghoa = useThietBi()?.D?.hanghoa;
  const thangs = useMemo(() => { if (kyLoai === "thang") return [ky]; const { tu, den } = khoangKy(kyLoai, ky); return thangTrongKy(tu, den).map((x) => x.thang); }, [kyLoai, ky]);
  const kq = useDuongBo(thangs);
  const sua = quyen.sl("cang").datMucTieu && kyLoai === "thang";
  const [dong, setDong] = useState(null); // dòng đang sửa: { khoa, nhom, text }; dòng mới: khoa = null
  useEffect(() => { setDong(null); }, [huong, kyLoai, ky]);
  const ds = useMemo(() => (kq ? bangDuongBo(kq, huong) : []), [kq, huong]);
  const dsNhom = useMemo(() => [...new Set(["HRC", ...ds.map((r) => r.nhom), ...(hanghoa || []).map((h) => h.nhom)].filter(Boolean))], [ds, hanghoa]);
  const nhan = tenHuongDB(huong), tongKH = ds.reduce((s, r) => s + (r.kh || 0), 0), tongTT = ds.reduce((s, r) => s + r.tt, 0);

  const khung = (nd) => (
    <section className="mt-4 rounded-md border">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b bg-muted/30 px-3 py-2">
        <h3 className="text-sm font-semibold">Đường bộ · {nhan} bằng xe</h3>
        <span className="text-xs text-muted-foreground">không qua cảng, không cộng vào sản lượng qua cảng{kyLoai !== "thang" ? " · cộng các tháng của kỳ, nhập kế hoạch ở kỳ Tháng" : ""}</span>
      </div>
      <div className="p-3">{nd}</div>
    </section>);
  if (kq === undefined) return khung(<div className="text-sm text-muted-foreground">Đang tải…</div>);
  if (kq === null) return khung(<div className="rounded-md border border-warn/40 bg-warn/5 px-3 py-2 text-sm">Chưa có bảng đường bộ: quản trị cần chạy <b>sql/36_xuat_duong_bo.sql</b> rồi <b>sql/37_duong_bo_nhap_xuat.sql</b> trong Supabase, rồi tải lại trang.</div>);
  if (!kq.coHuong) return khung(<div className="rounded-md border border-warn/40 bg-warn/5 px-3 py-2 text-sm">Đường bộ nhập / xuất cần chạy <b>sql/37_duong_bo_nhap_xuat.sql</b> trong Supabase, rồi tải lại trang.</div>);

  const luu = async () => {
    const nhom = String(dong.nhom || "").trim(), t = dong.text.trim();
    if (!nhom) return toast("Chọn hoặc gõ nhóm hàng", "bad");
    const v = docSo(t); if (!t || !(v >= 0)) return toast(`"${t}" không phải số tấn`, "bad");
    if (!dong.khoa && ds.some((r) => r.nhom.toLowerCase() === nhom.toLowerCase() && r.kh != null)) return toast(`Nhóm "${nhom}" đã có kế hoạch, bấm bút chì ở dòng đó để sửa`, "bad");
    const nhomLuu = ds.find((r) => r.khoa === dong.khoa)?.nhom || ds.find((r) => r.nhom.toLowerCase() === nhom.toLowerCase())?.nhom || nhom;
    if (await run(() => api.saveDuongBo({ kh: [{ thang: ky, nhom_hang: nhomLuu, huong, tan: v }] }), `Đã lưu kế hoạch đường bộ ${nhan} · ${nhomLuu}`)) setDong(null);
  };
  const xoa = async (r) => {
    if (!window.confirm(`Xóa kế hoạch đường bộ ${nhan} của nhóm "${r.nhom}" (${so(r.kh, 0)} t)? Số thực hiện đã nhập theo ngày không mất.`)) return;
    await run(() => api.saveDuongBo({ kh: [{ thang: ky, nhom_hang: r.nhom, huong, tan: null }] }), "Đã xóa kế hoạch đường bộ");
  };
  const enter = (e) => { if (e.key === "Enter") luu(); if (e.key === "Escape") setDong(null); };

  return khung(
    <div className="grid gap-2">
      <div className="scroll-x max-w-[720px] overflow-auto rounded-md border">
        <table className="tbl text-xs">
          <thead><tr><th>Nhóm hàng</th><th className="num">Kế hoạch (t)</th><th className="num">Thực hiện (t)</th><th className="num">Đạt</th>{sua && <th className="w-20" />}</tr></thead>
          <tbody>
            {ds.map((r) => {
              const dangSua = dong && dong.khoa === r.khoa;
              return (
                <tr key={r.khoa}>
                  <td className="font-medium">{r.nhom}</td>
                  <td className="num tabular-nums">{dangSua ? <Input autoFocus className="ml-auto h-7 w-32 text-right tabular-nums" inputMode="decimal" value={dong.text} onChange={(e) => setDong({ ...dong, text: e.target.value })} onKeyDown={enter} aria-label={`Kế hoạch ${r.nhom}`} /> : r.kh != null ? so(r.kh, 0) : <span className="text-muted-foreground">chưa lập</span>}</td>
                  <td className="num tabular-nums">{so(r.tt, 0)}</td>
                  <td className={cn("num tabular-nums", r.dat != null && r.dat >= 1 && "text-ok")}>{r.dat != null ? pct(r.dat, 1) : ""}</td>
                  {sua && <td className="whitespace-nowrap text-right">{dangSua
                    ? <><Button size="icon" variant="ghost" className="h-7 w-7 text-ok" onClick={luu} aria-label="Lưu"><Check /></Button><Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setDong(null)} aria-label="Hủy"><X /></Button></>
                    : <><Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setDong({ khoa: r.khoa, nhom: r.nhom, text: r.kh != null ? soGon(r.kh) : "" })} aria-label={`Sửa ${r.nhom}`} title="Sửa kế hoạch"><Pencil /></Button>
                      {r.kh != null && <Button size="icon" variant="ghost" className="h-7 w-7 text-bad" onClick={() => xoa(r)} aria-label={`Xóa ${r.nhom}`} title="Xóa kế hoạch"><Trash2 /></Button>}</>}</td>}
                </tr>);
            })}
            {dong && !dong.khoa && (
              <tr className="bg-primary/5">
                <td><ChonGo className="w-44" value={dong.nhom} onChange={(v) => setDong({ ...dong, nhom: String(v || "") })} options={dsNhom} placeholder="Nhóm hàng" /></td>
                <td className="num"><Input autoFocus className="ml-auto h-7 w-32 text-right tabular-nums" inputMode="decimal" placeholder="Tấn" value={dong.text} onChange={(e) => setDong({ ...dong, text: e.target.value })} onKeyDown={enter} aria-label="Kế hoạch" /></td>
                <td /><td />
                <td className="whitespace-nowrap text-right"><Button size="icon" variant="ghost" className="h-7 w-7 text-ok" onClick={luu} aria-label="Lưu"><Check /></Button><Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setDong(null)} aria-label="Hủy"><X /></Button></td>
              </tr>)}
            {!ds.length && !dong && <tr><td colSpan={sua ? 5 : 4} className="py-3 text-center text-muted-foreground">Chưa có kế hoạch hoặc sản lượng đường bộ {nhan} {kyLoai === "thang" ? "của tháng này" : "trong kỳ"}.</td></tr>}
          </tbody>
          {ds.length > 0 && <tfoot><tr className="font-semibold"><td>Cộng</td><td className="num tabular-nums">{so(tongKH, 0)}</td><td className="num tabular-nums">{so(tongTT, 0)}</td><td className="num tabular-nums">{tongKH > 0 ? pct(tongTT / tongKH, 1) : ""}</td>{sua && <td />}</tr></tfoot>}
        </table>
      </div>
      {sua && !dong && <div><Button size="sm" variant="outline" onClick={() => setDong({ khoa: null, nhom: "HRC", text: "" })}><Plus />Thêm nhóm hàng</Button></div>}
    </div>);
}
