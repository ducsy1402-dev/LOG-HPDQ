import { useMemo, useState } from "react";
import { FlaskConical, Plus, Trash2, ClipboardPaste, CalendarRange, CalendarClock, CalendarCheck, Rows3, Rows4, List, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Anchor, Clock3, Ruler, Link2, Map as MapIc } from "lucide-react";
import { useApp } from "@/store";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PageHead, TrangThaiBadge, TienDo, Empty, MucIcon } from "@/components/common";
import { cn } from "@/lib/utils";
import { trangThai, chiSo, khoangBen, TRANG_THAI, TRANG_THAI_HIEN } from "@/lib/linetime";
import { so, ngayGio, matchQ, DAY, thangCua, tenThang, congThang } from "@/lib/format";
import { useToanManHinh, NutToanManHinh } from "@/components/ui/toanManHinh";
import Gantt from "./Gantt";
import GanttMet from "./GanttMet";
import BangTauBen, { tenBen, tenBenChuyen } from "./BangTauBen";
import ChuyenForm from "./ChuyenForm";
import KhaiBaoTT, { UuTien } from "./KhaiBaoTT";
import DanNhanh from "./DanNhanh";
import ResetLine from "./ResetLine";
import TrangThaiDongBo365 from "./TrangThaiDongBo365";
import SapDen from "./SapDen";
import KeHoachNgay from "./KeHoachNgay";
import SoDoCang from "./SoDoCang";
import XepBenNhap from "./XepBenNhap";
import { nhapMoi, ghiDoi, phuLenChuyen, soThayDoi } from "@/lib/xepBenNhap";

const homNay = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
// "vua" = các ngày vừa khít bề rộng khung (cột tự co theo số ngày, không phải cuộn ngang); các mức sau là độ rộng cố định mỗi ngày (px)
const ZOOM = ["vua", 36, 56, 84, 120];

export default function Linetime() {
  const { D, quyen, setVoyageMo, tuThang, moRongKhoang } = useApp();
  const [tab, setTab] = useState(() => { try { const t = localStorage.getItem("lg-linetime-tab"); return t && t !== "met" ? t : "gantt"; } catch { return "gantt"; } }); // tab Sơ đồ cầu bến ("met") đã bỏ
  const [f, setF] = useState({ q: "", ben: "", st: "", huong: "", thang: "" });
  const [tu, setTu] = useState(() => homNay() - 3 * DAY);
  const [soNgay, setSoNgay] = useState(30);
  const [zoom, setZoom] = useState(0);
  // Chế độ xem lịch cầu bến: "ben" chỉ thời gian chiếm bến, "toan" thêm đoạn chờ bến từ NOR hoặc ETA; gon: dòng thấp, chữ nhỏ
  const doc = (k, md) => { try { return localStorage.getItem(k) ?? md; } catch { return md; } };
  const ghi = (k, v) => { try { localStorage.setItem(k, v); } catch { /* bỏ qua */ } };
  const [che, setChe] = useState(() => doc("lg-gantt-che", "ben"));
  const [gon, setGon] = useState(() => doc("lg-gantt-gon", "0") === "1");
  const [ghep, setGhep] = useState(() => doc("lg-gantt-ghep", "1") === "1"); // hàng riêng cho bến ghép (B03/05…) ở chế độ Theo bến
  // Trục dọc của lịch: "ben" mỗi bến một dòng; "met" theo mét dọc tuyến bến (đặt vị trí mét, tàu hai bến)
  const [truc, setTruc] = useState(() => doc("lg-gantt-truc", "ben"));
  const [them, setThem] = useState(false);
  // Xếp bến nháp (19/12/2026): null = tắt; có giá trị = đang xếp thử, lịch cầu bến vẽ phương án thay vì chuyến thật
  const [nhap, setNhap] = useState(null);
  const onNhap = (id, patch) => { const v = D.voyages.find((x) => x.id === id); if (v) setNhap((n) => (n ? ghiDoi(n, v, patch) : n)); };
  const [toanMH, doiToanMH] = useToanManHinh();
  const [dan, setDan] = useState(false);
  const [reset, setReset] = useState(false);
  const doiTab = (t) => { setTab(t); try { localStorage.setItem("lg-linetime-tab", t); } catch { /* bỏ qua */ } };

  const loc = useMemo(() => D.voyages.filter((v) => {
    const st = trangThai(v);
    if (f.st ? (st === "cap_ben" || st === "xong_hang" ? "lam_hang" : st) !== f.st : st === "huy") return false;
    if (f.ben && (f.ben === "_" ? !!v.ben_ma : v.ben_ma !== f.ben && v.ben_phu !== f.ben)) return false; // lọc bến: kể cả tàu có bến phụ là bến đó
    if (f.huong && v.huong !== f.huong) return false;
    if (f.thang) { const k = khoangBen(v, D.now); if (!k || thangCua(k.a) !== f.thang) return false; }
    return matchQ(f.q, v.ten_tau, v.ma_chuyen, v.loai_hang, v.ten_hang, (v.cau || []).join(" "));
  }), [D.voyages, D.now, f]);

  const locHien = useMemo(() => (nhap ? phuLenChuyen(loc, nhap) : loc), [loc, nhap]); // chuyến thật + phương án nháp
  const thangs = useMemo(() => { const now = thangCua(D.now); return Array.from({ length: 15 }, (_, i) => congThang(now, 3 - i)); }, [D.now]);
  const chonThang = (t) => { setF({ ...f, thang: t }); if (t && t < tuThang) moRongKhoang(t); };
  const canhCua = useMemo(() => { const m = new Map(); for (const a of D.alerts) (m.get(a.voyage.id) || m.set(a.voyage.id, []).get(a.voyage.id)).push(a); return m; }, [D.alerts]);

  return (
    <>
      <PageHead title="Linetime tàu cập bến" />
      <Card className="mb-3">
        <CardContent className="flex flex-wrap items-center gap-2 pt-4">
          <Input className="w-56" placeholder="Tìm tàu, mã chuyến, hàng, đại lý, cẩu…" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
          <NativeSelect className="w-36" value={f.ben} onChange={(e) => setF({ ...f, ben: e.target.value })} placeholder="Mọi bến" options={[...D.berths.map((b) => [b.ma, tenBen(b.ma)]), ["_", "Chưa xếp bến"]]} />
          <NativeSelect className="w-40" value={f.st} onChange={(e) => setF({ ...f, st: e.target.value })} placeholder="Mọi trạng thái (trừ hủy)" options={[...TRANG_THAI_HIEN, ["huy", TRANG_THAI.huy]].map(([k, t]) => [k, t.ten])} />
          <NativeSelect className="w-28" value={f.huong} onChange={(e) => setF({ ...f, huong: e.target.value })} placeholder="Nhập + xuất" options={[["nhap", "Nhập"], ["xuat", "Xuất"]]} />
          {tab === "ds" && <NativeSelect className="w-40" value={f.thang} onChange={(e) => chonThang(e.target.value)} placeholder="Mọi tháng đang tải" options={thangs.map((t) => [t, tenThang(t)])} />}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">{loc.length} chuyến</span>
            <TrangThaiDongBo365 />
            {quyen.quanTri && <Button variant="outline" className="text-bad hover:text-bad" onClick={() => setReset(true)} title="Xóa toàn bộ các tàu trong line tàu cập (cần nhập mã xác nhận)"><Trash2 />Reset line tàu</Button>}
            {quyen.nhap && <><Button variant="outline" onClick={() => setDan(true)}><ClipboardPaste />Dán nhanh</Button><Button onClick={() => setThem(true)}><Plus />Thêm chuyến</Button></>}
          </div>
        </CardContent>
      </Card>

      {nhap && tab !== "gantt" && <div className="mb-2 flex items-center gap-2 rounded-md border border-amber-400/70 bg-amber-50/60 px-3 py-1.5 text-xs dark:bg-amber-950/20"><FlaskConical className="size-3.5 text-amber-600" />Đang xếp bến nháp ({soThayDoi(nhap)} chuyến thay đổi, chưa ghi vào chuyến thật). <button type="button" className="font-medium text-primary hover:underline" onClick={() => doiTab("gantt")}>Mở Lịch cầu bến để tiếp tục</button></div>}
      <Tabs value={tab} onValueChange={doiTab}>
        {/* Một dòng: các tab, vạch ngăn, rồi thanh công cụ của Lịch cầu bến. Toàn màn hình (chỉ ở Lịch cầu bến) phủ cả dòng này và lịch */}
        <div className={cn(tab === "gantt" && toanMH && "fixed inset-0 z-[45] flex flex-col overflow-auto bg-background p-3")}>
        <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-2">
        <TabsList>
          <TabsTrigger value="gantt"><CalendarRange />Lịch cầu bến</TabsTrigger>
          <TabsTrigger value="ben"><Rows3 />Tàu theo bến</TabsTrigger>
          <TabsTrigger value="so-do" title="Ảnh tổng đồ cầu bến, ghim các tàu đang ở bến"><MapIc />Sơ đồ cảng</TabsTrigger>
          <TabsTrigger value="kh"><CalendarCheck />KH ngày tới</TabsTrigger>
          <TabsTrigger value="sap" title="Tàu sắp đến trong 7 ngày tới"><CalendarClock />Tàu sắp đến</TabsTrigger>
          <TabsTrigger value="ds" title="Danh sách chuyến"><List />Danh sách</TabsTrigger>
        </TabsList>
          {tab === "gantt" && <>
            <span className="hidden h-6 w-px shrink-0 bg-border md:block" aria-hidden />
            <div className="flex min-w-0 flex-wrap items-center gap-1.5" title={quyen.nhap ? (truc === "met" ? "Kéo ngang đổi giờ (tàu chưa cập, bước 30 phút), kéo dọc đặt vị trí mét / đổi bến; kéo mép trái / phải thanh tàu để đổi giờ cập / rời; nút m trên thanh tàu chỉnh nhanh mét cầu cập." : "Kéo thanh tàu chưa cập bến để đổi bến / giờ dự kiến; kéo mép trái / phải thanh tàu để đổi giờ cập / rời (bước 30 phút).") : undefined}>
            <Button size="sm" variant="outline" onClick={() => setTu(tu - 7 * DAY)} aria-label="Lùi 7 ngày"><ChevronLeft /></Button>
            <Button size="sm" variant="outline" onClick={() => setTu(homNay() - 3 * DAY)}>Hôm nay</Button>
            <Button size="sm" variant="outline" onClick={() => setTu(tu + 7 * DAY)} aria-label="Tới 7 ngày"><ChevronRight /></Button>
            <span className="text-sm tabular-nums">{ngayGio(tu).slice(0, 5)} → {ngayGio(tu + (soNgay - 1) * DAY).slice(0, 5)}</span>
            <NativeSelect className="h-8 w-[7.4rem] pl-2 pr-6" value={soNgay} onChange={(e) => setSoNgay(+e.target.value)} options={[[14, "14 ngày"], [30, "30 ngày"], [45, "45 ngày"], [60, "60 ngày"], [90, "90 ngày"]]} />
            <Button size="icon" variant="ghost" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)} aria-label="Thu nhỏ cột ngày" title={zoom === 1 ? "Thu nhỏ: vừa khít khung" : "Thu nhỏ cột ngày"}><ZoomOut /></Button>
            <Button size="icon" variant="ghost" disabled={zoom === ZOOM.length - 1} onClick={() => setZoom(zoom + 1)} aria-label="Phóng to"><ZoomIn /></Button>
            <div className="inline-flex rounded-md border p-0.5" role="group" aria-label="Trục dọc">
              {[["ben", "Theo bến", "Mỗi bến một dòng"], ["met", "Theo mét", "Dọc theo mét từng tuyến bến: tàu nằm đúng vị trí mét, kéo dọc để đặt vị trí / đổi bến, kéo ngang để đổi giờ"]].map(([k, t, mo]) => (
                <Button key={k} size="xs" variant={truc === k ? "secondary" : "ghost"} className={cn(truc === k && "text-primary")} title={mo} aria-pressed={truc === k}
                  onClick={() => { setTruc(k); ghi("lg-gantt-truc", k); }}>{k === "met" ? <Ruler /> : <Rows4 />}{t}</Button>))}
            </div>
            <div className="inline-flex rounded-md border p-0.5" role="group" aria-label="Chế độ xem">
              {[["ben", "Chiếm bến", "Thanh tàu = thời gian ở bến (ATB / ETB → ATD / ETD)"], ["toan", "Toàn thời gian", "Thêm đoạn chờ bến (đỏ) từ NOR hoặc ETA tới lúc cập bến, vạch NOR và làm hàng"]].map(([k, t, mo]) => (
                <Button key={k} size="xs" variant={che === k ? "secondary" : "ghost"} className={cn(che === k && "text-primary")} title={mo} aria-pressed={che === k}
                  onClick={() => { setChe(k); ghi("lg-gantt-che", k); }}>{k === "toan" ? <Clock3 /> : <Anchor />}{t}</Button>))}
            </div>
            {truc === "ben" && <Button size="xs" variant={ghep ? "secondary" : "outline"} className={cn(ghep && "text-primary")} aria-pressed={ghep} title="Hiện hàng riêng cho các bến ghép (B03/05, B05/10, B04/06, B06/11…): tàu cập hai bến vẽ ở hàng ghép (hộp Kế hoạch ngày cũng theo cài đặt này)"
              onClick={() => { setGhep(!ghep); ghi("lg-gantt-ghep", ghep ? "0" : "1"); }}><Link2 />Bến ghép</Button>}
            {quyen.nhap && <Button size="xs" variant={nhap ? "secondary" : "outline"} className={cn(nhap && "text-amber-600")} aria-pressed={!!nhap} title="Xếp thử nhiều phương án trên lịch mà chưa ghi vào chuyến thật; hài lòng mới Áp dụng"
              onClick={() => setNhap(nhap ? null : nhapMoi())}><FlaskConical />Xếp bến nháp</Button>}
            <Button size="xs" variant={gon ? "secondary" : "outline"} className={cn(gon && "text-primary")} aria-pressed={gon} title="Dòng thấp, chữ nhỏ: xem được nhiều bến hơn"
              onClick={() => { setGon(!gon); ghi("lg-gantt-gon", gon ? "0" : "1"); }}><Rows4 />Gọn</Button>
              <NutToanManHinh on={toanMH} onClick={doiToanMH} />
            </div>
          </>}
        </div>

        <TabsContent value="gantt">
          {nhap && <XepBenNhap nhap={nhap} setNhap={setNhap} onThoat={() => setNhap(null)} />}
          {nhap ? <Gantt voyages={locHien} tu={tu} soNgay={soNgay} pxNgay={ZOOM[zoom]} che={che} gon={gon} ghep={ghep} giaDuoc nhap={nhap} onNhap={onNhap} maxH={toanMH ? "calc(100dvh - 130px)" : undefined} />
          : truc === "met"
            ? <GanttMet voyages={loc} tu={tu} soNgay={soNgay} pxNgay={ZOOM[zoom]} che={che} gon={gon} maxH={toanMH ? "calc(100dvh - 130px)" : undefined} />
            : <Gantt voyages={loc} tu={tu} soNgay={soNgay} pxNgay={ZOOM[zoom]} che={che} gon={gon} ghep={ghep} giaDuoc maxH={toanMH ? "calc(100dvh - 130px)" : undefined} />}
        </TabsContent>

        <TabsContent value="ben"><Card><CardContent className="pt-4"><BangTauBen /></CardContent></Card></TabsContent>

        <TabsContent value="so-do">{tab === "so-do" && <SoDoCang voyages={loc} />}</TabsContent>

        <TabsContent value="kh"><KeHoachNgay voyages={loc} /></TabsContent>

        <TabsContent value="sap"><SapDen voyages={loc} /></TabsContent>

        <TabsContent value="ds">
          <Card><CardContent className="pt-4">
            {loc.length ? (
              <div className="scroll-x max-h-[65vh]">
                <table className="tbl">
                  <thead><tr><th>Tàu / mã chuyến</th><th>Bến</th><th>Hàng</th><th className="num">KL (t)</th><th>ETA</th><th>Cập (ATB/ETB)</th><th>Rời (ATD/ETD)</th><th className="num">Cam kết</th><th>Trạng thái</th><th>Khai báo</th><th className="min-w-[150px]">Tiến độ</th><th>Cảnh báo</th></tr></thead>
                  <tbody>
                    {[...loc].sort((a, b) => (khoangBen(b, D.now)?.a ?? 0) - (khoangBen(a, D.now)?.a ?? 0)).map((v) => {
                      const cs = chiSo(v, D.stopsOf(v.id), D.now), cb = canhCua.get(v.id) || [];
                      return (
                        <tr key={v.id} className="cursor-pointer" onClick={() => setVoyageMo(v.id)}>
                          <td><div className="font-medium"><UuTien v={v} />{v.ten_tau}</div><div className="text-[0.6875rem] text-muted-foreground">{v.ma_chuyen}</div></td>
                          <td className="font-mono">{tenBenChuyen(v) || "—"}</td>
                          <td>{v.huong === "xuat" ? "Xuất" : "Nhập"} {v.loai_hang}<div className="max-w-[180px] truncate text-[0.6875rem] text-muted-foreground">{v.ten_hang}</div></td>
                          <td className="num">{so(v.khoi_luong)}</td>
                          <td className="whitespace-nowrap tabular-nums">{ngayGio(v.eta)}</td>
                          <td className="whitespace-nowrap tabular-nums">{v.atb ? ngayGio(v.atb) : <span className="text-muted-foreground">{ngayGio(v.etb)}</span>}</td>
                          <td className="whitespace-nowrap tabular-nums">{v.atd ? ngayGio(v.atd) : <span className="text-muted-foreground">{ngayGio(v.etd)}</span>}</td>
                          <td className="num">{+v.cam_ket ? so(v.cam_ket) : <span className="text-muted-foreground">{v.cam_ket_ghi_chu || "—"}</span>}</td>
                          <td><TrangThaiBadge st={cs.trangThai} /></td>
                          <td>{["du_kien", "cho_neo"].includes(cs.trangThai) ? <KhaiBaoTT v={v} /> : <span className="text-xs text-muted-foreground">—</span>}</td>
                          <td><TienDo v={cs.hoanTat} /></td>
                          <td>{cb.length ? <span className="flex items-center gap-1" title={cb.map((a) => a.nd).join("\n")}><MucIcon muc={cb[0].muc} />{cb.length}</span> : ""}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : <Empty>Không có chuyến phù hợp bộ lọc.</Empty>}
          </CardContent></Card>
        </TabsContent>
        </div>
      </Tabs>
      {them && <ChuyenForm onClose={() => setThem(false)} onSaved={(v) => v && setVoyageMo(v.id)} />}
      {dan && <DanNhanh onClose={() => setDan(false)} />}
      {reset && <ResetLine onClose={() => setReset(false)} />}
    </>
  );
}
