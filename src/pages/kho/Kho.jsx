import { useEffect, useMemo, useState } from "react";
import { Bell, CalendarRange, Eye, PenLine, Layers, Network, Warehouse, Boxes, Building2, Factory, LayoutGrid } from "lucide-react";
import { useApp } from "@/store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import ThanhTab from "../../khung/ThanhTab";

import { PageHead, Empty, MucIcon } from "@/components/common";
import { so, pct } from "@/lib/format";
import { NGUONG_KHO, TAB_KHO, TAB_KHO_CU, locKhoTheoTab, khaiBaoBai } from "@/lib/kho";
import { cn } from "@/lib/utils";
import { KIEU_TONE, KIEU_NGAN, Chi, Thanh, NgayDay, ThongQua, LuuBai, T_NGAY_DAY, T_LUU_BAI, T_THONG_QUA, T_NHAP_XUAT } from "./khoUi";
import SoDoKhoBai from "./SoDoKhoBai";
import DieuHanhCTH from "./DieuHanhCTH";
import DieuHanhTTP from "./DieuHanhTTP";
import BanDoCuonHSPM from "./BanDoCuonHSPM";
import BieuDoTonKien, { BieuDoTonRoi } from "./BieuDoTonKien";
import { useKho } from "./useKho";
import GiaoDichForm, { SuaKiemKe } from "./GiaoDichForm";
import NhapXuatBang from "./NhapXuatBang";
import DanNhanhKho from "./DanNhanhKho";
import KeHoachKho from "./KeHoachKho";
import PhanLoaiTon from "./PhanLoaiTon";
import XemKeHoach from "./XemKeHoach";
import { LichSuKho } from "./BangKho";

// Chi tiết một bãi lớn: từng bãi nhỏ với kiểu, hàng đang chứa, tồn / sức chứa, lưu lượng, dự kiến đầy, lưu bãi, thông qua
export function ChiTietBai({ b, kho, onClose }) {
  const l = kho.luuLuong.bai.get(b.ten_bai);
  return (
    <Dialog onOpenChange={(o) => !o && onClose()} className="max-w-6xl" title={b.ten_bai}
      description={`${b.dong.length} bãi nhỏ${b.dienTich ? ` · ${so(b.dienTich)} m²` : ""} · tồn ${so(b.ton)} t${b.sucChua ? ` / ${so(b.sucChua)} t (${pct(b.lapDay)})` : ""}${l?.kieu ? ` · ${l.kieu.chiTiet}` : ""}`}>
      <div className="grid gap-3">
        {l && (
          <div className="grid gap-x-6 gap-y-1 rounded-md border bg-muted/30 p-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <Chi ten={`Nhập / xuất TB (${l.soNgay} ngày)`} title={T_NHAP_XUAT}><span className="text-ok">+{so(l.nhap)}</span> / <span className="text-bad">−{so(l.xuat)}</span> t/ngày</Chi>
            <Chi ten="Dự kiến đầy" title={T_NGAY_DAY}><NgayDay l={l} /></Chi>
            <Chi ten="Lưu bãi bình quân" title={T_LUU_BAI}><LuuBai l={l} /></Chi>
            <Chi ten="Thông qua TT / năng lực" title={T_THONG_QUA}><ThongQua l={l} /></Chi>
          </div>)}
        <div className="scroll-x rounded-md border">
          <table className="tbl text-xs">
            <thead><tr><th>Bãi nhỏ</th><th>Kiểu</th><th>Hàng đang chứa</th><th className="num">Diện tích (m²)</th><th className="num">Tồn (t)</th><th className="num">Sức chứa (t)</th><th className="min-w-[120px]">Lấp đầy</th>
              <th className="num" title={T_NHAP_XUAT}>Nhập / xuất TB (t/ngày)</th><th title={T_NGAY_DAY}>Dự kiến đầy</th><th className="num" title={T_LUU_BAI}>Lưu bãi</th><th title={T_THONG_QUA}>Thông qua TT / năng lực</th></tr></thead>
            <tbody>{b.dong.map((d) => {
              const k = kho.luuLuong.khu.get(d.key);
              return (
                <tr key={d.key} className={cn(d.saiBai && "bg-bad/5")}>
                  <td className="min-w-[150px] font-medium">{d.ten}</td>
                  <td className="whitespace-nowrap">{d.saiBai ? <Badge tone="bad">Sai bãi</Badge> : <Badge tone={KIEU_TONE[d.kieu]}>{KIEU_NGAN[d.kieu]}{d.kieu === "co_dinh_nhom" && d.nhomBai ? ` ${d.nhomBai}` : ""}</Badge>}</td>
                  <td className="min-w-[150px] max-w-[240px]">{d.ten === d.hang && d.chua.length <= 1 && d.kieu === "co_dinh_hang" ? <span className="text-muted-foreground">—</span> : d.chua.length ? d.chua.map((c) => <div key={c.hang} className="flex justify-between gap-2"><span className="truncate">{c.hang}</span>{d.chua.length > 1 && <span className="tabular-nums text-muted-foreground">{so(c.ton)}</span>}</div>) : <span className="text-muted-foreground">{d.hang || "Chưa có hàng"}</span>}</td>
                  <td className="num">{d.dien_tich ? so(d.dien_tich) : ""}</td>
                  <td className={cn("num font-medium", d.ton < 0 && "text-bad")}>{so(d.ton)}</td>
                  <td className="num" title={d.cachTinh}>{d.sucChua ? so(d.sucChua) : <span className="text-muted-foreground">—</span>}</td>
                  <td><div className="flex items-center gap-2"><Thanh p={d.lapDay} className="h-2 flex-1" /><span className="w-10 text-right tabular-nums">{d.lapDay != null ? pct(d.lapDay) : "—"}</span></div></td>
                  <td className="num whitespace-nowrap">{k ? <><span className="text-ok">+{so(k.nhap)}</span> / <span className="text-bad">−{so(k.xuat)}</span></> : "—"}</td>
                  <td className="whitespace-nowrap"><NgayDay l={k} /></td>
                  <td className="num whitespace-nowrap"><LuuBai l={k} /></td>
                  <td className="whitespace-nowrap"><ThongQua l={k} /></td>
                </tr>);
            })}</tbody>
          </table>
        </div>
        <p className="text-[0.6875rem] text-muted-foreground">Bãi nhỏ, kiểu bãi (cố định 1 hàng / cố định nhóm / tự do), chiều cao chất đống sửa ở Danh mục › Kho bãi. Hàng nhập vào bãi lớn được xếp vào bãi nhỏ theo thứ tự: đúng hàng → khu cố định cùng nhóm → khu tự do; không khu nào nhận thì báo sai bãi. Rê chuột lên tiêu đề cột để xem cách tính.</p>
      </div>
    </Dialog>
  );
}

// Cảnh báo kho: chỉ một biểu tượng chuông ở góc phải (số cảnh báo, đỏ nếu có cảnh báo khẩn); bấm để xem danh sách
function NutCanhBao({ ds }) {
  const [mo, setMo] = useState(false);
  if (!ds.length) return null;
  const khan = ds.filter((c) => c.muc === "bad").length;
  return (
    <>
      <button type="button" onClick={() => setMo(true)} title={`${ds.length} cảnh báo kho${khan ? ` · ${khan} khẩn` : ""}: ${ds[0]?.nd}`} aria-label={`${ds.length} cảnh báo kho`}
        className={cn("relative inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors hover:bg-accent", khan ? "border-bad/40 text-bad" : "border-warn/40 text-warn")}>
        <Bell className="h-4 w-4" />
        <span className={cn("absolute -right-1.5 -top-1.5 min-w-[1.1rem] rounded-full px-1 text-center text-[0.625rem] font-semibold leading-[1.1rem] text-white", khan ? "bg-bad" : "bg-warn")}>{ds.length}</span>
      </button>
      {mo && (
        <Dialog onOpenChange={(o) => !o && setMo(false)} className="max-w-2xl" title="Cảnh báo kho" description={`${ds.length} cảnh báo${khan ? ` · ${khan} khẩn` : ""}`}>
          <div className="grid max-h-[60vh] gap-1.5 overflow-y-auto">
            {[...ds].sort((a, b) => (a.muc === "bad" ? 0 : 1) - (b.muc === "bad" ? 0 : 1)).map((c, i) => <div key={i} className="flex items-start gap-2 text-sm"><MucIcon muc={c.muc} className="mt-0.5" />{c.nd}</div>)}
          </div>
        </Dialog>)}
    </>
  );
}

// Một nút thao tác của tab kho: biểu tượng + chữ ngắn (chữ ẩn trên màn hình hẹp, rê chuột xem tên đầy đủ)
function NutKho({ icon: Ic, ngan, title, onClick, disabled, chinh }) {
  return (
    <Button size="sm" variant={chinh ? "default" : "outline"} onClick={onClick} disabled={disabled} title={title} aria-label={title}>
      <Ic /><span className="hidden sm:inline">{ngan}</span>
    </Button>
  );
}

// Một tab kho (HRC, Thanh/Cuộn, Nguyên liệu): 5 nút thao tác (mỗi nút mở một hộp) và 3 biểu đồ (tồn theo bãi nhỏ, nhập / xuất kế hoạch – thực tế, dự báo tồn)
function KhoTab({ tab, kho }) {
  const { quyen } = useApp();
  const [mo, setMo] = useState(null); // ke-hoach | xem-kh | nhap (gồm lịch sử) | phan-loai | dan
  const [sua, setSua] = useState(null); // lượt đang sửa (mở từ Lịch sử)
  const [moBai, setMoBai] = useState(null); // bãi lớn đang xem chi tiết (mở từ ghim của Sơ đồ CTH)
  const loai = tab.loai, nhap = quyen.kho.theoLoai(loai);
  const tenBai = useMemo(() => new Set(kho.dong.map((d) => d.ten_bai)), [kho]);
  const dong = () => { setMo(null); };
  // Gọi như HÀM (không đặt thành thẻ <Hop>): định nghĩa component ngay trong KhoTab sẽ là kiểu mới sau mỗi lần dữ liệu cập nhật,
  // React dựng lại hộp từ đầu và mất hết chữ đang nhập (lỗi "đang thao tác bị tải lại").
  const hop = (id, title, description, children, rong = "max-w-6xl") => mo === id && (
    <Dialog key={id} onOpenChange={(o) => !o && dong()} className={rong} title={title} description={description}>{children}</Dialog>);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <NutKho icon={CalendarRange} ngan="Kế hoạch" title="Kế hoạch xuất/nhập kho (đặt kế hoạch theo tháng)" onClick={() => setMo("ke-hoach")} />
        <NutKho icon={Eye} ngan="Xem KH" title="Xem kế hoạch (so với thực tế)" onClick={() => setMo("xem-kh")} />
        <NutKho icon={PenLine} ngan="Nhập / Xuất" title={nhap ? "Xuất/nhập kho" : "Xuất/nhập kho (cần quyền nhập liệu)"} onClick={() => setMo("nhap")} disabled={!nhap} chinh />

        <NutKho icon={Layers} ngan="Phân loại" title="Phân loại tồn (cần giải phóng / đầu cơ)" onClick={() => setMo("phan-loai")} />
        {loai === "thanh_pham" && <NutKho icon={Building2} ngan="Điều hành kho bãi CTH" title="Điều hành kho bãi CTH: Sơ đồ CTH, Phương án sức chứa, CCDC và Kế hoạch kho bãi CTH" onClick={() => setMo("dieu-hanh-cth")} />}
        {loai === "thanh_pham" && <NutKho icon={Factory} ngan="Điều hành TTP" title="Điều hành TTP: kiểm tra tồn xuất, order hàng, phân bổ tồn tàu / xe, kế hoạch xuất và tồn (dùng chung đăng nhập và dữ liệu với web)" onClick={() => setMo("dieu-hanh-ttp")} />}
        {loai === "thanh_pham" && <NutKho icon={LayoutGrid} ngan="Sơ đồ cuộn" title="Sơ đồ cuộn kho HSPM, HRC1, HRC2: vị trí từng cuộn (gian, line, lớp, vị trí), ô trống, cuộn tồn lâu" onClick={() => setMo("so-do-hspm")} />}
        <span className="ml-auto text-xs text-muted-foreground">{tab.ten}: {kho.dong.length} gian / lô · tồn {so(kho.dong.reduce((s, d) => s + d.ton, 0), 0)} t</span>
      </div>

      {kho.dong.length ? (loai === "thanh_pham" ? <BieuDoTonKien loai={loai} kho={kho} /> : <BieuDoTonRoi loai={loai} kho={kho} />) : <Empty>Chưa có gian / lô nào của {tab.ten.toLowerCase()}. Thêm ở Danh mục › Kho bãi (hàng của kho khai ở cột Hàng đang chứa).</Empty>}

      {hop("ke-hoach", `Kế hoạch xuất/nhập kho · ${tab.ten}`, "Kế hoạch nhập / xuất của các bãi nhỏ theo ngày, tuần, tháng, năm.", <KeHoachKho loai={loai} kho={kho} nhan={tab.ten} />)}
      {hop("xem-kh", `Xem kế hoạch · ${tab.ten}`, "Kế hoạch so với thực tế theo sổ nhập – xuất.", <XemKeHoach kho={kho} />)}

      {loai === "thanh_pham" && hop("dieu-hanh-cth", "Điều hành kho bãi CTH", "Sơ đồ mặt bằng Cảng tổng hợp, phương án sức chứa, danh mục CCDC và kế hoạch kho bãi CTH (CCDC và Kế hoạch CTH lưu riêng, độc lập với kho của web).", <DieuHanhCTH kho={kho} onMoBai={setMoBai} />, "max-w-[min(1500px,calc(100vw-24px))]")}
      {loai === "thanh_pham" && hop("so-do-hspm", "Sơ đồ cuộn kho HSPM · HRC1 · HRC2", "Vị trí từng cuộn theo gian / line / lớp, ô trống và cuộn tồn lâu (dữ liệu tồn SAP theo ID cuộn)", <BanDoCuonHSPM sua={nhap} />, "max-w-[min(1500px,calc(100vw-24px))]")}
      {loai === "thanh_pham" && <DieuHanhTTP mo={mo === "dieu-hanh-ttp"} onDong={dong} kho={kho} />}
      {moBai && kho.bai?.some((b) => b.ten_bai === moBai) && <ChiTietBai b={kho.bai.find((b) => b.ten_bai === moBai)} kho={kho} onClose={() => setMoBai(null)} />}

      {hop("phan-loai", `Phân loại tồn · ${tab.ten}`, undefined, <PhanLoaiTon loai={loai} kho={kho} />)}

      {hop("nhap", `Nhập / xuất / điều chuyển kho · ${tab.ten}`, "Phần trên: nhập liệu (mỗi dòng một gian / lô, Lưu ghi tất cả một lần). Phần dưới: lịch sử các lượt đã ghi, có ô tìm kiếm.",
        <div className="grid gap-4"><NhapXuatBang loaiKho={loai} kho={kho} onDan={() => setMo("dan")} />
          <section className="grid gap-2 border-t pt-3"><h3 className="text-sm font-semibold">Lịch sử xuất / nhập / điều chuyển</h3><LichSuKho kho={kho} loai={loai} onSua={(g) => { setMo(null); setSua(g); }} /></section></div>)}
      {mo === "dan" && <DanNhanhKho loaiKho={loai} kho={kho} onClose={dong} />}
      {sua && (sua.loai === "kiem_ke" ? <SuaKiemKe g={sua} onClose={() => setSua(null)} /> : <GiaoDichForm key={sua.id} loaiKho={loai} loaiGD={sua.loai} sua={sua} kho={kho} onClose={() => setSua(null)} />)}
    </div>
  );
}

const IC_TAB = { overview: Network,  "hang-kien": Boxes, "hang-roi": Warehouse };
// Đường dẫn cũ (kho/hrc, kho/thanh-cuon, kho/nguyen-lieu) vẫn mở đúng tab mới
const tabTheoRoute = (r) => TAB_KHO.find((t) => `kho/${t.id}` === r)?.id || TAB_KHO_CU[String(r).replace(/^kho\//, "")] || "overview";

// Khai thác kho bãi (anh Sỹ chốt 16/11/2026): 3 tab
//   Overview: sơ đồ mọi kho mái che và bãi lộ thiên theo khu vực (bãi nhỏ xếp số tăng dần, chữ A–Z);
//   Kho hàng kiện (thành phẩm), Kho hàng rời: gian / lô đã quy hoạch ở Danh mục › Khai báo & quy hoạch; 3 biểu đồ + 5 nút thao tác. Cách chia tab: TAB_KHO ở lib/kho.js.
export default function Kho({ route = "kho", onTab }) {
  const { D, quyen } = useApp();
  const kho = useKho();
  const [tabId, setTabId] = useState(() => tabTheoRoute(route));
  const [moBai, setMoBai] = useState(null);
  useEffect(() => { setTabId(tabTheoRoute(route)); }, [route]);
  const doiTab = (v) => { setTabId(v); onTab?.(v); }; // tab nằm trong đường dẫn #/kho/<tab>
  const tab = TAB_KHO.find((t) => t.id === tabId) || TAB_KHO[0];
  const khoTab = useMemo(() => locKhoTheoTab(kho, tab), [kho, tab]);
  // Cảnh báo của tab đang xem (Overview: tất cả)
  const canhTab = useMemo(() => { if (!kho) return []; if (!tab.loai) return kho.canh; const t = new Set(khoTab.dong.map((d) => d.ten_bai)); return kho.canh.filter((c) => t.has(c.bai)); }, [kho, khoTab, tab]);
  if (!D.coSql15 || !kho) return <div className="rounded-md border border-warn/40 bg-warn/5 px-3 py-2 text-sm">Phần kho bãi chưa sẵn sàng: quản trị cần chạy <b>sql/dung_lai/phan_1_cau_truc.sql</b> trong Supabase.</div>;

  return (
    <>
      <PageHead title="Khai thác kho bãi" desc={`Tồn luôn tính từ sổ nhập – xuất. Sức chứa = sức chứa khả dụng của gian / lô đã quy hoạch ở Danh mục › Kho bãi (để trống thì web tự tính). Vàng từ ${pct(NGUONG_KHO.vang)}, đỏ từ ${pct(NGUONG_KHO.do)} lấp đầy.`} />
      <Tabs value={tabId} onValueChange={doiTab} className="mt-2">
        <ThanhTab value={tabId} onChange={doiTab} label="Khai thác kho bãi" tabs={TAB_KHO.map((t) => [t.id, t.ten, IC_TAB[t.id]])} phai={<NutCanhBao ds={canhTab} />} />

        <TabsContent value="overview">
          {kho.bai.length || khaiBaoBai(D.dmBang).size || quyen.kho.quanTri
            ? <div className="mt-3"><SoDoKhoBai bai={kho.bai} kho={kho} ten="Kho bãi" onMo={setMoBai} /></div>
            : <Empty>Chưa có kho / bãi. Thêm ở Danh mục › Kho bãi.</Empty>}
        </TabsContent>

        {TAB_KHO.filter((t) => t.loai).map((t) => (
          <TabsContent key={t.id} value={t.id}>{tabId === t.id && <KhoTab tab={t} kho={khoTab} />}</TabsContent>
        ))}
      </Tabs>
      {moBai && kho.bai.some((b) => b.ten_bai === moBai) && <ChiTietBai b={kho.bai.find((b) => b.ten_bai === moBai)} kho={kho} onClose={() => setMoBai(null)} />}
    </>
  );
}
