import { useMemo, useState } from "react";
import EChart from "@/components/EChart";
import { useApp } from "@/store";
import { so, pct, r2, plain, ms } from "@/lib/format";
import { NativeSelect } from "@/components/ui/input";
import { chuyenDaRoi } from "@/lib/linetime";
import { dongHang } from "@/lib/sanLuong";
import { cangCuaChuyen, KHONG_CANG } from "@/lib/cangTrucThuoc";
import { useNhomHang } from "../cang/useNhomHang";
import { NHOM, tenDonVi, tuDb } from "@/lib/sanLuongTT";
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

// TẠM THỜI (anh Sỹ 17/11/2026, chưa nhập khối lượng thực tế theo từng chuyến tàu): khối lượng của các chuyến tàu ĐÃ RỜI BẾN = có ATD, hoặc chưa ghi ATD mà đã qua ETD (chuyenDaRoi),
// tính vào kỳ theo ngày rời (ATD, không có thì ETD); khối lượng = khối lượng hàng của chuyến (dongHang.kl: khối lượng chuyến trừ phần trả lại, chia theo từng hàng), cảng = cột "Cảng trực thuộc" của bến chuyến cập.
// huong "" = cả hai; loaiLoc = nhóm hàng ("" = mọi loại). Trả { ds: [{ ten, tong, loai: Map }], dsLoai: [nhóm hàng có trong kỳ] } hoặc null nếu chưa có cột Cảng trực thuộc.
export function useTheoCang(kyInfo, huong, loaiLoc = "") {
  const { D } = useApp(), nhomHang = useNhomHang();
  return useMemo(() => {
    const cang = cangCuaChuyen(D.dmCot, D.berths);
    if (!cang) return null;
    const m = new Map(), loais = new Set();
    for (const v of D.voyages) {
      if (v.huy || !chuyenDaRoi(v, D.now) || (huong && (v.huong === "xuat" ? "xuat" : "nhap") !== huong)) continue;
      const t = ms(v.atd) ?? ms(v.etd); if (t == null || t < kyInfo.tu || t >= kyInfo.den) continue;
      const ten = cang(v), o = m.get(ten) || { ten, tong: 0, loai: new Map() };
      for (const h of dongHang(v, nhomHang)) {
        if (!(h.kl > 0)) continue;
        loais.add(h.loai);
        if (loaiLoc && plain(h.loai) !== plain(loaiLoc)) continue;
        o.tong += h.kl; o.loai.set(h.loai, (o.loai.get(h.loai) || 0) + h.kl);
      }
      m.set(ten, o);
    }
    return { ds: [...m.values()].filter((o) => o.tong > 0).sort((a, b) => (a.ten === KHONG_CANG) - (b.ten === KHONG_CANG) || b.tong - a.tong), dsLoai: [...loais].sort((a, b) => a.localeCompare(b, "vi")) };
  }, [D.voyages, D.dmCot, D.berths, D.now, kyInfo, huong, loaiLoc, nhomHang]);
}
// Khung "Cơ cấu sản lượng theo cảng" (Mục tiêu sản lượng và Tổng quan): lọc hướng và loại hàng; ghi chú khối lượng lấy từ đâu
export function CoCauTheoCang({ kyInfo, cao }) {
  const [h, setH] = useState(""), [loai, setLoai] = useState("");
  const r = useTheoCang(kyInfo, h, loai);
  return (
    <Khung cao={cao} ten="Cơ cấu sản lượng theo đơn vị Cảng" phu={`${kyInfo.nhan} · KL các chuyến tàu đã rời bến`}
      bo={<><NativeSelect className="h-6 w-36 text-[0.6875rem]" value={r?.dsLoai.includes(loai) ? loai : ""} onChange={(e) => setLoai(e.target.value)} placeholder="Mọi nhóm hàng" options={r?.dsLoai || []} aria-label="Lọc theo nhóm hàng" /><Chon gt={h} dat={setH} ds={[["", "Tổng"], ["nhap", "Nhập"], ["xuat", "Xuất"]]} /></>}>
      {r == null ? CHUA_CO_CANG : r.ds.length ? <BanhVong ds={r.ds.map((o) => ({ name: o.ten, value: r2(o.tong) }))} cao={Math.max(150, cao - 120)} /> : <ChuaCo>Chưa có chuyến tàu nào đã rời bến trong kỳ{loai ? ` với loại hàng ${loai}` : ""}.</ChuaCo>}
      <div className="mt-1 text-[0.6875rem] leading-snug text-muted-foreground">Khối lượng lấy từ <b>khối lượng hàng của các chuyến tàu đã có ATD</b> (chưa ghi ATD mà đã qua ETD thì tính theo ETD), tính vào kỳ theo ngày rời bến; cảng theo bến tàu cập (Danh mục › Cầu bến). Tạm thời, vì chưa nhập khối lượng thực tế theo từng chuyến.</div>
    </Khung>
  );
}
export const CHUA_CO_CANG = <ChuaCo>Chưa có cột <b>Cảng trực thuộc</b>: vào Danh mục › Cầu bến › Danh sách bến, bấm Thêm cột rồi ghi cảng cho từng bến.</ChuaCo>;

const bo = (gt, dat, nhom) => <Chon gt={gt} dat={dat} ds={[["", "Tổng"], ...NHOM[nhom].huong]} />;

// cang / vt: dữ liệu đã tải (mục tiêu + thực tế); tdC, tdV: tienDoSanLuong (dòng tóm tắt)
export default function BieuDoSanLuongTQ({ kyInfo, cang, vt, tdC, tdV }) {
  const [hCoCau, setHCoCau] = useState(""), [hDV, setHDV] = useState(""), [hLoai, setHLoai] = useState("nhap"), [hDoi, setHDoi] = useState(""), [dvDoi, setDvDoi] = useState("");
  // Các biểu đồ vận tải dùng chung bộ lọc LOẠI HÀNG (cột Loại hàng của Kế hoạch vận tải, anh Sỹ 05/12/2026); Tiến độ vận tải chọn thống kê theo loại xe hoặc loại hàng
  const [loaiVT, setLoaiVT] = useState(""), [theoVT, setTheoVT] = useState("xe");
  const dsLoaiVT = useMemo(() => [...new Set([...(vt?.mucTieu || []), ...(vt?.mucTieuKy || []), ...(vt?.thucTe || [])].map((r) => String(tuDb("van_tai", r).hang || "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi")), [vt]);
  const locHang = (x) => !loaiVT || plain(x.hang) === plain(loaiVT);
  const chonLoaiVT = <NativeSelect className="h-6 w-32 text-[0.6875rem]" value={dsLoaiVT.includes(loaiVT) ? loaiVT : ""} onChange={(e) => setLoaiVT(e.target.value)} placeholder="Mọi loại hàng" options={dsLoaiVT} aria-label="Lọc theo loại hàng" />;
  const coCauCang = useMemo(() => [...tongTheoNhom(kyInfo, cang, "cang", (x) => x.loai, (x) => !hCoCau || x.huong === hCoCau)].map(([k, v]) => ({ name: k, value: r2(v.tt) })).filter((d) => d.value > 0).sort((a, b) => b.value - a.value), [kyInfo, cang, hCoCau]);
  const coCauDV = useMemo(() => [...tongTheoNhom(kyInfo, vt, "van_tai", (x) => x.donVi, (x) => (!hDV || x.huong === hDV) && locHang(x))].map(([k, v]) => ({ name: tenDonVi(k), value: r2(v.tt) })).filter((d) => d.value > 0).sort((a, b) => b.value - a.value), [kyInfo, vt, hDV, loaiVT]); // eslint-disable-line react-hooks/exhaustive-deps
  // Tiến độ nhập / xuất cảng: chỉ xem MỘT hướng (không có "Tổng"), trục dọc chỉ ghi loại hàng
  const theoLoai = useMemo(() => [...tongTheoNhom(kyInfo, cang, "cang", (x) => x.loai, (x) => x.huong === hLoai)].map(([k, v]) => ({ ...v, ten: k || "(chưa ghi)" })).sort((a, b) => a.ten.localeCompare(b.ten, "vi")), [kyInfo, cang, hLoai]);
  const lonDV = (x) => !dvDoi || (dvDoi === "hoa_phat" ? x.donVi === "hoa_phat" : x.donVi !== "hoa_phat"); // Thuê ngoài gồm cả số cũ theo từng nhà thầu (nt:<tên>)
  const theoDoi = useMemo(() => [...tongTheoNhom(kyInfo, vt, "van_tai", theoVT === "hang" ? (x) => x.hang : (x) => x.loai, (x) => (!hDoi || x.huong === hDoi) && lonDV(x) && locHang(x))].map(([k, v]) => ({ ...v, ten: k || (theoVT === "hang" ? "(mọi hàng)" : "(chưa ghi)") })).sort((a, b) => b.tt - a.tt), [kyInfo, vt, hDoi, dvDoi, loaiVT, theoVT]); // eslint-disable-line react-hooks/exhaustive-deps
  const luyKe = (du, nhom, loc2 = () => true) => NHOM[nhom].huong.map(([h]) => [h, chuoiKy(kyInfo, du, nhom, { loc: (x) => x.huong === h && loc2(x) })]);
  const csC = useMemo(() => luyKe(cang, "cang"), [kyInfo, cang]); // eslint-disable-line react-hooks/exhaustive-deps
  const csV = useMemo(() => luyKe(vt, "van_tai", locHang), [kyInfo, vt, loaiVT]); // eslint-disable-line react-hooks/exhaustive-deps
  // Tóm tắt (kế hoạch, thực tế, đạt) của các đường lũy kế khi đang lọc loại hàng
  const tomTatVT = useMemo(() => { const mt = csV.reduce((a, [, c]) => a + c.tongMt, 0), tt = csV.reduce((a, [, c]) => a + c.tongTt, 0); return { mt, tt, dat: mt ? tt / mt : 0 }; }, [csV]);
  const tieuDe = (td) => (td ? `${nghin(td.tt)} / ${nghin(td.mt)} t · đạt ${td.mt ? pct(td.dat, 1) : "—"}${td.duBaoDat != null && !td.xong ? ` · dự báo ${pct(td.duBaoDat)}` : ""}` : "");
  return (
    <div className="grid gap-2.5">
      <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))]">
      <Khung cao={CAO} ten="Cơ cấu sản lượng qua Cảng" phu={`${kyInfo.nhan} · theo nhóm hàng`} bo={bo(hCoCau, setHCoCau, "cang")}>
        {coCauCang.length ? <BanhVong ds={coCauCang} /> : <ChuaCo>Chưa có sản lượng thực tế trong kỳ.</ChuaCo>}
      </Khung>
      <Khung cao={CAO} ten="Cơ cấu sản lượng vận tải" phu="Theo đơn vị" bo={<>{chonLoaiVT}{bo(hDV, setHDV, "van_tai")}</>}>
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
      <Khung cao={CAO} ten="Lũy kế sản lượng vận tải" phu={`${kyInfo.nhan} · thực tế – kế hoạch`} bo={chonLoaiVT}>
        <div className="mb-1 text-[0.6875rem] text-muted-foreground">{loaiVT ? tieuDe(tomTatVT) : tieuDe(tdV)}</div>
        <EChart height={280} option={optLuyKe(csV)} />
      </Khung>

      <Khung cao={CAO} ten="Tiến độ Nhập/Xuất Cảng" phu={`${kyInfo.nhan} · kế hoạch – thực tế theo nhóm hàng`} bo={<Chon gt={hLoai} dat={setHLoai} ds={NHOM.cang.huong} />}>
        {theoLoai.length ? <EChart height={chieuCao(theoLoai.length)} option={optNhom(theoLoai)} /> : <ChuaCo>Chưa có kế hoạch hay số thực tế.</ChuaCo>}
      </Khung>
      <Khung cao={CAO} ten="Tiến độ vận tải" phu={`${kyInfo.nhan} · kế hoạch – thực tế theo ${theoVT === "hang" ? "loại hàng" : "đội xe"}`}
        bo={<><Chon gt={theoVT} dat={setTheoVT} ds={[["xe", "Loại xe"], ["hang", "Loại hàng"]]} />{chonLoaiVT}<Chon gt={hDoi} dat={setHDoi} ds={[["", "Tổng"], ...NHOM.van_tai.huong]} />
          <NativeSelect className="h-6 w-32 text-[0.6875rem]" value={dvDoi} onChange={(e) => setDvDoi(e.target.value)} placeholder="Mọi đơn vị" options={[["hoa_phat", "Hòa Phát"], ["nha_thau", "Thuê ngoài"]]} aria-label="Lọc theo đơn vị" /></>}>
        {theoDoi.length ? <EChart height={chieuCao(theoDoi.length)} option={optNhom(theoDoi)} /> : <ChuaCo>Chưa có kế hoạch hay số thực tế vận tải.</ChuaCo>}
      </Khung>
      </div>
    </div>
  );
}
