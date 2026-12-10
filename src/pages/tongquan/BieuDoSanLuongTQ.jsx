import { useMemo, useState } from "react";
import EChart from "@/components/EChart";
import { useApp } from "@/store";
import { so, pct, r2 } from "@/lib/format";
import { NativeSelect } from "@/components/ui/input";
import { cangCuaChuyen, KHONG_CANG } from "@/lib/cangTrucThuoc";
import { useKhaiThacTau } from "../cang/KhaiThacTau";
import { tongTheoCang, thangCuaKy } from "@/lib/khaiThacTau";
import { NHOM, tenDonVi } from "@/lib/sanLuongTT";
import { tongTheoNhom, chuoiKy } from "@/lib/bieuDoSanLuong";
import { MAU } from "./khung";
import { Khung, ChuaCo, Chon, nghin } from "./khungBD";

// Mảng Sản lượng của Tổng quan (anh Sỹ chốt 11/2026, đổi tên và bố cục 22/11/2026): 7 biểu đồ, mỗi biểu đồ một khung CỐ ĐỊNH chiều cao (CAO), dài thì cuộn trong khung:
//   Hàng cơ cấu: Cơ cấu sản lượng qua Cảng (loại hàng) · Cơ cấu sản lượng vận tải (theo đơn vị) · Cơ cấu sản lượng theo đơn vị Cảng (cảng trực thuộc)
//   Tiến độ Nhập/Xuất Cảng (xem từng hướng, theo nhóm hàng) · Tiến độ vận tải (theo đội xe, lọc hướng và đơn vị) · Lũy kế sản lượng qua Cảng · Lũy kế sản lượng vận tải
//   Cơ cấu theo đơn vị Cảng tính từ KL các chuyến tàu đã rời bến trong kỳ, cảng = cột "Cảng trực thuộc" của bến chuyến cập (Danh mục › Cầu bến › Danh sách bến).
export const CAO = 350;
const base = { grid: { left: 4, right: 10, top: 30, bottom: 0, containLabel: true }, legend: { top: 0, itemWidth: 12, itemHeight: 6, icon: "roundRect", textStyle: { fontSize: 10 } } };
const truc = { type: "value", axisLabel: { fontSize: 10, formatter: nghin } };
const MAU_T = { ok: MAU.ok, warn: MAU.warn, bad: MAU.bad };
const MAU_HUONG = { nhap: MAU.info, xuat: MAU.tim, phuc_vu_cang: MAU.info, phuc_vu_san_xuat: "#ec4899" };
const MAU_LAT = ["#6366f1", "#14b8a6", "#38bdf8", "#f59e0b", "#a78bfa", "#ec4899", "#f97316", "#22c55e", "#94a3b8"];
const chieuCao = (n) => Math.max(250, 40 + n * 36);

// Biểu đồ lũy kế theo thời gian: mỗi hướng hai đường, lũy kế kế hoạch (nét đứt) và lũy kế thực tế (nét liền). Cảng: nhập, xuất; vận tải: phục vụ cảng, phục vụ sản xuất
const TEN_NGAN = { nhap: "Nhập", xuat: "Xuất", phuc_vu_cang: "PVC", phuc_vu_san_xuat: "PVSX" }; // chú thích ghi tắt: "Nhập - KH", "PVC - TT"…
function optLuyKe(cs) { // cs: [[huong, chuoiKy của riêng hướng đó]]
  const diem = cs[0][1].diem, series = [];
  for (const [h, c] of cs) {
    const mau = MAU_HUONG[h] || MAU.primary;
    series.push({ name: `${TEN_NGAN[h] || h} - KH`, type: "line", showSymbol: false, data: c.diem.map((o) => r2(o.lkMt)), itemStyle: { color: mau }, lineStyle: { width: 2, type: "dashed", color: mau } });
    series.push({ name: `${TEN_NGAN[h] || h} - TT`, type: "line", showSymbol: false, connectNulls: false, data: c.diem.map((o) => (o.lkTt == null ? null : r2(o.lkTt))), itemStyle: { color: mau }, lineStyle: { width: 3, color: mau }, areaStyle: { color: mau, opacity: 0.07 } });
  }
  return {
    ...base, grid: { ...base.grid, top: 56, right: 8 }, tooltip: { trigger: "axis", valueFormatter: (v) => (v == null ? "—" : `${so(v)} t`) },
    xAxis: { type: "category", data: diem.map((o) => o.nhan), axisLabel: { fontSize: 10, hideOverlap: true } }, yAxis: truc, series,
  };
}

// Cột ngang so kế hoạch với lũy kế thực hiện của từng nhóm
const optNhom = (ds) => ({
  grid: { left: 4, right: 52, top: 26, bottom: 0, containLabel: true },
  legend: { top: 0, itemWidth: 12, itemHeight: 6, icon: "roundRect", textStyle: { fontSize: 10 } },
  tooltip: { axisPointer: { type: "shadow" }, valueFormatter: (v) => `${so(v)} t` },
  xAxis: { type: "value", axisLabel: { fontSize: 10, formatter: nghin } },
  yAxis: { type: "category", inverse: true, data: ds.map((d) => d.ten), axisLabel: { fontSize: 10, width: 100, overflow: "truncate" } },
  series: [
    { name: "Kế hoạch", type: "bar", barMaxWidth: 9, barGap: "45%", itemStyle: { color: MAU.xam, opacity: 0.5 }, data: ds.map((d) => r2(d.mt)) },
    { name: "Lũy kế thực tế", type: "bar", barMaxWidth: 9, itemStyle: { color: MAU.primary }, label: { show: true, position: "right", fontSize: 10, distance: 4, formatter: (p) => (ds[p.dataIndex].mt ? pct(ds[p.dataIndex].tt / ds[p.dataIndex].mt) : "") }, data: ds.map((d) => r2(d.tt)) },
  ],
});

// Bánh vòng cơ cấu (top 8, còn lại gộp "Khác"); số tổng ở giữa
export function BanhVong({ ds }) {
  const tong = ds.reduce((s, d) => s + d.value, 0), top = ds.slice(0, 8), khac = ds.slice(8).reduce((s, d) => s + d.value, 0);
  const data = [...top, ...(khac > 0 ? [{ name: "Khác", value: r2(khac) }] : [])].map((d, i) => ({ ...d, itemStyle: { color: MAU_LAT[i % MAU_LAT.length] } }));
  return (
    <div className="relative">
      <EChart height={268} option={{
        tooltip: { trigger: "item", formatter: (p) => `${p.marker}${p.name}: <b>${so(p.value)} t</b> (${pct(p.value / tong, 1)})` }, legend: { type: "scroll", bottom: 0, itemWidth: 10, itemHeight: 8, textStyle: { fontSize: 10 } },
        series: [{ type: "pie", radius: ["46%", "70%"], center: ["50%", "45%"], label: { show: false }, data }],
      }} />
      <div className="pointer-events-none absolute left-1/2 top-[45%] -translate-x-1/2 -translate-y-1/2 text-center leading-tight"><div className="text-lg font-semibold tabular-nums">{nghin(tong)}</div><div className="text-[0.6875rem] text-muted-foreground">tấn</div></div>
    </div>
  );
}

// Khối lượng theo cảng (anh Sỹ 09/12/2026, SQL 33): lấy từ bảng "Khai thác theo tàu" (Kế hoạch tổng hợp › Sản lượng thực tế › tab Khai thác theo tàu), KHÔNG còn lấy
// khối lượng chuyến tàu trên Linetime. Mỗi dòng: tàu · nhập / xuất · nhóm hàng · bến · kg của THÁNG chốt khối lượng; cảng = cột "Cảng trực thuộc" của bến.
// Kỳ nhiều tháng (quý, năm) cộng các tháng; kỳ ngắn hơn tháng (tuần) lấy phần ngày của tháng nằm trong kỳ.
// huong "" = cả hai; loaiLoc = nhóm hàng ("" = mọi loại). Trả undefined (đang tải) · null (chưa có cột Cảng trực thuộc) · { chuaSql: true } (chưa chạy SQL 33) · { ds: [{ ten, tong, loai: Map }], dsLoai }.
export function useTheoCang(kyInfo, huong, loaiLoc = "") {
  const { D } = useApp();
  const { thangs, tyLe } = useMemo(() => thangCuaKy(kyInfo.tu, kyInfo.den), [kyInfo.tu, kyInfo.den]);
  const rows = useKhaiThacTau(thangs);
  return useMemo(() => {
    const cang = cangCuaChuyen(D.dmCot, D.berths);
    if (!cang) return null;
    if (rows === undefined) return undefined;
    if (rows === null) return { chuaSql: true, ds: [], dsLoai: [] };
    return tongTheoCang(rows, (r) => cang({ ben_ma: r.ben_ma }), { huong, loaiLoc, tyLe, khongCang: KHONG_CANG });
  }, [rows, D.dmCot, D.berths, huong, loaiLoc, tyLe]);
}
// Khung "Cơ cấu sản lượng theo đơn vị Cảng" (Mục tiêu sản lượng và Tổng quan): lọc hướng và nhóm hàng; ghi chú khối lượng lấy từ đâu
export function CoCauTheoCang({ kyInfo, cao }) {
  const [h, setH] = useState(""), [loai, setLoai] = useState("");
  const r = useTheoCang(kyInfo, h, loai);
  return (
    <Khung cao={cao} ten="Cơ cấu sản lượng theo đơn vị Cảng" phu={`${kyInfo.nhan} · KL khai thác theo tàu`}
      bo={<><NativeSelect className="h-6 w-36 text-[0.6875rem]" value={r?.dsLoai?.includes(loai) ? loai : ""} onChange={(e) => setLoai(e.target.value)} placeholder="Mọi nhóm hàng" options={r?.dsLoai || []} aria-label="Lọc theo nhóm hàng" /><Chon gt={h} dat={setH} ds={[["", "Tổng"], ["nhap", "Nhập"], ["xuat", "Xuất"]]} /></>}>
      {r === undefined ? <ChuaCo>Đang tải…</ChuaCo> : r === null ? CHUA_CO_CANG : r.chuaSql ? <ChuaCo>Chưa có bảng khai thác theo tàu: quản trị chạy <b>sql/33_khai_thac_tau.sql</b> trong Supabase.</ChuaCo> : r.ds.length ? <BanhVong ds={r.ds.map((o) => ({ name: o.ten, value: r2(o.tong) }))} cao={Math.max(150, cao - 120)} /> : <ChuaCo>Chưa nhập khối lượng khai thác theo tàu trong kỳ{loai ? ` với nhóm hàng ${loai}` : ""}. Nhập ở Kế hoạch tổng hợp › Sản lượng thực tế › Khai thác theo tàu.</ChuaCo>}
      <div className="mt-1 truncate text-[0.6875rem] leading-tight text-muted-foreground" title="Khối lượng lấy từ bảng Khai thác theo tàu (Sản lượng thực tế › tab Khai thác theo tàu), tính theo tháng chốt khối lượng; cảng theo bến của từng tàu (Danh mục › Cầu bến › Cảng trực thuộc).">Nguồn: bảng Khai thác theo tàu · cảng theo bến của tàu</div>
    </Khung>
  );
}
export const CHUA_CO_CANG = <ChuaCo>Chưa có cột <b>Cảng trực thuộc</b>: vào Danh mục › Cầu bến › Danh sách bến, bấm Thêm cột rồi ghi cảng cho từng bến.</ChuaCo>;

const bo = (gt, dat, nhom) => <Chon gt={gt} dat={dat} ds={[["", "Tổng"], ...NHOM[nhom].huong]} />;

// cang / vt: dữ liệu đã tải (mục tiêu + thực tế); tdC, tdV: tienDoSanLuong (dòng tóm tắt)
export default function BieuDoSanLuongTQ({ kyInfo, cang, vt, tdC, tdV }) {
  const [hCoCau, setHCoCau] = useState(""), [hDV, setHDV] = useState(""), [hLoai, setHLoai] = useState("nhap"), [hDoi, setHDoi] = useState(""), [dvDoi, setDvDoi] = useState("");
  const coCauCang = useMemo(() => [...tongTheoNhom(kyInfo, cang, "cang", (x) => x.loai, (x) => !hCoCau || x.huong === hCoCau)].map(([k, v]) => ({ name: k, value: r2(v.tt) })).filter((d) => d.value > 0).sort((a, b) => b.value - a.value), [kyInfo, cang, hCoCau]);
  const coCauDV = useMemo(() => [...tongTheoNhom(kyInfo, vt, "van_tai", (x) => x.donVi, (x) => !hDV || x.huong === hDV)].map(([k, v]) => ({ name: tenDonVi(k), value: r2(v.tt) })).filter((d) => d.value > 0).sort((a, b) => b.value - a.value), [kyInfo, vt, hDV]);
  // Tiến độ nhập / xuất cảng: chỉ xem MỘT hướng (không có "Tổng"), trục dọc chỉ ghi loại hàng
  const theoLoai = useMemo(() => [...tongTheoNhom(kyInfo, cang, "cang", (x) => x.loai, (x) => x.huong === hLoai)].map(([k, v]) => ({ ...v, ten: k || "(chưa ghi)" })).sort((a, b) => a.ten.localeCompare(b.ten, "vi")), [kyInfo, cang, hLoai]);
  const lonDV = (x) => !dvDoi || (dvDoi === "hoa_phat" ? x.donVi === "hoa_phat" : x.donVi !== "hoa_phat"); // Thuê ngoài gồm cả số cũ theo từng nhà thầu (nt:<tên>)
  const theoDoi = useMemo(() => [...tongTheoNhom(kyInfo, vt, "van_tai", (x) => x.loai, (x) => (!hDoi || x.huong === hDoi) && lonDV(x))].map(([k, v]) => ({ ...v, ten: k || "(chưa ghi)" })).sort((a, b) => b.tt - a.tt), [kyInfo, vt, hDoi, dvDoi]); // eslint-disable-line react-hooks/exhaustive-deps
  const luyKe = (du, nhom) => NHOM[nhom].huong.map(([h]) => [h, chuoiKy(kyInfo, du, nhom, { loc: (x) => x.huong === h })]);
  const csC = useMemo(() => luyKe(cang, "cang"), [kyInfo, cang]); // eslint-disable-line react-hooks/exhaustive-deps
  const csV = useMemo(() => luyKe(vt, "van_tai"), [kyInfo, vt]); // eslint-disable-line react-hooks/exhaustive-deps
  const tieuDe = (td) => (td ? `${nghin(td.tt)} / ${nghin(td.mt)} t · đạt ${td.mt ? pct(td.dat, 1) : "—"}${td.duBaoDat != null && !td.xong ? ` · dự báo ${pct(td.duBaoDat)}` : ""}` : "");
  return (
    <div className="grid gap-2.5">
      <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))]">
      <Khung cao={CAO} ten="Cơ cấu sản lượng qua Cảng" phu={`${kyInfo.nhan} · theo nhóm hàng`} bo={bo(hCoCau, setHCoCau, "cang")}>
        {coCauCang.length ? <BanhVong ds={coCauCang} /> : <ChuaCo>Chưa có sản lượng thực tế trong kỳ.</ChuaCo>}
      </Khung>
      <Khung cao={CAO} ten="Cơ cấu sản lượng vận tải" phu="Theo đơn vị" bo={bo(hDV, setHDV, "van_tai")}>
        {coCauDV.length ? <BanhVong ds={coCauDV} /> : <ChuaCo>Chưa có sản lượng vận tải trong kỳ.</ChuaCo>}
      </Khung>
      <CoCauTheoCang kyInfo={kyInfo} cao={CAO} />
      </div>
      {/* Hai biểu đồ lũy kế nằm trên hai biểu đồ tiến độ (anh Sỹ 22/11/2026) */}
      <div className="grid gap-2.5 lg:grid-cols-2">
      <Khung cao={CAO} ten="Lũy kế sản lượng qua Cảng" phu={`${kyInfo.nhan} · thực tế – kế hoạch`}>
        <div className="mb-1 text-[0.6875rem] text-muted-foreground">{tieuDe(tdC)}</div>
        <EChart height={280} option={optLuyKe(csC)} />
      </Khung>
      <Khung cao={CAO} ten="Lũy kế sản lượng vận tải" phu={`${kyInfo.nhan} · thực tế – kế hoạch`}>
        <div className="mb-1 text-[0.6875rem] text-muted-foreground">{tieuDe(tdV)}</div>
        <EChart height={280} option={optLuyKe(csV)} />
      </Khung>

      <Khung cao={CAO} ten="Tiến độ Nhập/Xuất Cảng" phu={`${kyInfo.nhan} · kế hoạch – thực tế theo nhóm hàng`} bo={<Chon gt={hLoai} dat={setHLoai} ds={NHOM.cang.huong} />}>
        {theoLoai.length ? <EChart height={chieuCao(theoLoai.length)} option={optNhom(theoLoai)} /> : <ChuaCo>Chưa có kế hoạch hay số thực tế.</ChuaCo>}
      </Khung>
      <Khung cao={CAO} ten="Tiến độ vận tải" phu={`${kyInfo.nhan} · kế hoạch – thực tế theo đội xe`}
        bo={<><Chon gt={hDoi} dat={setHDoi} ds={[["", "Tổng"], ...NHOM.van_tai.huong]} />
          <NativeSelect className="h-6 w-32 text-[0.6875rem]" value={dvDoi} onChange={(e) => setDvDoi(e.target.value)} placeholder="Mọi đơn vị" options={[["hoa_phat", "Hòa Phát"], ["nha_thau", "Thuê ngoài"]]} aria-label="Lọc theo đơn vị" /></>}>
        {theoDoi.length ? <EChart height={chieuCao(theoDoi.length)} option={optNhom(theoDoi)} /> : <ChuaCo>Chưa có kế hoạch hay số thực tế vận tải.</ChuaCo>}
      </Khung>
      </div>
    </div>
  );
}
