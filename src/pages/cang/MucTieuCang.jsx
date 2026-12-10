import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ClipboardList, RefreshCw, Truck, Ship, Target, ChevronLeft, ChevronRight, ArrowDownToLine, ArrowUpFromLine, Package, Percent, Factory, CalendarClock, TrendingUp, Layers, Anchor, Hourglass } from "lucide-react";
import { useApp } from "@/store";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/input";
import EChart from "@/components/EChart";
import { Khung, Chon, ChuaCo } from "../tongquan/khungBD";
import { CoCauTheoCang } from "../tongquan/BieuDoSanLuongTQ";
import { MAU } from "../tongquan/khung";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { so, pct, r2, plain, ngayGio } from "@/lib/format";
import { cangCuaChuyen, gomTheoCang } from "@/lib/cangTrucThuoc";
import { klCanLam } from "@/lib/linetime";
import { mocDuKien } from "@/lib/xepBen";
import { tenBen } from "./BangTauBen";
import { KY, khoangKy, kyTruoc, kySau, chuoiKy, tongTheoNhom } from "@/lib/bieuDoSanLuong";
import { NHOM } from "@/lib/sanLuongTT";
import { keHoachTheoNgay, keHoachTheoDiem, luyKe, demTau, ngayDia, hangChinh, docKeHoachDich } from "@/lib/keHoachNgay";
import { useThietBi } from "@/thietbi/Host";
import { useSanLuongKy, khoaKyRieng } from "../tongquan/KhoiSanLuong";
import { cn } from "@/lib/utils";
import { useNhomHang } from "./useNhomHang";
import { HopDatMucTieu, HopThucTe } from "./HopMucTieu";
import HopKeHoachNgay from "./HopKeHoachNgay";
import HopKeHoachVT from "./HopKeHoachVT";
import KeHoachXuatHang from "./KeHoachXuatHang";
import { Ti } from "../tongquan/DashboardCEO";
import { phatSinhSL } from "@/lib/phatSinhSL";

// Khai thác Cảng › Mục tiêu sản lượng (anh Sỹ chốt 13/11/2026):
//   hàng nút trên cùng (Đặt mục tiêu · Kế hoạch ngày · Sản lượng thực tế; đã bỏ nút Xem kế hoạch 22/11/2026) và chọn kỳ Tháng / Quý / Năm;
//   3 thẻ tàu (HRC · thép thành phẩm · hàng nhập): số lượng đang làm hàng và chờ trong 24 giờ tới, thêm số tàu theo CẢNG TRỰC THUỘC của bến (cột tự thêm ở Danh mục › Cầu bến); bấm số để xem tên tàu;
//   3 biểu đồ theo kỳ chọn (tháng: điểm theo ngày; quý: theo tuần; năm: theo tháng): lũy kế nhập / xuất; đường kế hoạch – thực tế (lọc loại hàng); tiến độ theo loại hàng.
// Kế hoạch của biểu đồ: kế hoạch ngày theo tàu (SQL 13) của các tháng đã đặt; tháng chưa đặt dùng mục tiêu chia đều. Vận tải: tab Kế hoạch vận tải của trang này.
const CAO = 340;
// Khung cuộn cho biểu đồ cột ngang nhiều dòng (anh Sỹ 09/12/2026): mỗi dòng cao DONG px, quá chiều cao khung thì cuộn lên xuống bằng thanh cuộn hoặc lăn chuột; chú thích đứng yên phía trên
const DONG = 40;
function CuonDoc({ n, cao, chuThich, children }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="mb-1 flex items-center justify-center gap-3 text-[0.625rem] text-muted-foreground">{chuThich.map(([ten, mau]) => <span key={ten} className="inline-flex items-center gap-1"><i className="inline-block h-1.5 w-3 rounded-sm" style={{ background: mau }} />{ten}</span>)}</div>
      <div className="cuon-doc overflow-y-scroll pr-1 [scrollbar-width:thin]" style={{ height: cao }}>{children(Math.max(cao - 4, n * DONG + 8))}</div>
    </div>
  );
}
const CAO2 = CAO - 40; // hàng 2 (HRC, vận tải, phát sinh) thấp hơn hàng 1 (anh Sỹ 09/12/2026)
const HUONG = [["xuat", "Xuất"], ["nhap", "Nhập"]];
const mauHuong = { nhap: MAU.info, xuat: MAU.tim };
const luu = (k, v) => { try { localStorage.setItem(k, v); } catch { /* bỏ qua */ } };
const doc = (k, mac) => { try { return localStorage.getItem(k) || mac; } catch { return mac; } };
const nghin = (v) => (Math.abs(v) >= 1000 ? `${r2(v / 1000)}k` : v);

// Danh sách tàu trong hộp nổi: tên tàu, cảng trực thuộc, bến, hàng, khối lượng (tàu chờ: giờ làm hàng dự kiến); bấm tàu để mở phiếu chuyến
function DanhSachTau({ tieuDe, ds, cang, cho, onMo }) {
  return (
    <>
      <div className="border-b px-3 py-2 text-sm font-semibold">{tieuDe}<span className="ml-1.5 text-xs font-normal text-muted-foreground">{ds.length} tàu</span></div>
      <div className="max-h-72 overflow-auto">
        {ds.map((v) => { const bd = mocDuKien(v).bd ?? (v.etb ? new Date(v.etb).getTime() : null); return (
          <button key={v.id} type="button" onClick={() => onMo(v.id)} className="block w-full border-b px-3 py-1.5 text-left last:border-b-0 hover:bg-accent" title="Bấm để mở phiếu chuyến">
            <div className="flex items-center gap-2"><b className="truncate">{v.ten_tau}</b>{cang && <span className="ml-auto shrink-0 rounded bg-muted px-1.5 py-0.5 text-[0.6875rem] text-muted-foreground">{cang(v)}</span>}</div>
            <div className="truncate text-[0.6875rem] text-muted-foreground">{[v.ben_ma ? tenBen(v.ben_ma) : "chưa xếp bến", hangChinh(v) || "—", `${so(klCanLam(v), 0)} t`, cho && bd ? `làm hàng dự kiến ${ngayGio(bd)}` : null].filter(Boolean).join(" · ")}</div>
          </button>); })}
      </div>
    </>
  );
}

// Một hàng "Đang làm" / "Chờ 24h": mỗi cảng trực thuộc một ô (tên cảng + số tàu); bấm ô để xem tên các tàu
function HangCang({ nhan, ds, cang, cho, onMo }) {
  const g = gomTheoCang(ds, cang);
  return (
    <div className="flex flex-wrap items-center gap-1">
      <span className="w-[4.4rem] shrink-0 text-muted-foreground">{nhan}</span>
      {g.length ? g.map(([c, vs]) => (
        <Popover key={c}>
          <PopoverTrigger asChild>
            <button type="button" className="inline-flex max-w-full items-center gap-1.5 rounded-full border bg-background px-2 py-0.5 hover:bg-accent" title={`Bấm để xem ${vs.length} tàu của ${c}`}>
              <span className="max-w-[9rem] truncate">{c}</span><b className="tabular-nums">{vs.length}</b>
            </button>
          </PopoverTrigger>
          <PopoverContent><DanhSachTau tieuDe={`${c} · ${nhan.toLowerCase()}`} ds={vs} cang={cang} cho={cho} onMo={onMo} /></PopoverContent>
        </Popover>)) : <span className="text-muted-foreground">—</span>}
    </div>
  );
}

// Số lớn (đang làm / chờ 24h): bấm để xem tên tất cả các tàu (kèm cảng trực thuộc)
function SoTau({ ds, nhan, canh, cang, cho, onMo, tieuDe }) {
  const so_ = <div className={cn("text-[1.6rem] font-semibold leading-none tabular-nums", canh && ds.length && "text-warn")}>{ds.length}</div>;
  return (
    <div className="text-center">
      {ds.length ? <Popover><PopoverTrigger asChild><button type="button" className="rounded-md px-1 hover:bg-accent" title="Bấm để xem tên các tàu">{so_}</button></PopoverTrigger>
        <PopoverContent align="end"><DanhSachTau tieuDe={tieuDe} ds={ds} cang={cang} cho={cho} onMo={onMo} /></PopoverContent></Popover> : so_}
      <div className="mt-0.5 text-[0.6875rem] text-muted-foreground">{nhan}</div>
    </div>
  );
}

// Thẻ chỉ số GỘP (anh Sỹ 09/12/2026): thực tế + mục tiêu + % đạt trong một thẻ, có thanh tiến độ; màu chữ theo % thời gian đã qua của kỳ
const CHU = { ok: "text-ok", warn: "text-warn", bad: "text-bad" };
function TheSL({ icon: Ic, mau, ten, s, tone, tienDoTG }) {
  const dat = s?.dat;
  return (
    <div style={{ borderColor: `${mau}55`, backgroundImage: `linear-gradient(135deg, ${mau}1f, transparent 62%)` }} className="hien-vao flex min-w-0 items-center gap-3 rounded-2xl border bg-card p-3.5">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: mau }}><Ic className="h-6 w-6" /></span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[0.6875rem] font-semibold uppercase tracking-wide text-muted-foreground">{ten}</span>
          <span className={cn("shrink-0 text-sm font-bold tabular-nums", CHU[tone])} title={`Thời gian đã qua ${pct(tienDoTG, 0)}`}>{dat != null ? pct(dat, 0) : "—"}</span>
        </span>
        <span className="flex items-baseline gap-1.5"><span className={cn("truncate text-[1.65rem] font-bold leading-tight tabular-nums tracking-tight", CHU[tone])}>{s ? so(s.tt, 0) : "—"}</span><span className="shrink-0 text-xs text-muted-foreground">t</span></span>
        <span className="mt-0.5 block h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full" style={{ width: `${Math.min(100, (dat || 0) * 100)}%`, background: mau }} /></span>
        <span className="mt-0.5 block truncate text-[0.6875rem] text-muted-foreground">{s?.mt ? `Mục tiêu ${so(s.mt, 0)} t` : "Chưa đặt mục tiêu"}</span>
      </span>
    </div>
  );
}

// Chú thích GỌN dưới biểu đồ (anh Sỹ 09/12/2026, đồng bộ mọi biểu đồ): một dòng, dài thì cắt "…"; rê chuột xem đầy đủ
const GhiChu = ({ title, children }) => <div className="mt-1 truncate text-[0.6875rem] leading-tight text-muted-foreground" title={title}>{children}</div>;

function TheTau({ ten, mota, mau, lam, cho, cang, onMo }) {
  return (
    <div style={{ borderColor: `${mau}55`, backgroundImage: `linear-gradient(135deg, ${mau}1f, transparent 62%)` }} className="hien-vao min-w-0 rounded-2xl border bg-card p-3.5">
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: mau }}><Ship className="h-6 w-6" /></span>
        <div className="min-w-0 flex-1"><div className="truncate text-[0.6875rem] font-semibold uppercase tracking-wide text-muted-foreground">{ten}</div><div className="truncate text-[0.6875rem] text-muted-foreground">{mota}</div></div>
        <SoTau ds={lam} nhan="đang làm" cang={cang} onMo={onMo} tieuDe={`${ten} · đang làm hàng`} />
        <SoTau ds={cho} nhan="chờ 24h tới" canh cang={cang} cho onMo={onMo} tieuDe={`${ten} · chờ 24h tới`} />
      </div>
      {cang && (lam.length > 0 || cho.length > 0) && (
        <div className="mt-2 grid gap-1 border-t pt-2 text-[0.6875rem]">
          <HangCang nhan="Đang làm" ds={lam} cang={cang} onMo={onMo} />
          <HangCang nhan="Chờ 24h" ds={cho} cang={cang} cho onMo={onMo} />
        </div>)}
    </div>
  );
}

export default function MucTieuCang() {
  const { D, api, setVoyageMo, quyen } = useApp();
  const cang = useMemo(() => cangCuaChuyen(D.dmCot, D.berths), [D.dmCot, D.berths]); // null: chưa có cột Cảng trực thuộc ở Danh mục › Cầu bến
  const hangHoa = useThietBi()?.D?.hanghoa || [], nhomHang = useNhomHang();
  const homNay = ngayDia(D.now);
  const [kyLoai, setKyLoai] = useState(() => (["thang", "quy", "nam"].includes(doc("lg-mt-ky2", "thang")) ? doc("lg-mt-ky2", "thang") : "thang"));
  const [ngayTC, setNgayTC] = useState(homNay);
  const [lan, setLan] = useState(0);
  const [kh, setKh] = useState(undefined); // kế hoạch ngày của kỳ ([] khi chưa chạy SQL 13)
  const [mo, setMo] = useState(null); // dat-mt | ngay | van-tai | thuc-te
  // Đường dẫn cũ của "Kế hoạch & báo cáo" (và liên kết từ Điều độ / Tổng quan) mở thẳng hộp Kế hoạch vận tải
  useEffect(() => {
    const m = () => { try { if (sessionStorage.getItem("lg-mo-hop") === "van-tai") { sessionStorage.removeItem("lg-mo-hop"); setMo("van-tai"); } } catch { /* bỏ qua */ } };
    m(); window.addEventListener("lg-mo-hop", m); return () => window.removeEventListener("lg-mo-hop", m);
  }, []);
  const [hD, setHD] = useState("xuat"), [nhomD, setNhomD] = useState(""), [hL, setHL] = useState("xuat");
  const kyInfo = useMemo(() => khoangKy(kyLoai, ngayTC, homNay), [kyLoai, ngayTC, homNay]);
  const tai = () => setLan((x) => x + 1);
  const du = useSanLuongKy("cang", kyInfo.thangs, khoaKyRieng(kyInfo));
  const vt = useSanLuongKy("van_tai", kyInfo.thangs, khoaKyRieng(kyInfo)); // undefined: đang tải · null: chưa có bảng
  useEffect(() => {
    let huy = false;
    docKeHoachDich(api, D.voyages, D.now, kyInfo.ngays[0], kyInfo.ngays[kyInfo.ngays.length - 1]).then((r) => { if (!huy) setKh(r || []); }).catch(() => { if (!huy) setKh([]); });
    return () => { huy = true; };
  }, [api, kyInfo, lan, D]);

  const the = useMemo(() => demTau(D.voyages, D.now, hangHoa), [D.voyages, D.now, hangHoa]);
  const khMap = useMemo(() => keHoachTheoNgay(kh || [], D.vmap, nhomHang), [kh, D.vmap, nhomHang]);
  const sanSang = !!du && kh !== undefined;

  // Một hướng (và nhóm hàng): thực tế, mục tiêu chia đều và kế hoạch theo từng điểm của kỳ
  // trungBinh (biểu đồ Kế hoạch xuất hàng HRC, vẽ theo ngày; anh Sỹ 21/11/2026): CHỈ lấy xuất trung bình ngày của tháng (mục tiêu ÷ số ngày), không dùng kế hoạch ngày theo tàu
  const chuoi = (h, nhom = "", ky = kyInfo, trungBinh = false) => {
    const c = chuoiKy(ky, du, "cang", { loc: (x) => x.huong === h && (!nhom || plain(x.loai) === plain(nhom)) });
    const k = keHoachTheoDiem(ky, khMap, h, nhom);
    const khD = c.diem.map((o, i) => (trungBinh ? o.mt : k.kh[i] != null ? k.kh[i] : o.mt));
    const nguon = trungBinh ? "xuất trung bình ngày của tháng (mục tiêu xuất HRC ÷ số ngày)" : k.du ? "kế hoạch ngày theo tàu" : k.coKh ? "kế hoạch ngày + mục tiêu chia đều (tháng chưa đặt)" : "mục tiêu chia đều";
    return { ...c, khD, nguon };
  };
  const nhanX = (c) => c.diem.map((o) => o.nhan);
  const veDuong = (name, data, color, net) => ({ name, type: "line", showSymbol: kyLoai !== "thang", symbolSize: 4, data, itemStyle: { color }, lineStyle: { width: net ? 1.6 : 2.4, type: net ? "dashed" : "solid", color }, smooth: false });
  const cs = useMemo(() => (sanSang ? { nhap: chuoi("nhap"), xuat: chuoi("xuat") } : null), [sanSang, du, khMap, kyInfo]); // eslint-disable-line react-hooks/exhaustive-deps
  const luyKeTT = (c) => c.diem.map((o) => (o.lkTt == null ? null : r2(o.lkTt)));
  const base = { grid: { left: 4, right: 10, top: 30, bottom: 0, containLabel: true }, legend: { itemWidth: 12, itemHeight: 6, textStyle: { fontSize: 10 } } };
  const op1 = cs && {
    ...base, tooltip: { trigger: "axis", valueFormatter: (v) => (v == null ? "—" : `${so(v)} t`) },
    xAxis: { type: "category", data: nhanX(cs.nhap), axisLabel: { fontSize: 10, hideOverlap: true } }, yAxis: { type: "value", axisLabel: { fontSize: 10, formatter: nghin } },
    series: [veDuong("Nhập thực tế", luyKeTT(cs.nhap), mauHuong.nhap), veDuong("Nhập kế hoạch", luyKe(cs.nhap.khD).map(r2), mauHuong.nhap, true), veDuong("Xuất thực tế", luyKeTT(cs.xuat), mauHuong.xuat), veDuong("Xuất kế hoạch", luyKe(cs.xuat.khD).map(r2), mauHuong.xuat, true)],
  };
  // Đường kế hoạch – thực tế theo điểm của kỳ, lọc hướng và loại hàng
  const dsNhom = useMemo(() => { if (!du) return []; const m = new Map(); for (const r of [...du.mucTieu, ...(du.mucTieuKy || []), ...du.thucTe]) if (r.huong === hD && r.loai_hang) m.set(plain(r.loai_hang), r.loai_hang); return [...m.values()].sort((a, b) => a.localeCompare(b, "vi")); }, [du, hD]);
  const c2 = useMemo(() => (sanSang ? chuoi(hD, dsNhom.includes(nhomD) ? nhomD : "") : null), [sanSang, du, khMap, kyInfo, hD, nhomD, dsNhom]); // eslint-disable-line react-hooks/exhaustive-deps
  const op2 = c2 && {
    ...base, tooltip: { trigger: "axis", valueFormatter: (v) => (v == null ? "—" : `${so(v)} t`) },
    xAxis: { type: "category", data: nhanX(c2), axisLabel: { fontSize: 10, hideOverlap: true } }, yAxis: { type: "value", axisLabel: { fontSize: 10, formatter: nghin } },
    series: [veDuong("Kế hoạch", c2.khD.map(r2), MAU.xam, true), veDuong("Thực tế", c2.diem.map((o) => (o.dau <= homNay ? r2(o.tt) : null)), mauHuong[hD])],
  };
  // Biểu đồ "Kế hoạch xuất hàng": xuất kế hoạch / thực tế lũy kế + tồn kho theo ngày, lọc loại hàng
  const dsNhomX = useMemo(() => { if (!du) return []; const m = new Map(); for (const r of [...du.mucTieu, ...(du.mucTieuKy || []), ...du.thucTe]) if (r.huong === "xuat" && r.loai_hang) m.set(plain(r.loai_hang), r.loai_hang); return [...m.values()]; }, [du]);
  const nhomHRC = useMemo(() => dsNhomX.find((n) => plain(n) === "hrc") || "HRC", [dsNhomX]); // biểu đồ Kế hoạch xuất hàng chỉ thống kê loại hàng HRC (anh Sỹ 21/11/2026)
  // Biểu đồ Kế hoạch xuất hàng HRC luôn vẽ theo NGÀY (trục hoành là ngày) dù kỳ là Tháng / Quý / Năm (anh Sỹ 21/11/2026)
  const kyNgay = useMemo(() => ({ ...kyInfo, buoc: "ngay" }), [kyInfo]);
  const cX = useMemo(() => (sanSang ? chuoi("xuat", nhomHRC, kyNgay, true) : null), [sanSang, du, khMap, kyNgay, nhomHRC]); // eslint-disable-line react-hooks/exhaustive-deps
  // Tiến độ theo nhóm hàng của hướng chọn: thực tế so mục tiêu của kỳ
  const loai = useMemo(() => {
    if (!sanSang) return [];
    const m = tongTheoNhom(kyInfo, du, "cang", (x) => x.loai, (x) => x.huong === hL);
    return [...m].map(([nhom, v]) => ({ nhom, ...v })).filter((x) => x.mt > 0 || x.tt > 0).sort((a, b) => b.mt - a.mt || b.tt - a.tt);
  }, [sanSang, du, kyInfo, hL]);
  const op3 = {
    grid: { left: 4, right: 70, top: 4, bottom: 0, containLabel: true }, legend: { show: false },
    tooltip: { axisPointer: { type: "shadow" }, valueFormatter: (v) => `${so(v)} t` },
    xAxis: { type: "value", axisLabel: { fontSize: 10, formatter: nghin } },
    yAxis: { type: "category", inverse: true, data: loai.map((x) => x.nhom), axisLabel: { fontSize: 10, width: 110, overflow: "truncate" } },
    series: [
      { name: "Mục tiêu", type: "bar", barMaxWidth: 9, barGap: "40%", itemStyle: { color: MAU.xam, opacity: 0.5 }, data: loai.map((x) => r2(x.mt)) },
      { name: "Thực tế", type: "bar", barMaxWidth: 9, itemStyle: { color: mauHuong[hL] }, data: loai.map((x) => r2(x.tt)),
        label: { show: true, position: "right", fontSize: 10, distance: 4, formatter: (p) => (loai[p.dataIndex].mt ? pct(loai[p.dataIndex].tt / loai[p.dataIndex].mt, 0) : so(loai[p.dataIndex].tt, 0)) } },
    ],
  };
  // Theo cảng trực thuộc của bến (cùng biểu đồ ở Tổng quan): KL đã làm của các chuyến cập bến trong kỳ
  const tomGon = (h) => { const c = cs?.[h]; return c ? `${so(c.tongTt, 0)}${c.tongMt ? ` / ${so(c.tongMt, 0)} t (${pct(c.tongTt / c.tongMt, 0)})` : " t"}` : ""; };
  const tomTat = (h) => { const c = cs?.[h]; return c ? `${so(c.tongTt, 0)} t${c.tongMt ? ` / mục tiêu ${so(c.tongMt, 0)} t (${pct(c.tongTt / c.tongMt, 0)})` : ""}` : ""; };
  const nut = (icon, ten, id, tt, mau) => { const Ic = icon; return <button type="button" onClick={() => setMo(id)} title={tt} className="the-nhac inline-flex items-center gap-2 rounded-xl border bg-card px-3 py-1.5 text-[0.8125rem] font-semibold transition-all hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="flex h-6 w-6 items-center justify-center rounded-md text-white" style={{ background: mau }}><Ic className="h-3.5 w-3.5" /></span>{ten}</button>; };
  const dangTai = <div className="flex flex-1 items-center justify-center text-xs text-muted-foreground">Đang tải…</div>;
  const chuaCo = du === null ? <div className="rounded-md border border-warn/40 bg-warn/5 px-3 py-2 text-sm">Chưa có bảng sản lượng: quản trị cần chạy <b>sql/06_san_luong_thuc_te.sql</b> trong Supabase (sau 01 … 04).</div> : null;
  // Tháng mặc định của các hộp: tháng của hôm nay nếu nằm trong kỳ đang xem, không thì tháng đầu kỳ
  const thang0 = kyInfo.ngays.includes(homNay) ? homNay.slice(0, 7) : kyInfo.ngays[0].slice(0, 7);

  // Số tóm tắt cho thẻ chỉ số và dải tỉ lệ (chỉ cộng / chia số đã có của biểu đồ, không đổi cách tính của biểu đồ)
  const tomSo = (h) => { const c = cs?.[h]; return c ? { tt: c.tongTt, mt: c.tongMt, dat: c.tongMt ? c.tongTt / c.tongMt : null } : null; };
  const sN = tomSo("nhap"), sX = tomSo("xuat");
  const tomVT = (h) => { if (!vt) return null; let tt = 0, mt = 0; for (const [, v] of tongTheoNhom(kyInfo, vt, "van_tai", () => "", (x) => x.huong === h)) { tt += v.tt; mt += v.mt; } return { tt, mt, dat: mt ? tt / mt : null }; };
  const sC = useMemo(() => tomVT("phuc_vu_cang"), [vt, kyInfo]), sS = useMemo(() => tomVT("phuc_vu_san_xuat"), [vt, kyInfo]); // eslint-disable-line react-hooks/exhaustive-deps
  // Tiến độ vận tải theo loại hàng trong bảng Kế hoạch vận tải (mỗi dòng = một nhóm hàng; "(mọi hàng)" khi dòng kế hoạch không ghi hàng)
  const [hV, setHV] = useState("");
  const loaiVT = useMemo(() => {
    if (!vt) return [];
    const m = tongTheoNhom(kyInfo, vt, "van_tai", (x) => x.hang || "(mọi hàng)", (x) => !hV || x.huong === hV);
    return [...m].map(([nhom, v]) => ({ nhom, ...v })).filter((x) => x.mt > 0 || x.tt > 0).sort((a, b) => b.mt - a.mt || b.tt - a.tt);
  }, [vt, kyInfo, hV]);
  // Phát sinh so với kế hoạch: mỗi hướng một dòng (kế hoạch · thực tế trong kế hoạch · phát sinh)
  const psDS = useMemo(() => {
    if (!du || !vt) return null;
    return [["Cảng · Nhập", du, "cang", "nhap"], ["Cảng · Xuất", du, "cang", "xuat"], ["Vận tải · PVC", vt, "van_tai", "phuc_vu_cang"], ["Vận tải · PVSX", vt, "van_tai", "phuc_vu_san_xuat"]].map(([ten, d, nh, h]) => ({ ten, ...phatSinhSL(kyInfo, d, nh, (x) => x.huong === h) }));
  }, [du, vt, kyInfo]);
  const op4 = {
    grid: { left: 4, right: 70, top: 4, bottom: 0, containLabel: true }, legend: { show: false },
    tooltip: { axisPointer: { type: "shadow" }, valueFormatter: (v) => `${so(v)} t` },
    xAxis: { type: "value", axisLabel: { fontSize: 10, formatter: nghin } },
    yAxis: { type: "category", inverse: true, data: loaiVT.map((x) => x.nhom), axisLabel: { fontSize: 10, width: 110, overflow: "truncate" } },
    series: [
      { name: "Mục tiêu", type: "bar", barMaxWidth: 9, barGap: "40%", itemStyle: { color: MAU.xam, opacity: 0.5 }, data: loaiVT.map((x) => r2(x.mt)) },
      { name: "Thực tế", type: "bar", barMaxWidth: 9, itemStyle: { color: "#06b6d4" }, data: loaiVT.map((x) => r2(x.tt)),
        label: { show: true, position: "right", fontSize: 10, distance: 4, formatter: (p) => (loaiVT[p.dataIndex].mt ? pct(loaiVT[p.dataIndex].tt / loaiVT[p.dataIndex].mt, 0) : so(loaiVT[p.dataIndex].tt, 0)) } },
    ],
  };
  const psChiTiet = (psDS || []).filter((x) => x.ps > 0).map((x) => `${x.ten}: phát sinh ${so(x.ps, 0)} t${x.kh ? ` (${pct(x.ps / x.kh, 0)} kế hoạch)` : ""}: ${x.muc.slice(0, 5).map((m) => `${m.ten} ${so(m.tt, 0)} t`).join(", ")}${x.muc.length > 5 ? `… +${x.muc.length - 5} mục` : ""}`).join("\n");
  const op5 = psDS && {
    grid: { left: 4, right: 78, top: 28, bottom: 0, containLabel: true }, legend: base.legend,
    tooltip: { axisPointer: { type: "shadow" }, valueFormatter: (v) => `${so(v)} t` },
    xAxis: { type: "value", axisLabel: { fontSize: 10, formatter: nghin } },
    yAxis: { type: "category", inverse: true, data: psDS.map((x) => x.ten), axisLabel: { fontSize: 11, formatter: (v) => v.replace(" · ", "\n") } },
    series: [
      { name: "Kế hoạch", type: "bar", barMaxWidth: 10, barGap: "30%", itemStyle: { color: MAU.xam, opacity: 0.5 }, data: psDS.map((x) => r2(x.kh)) },
      { name: "Thực tế", type: "bar", barMaxWidth: 10, itemStyle: { color: "#3b82f6" }, data: psDS.map((x) => r2(x.ttKH)) },
      { name: "Phát sinh", type: "bar", barMaxWidth: 10, itemStyle: { color: "#f59e0b" }, data: psDS.map((x) => r2(x.ps)),
        label: { show: true, position: "right", fontSize: 10, distance: 4, formatter: (p) => (psDS[p.dataIndex].ps > 0 ? (psDS[p.dataIndex].kh ? `+${pct(psDS[p.dataIndex].ps / psDS[p.dataIndex].kh, 0)}` : so(psDS[p.dataIndex].ps, 0)) : "") } },
    ],
  };
  const daQua = kyInfo.ngays.filter((n) => n <= homNay).length, conLai = kyInfo.ngays.length - daQua;
  const tienDoTG = kyInfo.ngays.length ? daQua / kyInfo.ngays.length : 0; // % thời gian đã trôi của kỳ
  const toneDat = (d) => (d == null ? undefined : d >= tienDoTG ? "ok" : d >= tienDoTG * 0.8 ? "warn" : "bad");
  const canMoiNgay = (s) => (s && s.mt && conLai > 0 ? Math.max(0, s.mt - s.tt) / conLai : null);
  const nhomDat = loai.filter((x) => x.mt > 0 && x.tt >= x.mt).length, nhomCham = loai.filter((x) => x.mt > 0 && x.tt / x.mt < tienDoTG * 0.8).length;
  const t0 = (v) => (v == null ? "—" : so(v, 0));
  const dsTau = [the.hrc, the.tp, the.nhap];
  const tongLam = dsTau.reduce((a, t) => a + t.lam.length, 0), tongCho = dsTau.reduce((a, t) => a + t.cho.length, 0);

  return (
    <div className="khung-dash grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="sr-only">Kế hoạch tổng hợp</h1>
        {nut(Target, "Kế hoạch dài hạn", "dat-mt", "Mục tiêu / kế hoạch sản lượng theo tháng / quý / năm (cảng nhập, cảng xuất, sản xuất, vận tải)", "#3b82f6")}
        {nut(CalendarDays, "Kế hoạch Cảng", "ngay", "Đặt sản lượng kế hoạch từng ngày theo line tàu", "#06b6d4")}
        {quyen.coThietBi && nut(Truck, "Kế hoạch vận tải", "van-tai", "Kế hoạch ngày, kế hoạch dài hạn và chiến dịch vận chuyển (Thiết bị cơ giới)", "#f59e0b")}
        {nut(ClipboardList, "Sản lượng thực tế", "thuc-te", "Nhập sản lượng nhập / xuất thực tế theo ngày", "#10b981")}
        {!sanSang && !chuaCo && <RefreshCw className="h-4 w-4 animate-spin text-muted-foreground" />}
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <div className="inline-flex gap-0.5 rounded-md bg-muted p-0.5 text-xs" role="tablist" aria-label="Kỳ">
            {KY.filter(([k]) => k !== "tuan").map(([k, ten]) => (
              <button key={k} type="button" role="tab" aria-selected={kyLoai === k} onClick={() => { setKyLoai(k); luu("lg-mt-ky2", k); }} className={cn("rounded px-2.5 py-1 font-medium transition-colors", kyLoai === k ? "bg-card text-foreground shadow-sm dark:bg-accent" : "text-muted-foreground hover:text-foreground")}>{ten}</button>))}
          </div>
          <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => setNgayTC(kyTruoc(kyInfo).ngays[0])} aria-label="Kỳ trước"><ChevronLeft /></Button>
          <span className="min-w-[7.5rem] text-center text-sm font-medium tabular-nums">{kyInfo.nhan}</span>
          <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => setNgayTC(kySau(kyInfo).ngays[0])} aria-label="Kỳ sau"><ChevronRight /></Button>
          {!kyInfo.ngays.includes(homNay) && <Button size="xs" variant="ghost" onClick={() => setNgayTC(homNay)}>Hôm nay</Button>}
        </div>
      </div>

      {!chuaCo && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <TheSL icon={ArrowDownToLine} mau="#3b82f6" ten="Thực tế nhập" s={sN} tone={toneDat(sN?.dat)} tienDoTG={tienDoTG} />
          <TheSL icon={ArrowUpFromLine} mau="#8b5cf6" ten="Thực tế xuất" s={sX} tone={toneDat(sX?.dat)} tienDoTG={tienDoTG} />
          <TheSL icon={Truck} mau="#06b6d4" ten="Thực tế vận tải PVC" s={sC} tone={toneDat(sC?.dat)} tienDoTG={tienDoTG} />
          <TheSL icon={Factory} mau="#ec4899" ten="Thực tế vận tải PVSX" s={sS} tone={toneDat(sS?.dat)} tienDoTG={tienDoTG} />
        </div>)}

      <div className="grid gap-3 md:grid-cols-3">
        <TheTau ten="Tàu HRC" mota="Xuất thép cuộn cán nóng" mau="#3b82f6" {...the.hrc} cang={cang} onMo={setVoyageMo} />
        <TheTau ten="Tàu thép thành phẩm" mota="Thép cuộn, thép thanh… (không gồm HRC)" mau="#f59e0b" {...the.tp} cang={cang} onMo={setVoyageMo} />
        <TheTau ten="Tàu hàng nhập" mota="Quặng, than, phế, đá…" mau="#10b981" {...the.nhap} cang={cang} onMo={setVoyageMo} />
      </div>

      {chuaCo}
      {/* Hai hàng biểu đồ (anh Sỹ 09/12/2026): hàng 1 = các biểu đồ CẢNG, hàng 2 = các biểu đồ VẬN TẢI (biểu đồ phát sinh gồm cả hai) */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {!chuaCo && <>
          <Khung cao={CAO} ten="Lũy kế SL qua cảng" phu={`${kyInfo.nhan} · kế hoạch so thực tế`}>
            {op1 ? <><EChart height={CAO - 76} option={op1} />
              <GhiChu title={`Nhập: ${tomTat("nhap")} · KH: ${cs.nhap.nguon}
Xuất: ${tomTat("xuat")} · KH: ${cs.xuat.nguon}`}>Nhập <b className="text-foreground">{tomGon("nhap")}</b> · Xuất <b className="text-foreground">{tomGon("xuat")}</b></GhiChu></> : dangTai}
          </Khung>
          <Khung cao={CAO} ten="Sản lượng ngày" phu={`${kyInfo.nhan} · theo ${kyInfo.buoc === "ngay" ? "ngày" : kyInfo.buoc === "tuan" ? "tuần" : "tháng"}`}
            bo={<><NativeSelect className="h-6 w-32 text-[0.6875rem]" value={dsNhom.includes(nhomD) ? nhomD : ""} onChange={(e) => setNhomD(e.target.value)} placeholder="Mọi nhóm hàng" options={dsNhom} aria-label="Lọc theo nhóm hàng" /><Chon gt={hD} dat={setHD} ds={HUONG} /></>}>
            {op2 ? <><EChart height={CAO - 76} option={op2} /><GhiChu title={`KH: ${c2.nguon}`}>Thực tế <b className="text-foreground">{so(c2.tongTt, 0)} t</b> · KH: {c2.nguon}</GhiChu></> : dangTai}
          </Khung>
          <Khung cao={CAO} ten="Tiến độ qua cảng" phu={`${kyInfo.nhan} · thực tế so mục tiêu`} bo={<Chon gt={hL} dat={setHL} ds={HUONG} />}>
            {loai.length ? <CuonDoc n={loai.length} cao={CAO - 96} chuThich={[["Mục tiêu", MAU.xam], ["Thực tế", mauHuong[hL]]]}>{(h) => <EChart height={h} option={op3} />}</CuonDoc> : <div className="flex flex-1 items-center justify-center text-center text-xs text-muted-foreground">{!sanSang ? "Đang tải…" : "Chưa có mục tiêu hay số thực tế. Bấm Đặt mục tiêu."}</div>}
          </Khung>
        </>}
        <CoCauTheoCang kyInfo={kyInfo} cao={CAO} />
      </div>

      {!chuaCo && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {cX && <KeHoachXuatHang kyInfo={kyNgay} homNay={homNay} c={cX} nhom={nhomHRC} cao={CAO2} />}
          <Khung cao={CAO2} ten="Tiến độ vận tải" phu={`${kyInfo.nhan} · thực tế so mục tiêu theo nhóm hàng của Kế hoạch vận tải`} bo={<Chon gt={hV} dat={setHV} ds={[["", "Tổng"], ...NHOM.van_tai.huong]} />}>
            {vt === null ? <ChuaCo>Chưa có bảng sản lượng vận tải.</ChuaCo> : loaiVT.length ? <CuonDoc n={loaiVT.length} cao={CAO2 - 96} chuThich={[["Mục tiêu", MAU.xam], ["Thực tế", "#06b6d4"]]}>{(h) => <EChart height={h} option={op4} />}</CuonDoc> : <div className="flex flex-1 items-center justify-center text-center text-xs text-muted-foreground">{vt === undefined ? "Đang tải…" : "Chưa có kế hoạch hay số thực tế vận tải. Bấm Kế hoạch dài hạn › Kế hoạch vận tải."}</div>}
          </Khung>
          <Khung cao={CAO2} ten="Sản lượng phát sinh so với kế hoạch" phu={`${kyInfo.nhan} · Cảng (nhập, xuất) và Vận tải (PVC, PVSX) · mục có thực tế mà chưa có kế hoạch`}>
            {op5 ? <><EChart height={CAO2 - 76} option={op5} />
              <GhiChu title={psChiTiet}>{psDS.filter((x) => x.ps > 0).length ? <>Phát sinh: {psDS.filter((x) => x.ps > 0).map((x, k) => <span key={x.ten}>{k ? " · " : ""}<b className="text-warn">{x.ten}</b> <b className="text-foreground">{so(x.ps, 0)} t</b></span>)}</> : "Chưa có sản lượng phát sinh trong kỳ."}</GhiChu></> : dangTai}
          </Khung>
        </div>)}

      {!chuaCo && (
        <div className="grid divide-y rounded-2xl border bg-card sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-6 xl:divide-x">
          <Ti icon={Anchor} mau="#3b82f6" ten="Tàu đang làm hàng" gt={tongLam} phu="HRC · thành phẩm · hàng nhập" />
          <Ti icon={Hourglass} mau="#f59e0b" ten="Tàu chờ 24h tới" gt={tongCho} phu="chưa làm hàng" tone={tongCho ? "warn" : undefined} />
          <Ti icon={CalendarClock} mau="#06b6d4" ten="Ngày còn lại của kỳ" gt={conLai} phu={`${daQua}/${kyInfo.ngays.length} ngày đã qua`} />
          <Ti icon={TrendingUp} mau="#8b5cf6" ten="Cần xuất mỗi ngày" gt={sX?.mt ? `${t0(canMoiNgay(sX))} t` : "—"} phu="để kịp mục tiêu kỳ" />
          <Ti icon={TrendingUp} mau="#10b981" ten="Cần nhập mỗi ngày" gt={sN?.mt ? `${t0(canMoiNgay(sN))} t` : "—"} phu="để kịp mục tiêu kỳ" />
          <Ti icon={Layers} mau="#ec4899" ten="Nhóm hàng đạt / chậm" gt={`${nhomDat} / ${nhomCham}`} phu={hL === "xuat" ? "hàng xuất" : "hàng nhập"} tone={nhomCham ? "warn" : undefined} />
        </div>)}

      {mo === "dat-mt" && <HopDatMucTieu thang0={thang0} onClose={() => setMo(null)} onLuu={tai} />}
      {mo === "van-tai" && quyen.coThietBi && <HopKeHoachVT onClose={() => setMo(null)} />}
      {mo === "ngay" && <HopKeHoachNgay thang0={thang0} onClose={() => setMo(null)} onLuu={tai} />}
      {mo === "thuc-te" && <HopThucTe thang0={thang0} onClose={() => setMo(null)} onLuu={tai} />}
    </div>
  );
}
