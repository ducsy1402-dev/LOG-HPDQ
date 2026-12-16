import { useMemo } from "react";
import { useApp } from "@/store";
import { Card, CardContent } from "@/components/ui/card";
import { trangThai, TRANG_THAI } from "@/lib/linetime";
import { ngayGio, so } from "@/lib/format";
import { tenBen } from "@/lib/tenBen";
import { cn } from "@/lib/utils";

// Sơ đồ cảng (theo web CTH / HRC của đồng nghiệp, anh Sỹ chốt 16/12/2026): ảnh TỔNG ĐỒ THÔNG TIN CẦU BẾN của Cảng chuyên dụng, mỗi tàu đang ở bến là một ghim đặt đúng bến.
//   • Tàu đang ở bến = đã cập (có ATB hoặc theo giờ dự kiến), chưa rời, không hủy: trạng thái "Đã cập, chờ làm hàng", "Đang làm hàng", "Xong hàng" (`trangThai` ở lib/linetime.js).
//   • Mã bến của web (TL, B01…B11) ↔ ghim trên ảnh (toạ độ % theo ảnh 1536×1024, lấy theo web HRC: 1A, 1…11). Bến ghép / bến phụ: ghim ở bến chính.
//   • Số liệu lấy từ chuyến tàu của Linetime, không có dữ liệu riêng: bấm ghim / dòng tàu mở phiếu chuyến.
export const ANH_CAU_BEN = "/images/so-do-cau-ben-chuyen-dung.webp";
const GHIM = { TL: [10, 79], B01: [21, 79], B02: [32, 79], B03: [34, 55], B04: [68, 55], B05: [34, 36], B06: [68, 36], B07: [62, 81], B08: [77, 81], B09: [90, 81], B10: [34, 16], B11: [68, 16] };
const THU_TU_BEN = ["TL", "B01", "B02", "B03", "B04", "B05", "B06", "B07", "B08", "B09", "B10", "B11"];
const O_BEN = new Set(["cap_ben", "lam_hang", "xong_hang"]);
const CHO = new Set(["du_kien", "cho_neo"]);
const hang = (v) => v.ten_hang || v.loai_hang || "";

export default function SoDoCang({ voyages }) {
  const { D, setVoyageMo } = useApp();
  const ds = useMemo(() => {
    const o = [], cho = [], thieuBen = [];
    for (const v of voyages || []) {
      const st = trangThai(v, D.now);
      const b = tenBen(v.ben_ma);
      if (O_BEN.has(st)) { if (b && GHIM[b]) o.push({ v, st, b }); else thieuBen.push({ v, st, b }); }
      else if (CHO.has(st)) cho.push({ v, st, b });
    }
    cho.sort((a, c) => (a.v.eta || "9999").localeCompare(c.v.eta || "9999"));
    return { o, cho, thieuBen };
  }, [voyages, D.now]);
  const theoBen = useMemo(() => { const m = new Map(); for (const x of ds.o) (m.get(x.b) || m.set(x.b, []).get(x.b)).push(x); return m; }, [ds.o]);

  const Dong = ({ x, ghiChu }) => (
    <button type="button" onClick={() => setVoyageMo(x.v.id)} className="flex w-full items-center gap-2 rounded-md border bg-card px-2.5 py-2 text-left text-xs transition-colors hover:bg-muted/60" title="Mở phiếu chuyến">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: TRANG_THAI[x.st]?.mau }} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{x.v.ten_tau}</span>
        <span className="block truncate text-[0.6875rem] text-muted-foreground">{[x.b, x.v.huong === "xuat" ? "Xuất" : "Nhập", hang(x.v), x.v.khoi_luong ? `${so(x.v.khoi_luong, 0)} t` : ""].filter(Boolean).join(" · ")}</span>
      </span>
      <span className="shrink-0 text-right text-[0.6875rem] text-muted-foreground">{ghiChu}</span>
    </button>
  );

  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_300px]">
      <Card className="overflow-hidden">
        <CardContent className="p-2">
          <div className="relative w-full overflow-hidden rounded-lg bg-[#9fd3e6] leading-[0]" style={{ aspectRatio: "1536 / 1024" }}>
            <img src={ANH_CAU_BEN} alt="Tổng đồ thông tin cầu bến Cảng chuyên dụng" className="block h-full w-full select-none" draggable={false} loading="lazy" />
            {[...theoBen.entries()].map(([b, xs]) => xs.map((x, i) => (
              <button key={x.v.id} type="button" onClick={() => setVoyageMo(x.v.id)} title={`${x.v.ten_tau} · ${x.b} · ${TRANG_THAI[x.st]?.ten}${hang(x.v) ? " · " + hang(x.v) : ""}`}
                className="absolute z-10 flex max-w-[34%] -translate-x-1/2 -translate-y-1/2 items-center gap-1 rounded-md border-2 border-white px-1.5 py-[3px] text-[clamp(8px,0.85vw,12px)] font-bold leading-tight text-white shadow-lg transition-transform hover:z-20 hover:scale-110"
                style={{ left: `${GHIM[b][0]}%`, top: `${GHIM[b][1] + i * 5}%`, background: TRANG_THAI.lam_hang.mau, color: "#3b2a00" }}>
                <span className="truncate">{x.v.ten_tau}</span>
              </button>
            )))}
            <span className="pointer-events-none absolute bottom-1.5 right-2 rounded bg-black/45 px-1.5 py-0.5 text-[10px] leading-none text-white">Ảnh tổng đồ cầu bến · ghim = tàu đang ở bến</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: TRANG_THAI.lam_hang.mau }} />Tàu đang ở bến (từ lúc cập tới khi rời)</span>
            <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: TRANG_THAI.cho_neo.mau }} />Tàu chờ cập (danh sách bên phải)</span>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-3">
        <Card><CardContent className="space-y-2 pt-4">
          <div className="text-sm font-semibold">Tàu đang ở bến <span className="font-normal text-muted-foreground">({ds.o.length + ds.thieuBen.length})</span></div>
          {ds.o.length || ds.thieuBen.length
            ? <>{ds.o.map((x) => <Dong key={x.v.id} x={x} ghiChu={x.v.etd || x.v.atd ? `rời ${ngayGio(x.v.atd || x.v.etd).slice(0, 11)}` : ""} />)}
                {ds.thieuBen.map((x) => <Dong key={x.v.id} x={x} ghiChu="chưa rõ bến" />)}</>
            : <div className="text-xs text-muted-foreground">Chưa có tàu nào đang ở bến.</div>}
        </CardContent></Card>
        <Card><CardContent className="space-y-2 pt-4">
          <div className="text-sm font-semibold">Tàu chờ cập <span className="font-normal text-muted-foreground">({ds.cho.length})</span></div>
          {ds.cho.length ? ds.cho.slice(0, 8).map((x) => <Dong key={x.v.id} x={x} ghiChu={x.v.eta ? `ETA ${ngayGio(x.v.eta).slice(0, 11)}` : ""} />) : <div className="text-xs text-muted-foreground">Không có tàu chờ.</div>}
          {ds.cho.length > 8 && <div className="text-xs text-muted-foreground">… và {ds.cho.length - 8} tàu nữa (xem ở Lịch cầu bến).</div>}
        </CardContent></Card>
        <Card><CardContent className="pt-4">
          <div className="mb-2 text-sm font-semibold">Các bến theo dõi</div>
          <div className="flex flex-wrap gap-1.5">
            {THU_TU_BEN.map((b) => { const n = theoBen.get(b)?.length || 0; return (
              <span key={b} className={cn("rounded-md border px-2 py-1 text-xs", n ? "border-warn/50 bg-warn/10 font-medium" : "text-muted-foreground")}>{b} <b>{n ? `${n} tàu` : "trống"}</b></span>); })}
          </div>
          {[...theoBen.values()].some((x) => x.length > 1) && <div className="mt-2 text-xs text-warn">Có bến đang có nhiều tàu cùng lúc: kiểm tra lại giờ cập / rời.</div>}
        </CardContent></Card>
      </div>
    </div>
  );
}
