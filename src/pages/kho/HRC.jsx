import { useEffect, useMemo, useState } from "react";
import { LayoutDashboard, Ship, History, Truck, ChevronLeft, ChevronRight } from "lucide-react";
import { useApp } from "@/store";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import EChart from "@/components/EChart";
import ThanhTab from "@/khung/ThanhTab";
import { useThietBi } from "@/thietbi/Host";
import { trangThai, TRANG_THAI } from "@/lib/linetime";
import { laHRC } from "@/lib/kho";
import { loaiThe, khoangLamHang, ngayDia } from "@/lib/keHoachNgay";
import { tonTheoNgayKho } from "@/lib/tonDau";
import { cangCuaChuyen, gomTheoCang } from "@/lib/cangTrucThuoc";
import { ngayCuaThang } from "@/lib/sanLuongTT";
import { so, pct, r2, ngayGio, tenThang, congThang, thangCua } from "@/lib/format";
import { cn } from "@/lib/utils";
import SoDoCang from "../cang/SoDoCang";
import XuatDuongBo from "../cang/XuatDuongBo";
import { mucDay } from "./khoUi";

// Tab HRC của Khai thác kho bãi (anh Sỹ 16/12/2026): dựng lại web HRC của đồng nghiệp bằng React, sắp xếp như họ nhưng số liệu lấy từ chính web này, không nhập trùng, không đăng nhập thêm:
//   Tổng quan (xuất bán hàng ngày, tồn HRC, cảng & tàu, lấp đầy kho / bãi) · Cảng & tàu (sơ đồ cầu bến, tiến độ tàu đang làm, tàu chờ) · Lịch sử tàu đã chốt · Xuất đường bộ.
//   • Tàu HRC = chuyến XUẤT có hàng chính thuộc nhóm HRC (`loaiThe` = "hrc", cùng thẻ tàu ở Kế hoạch tổng hợp). • Xuất tàu = Sản lượng thực tế cảng (hướng xuất, nhóm HRC); xuất đường bộ = bảng Xuất đường bộ (SQL 36).
//   • Tồn HRC = tồn các gian / lô theo sổ kho, hàng thuộc nhóm HRC (một bộ máy tồn duy nhất: lib/tonDau.js).
const TABS = [["tong-quan", "Tổng quan", LayoutDashboard], ["cang-tau", "Cảng & tàu", Ship], ["lich-su", "Lịch sử tàu đã chốt", History], ["duong-bo", "Xuất đường bộ", Truck]];
const MAU = { tau: "#38bdf8", bo: "#f59e0b", ton: "#6366f1", kh: "#a855f7" };
const O_BEN = new Set(["cap_ben", "lam_hang", "xong_hang"]);
const docLS = (k, md) => { try { return localStorage.getItem(k) ?? md; } catch { return md; } };
const ghiLS = (k, v) => { try { localStorage.setItem(k, v); } catch { /* bỏ qua */ } };

function useTau(hangHoa) {
  const { D } = useApp();
  return useMemo(() => {
    const hrc = (D.voyages || []).filter((v) => !v.huy && loaiThe(v, hangHoa || []) === "hrc");
    const cang = cangCuaChuyen(D.dmCot, D.berths) || (() => "(chưa khai báo)");
    const lam = [], cho = [], roi = [];
    for (const v of hrc) { const st = trangThai(v, D.now); if (O_BEN.has(st)) lam.push(v); else if (st === "da_roi") roi.push(v); else cho.push(v); }
    cho.sort((a, b) => String(a.etb || a.eta || "").localeCompare(String(b.etb || b.eta || "")));
    return { hrc, lam, cho, roi, cang };
  }, [D.voyages, D.now, D.dmCot, D.berths, hangHoa]);
}

// Số liệu của tháng: xuất tàu (sản lượng thực tế cảng), xuất đường bộ, kế hoạch; undefined = đang tải
function useXuatThang(thang, hangHoa) {
  const { api, D } = useApp();
  const [kq, setKq] = useState(undefined);
  useEffect(() => {
    let huy = false; setKq(undefined);
    Promise.all([api.docSanLuongThang("cang", thang).catch(() => null), (api.docXuatDuongBo?.(thang) ?? Promise.resolve(null)).catch(() => null)])
      .then(([sl, db]) => { if (!huy) setKq({ sl, db }); });
    return () => { huy = true; };
  }, [api, thang, D]);
  return useMemo(() => {
    if (!kq) return undefined;
    const ngays = ngayCuaThang(thang), tau = new Map(), bo = new Map();
    for (const r of kq.sl?.thucTe || []) if (r.huong === "xuat" && laHRC(r.loai_hang, hangHoa || [])) tau.set(String(r.ngay).slice(0, 10), (tau.get(String(r.ngay).slice(0, 10)) || 0) + (+r.tan || 0));
    for (const r of kq.db?.ngay || []) if (laHRC(r.nhom_hang, hangHoa || [])) bo.set(String(r.ngay).slice(0, 10), (bo.get(String(r.ngay).slice(0, 10)) || 0) + (+r.tan || 0));
    const khTau = (kq.sl?.mucTieu || []).filter((r) => r.huong === "xuat" && laHRC(r.loai_hang, hangHoa || [])).reduce((s, r) => s + (+r.tan || 0), 0);
    const khBo = (kq.db?.kh || []).filter((r) => laHRC(r.nhom_hang, hangHoa || [])).reduce((s, r) => s + (+r.tan || 0), 0);
    return { ngays, tau, bo, khTau, khBo, tongTau: [...tau.values()].reduce((a, b) => a + b, 0), tongBo: [...bo.values()].reduce((a, b) => a + b, 0), chuaSql36: kq.db == null };
  }, [kq, thang, hangHoa]);
}

const The = ({ ten, v, don, phu, tone }) => (
  <div className="rounded-xl border bg-card px-3.5 py-3">
    <div className="text-[0.6875rem] font-semibold uppercase tracking-wide text-muted-foreground">{ten}</div>
    <div className={cn("mt-1 text-2xl font-bold tabular-nums", tone === "bad" && "text-bad", tone === "ok" && "text-ok")}>{v}{don && <span className="ml-1 text-xs font-medium text-muted-foreground">{don}</span>}</div>
    {phu && <div className="mt-0.5 text-xs text-muted-foreground">{phu}</div>}
  </div>
);
const Panel = ({ ten, phu, phai, children, className }) => (
  <Card className={className}><CardContent className="pt-4">
    <div className="mb-2 flex items-start justify-between gap-2"><div className="min-w-0"><div className="truncate text-sm font-semibold">{ten}</div>{phu && <div className="truncate text-xs text-muted-foreground">{phu}</div>}</div>{phai}</div>
    {children}
  </CardContent></Card>
);

function TongQuan({ kho, thang, chuyenTab }) {
  const { D } = useApp();
  const hanghoa = useThietBi()?.D?.hanghoa;
  const x = useXuatThang(thang, hanghoa), t = useTau(hanghoa);
  const homNay = ngayDia(D.now);
  const lamHRC = (h) => laHRC(h, hanghoa || []);
  const tonNgay = useMemo(() => (kho && D.giaoDichAll && x ? tonTheoNgayKho(D.giaoDichAll, kho.gan, lamHRC, x.ngays, homNay) : null), [kho, D.giaoDichAll, x, homNay, hanghoa]); // eslint-disable-line react-hooks/exhaustive-deps
  const tonBai = useMemo(() => {
    const m = new Map();
    for (const d of kho?.dong || []) { const ton = (d.chua || []).filter((c) => lamHRC(c.hang)).reduce((s, c) => s + (+c.ton || 0), 0); if (ton > 0.5 || (d.hang && lamHRC(d.hang))) { const o = m.get(d.ten_bai) || { ten: d.ten_bai, ton: 0, sc: 0 }; o.ton += ton; o.sc += +d.sucChua > 0 ? d.sucChua : 0; m.set(d.ten_bai, o); } }
    return [...m.values()].map((o) => ({ ...o, p: o.sc > 0 ? o.ton / o.sc : null })).sort((a, b) => (b.p ?? -1) - (a.p ?? -1) || b.ton - a.ton);
  }, [kho, hanghoa]); // eslint-disable-line react-hooks/exhaustive-deps
  if (x === undefined) return <div className="py-8 text-center text-sm text-muted-foreground">Đang tải…</div>;

  const khTong = x.khTau + x.khBo, tong = x.tongTau + x.tongBo, tonHT = tonNgay?.nay ?? tonBai.reduce((s, o) => s + o.ton, 0);
  const nDay = x.ngays.length, kh1 = khTong > 0 ? khTong / nDay : null;
  const xuatNgay = {
    tooltip: { trigger: "axis" }, legend: { top: 0, data: ["Xuất tàu", "Xuất đường bộ", "Kế hoạch / ngày"] }, grid: { left: 48, right: 16, top: 34, bottom: 24 },
    xAxis: { type: "category", data: x.ngays.map((d) => d.slice(8)) }, yAxis: { type: "value" },
    series: [
      { name: "Xuất tàu", type: "bar", stack: "x", color: MAU.tau, data: x.ngays.map((d) => (x.tau.has(d) ? r2(x.tau.get(d)) : null)) },
      { name: "Xuất đường bộ", type: "bar", stack: "x", color: MAU.bo, data: x.ngays.map((d) => (x.bo.has(d) ? r2(x.bo.get(d)) : null)) },
      ...(kh1 ? [{ name: "Kế hoạch / ngày", type: "line", color: MAU.kh, symbol: "none", lineStyle: { type: "dashed", width: 2 }, data: x.ngays.map(() => r2(kh1)) }] : []),
    ],
  };
  const tonOpt = {
    tooltip: { trigger: "axis" }, grid: { left: 52, right: 16, top: 16, bottom: 24 }, xAxis: { type: "category", data: x.ngays.map((d) => d.slice(8)) }, yAxis: { type: "value" },
    series: [{ name: "Tồn HRC cuối ngày", type: "bar", color: MAU.ton, data: x.ngays.map((d) => (d > homNay ? null : tonNgay?.m.get(d) ?? null)) }],
  };
  const theoCang = gomTheoCang(t.hrc.filter((v) => trangThai(v, D.now) !== "da_roi"), t.cang);
  const lapDay = { tooltip: { formatter: (p) => `${p.name}: ${so(p.value, 0)}%` }, grid: { left: 110, right: 40, top: 8, bottom: 8 }, xAxis: { type: "value", max: (v) => Math.max(100, Math.ceil(v.max / 10) * 10), axisLabel: { formatter: "{value}%" } }, yAxis: { type: "category", inverse: true, data: tonBai.slice(0, 8).map((o) => o.ten), axisLabel: { width: 100, overflow: "truncate" } },
    series: [{ type: "bar", barMaxWidth: 16, label: { show: true, position: "right", formatter: (p) => `${so(p.value, 0)}%` }, data: tonBai.slice(0, 8).map((o) => ({ value: o.p != null ? Math.round(o.p * 100) : 0, itemStyle: { color: ({ ok: "#22c55e", warn: "#f59e0b", bad: "#f43f5e", xam: "#64748b" })[mucDay(o.p)] } })) }] };

  return (
    <div className="space-y-3">
      <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(170px,1fr))]">
        <The ten="Tồn HRC hiện tại" v={so(tonHT, 0)} don="t" phu={tonBai.length ? `${tonBai.length} kho / bãi` : "chưa có tồn"} />
        <The ten="Xuất tàu trong tháng" v={so(x.tongTau, 0)} don="t" phu={x.khTau ? `KH ${so(x.khTau, 0)} t · ${pct(x.tongTau / x.khTau)}` : "chưa có kế hoạch"} />
        <The ten="Xuất đường bộ trong tháng" v={x.chuaSql36 ? "—" : so(x.tongBo, 0)} don={x.chuaSql36 ? "" : "t"} phu={x.chuaSql36 ? "cần chạy SQL 36" : x.khBo ? `KH ${so(x.khBo, 0)} t · ${pct(x.tongBo / x.khBo)}` : "chưa có kế hoạch"} />
        <The ten="Tổng xuất bán" v={so(tong, 0)} don="t" phu={khTong ? `KH ${so(khTong, 0)} t · ${pct(tong / khTong)}` : "chưa có kế hoạch"} tone={khTong && tong >= khTong ? "ok" : undefined} />
        <The ten="Tàu HRC đang làm" v={t.lam.length} phu={t.lam.slice(0, 2).map((v) => v.ten_tau).join(", ") || "chưa có tàu"} />
        <The ten="Tàu HRC đang chờ" v={t.cho.length} phu={t.cho[0] ? `kế tiếp: ${t.cho[0].ten_tau}` : "không có tàu chờ"} />
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel ten="Xuất bán hàng ngày" phu={`${tenThang(thang)} · tấn · xuất tàu + xuất đường bộ`}><EChart height={280} option={xuatNgay} /></Panel>
        <Panel ten="Diễn biến tồn kho HRC trong tháng" phu={`Tồn cuối ngày · ${tenThang(thang)}`}>{tonNgay ? <EChart height={280} option={tonOpt} /> : <div className="py-10 text-center text-sm text-muted-foreground">Chưa có sổ kho.</div>}</Panel>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel ten="Cảng & tàu" phu={`Tàu HRC hiện tại: ${t.lam.length} đang làm, ${t.cho.length} đang chờ`} phai={<Button size="xs" variant="ghost" className="text-primary" onClick={() => chuyenTab("cang-tau")}>Xem tất cả cảng ↗</Button>}>
          {theoCang.length ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {theoCang.map(([ten, ds]) => { const lam = ds.filter((v) => O_BEN.has(trangThai(v, D.now))), cho = ds.length - lam.length; return (
                <button key={ten} type="button" onClick={() => chuyenTab("cang-tau")} className="rounded-lg border bg-card p-3 text-left transition-colors hover:bg-muted/60">
                  <div className="flex items-center gap-2 text-sm font-semibold"><Ship className="h-4 w-4 text-primary" />{ten}</div>
                  <div className="mt-1 flex gap-3 text-xs"><span><b className="text-base">{lam.length}</b> đang làm</span><span><b className="text-base">{cho}</b> đang chờ</span></div>
                  <div className="mt-1 truncate text-[0.6875rem] text-muted-foreground">{lam.length ? "Tàu: " + lam.slice(0, 2).map((v) => v.ten_tau).join(", ") : "Chưa có tàu đang làm"}</div>
                </button>); })}
            </div>
          ) : <div className="py-8 text-center text-sm text-muted-foreground">Chưa có tàu HRC đang làm hoặc đang chờ.</div>}
        </Panel>
        <Panel ten="Biểu đồ lấp đầy kho / bãi HRC" phu="Tồn HRC so với sức chứa khả dụng đã khai báo">
          {tonBai.length ? <EChart height={Math.max(180, Math.min(8, tonBai.length) * 30 + 20)} option={lapDay} /> : <div className="py-8 text-center text-sm text-muted-foreground">Chưa có kho / bãi nào chứa HRC.</div>}
        </Panel>
      </div>
    </div>
  );
}

// Một dòng tàu có thanh tiến độ theo giờ làm hàng (web này không có khối lượng đã xếp thực tế theo chuyến)
function TauDangLam({ v, now }) {
  const { setVoyageMo } = useApp();
  const k = khoangLamHang(v), p = k && k.b > k.a ? Math.max(0, Math.min(1, (now - k.a) / (k.b - k.a))) : null;
  return (
    <button type="button" onClick={() => setVoyageMo(v.id)} className="w-full rounded-lg border bg-card p-3 text-left transition-colors hover:bg-muted/60" title="Mở phiếu chuyến">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0"><div className="truncate text-sm font-semibold">{v.ten_tau}</div><div className="truncate text-xs text-muted-foreground">{[v.ben_ma, v.ten_hang || v.loai_hang, v.khoi_luong ? `${so(v.khoi_luong, 0)} t` : ""].filter(Boolean).join(" · ")}</div></div>
        <span className="shrink-0 rounded-md px-1.5 py-0.5 text-[0.6875rem] font-medium" style={{ background: TRANG_THAI.lam_hang.mau + "33" }}>{TRANG_THAI[trangThai(v, now)]?.ten}</span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-3 text-xs text-muted-foreground"><span>ETA <b className="text-foreground">{ngayGio(v.eta) || "—"}</b></span><span>ETD <b className="text-foreground">{ngayGio(v.atd || v.etd) || "—"}</b></span></div>
      {p != null && <div className="mt-2 flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${p * 100}%` }} /></div><span className="w-10 text-right text-xs tabular-nums">{pct(p)}</span></div>}
      {p != null && <div className="mt-0.5 text-[0.6875rem] text-muted-foreground">Tiến độ theo giờ làm hàng dự kiến</div>}
    </button>
  );
}

function CangTau() {
  const { D, setVoyageMo } = useApp();
  const hanghoa = useThietBi()?.D?.hanghoa, t = useTau(hanghoa);
  return (
    <div className="space-y-3">
      <SoDoCang voyages={t.hrc} />
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel ten="Tiến độ tàu đang làm" phu={`${t.lam.length} tàu HRC đang ở bến`}>
          {t.lam.length ? <div className="grid gap-2">{t.lam.map((v) => <TauDangLam key={v.id} v={v} now={D.now} />)}</div> : <div className="py-6 text-center text-sm text-muted-foreground">Chưa ghi nhận tàu HRC đang làm.</div>}
        </Panel>
        <Panel ten={`Tàu đang chờ (${t.cho.length})`} phu="Chưa cập bến, xếp theo ETB / ETA">
          {t.cho.length ? (
            <div className="grid gap-1.5">{t.cho.map((v) => (
              <button key={v.id} type="button" onClick={() => setVoyageMo(v.id)} className="flex items-center gap-2 rounded-md border bg-card px-2.5 py-2 text-left text-xs transition-colors hover:bg-muted/60">
                <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: TRANG_THAI[trangThai(v, D.now)]?.mau }} />
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{v.ten_tau}</span><span className="block truncate text-[0.6875rem] text-muted-foreground">{[v.ben_ma, v.ten_hang || v.loai_hang, v.khoi_luong ? `${so(v.khoi_luong, 0)} t` : ""].filter(Boolean).join(" · ")}</span></span>
                <span className="shrink-0 text-[0.6875rem] text-muted-foreground">{ngayGio(v.etb || v.eta)}</span>
              </button>))}</div>
          ) : <div className="py-6 text-center text-sm text-muted-foreground">Không có tàu HRC chờ.</div>}
        </Panel>
      </div>
    </div>
  );
}

function LichSu({ thang }) {
  const { D, setVoyageMo } = useApp();
  const hanghoa = useThietBi()?.D?.hanghoa, t = useTau(hanghoa);
  const ds = useMemo(() => t.roi.filter((v) => thangCua(v.atd || v.etd || v.eta) === thang).sort((a, b) => String(b.atd || b.etd || "").localeCompare(String(a.atd || a.etd || ""))), [t.roi, thang]);
  const tong = ds.reduce((s, v) => s + (+v.khoi_luong || 0), 0);
  return (
    <Panel ten="Lịch sử tàu đã chốt" phu={`${tenThang(thang)} · ${ds.length} chuyến · ${so(tong, 0)} t (khối lượng chuyến; tàu đã rời bến)`}>
      {ds.length ? (
        <div className="scroll-x max-h-[65vh]">
          <table className="tbl">
            <thead><tr><th>Tàu</th><th>Cảng</th><th>Bến</th><th>Hàng</th><th className="text-right">Khối lượng (t)</th><th>ATB</th><th>ATD</th></tr></thead>
            <tbody>{ds.map((v) => (
              <tr key={v.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setVoyageMo(v.id)}>
                <td className="font-medium">{v.ten_tau}</td><td>{t.cang(v)}</td><td>{v.ben_ma}</td><td>{v.ten_hang || v.loai_hang}</td>
                <td className="text-right tabular-nums">{so(v.khoi_luong || 0, 0)}</td><td className="whitespace-nowrap tabular-nums">{ngayGio(v.atb)}</td><td className="whitespace-nowrap tabular-nums">{ngayGio(v.atd || v.etd)}</td>
              </tr>))}</tbody>
          </table>
        </div>
      ) : <div className="py-8 text-center text-sm text-muted-foreground">Không có tàu HRC nào đã rời bến trong {tenThang(thang)}.</div>}
    </Panel>
  );
}

export default function HRC({ kho }) {
  const { D } = useApp();
  const [tab, setTab] = useState(() => { const t = docLS("lg-hrc-tab", "tong-quan"); return TABS.some(([k]) => k === t) ? t : "tong-quan"; });
  const homNay = thangCua(D.now);
  const [thang, setThang] = useState(homNay);
  const doiTab = (k) => { setTab(k); ghiLS("lg-hrc-tab", k); };
  const thangs = useMemo(() => Array.from({ length: 18 }, (_, i) => congThang(homNay, 3 - i)), [homNay]);
  return (
    <div className="mt-3 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1"><ThanhTab value={tab} onChange={doiTab} label="HRC" tabs={TABS} /></div>
        <div className="flex items-center gap-1.5">
          <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => setThang(congThang(thang, -1))} aria-label="Tháng trước"><ChevronLeft /></Button>
          <NativeSelect className="h-8 w-36" value={thang} onChange={(e) => setThang(e.target.value)} options={(thangs.includes(thang) ? thangs : [thang, ...thangs]).map((t) => [t, tenThang(t)])} />
          <Button size="icon" variant="outline" className="h-8 w-8" onClick={() => setThang(congThang(thang, 1))} aria-label="Tháng sau"><ChevronRight /></Button>
        </div>
      </div>
      {tab === "tong-quan" && <TongQuan kho={kho} thang={thang} chuyenTab={doiTab} />}
      {tab === "cang-tau" && <CangTau />}
      {tab === "lich-su" && <LichSu thang={thang} />}
      {tab === "duong-bo" && <Card><CardContent className="pt-4"><XuatDuongBo thang={thang} /></CardContent></Card>}
    </div>
  );
}
