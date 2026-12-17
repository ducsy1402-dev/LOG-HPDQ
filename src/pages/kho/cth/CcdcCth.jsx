import { useMemo, useState } from "react";
import { Check, Download, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { xuatExcel } from "@/lib/xuatExcel";
import { useApp } from "@/store";
import { Input, NativeSelect } from "@/components/ui/input";
import { ChonGo } from "@/components/ui/combobox";
import { Button } from "@/components/ui/button";
import { so, plain } from "@/lib/format";
import { docSo } from "@/lib/paste";
import { tenBaiCth, TEN_BAI_CTH } from "@/lib/cthKeHoach";
import { cn } from "@/lib/utils";
import cthSeed from "@/data/cthSeed.json";
import { useCth, ChuaSqlCth } from "./useCth";

// Tab CCDC của web CTH đồng nghiệp, thiết kế lại trong hộp "Điều hành kho bãi CTH" (anh Sỹ 17/12/2026). ĐỘC LẬP với Danh mục thiết bị / Thiết bị cơ giới của web chính:
// dữ liệu ở bảng riêng cth_ccdc (SQL 40), nạp sẵn từ file của họ. Hai danh mục: CCDC theo bãi (thiết bị, công năng, số lượng, khối lượng) và CCDC tổng hợp cấp Cảng (nhóm, mã, ĐVT, số lượng).

// Bảng sửa tại dòng (bút chì → ✓ lưu / ✗ hủy), thêm dòng ở hàng cuối. cot: [{ k, ten, so?, goiY?, hien? }]
function BangSua({ cot, rows, sua, onLuu, onXoa, moi, goiY = [], tenKhu }) {
  const [dang, setDang] = useState(null); // { id, ...draft }
  const [them, setThem] = useState(moi);
  const nho = (r, c) => (c.k === "khu" && tenKhu ? tenKhu(r.khu) : c.so ? (r[c.k] == null || r[c.k] === "" ? "—" : so(r[c.k], c.k === "kg" ? 0 : 0)) : r[c.k]);
  const o = (v, c, set, nhan) => (c.goiY
    ? <ChonGo className="min-w-[150px]" value={v[c.k] ?? ""} onChange={(x) => set({ ...v, [c.k]: x })} options={goiY} placeholder={c.ten} />
    : <Input className={cn("h-8", c.so ? "ml-auto w-24 text-right tabular-nums" : "min-w-[110px]")} inputMode={c.so ? "decimal" : undefined} value={v[c.k] ?? ""} onChange={(e) => set({ ...v, [c.k]: e.target.value })} aria-label={`${nhan} ${c.ten}`} />);
  const chuan = (v) => { const r = { ...v }; for (const c of cot) if (c.so) { const t = String(r[c.k] ?? "").trim(); r[c.k] = t === "" ? null : docSo(t); } else r[c.k] = String(r[c.k] ?? "").trim(); return r; };
  const luu = async (v, moiHang) => { const r = chuan(v); if (!r.ten || !r.khu) return; if (await onLuu(r)) { if (moiHang) setThem(moi); else setDang(null); } };
  return (
    <div className="scroll-x max-h-[55vh] rounded-md border">
      <table className="tbl text-xs">
        <thead><tr>{cot.map((c) => <th key={c.k} className={c.so ? "num" : ""}>{c.ten}</th>)}{sua && <th className="w-20" />}</tr></thead>
        <tbody>
          {rows.map((r) => (dang?.id === r.id
            ? <tr key={r.id} className="bg-warn/5">{cot.map((c) => <td key={c.k} className={c.so ? "num" : ""}>{o(dang, c, setDang, "Sửa")}</td>)}
              <td className="whitespace-nowrap"><button type="button" className="rounded p-1 text-primary" onClick={() => luu(dang, false)} title="Lưu" aria-label="Lưu dòng"><Check className="h-4 w-4" /></button>
                <button type="button" className="rounded p-1 text-muted-foreground hover:text-bad" onClick={() => setDang(null)} title="Hủy" aria-label="Hủy sửa"><X className="h-4 w-4" /></button></td></tr>
            : <tr key={r.id}>{cot.map((c) => <td key={c.k} className={cn(c.so ? "num tabular-nums" : "", c.k === "ten" && "font-medium")}>{nho(r, c)}</td>)}
              {sua && <td className="whitespace-nowrap"><button type="button" className="rounded p-1 text-muted-foreground hover:text-primary" onClick={() => setDang({ ...r })} title="Sửa dòng" aria-label={`Sửa ${r.ten}`}><Pencil className="h-4 w-4" /></button>
                <button type="button" className="rounded p-1 text-muted-foreground hover:text-bad" onClick={() => { if (confirm(`Xóa "${r.ten}"?`)) onXoa(r); }} title="Xóa dòng" aria-label={`Xóa ${r.ten}`}><Trash2 className="h-4 w-4" /></button></td>}</tr>))}
          {!rows.length && <tr><td colSpan={cot.length + 1} className="py-5 text-center text-muted-foreground">Chưa có dòng nào.</td></tr>}
          {sua && <tr className="bg-muted/30">{cot.map((c) => <td key={c.k} className={c.so ? "num" : ""}>{o(them, c, setThem, "Thêm")}</td>)}
            <td><Button size="sm" variant="outline" disabled={!String(them.ten || "").trim() || !String(them.khu || "").trim()} onClick={() => luu(them, true)} title="Nhập khu vực / nhóm và tên thiết bị"><Plus />Thêm</Button></td></tr>}
        </tbody>
      </table>
    </div>
  );
}

const COT_BAI = [{ k: "khu", ten: "Khu vực / bãi", goiY: true }, { k: "ten", ten: "Thiết bị / CCDC" }, { k: "cong_nang", ten: "Công năng" }, { k: "so_luong", ten: "Số lượng", so: true }, { k: "kg", ten: "Khối lượng (kg)", so: true }, { k: "ghi_chu", ten: "Ghi chú" }];
const COT_CANG = [{ k: "khu", ten: "Nhóm", goiY: true }, { k: "ten", ten: "Tên CCDC" }, { k: "ma", ten: "Mã" }, { k: "don_vi", ten: "ĐVT" }, { k: "so_luong", ten: "Số lượng", so: true }];

export default function CcdcCth() {
  const { d, luu, sua } = useCth();
  const { toast, fail } = useApp();
  const [khu, setKhu] = useState(""), [q, setQ] = useState(""), [nhomCang, setNhomCang] = useState("");
  const bai = useMemo(() => (d?.ccdc || []).filter((r) => r.nhom === "bai"), [d]);
  const cang = useMemo(() => (d?.ccdc || []).filter((r) => r.nhom === "cang"), [d]);
  const dsKhu = useMemo(() => [...new Set([...Object.keys(TEN_BAI_CTH), ...bai.map((r) => r.khu)])].filter((k) => bai.some((r) => r.khu === k)), [bai]);
  const dsNhom = useMemo(() => [...new Set(cang.map((r) => r.khu))], [cang]);
  if (d === null) return <ChuaSqlCth />;
  if (d === undefined) return <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><RefreshCw className="h-4 w-4 animate-spin" />Đang tải danh mục CCDC…</div>;
  const rowsBai = bai.filter((r) => (!khu || r.khu === khu) && (!q || plain([r.ten, r.cong_nang, r.ghi_chu, tenBaiCth(r.khu)].join(" ")).includes(plain(q))));
  const rowsCang = cang.filter((r) => (!nhomCang || r.khu === nhomCang) && (!q || plain([r.ten, r.ma, r.khu].join(" ")).includes(plain(q))));
  const sl = (rs) => rs.reduce((s, r) => s + (+r.so_luong || 0), 0);
  // Lưu một dòng (thêm hoặc sửa); nhóm bãi / cảng cố định theo bảng
  const luuDong = (nhom) => (r) => luu("cth_ccdc", { ghi: [{ ...r, nhom, ...(r.id == null ? { thu_tu: Math.max(0, ...(d.ccdc || []).map((x) => x.thu_tu || 0)) + 1, nguon: "Nhập tay" } : {}) }] }, "Đã lưu CCDC");
  const xoaDong = (r) => luu("cth_ccdc", { xoa: [r.id] }, "Đã xóa");
  const napLai = async () => {
    if (!confirm("Nạp lại toàn bộ danh mục CCDC theo dữ liệu mẫu của web CTH? Các dòng anh đã thêm / sửa sẽ mất.")) return;
    await luu("cth_ccdc", { thay: true, ghi: cthSeed.ccdc }, "Đã nạp lại danh mục CCDC");
  };
  const xuat = () => xuatExcel("CCDC-CTH", [
    { ten: "CCDC theo bãi", hang: [["Khu vực / bãi", "Thiết bị / CCDC", "Công năng", "Số lượng", "Khối lượng (kg)", "Ghi chú", "Nguồn"], ...bai.map((r) => [tenBaiCth(r.khu), r.ten, r.cong_nang, r.so_luong ?? "", r.kg ?? "", r.ghi_chu, r.nguon])] },
    { ten: "CCDC cấp Cảng", hang: [["Nhóm", "Tên CCDC", "Mã", "ĐVT", "Số lượng"], ...cang.map((r) => [r.khu, r.ten, r.ma, r.don_vi, r.so_luong ?? ""])] },
  ], { toast, fail });
  return (
    <div className="mt-3 grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <NativeSelect className="h-7 w-44 text-xs" value={khu} onChange={(e) => setKhu(e.target.value)} placeholder="Tất cả vị trí" options={dsKhu.map((k) => [k, tenBaiCth(k)])} aria-label="Lọc theo bãi" />
        <Input className="h-7 w-56 text-xs" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm thiết bị, công năng, mã…" aria-label="Tìm CCDC" />
        <span className="text-xs text-muted-foreground">{rowsBai.length} dòng theo bãi · {so(sl(rowsBai), 0)} thiết bị theo hồ sơ</span>
        <div className="ml-auto flex gap-2">
          <Button size="sm" variant="outline" onClick={xuat}><Download />Xuất Excel</Button>
          {sua && <Button size="sm" variant="outline" onClick={napLai} title="Nạp lại danh mục theo dữ liệu mẫu của web CTH"><RefreshCw />Nạp lại dữ liệu mẫu</Button>}
        </div>
      </div>
      <h3 className="text-sm font-semibold">CCDC theo bãi</h3>
      <BangSua cot={COT_BAI} rows={rowsBai} sua={sua} onLuu={luuDong("bai")} onXoa={xoaDong} moi={{ khu: khu || "", ten: "", cong_nang: "", so_luong: "", kg: "", ghi_chu: "" }} goiY={Object.keys(TEN_BAI_CTH)} tenKhu={tenBaiCth} />
      <details className="rounded-md border" open>
        <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">Tra cứu CCDC tổng hợp cấp Cảng tổng hợp ({cang.length} dòng)</summary>
        <div className="grid gap-2 border-t p-2">
          <div className="flex flex-wrap items-center gap-2">
            <NativeSelect className="h-7 w-48 text-xs" value={nhomCang} onChange={(e) => setNhomCang(e.target.value)} placeholder="Tất cả nhóm" options={dsNhom} aria-label="Lọc theo nhóm CCDC" />
            <span className="text-xs text-muted-foreground">Nguồn: PORT_CCDC_BANG_DOI_CHIEU_DU_LIEU.xlsx · cột CTH. Bảng này chưa phân bổ đến từng bãi.</span>
          </div>
          <BangSua cot={COT_CANG} rows={rowsCang} sua={sua} onLuu={luuDong("cang")} onXoa={xoaDong} moi={{ khu: nhomCang || "", ten: "", ma: "", don_vi: "", so_luong: "" }} goiY={dsNhom} />
        </div>
      </details>
      <p className="text-[0.6875rem] text-muted-foreground">Danh mục CCDC của CTH lưu ở bảng riêng (SQL 40), độc lập với Danh mục thiết bị và Thiết bị cơ giới của web. Bấm bút chì để sửa tại dòng; dòng cuối để thêm mới.</p>
    </div>
  );
}
