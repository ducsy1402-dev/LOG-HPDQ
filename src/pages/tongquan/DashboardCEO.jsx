import { useMemo, useState } from "react";
import { Anchor, Boxes, ChevronRight, Gauge as IcGauge, Hourglass, Package, Percent, Ship, Target, Truck, TriangleAlert, Activity, Wrench, Siren } from "lucide-react";
import EChart from "@/components/EChart";
import { so, pct, r2, plain } from "@/lib/format";
import { cn } from "@/lib/utils";
import { tongTheoNhom } from "@/lib/bieuDoSanLuong";
import { NGUONG, tone as toneNguong } from "@/lib/chiSoTQ";
import { SoDem } from "../../khung/dongTac";
import { Khung, ChuaCo, nghin } from "./khungBD";
import { Delta } from "./TheChiSo";
import { CAO } from "./BieuDoSanLuongTQ";
import { useApp } from "@/store";
import { duBaoDay } from "@/lib/tonLoaiHang";
import { useKeHoachSanXuat } from "@/pages/kho/useKeHoachSanXuat";

// Bảng điều hành đầu trang Tổng quan (anh Sỹ 07/12/2026, theo ảnh mẫu dashboard "CEO"): từ trên xuống
//   · 9 thẻ chỉ số (2 hàng: 5 + 4): ô biểu tượng màu, số lớn, so kỳ trước
//   · 3 biểu đồ: cơ cấu sản lượng · sản lượng theo thời gian · xếp hạng theo nhóm hàng
//   · 3 khối: cơ cấu kho · tàu và bến · theo dõi và cần xử lý
//   · dải 6 tỉ lệ ở đáy.
// Số liệu lấy từ các hàm đã có của Tổng quan (chỉ số cầu bến, tiến độ sản lượng, kho, thiết bị); thẻ thiếu dữ liệu / quyền thì không hiện.
const gio1 = (h) => (h == null ? "—" : h >= 48 ? `${so(h / 24)} ngày` : `${so(h)} giờ`);
const t0 = (v) => (v == null ? "—" : so(v, 0));
const CHU = { ok: "text-ok", warn: "text-warn", bad: "text-bad" };
const XANH = "#3b82f6", CAM = "#f59e0b", LUC = "#10b981", TIM = "#8b5cf6", LAM = "#06b6d4", HONG = "#f43f5e";
const MAU_LAT = [XANH, CAM, LUC, TIM, LAM, HONG, "#94a3b8"];

// Thẻ chỉ số kiểu ảnh mẫu: ô biểu tượng màu bên trái; nền và viền ám màu nhẹ
export function The({ icon: Ic, mau, ten, giaTri, donVi, doi, tot = "cao", diem, nhanDoi, phu, tone, onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} onClick={onClick} style={{ borderColor: `${mau}55`, backgroundImage: `linear-gradient(135deg, ${mau}1f, transparent 62%)` }}
      className={cn("hien-vao flex min-w-0 items-center gap-3 rounded-2xl border bg-card p-3.5 text-left transition-all", onClick && "the-nhac hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring")}>
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white" style={{ background: mau }}><Ic className="h-6 w-6" /></span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[0.6875rem] font-semibold uppercase tracking-wide text-muted-foreground">{ten}</span>
        <span className="flex items-baseline gap-1.5">
          <span className={cn("truncate text-[1.65rem] font-bold leading-tight tabular-nums tracking-tight", CHU[tone])}><SoDem value={giaTri} /></span>
          {donVi && <span className="shrink-0 text-xs text-muted-foreground">{donVi}</span>}
        </span>
        {doi !== undefined ? <Delta doi={doi} tot={tot} diem={diem} nhan={nhanDoi || "so kỳ trước"} /> : null}
        {phu && <span className="block truncate text-[0.6875rem] text-muted-foreground" title={phu}>{phu}</span>}
      </span>
    </Tag>
  );
}

// Khối có tiêu đề (không có nút phóng to)
export const Khoi = ({ ten, phu, children, className }) => (
  <section className={cn("flex min-w-0 flex-col rounded-2xl border bg-card p-3.5", className)}>
    <div className="mb-2"><h3 className="text-[0.8125rem] font-bold uppercase tracking-wide">{ten}</h3>{phu && <div className="truncate text-[0.6875rem] text-muted-foreground">{phu}</div>}</div>
    {children}
  </section>
);
const Dong = ({ ten, gt, phu, mau }) => (
  <div className="flex items-baseline justify-between gap-2 border-b border-border/50 py-1.5 text-[0.8125rem] last:border-0">
    <span className="text-muted-foreground">{ten}</span>
    <span className="flex items-baseline gap-1.5"><b className={cn("tabular-nums", mau)}>{gt}</b>{phu && <span className="w-14 text-right text-[0.6875rem] text-muted-foreground tabular-nums">{phu}</span>}</span>
  </div>
);
// Ô nhỏ của khối "Theo dõi và cần xử lý": biểu tượng, nhãn, số lớn
export function O({ icon: Ic, mau, ten, gt, onClick }) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick} className="flex min-w-0 items-center gap-2 rounded-xl border bg-background/40 p-2 text-left transition-colors hover:bg-accent/50 disabled:cursor-default">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white" style={{ background: mau }}><Ic className="h-[18px] w-[18px]" /></span>
      <span className="min-w-0"><span className="block truncate text-[0.625rem] leading-tight text-muted-foreground">{ten}</span><span className="block text-lg font-bold leading-tight tabular-nums">{gt}</span></span>
    </button>
  );
}
// Một ô của dải tỉ lệ ở đáy
export function Ti({ icon: Ic, mau, ten, gt, phu, tone }) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 px-3 py-2">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white" style={{ background: mau }}><Ic className="h-[18px] w-[18px]" /></span>
      <span className="min-w-0"><span className="block truncate text-[0.6875rem] text-muted-foreground">{ten}</span><span className={cn("block text-xl font-bold leading-tight tabular-nums", CHU[tone])}>{gt}</span><span className="block truncate text-[0.625rem] text-muted-foreground">{phu}</span></span>
    </div>
  );
}


// Tồn theo loại hàng (anh Sỹ 07/12/2026, thay biểu đồ Cơ cấu sản lượng): mỗi hàng đang chứa trong kho một dòng: tồn hiện tại so với sức chứa và DỰ BÁO SỐ NGÀY ĐẦY nếu không xuất
// (còn trống ÷ nhập mỗi ngày, nhập theo kế hoạch hoặc bình quân 30 ngày, KHÔNG trừ xuất; `duBaoDay` ở lib/tonLoaiHang.js, cùng số với bảng "Dự báo tồn" của Khai thác kho bãi).
const theoHang = (h) => h;
const ngayVN = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "");
function TonLoaiHang({ kho }) {
  const { D } = useApp();
  const keHoachSX = useKeHoachSanXuat();
  const ds = useMemo(() => {
    const mot = (loai) => duBaoDay({ kho, loai, nhomOf: theoHang, giaoDich: D.giaoDich || [], keHoach: D.khoKeHoach || [], keHoachSX, now: D.now });
    return [...mot("thanh_pham"), ...mot("nguyen_lieu")].filter((x) => x.ton > 1e-6 || x.sucChua > 0)
      .sort((a, b) => (b.lapDay ?? -1) - (a.lapDay ?? -1) || b.ton - a.ton); // hàng ĐẦY hơn xếp trên (anh Sỹ 07/12/2026); chưa có sức chứa thì xuống cuối, theo tồn
  }, [kho, D.giaoDich, D.khoKeHoach, keHoachSX, D.now]);
  if (!ds.length) return <ChuaCo>Chưa có tồn kho.</ChuaCo>;
  const nhan = (x) => {
    if (x.trangThai === "da_day") return ["Đã đầy", "text-bad"];
    if (x.trangThai === "thieu_suc_chua") return ["Chưa có sức chứa", "text-muted-foreground"];
    if (x.trangThai === "khong_nhap") return ["Không có nhập: chưa đầy", "text-muted-foreground"];
    return [`Đầy sau ${so(Math.ceil(x.ngayDay), 0)} ngày · ${ngayVN(x.ngayDuKien)}`, x.trangThai === "gap" ? "text-bad" : x.trangThai === "chu_y" ? "text-warn" : "text-ok"];
  };
  const mauThanh = (l) => (l == null ? XANH : l >= NGUONG.khoDo ? HONG : l >= NGUONG.khoVang ? CAM : LUC);
  return (
    <ul className="grid gap-2.5 py-0.5">
      {ds.map((x) => {
        const [chu, lop] = nhan(x), tyLe = x.lapDay != null ? Math.min(1, x.lapDay) : 0;
        return (
          <li key={x.k} className="grid gap-1" title={x.sucChua > 0 ? `Sức chứa ${so(x.sucChua, 0)} t · còn trống ${so(x.conTrong, 0)} t · nhập ${so(x.nhapNgay, 0)} t/ngày (${x.nguonNhap === "ke_hoach" ? "kế hoạch nhập kho" : x.nguonNhap === "san_xuat" ? "kế hoạch sản xuất chia đều" : "bình quân 30 ngày"})` : undefined}>
            <div className="flex items-baseline gap-2 text-[0.8125rem]">
              <span className="min-w-0 flex-1 truncate font-medium">{x.ten}</span>
              <span className="shrink-0 tabular-nums text-muted-foreground">{so(x.ton, 0)} t{x.lapDay != null ? ` · ${pct(x.lapDay, 0)}` : ""}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${x.sucChua > 0 ? Math.max(2, tyLe * 100) : 0}%`, background: mauThanh(x.lapDay) }} /></div>
            <div className={cn("text-[0.6875rem] font-medium", lop)}>{chu}</div>
          </li>);
      })}
    </ul>
  );
}

export default function DashboardCEO({ kyInfo, cang, vt, cC, cV, tdC, tdV, soSanh, cb, cbT, khoK, kho, tbm, nangLuc, vanDe, coCang, coKho, coTB, onCuon, go, onMoVanDe, tongCanhBao, onXemCanhBao }) {
  const [hetVanDe, setHetVanDe] = useState(false);
  const sl = !!(cC && cV && tdC && tdV);
  const huong = useMemo(() => { const m = { nhap: 0, xuat: 0, phuc_vu_cang: 0, phuc_vu_san_xuat: 0 }; if (cang) for (const [k, v] of tongTheoNhom(kyInfo, cang, "cang", (x) => x.huong)) m[k] = (m[k] || 0) + v.tt; if (vt) for (const [k, v] of tongTheoNhom(kyInfo, vt, "van_tai", (x) => x.huong)) m[k] = (m[k] || 0) + v.tt; return m; }, [kyInfo, cang, vt]);
  // Sản lượng theo nhóm hàng (sản lượng thực tế qua cảng) SO VỚI KẾ HOẠCH của kỳ (anh Sỹ 12/12/2026: trước là tỉ trọng trong tổng nên HRC hiện 16,6% là sai nghĩa).
  // Gom khóa theo chữ KHÔNG hoa thường / dấu (plain) để thực tế "HRC" và mục tiêu "Hrc" cùng một dòng, không để mục tiêu tách khỏi thực tế; tên hiển thị lấy từ mục tiêu trước.
  const theoNhom = useMemo(() => {
    if (!cang) return [];
    const tenHienThi = new Map();
    for (const r of [...(cang.mucTieu || []), ...(cang.mucTieuKy || []), ...(cang.thucTe || [])]) { const t = String(r.loai_hang ?? "").trim(), k = plain(t); if (k && !tenHienThi.has(k)) tenHienThi.set(k, t); }
    return [...tongTheoNhom(kyInfo, cang, "cang", (x) => plain(x.loai))].map(([k, v]) => ({ ten: tenHienThi.get(k) || "(chưa ghi)", tt: v.tt, mt: v.mt }))
      .filter((x) => x.tt > 0 || x.mt > 0).sort((a, b) => b.tt - a.tt || b.mt - a.mt) // nhóm có kế hoạch mà chưa có sản lượng vẫn hiện (0%); xếp theo sản lượng giảm dần
      .map((x) => ({ ...x, tyLe: x.mt > 0 ? x.tt / x.mt : null }));
  }, [kyInfo, cang]);
  // Cơ cấu kho theo loại (hàng kiện / hàng rời): tồn, sức chứa
  const cocauKho = useMemo(() => {
    if (!kho) return null;
    const mot = (loai) => { const dong = kho.dong.filter((d) => d.loai === loai), ten = new Set(dong.map((d) => d.ten_bai)); return { ton: dong.reduce((s, d) => s + d.ton, 0), suc: kho.bai.filter((b) => ten.has(b.ten_bai)).reduce((s, b) => s + (b.sucChua || 0), 0) }; };
    return { kien: mot("thanh_pham"), roi: mot("nguyen_lieu") };
  }, [kho]);

  const diemC = cC?.diem || [], diemV = cV?.diem || [];
  const optThoiGian = {
    grid: { left: 4, right: 10, top: 34, bottom: 0, containLabel: true }, legend: { top: 0, itemWidth: 12, itemHeight: 6, icon: "roundRect", textStyle: { fontSize: 10 } },
    tooltip: { trigger: "axis", valueFormatter: (v) => (v == null ? "—" : `${so(v)} t`) },
    xAxis: { type: "category", data: diemC.map((o) => o.nhan), axisLabel: { fontSize: 10, hideOverlap: true } }, yAxis: { type: "value", axisLabel: { fontSize: 10, formatter: nghin } },
    series: [
      { name: "Qua cảng", type: "bar", barMaxWidth: 14, itemStyle: { color: XANH, borderRadius: [3, 3, 0, 0] }, data: diemC.map((o) => r2(o.tt)) },
      { name: "Vận tải", type: "line", smooth: true, showSymbol: false, lineStyle: { width: 2.2, color: CAM }, itemStyle: { color: CAM }, data: diemV.map((o) => r2(o.tt)) },
    ],
  };

  const khan = vanDe.filter((x) => x.muc === "bad").length;
  const tauCho = cb?.dangCho ?? 0;
  const baiVuot = khoK?.baiVuot ?? 0;
  const thieuXe = nangLuc ? nangLuc.filter((x) => x.thieu > 0).length : null;

  // Dải tỉ lệ ở đáy
  const dat = (td) => (td?.dat != null ? pct(td.dat, 1) : "—");
  return (
    <div className="grid gap-3">
      {/* ===== 9 thẻ chỉ số ===== */}
      {/* Hai hàng thẻ bằng nhau về bề rộng: hàng trên 5 thẻ, hàng dưới 4 thẻ (mỗi thẻ rộng hơn để lấp đủ hàng) */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-none xl:grid-flow-col xl:auto-cols-fr">
        {coCang && <The icon={Ship} mau={XANH} ten="Sản lượng qua cảng" giaTri={sl ? so(tdC.tt, 0) : "—"} donVi="t" doi={soSanh?.c} phu={sl ? `Nhập ${t0(huong.nhap)} · Xuất ${t0(huong.xuat)} t` : "Đang tải…"} onClick={() => onCuon("mang-sl")} />}
        {coCang && <The icon={Target} mau={CAM} ten="Đạt mục tiêu cảng" giaTri={tdC?.dat != null ? pct(tdC.dat, 1) : "—"} tone={tdC?.tone} phu={tdC?.mt ? `${nghin(tdC.tt)} / ${nghin(tdC.mt)} t${tdC.duBaoDat != null && !tdC.xong ? ` · dự báo ${pct(tdC.duBaoDat)}` : ""}` : "Chưa đặt mục tiêu"} onClick={() => onCuon("mang-sl")} />}
        {coCang && <The icon={Truck} mau={LUC} ten="Sản lượng vận tải" giaTri={sl ? so(tdV.tt, 0) : "—"} donVi="t" doi={soSanh?.v} phu={sl ? `PVC ${t0(huong.phuc_vu_cang)} · PVSX ${t0(huong.phuc_vu_san_xuat)} t` : "Đang tải…"} onClick={() => onCuon("mang-sl")} />}
        {coCang && <The icon={Target} mau={CAM} ten="Đạt mục tiêu vận tải" giaTri={tdV?.dat != null ? pct(tdV.dat, 1) : "—"} tone={tdV?.tone} phu={tdV?.mt ? `${nghin(tdV.tt)} / ${nghin(tdV.mt)} t${tdV.duBaoDat != null && !tdV.xong ? ` · dự báo ${pct(tdV.duBaoDat)}` : ""}` : "Chưa đặt mục tiêu"} onClick={() => onCuon("mang-sl")} />}
        {coCang && cb && <The icon={Anchor} mau={TIM} ten="Tàu đang làm hàng" giaTri={`${cb.dangLam}`} donVi="tàu" tone={cb.dangCho > 2 ? "warn" : undefined} phu={`${cb.dangCho} chờ bến · ${cb.dangO} ở bến · ${cb.sapDen} sắp đến`} onClick={() => onCuon("mang-cb")} />}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-none xl:grid-flow-col xl:auto-cols-fr">
        {coCang && cb && <The icon={IcGauge} mau={LAM} ten="Tỉ lệ chiếm bến (BOR)" giaTri={cb.bor != null ? pct(cb.bor, 1) : pct(cb.borCaKy, 1)} tone={cb.bor != null ? toneNguong(cb.bor, NGUONG.borVang, NGUONG.borDo, false) : undefined}
          doi={cb.bor != null && cbT?.bor != null ? cb.bor - cbT.bor : undefined} diem tot="cao" phu={`${cb.soBen} bến · cả kỳ ${pct(cb.borCaKy, 1)}`} onClick={() => onCuon("mang-cb")} />}
        {coCang && cb && <The icon={Hourglass} mau={HONG} ten="Chờ bến trung bình" giaTri={cb.choTB != null ? gio1(cb.choTB) : "—"} tone={toneNguong(cb.choTB, NGUONG.choVang, NGUONG.choDo, false)} phu={cb.choTB != null ? `Lâu nhất ${gio1(cb.choMax)} · ${cb.soTauCho} tàu` : "Chưa có tàu cập trong kỳ"} onClick={() => onCuon("mang-cb")} />}
        {coKho && khoK && <The icon={Boxes} mau={CAM} ten="Tồn kho" giaTri={so(khoK.ton, 0)} donVi="t" tone={toneNguong(khoK.lap, NGUONG.khoVang, NGUONG.khoDo, false)} phu={khoK.lap != null ? `Lấp đầy ${pct(khoK.lap, 1)}${khoK.baiVuot ? ` · ${khoK.baiVuot} bãi vượt sức chứa` : ""}` : "Chưa khai báo sức chứa"} onClick={() => onCuon("mang-kho")} />}
        {coTB && tbm && <The icon={Wrench} mau={LUC} ten="Xe sẵn sàng" giaTri={tbm.xe.rateHT != null ? pct(tbm.xe.rateHT, 1) : "—"} tone={toneNguong(tbm.xe.rateHT, tbm.ss, tbm.red)} phu={`${tbm.sx.ready}/${tbm.sx.tong} xe${tbm.cau ? ` · cẩu ${tbm.sc.ready}/${tbm.sc.tong}` : ""} · ${tbm.sx.hong + tbm.sc.hong} hỏng`} onClick={() => onCuon("mang-tb")} />}
      </div>

      {/* ===== 3 biểu đồ ===== */}
      {(coCang || coKho) && (
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr))]">
          {coKho && kho ? (
            <Khung cao={CAO} ten="Tồn theo loại hàng" phu="tồn hiện tại và dự báo số ngày đầy nếu không xuất"><TonLoaiHang kho={kho} /></Khung>
          ) : <Khung cao={CAO} ten="Tồn theo loại hàng" phu="cần quyền Khai thác kho bãi"><ChuaCo>Chưa có số liệu kho.</ChuaCo></Khung>}
          {coCang && <Khung cao={CAO} ten="Sản lượng theo thời gian" phu={`${kyInfo.nhan} · cột = qua cảng, đường = vận tải`}>
            {sl ? <EChart height={250} option={optThoiGian} /> : <ChuaCo>Đang tải sản lượng…</ChuaCo>}
          </Khung>}
          {coCang && <Khung cao={CAO} ten="Sản lượng theo nhóm hàng" phu={`${kyInfo.nhan} · qua cảng, % so với kế hoạch`}>
            {theoNhom.length ? (
              <ul className="grid gap-3 py-1">
                {theoNhom.map((x, i) => (
                  <li key={x.ten} className="grid gap-1">
                    <div className="flex items-center gap-2 text-[0.8125rem]">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[0.6875rem] font-bold text-white" style={{ background: MAU_LAT[i % MAU_LAT.length] }}>{plain(x.ten).slice(0, 1).toUpperCase()}</span>
                      <span className="min-w-0 flex-1 truncate font-medium">{x.ten}</span>
                      <span className="shrink-0 text-[0.6875rem] text-muted-foreground tabular-nums">{so(x.tt, 0)} t</span>
                      <span className="shrink-0 text-[0.6875rem] text-muted-foreground tabular-nums" title="Kế hoạch của kỳ">/ {x.mt > 0 ? `${so(x.mt, 0)} t` : "chưa có KH"}</span>
                      <b className={cn("w-14 shrink-0 text-right tabular-nums", x.tyLe != null && x.tyLe >= 1 && "text-ok")}>{x.tyLe != null ? pct(x.tyLe, 1) : "—"}</b>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full" style={{ width: `${x.tyLe != null ? Math.min(100, Math.max(2, x.tyLe * 100)) : 0}%`, background: MAU_LAT[i % MAU_LAT.length] }} /></div>
                  </li>))}
              </ul>) : <ChuaCo>{cang ? "Chưa có sản lượng thực tế trong kỳ." : "Đang tải sản lượng…"}</ChuaCo>}
          </Khung>}
        </div>)}

      {/* ===== 3 khối: cơ cấu kho · tàu và bến · theo dõi và cần xử lý ===== */}
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))]">
        {coKho && khoK && cocauKho && (
          <Khoi ten="Cơ cấu kho" phu="tồn, sức chứa và mức lấp đầy">
            <Dong ten="Hàng kiện (thành phẩm)" gt={`${so(cocauKho.kien.ton, 0)} t`} phu={khoK.ton ? pct(cocauKho.kien.ton / khoK.ton, 1) : ""} />
            <Dong ten="Hàng rời" gt={`${so(cocauKho.roi.ton, 0)} t`} phu={khoK.ton ? pct(cocauKho.roi.ton / khoK.ton, 1) : ""} />
            <Dong ten="Tổng tồn" gt={`${so(khoK.ton, 0)} t`} />
            <Dong ten="Sức chứa" gt={khoK.suc ? `${so(khoK.suc, 0)} t` : "—"} />
            <Dong ten="Tỉ lệ lấp đầy" gt={khoK.lap != null ? pct(khoK.lap, 1) : "—"} mau={CHU[toneNguong(khoK.lap, NGUONG.khoVang, NGUONG.khoDo, false)]} />
            <Dong ten={`Tồn trên ${NGUONG.tonLauNgay} ngày`} gt={`${so(khoK.tonLau, 0)} t`} phu={khoK.ton ? pct(khoK.tonLau / khoK.ton, 1) : ""} mau={khoK.tonLau > 0 ? "text-warn" : undefined} />
          </Khoi>)}
        {coCang && cb && (
          <Khoi ten="Tàu và cầu bến" phu={`${kyInfo.nhan} · theo lịch cầu bến`}>
            <Dong ten="Đang làm hàng" gt={cb.dangLam} />
            <Dong ten="Đang chờ bến" gt={cb.dangCho} mau={cb.dangCho > 2 ? "text-warn" : undefined} />
            <Dong ten="Đang ở bến" gt={cb.dangO} />
            <Dong ten="Sắp đến (7 ngày)" gt={cb.sapDen} />
            <Dong ten="Tàu cập / rời đến nay" gt={`${cb.capDen} / ${cb.roiDen}`}  />
            <Dong ten="Thời gian tàu ở bến TB" gt={gio1(cb.oBenTB)} />
          </Khoi>)}
        <Khoi ten="Theo dõi và cần xử lý" phu={khan ? `${khan} việc khẩn · ${vanDe.length - khan} cần chú ý` : vanDe.length ? `${vanDe.length} việc cần chú ý` : "Mọi chỉ số trong ngưỡng an toàn"}>
          <div className="grid grid-cols-2 gap-2">
            <O icon={Siren} mau={HONG} ten="Việc khẩn" gt={khan} onClick={vanDe.length ? () => setHetVanDe(true) : undefined} />
            <O icon={TriangleAlert} mau={CAM} ten="Cần chú ý" gt={vanDe.length - khan} onClick={vanDe.length ? () => setHetVanDe(true) : undefined} />
            {coCang && cb && <O icon={Ship} mau={XANH} ten="Tàu chờ bến" gt={tauCho} onClick={() => onCuon("mang-cb")} />}
            {coKho && <O icon={Package} mau={TIM} ten="Bãi vượt sức chứa" gt={baiVuot} onClick={() => onCuon("mang-kho")} />}
            {coTB && tbm && <O icon={Wrench} mau={HONG} ten="Thiết bị đang hỏng" gt={tbm.sx.hong + tbm.sc.hong} onClick={() => go("thiet-bi/su-kien")} />}
            {coTB && thieuXe != null && <O icon={Activity} mau={LAM} ten="Đội thiếu xe" gt={thieuXe} onClick={() => onCuon("mang-tb")} />}
          </div>
          {hetVanDe && vanDe.length > 0 && (
            <ul className="mt-2 grid max-h-52 gap-1 overflow-y-auto pr-1 [scrollbar-width:thin]">
              {vanDe.map((x, i) => (
                <li key={i}><button type="button" onClick={() => onMoVanDe(x)} className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-accent/60">
                  <span className={cn("mt-1 h-2 w-2 shrink-0 rounded-full", x.muc === "bad" ? "bg-bad" : "bg-warn")} /><span className="min-w-0 flex-1">{x.nd}</span><ChevronRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                </button></li>))}
            </ul>)}
          <div className="mt-2 flex items-center gap-3 text-[0.6875rem]">
            {vanDe.length > 0 && <button type="button" onClick={() => setHetVanDe((o) => !o)} className="text-primary hover:underline">{hetVanDe ? "Thu gọn danh sách" : `Xem danh sách (${vanDe.length})`}</button>}
            {tongCanhBao > 0 && <button type="button" onClick={onXemCanhBao} className="ml-auto text-muted-foreground hover:text-primary hover:underline">Chuông cảnh báo ({tongCanhBao})</button>}
          </div>
        </Khoi>
      </div>

      {/* ===== Dải 6 tỉ lệ ở đáy ===== */}
      <div className="grid divide-border/60 rounded-2xl border bg-card [grid-template-columns:repeat(auto-fit,minmax(170px,1fr))] sm:divide-x">
        {coCang && <Ti icon={Percent} mau={TIM} ten="Đạt mục tiêu cảng" gt={dat(tdC)} tone={tdC?.tone} phu={tdC?.mt ? `${nghin(tdC.tt)} / ${nghin(tdC.mt)} t` : "chưa đặt mục tiêu"} />}
        {coCang && <Ti icon={Target} mau={CAM} ten="Đạt mục tiêu vận tải" gt={dat(tdV)} tone={tdV?.tone} phu={tdV?.mt ? `${nghin(tdV.tt)} / ${nghin(tdV.mt)} t` : "chưa đặt mục tiêu"} />}
        {coCang && cb && <Ti icon={IcGauge} mau={LAM} ten="Chiếm bến" gt={cb.bor != null ? pct(cb.bor, 1) : "—"} tone={cb.bor != null ? toneNguong(cb.bor, NGUONG.borVang, NGUONG.borDo, false) : undefined} phu={`${cb.soBen} bến`} />}
        {coKho && khoK && <Ti icon={Boxes} mau={CAM} ten="Lấp đầy kho" gt={khoK.lap != null ? pct(khoK.lap, 1) : "—"} tone={toneNguong(khoK.lap, NGUONG.khoVang, NGUONG.khoDo, false)} phu={`tồn ${nghin(khoK.ton)} t`} />}
        {coTB && tbm && <Ti icon={Truck} mau={LUC} ten="Xe sẵn sàng" gt={tbm.xe.rateHT != null ? pct(tbm.xe.rateHT, 1) : "—"} tone={toneNguong(tbm.xe.rateHT, tbm.ss, tbm.red)} phu={`${tbm.sx.ready}/${tbm.sx.tong} xe`} />}
        {coKho && khoK && <Ti icon={Hourglass} mau={HONG} ten="Tồn lâu / tổng tồn" gt={khoK.ton ? pct(khoK.tonLau / khoK.ton, 1) : "—"} tone={khoK.ton && khoK.tonLau / khoK.ton >= 0.1 ? "warn" : "ok"} phu={`trên ${NGUONG.tonLauNgay} ngày`} />}
      </div>
    </div>
  );
}
