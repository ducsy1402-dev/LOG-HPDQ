import { useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { so, pct } from "@/lib/format";
import { chuanHoaTenBai } from "@/lib/phuongAnSucChua";
import { cn } from "@/lib/utils";
import { mucDay } from "./khoUi";

// Sơ đồ mặt bằng Cảng tổng hợp CTH (theo web CTH của đồng nghiệp, anh Sỹ chốt 16/12/2026): ảnh 2D, mỗi bãi / kho là một ghim ghi mã + % lấp đầy, chữ hàng đang chứa nằm trên từng khu.
//   • Mã bãi trên ảnh (C1, D2, F, G…) ↔ tên kho / bãi ở Danh mục (Bãi C1 CTH, Kho F…) qua `chuanHoaTenBai` (cùng quy tắc với Phương án sức chứa). A1, A2, H1–H4 web này chưa có: ghim xám, "chưa khai báo".
//   • Tồn, sức chứa, % lấp đầy lấy từ chính sổ kho (useKho), không có dữ liệu riêng. Bấm ghim / dòng bãi mở chi tiết bãi (như sơ đồ cây Overview). Màu: xanh < vàng < đỏ theo ngưỡng lấp đầy chung.
export const ANH_CTH = "/images/so-do-cth-2d.webp";
// Toạ độ ghim (%, theo ảnh) và vị trí chữ hàng (x, y, rộng; theo lưới 1920 × 1208 của ảnh gốc) lấy từ web CTH
const GHIM = {
  A1: [68.5, 28.0], A2: [69.8, 33.0], B: [69.8, 39.4],
  C1: [28.6, 44.8], D1: [28.6, 53.9], E1: [28.6, 63.0],
  C2: [69.7, 45.2], D2: [69.7, 54.3], E2: [69.7, 63.4],
  H1: [94.1, 39.7], H2: [94.1, 49.8], H3: [94.1, 57.3], H4: [94.1, 64.7],
  F: [69.6, 74.4], G: [25.5, 74.4],
};
const CHU_HANG = {
  A1: [416, 338, 335], A2: [387, 386, 266], B: [365, 463, 288],
  C1: [380, 539, 133], D1: [380, 649, 133], E1: [380, 759, 133],
  C2: [1045, 540, 244], D2: [1045, 650, 244], E2: [1045, 760, 244],
  H1: [1490, 471, 271], H2: [1490, 595, 271], H3: [1490, 685, 271], H4: [1490, 775, 271],
  G: [152, 898, 289], F: [822, 898, 449],
};
const MAU = { ok: "#098267", warn: "#d18b26", bad: "#c3343b", xam: "#465d75" };
const NHAN = { ok: "Bình thường", warn: "Gần đầy", bad: "Đầy / vượt", xam: "Chưa có sức chứa" };

export default function SoDoCTH({ kho, onMo }) {
  const ten = useMemo(() => (kho?.bai || []).map((b) => b.ten_bai), [kho]);
  const dong = useMemo(() => Object.keys(GHIM).map((id) => {
    const t = chuanHoaTenBai(id, ten), b = t.khop ? kho.bai.find((x) => x.ten_bai === t.ten) : null;
    const hang = b ? [...new Set(b.dong.flatMap((d) => (d.chua || []).filter((c) => +c.ton > 0).map((c) => c.hang)))] : [];
    return { id, b, muc: b ? mucDay(b.lapDay) : "xam", hang, tenBai: t.khop ? t.ten : null };
  }), [kho, ten]);
  const coBai = dong.filter((d) => d.b);

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_290px]">
      <Card className="overflow-hidden">
        <CardContent className="p-2">
          <div className="relative w-full overflow-hidden rounded-lg bg-[#a6cedf] leading-[0]" style={{ aspectRatio: "2048 / 1288" }}>
            <img src={ANH_CTH} alt="Sơ đồ 2D Cảng tổng hợp CTH" className="block h-full w-full select-none" draggable={false} loading="lazy" />
            {dong.map((d) => { const a = CHU_HANG[d.id]; if (!a || !d.b) return null; const text = d.hang.length ? d.hang.join(" · ") : "Chưa có tồn"; return (
              <span key={"c" + d.id} title={`${d.b.ten_bai} · ${text}`} className={cn("pointer-events-none absolute z-[5] truncate rounded px-1.5 py-[2px] text-[clamp(7px,0.78vw,12px)] font-semibold leading-tight", d.hang.length ? "bg-[#d9f3ea] text-[#065f46]" : "bg-white/80 text-slate-500")}
                style={{ left: `${a[0] / 19.2}%`, top: `${a[1] / 12.08}%`, width: `${a[2] / 19.2}%` }}>{text}</span>); })}
            {dong.map((d) => (
              <button key={d.id} type="button" disabled={!d.b} onClick={() => d.b && onMo?.(d.b.ten_bai)}
                title={d.b ? `${d.b.ten_bai}: tồn ${so(d.b.ton, 0)} t${d.b.lapDay != null ? ` · lấp đầy ${pct(d.b.lapDay)}` : ""}` : `${d.id}: chưa khai báo ở Danh mục › Khai báo & quy hoạch`}
                className={cn("absolute z-10 min-h-[20px] min-w-[34px] -translate-x-1/2 -translate-y-1/2 rounded-lg border-[1.5px] border-white px-1.5 py-[3px] text-center text-[clamp(8px,0.85vw,12px)] font-extrabold leading-tight text-white shadow-lg transition-transform", d.b ? "hover:z-20 hover:scale-110" : "cursor-default opacity-70")}
                style={{ left: `${GHIM[d.id][0]}%`, top: `${GHIM[d.id][1]}%`, background: MAU[d.muc] }}>
                {d.id}{d.b?.lapDay != null && <span className="block text-[0.85em] font-semibold opacity-90">{pct(d.b.lapDay)}</span>}
              </button>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-muted-foreground">
            {["ok", "warn", "bad", "xam"].map((k) => <span key={k} className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: MAU[k] }} />{NHAN[k]}</span>)}
          </div>
        </CardContent>
      </Card>

      <Card><CardContent className="pt-4">
        <div className="mb-2 text-sm font-semibold">Kho / bãi trên sơ đồ</div>
        <div className="max-h-[560px] space-y-1.5 overflow-auto">
          {dong.map((d) => (
            <button key={d.id} type="button" disabled={!d.b} onClick={() => d.b && onMo?.(d.b.ten_bai)} className={cn("flex w-full items-center gap-2 rounded-md border px-2.5 py-2 text-left text-xs", d.b ? "bg-card hover:bg-muted/60" : "cursor-default text-muted-foreground")}>
              <i className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: MAU[d.muc] }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{d.b ? d.b.ten_bai : d.id}</span>
                <span className="block truncate text-[0.6875rem] text-muted-foreground">{d.b ? `${so(d.b.ton, 0)} t${d.b.sucChua > 0 ? ` / ${so(d.b.sucChua, 0)} t` : ""}${d.hang.length ? " · " + d.hang.join(", ") : ""}` : "chưa khai báo ở Danh mục"}</span>
              </span>
              {d.b?.lapDay != null && <span className="shrink-0 tabular-nums">{pct(d.b.lapDay)}</span>}
            </button>
          ))}
        </div>
        {coBai.length < dong.length && <p className="mt-2 text-[0.6875rem] leading-snug text-muted-foreground">Ghim xám là kho / bãi chưa có trong Danh mục › Khai báo & quy hoạch (A1, A2, H1–H4…). Khai báo đúng tên thì ghim tự sáng lên.</p>}
      </CardContent></Card>
    </div>
  );
}
