import { Fragment, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/store";
import { phuLenStops } from "@/lib/xepBenNhap";
import { khoangBen, doanBen, trangThai, laUoc, chiSo, TRANG_THAI, TRANG_THAI_HIEN, MAU_CHO } from "@/lib/linetime";
import { choBatDau, kieuCho, PhanChoHang, ChuThichCho } from "./doanCho";
import { laBenLienKe, benLienKe } from "@/lib/capBen";
import { DAY, ngayGio, so, met, pad, iso, ms, tanK, pct } from "@/lib/format";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MucIcon } from "@/components/common";
import { cn } from "@/lib/utils";
import { tenBen, tenBenChuyen, noiHaiBen } from "./BangTauBen";
import { viTriChu } from "@/lib/tenBen";
import { thietBiChuyen } from "@/lib/phuongAn";
import { dsGanCau } from "@/lib/thietBi";
import { useCau } from "./useCau";
import { MOC } from "@/lib/linetime";
import { thoiLuong, ngayGioNam } from "@/lib/format";

export const SNAP = 30 * 60e3;
// Ô chưa có nội dung ở thẻ thông tin tàu hiện "trống"
const TRONG = <span className="text-muted-foreground">trống</span>;
const dsGiaTri = (ds) => (ds || []).filter((m) => m?.ten).map((m) => `${m.ten}${m.gia_tri != null && m.gia_tri !== "" ? ` - ${typeof m.gia_tri === "number" ? so(m.gia_tri) : m.gia_tri}` : ""}`).join("; ");
// Kích thước dòng / thanh: bình thường và chế độ gọn
const CO = {
  thuong: { row: 46, lan: 26, bar: 22, top: 4, label: 94, head: 38, chu: "text-[0.6875rem]" },
  gon: { row: 28, lan: 18, bar: 15, top: 3, label: 58, head: 30, chu: "text-[0.6875rem]" },
};
export const THU = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
export const KEO_DUOC = new Set(["du_kien", "cho_neo"]);

// ---- Lịch nhiều ngày: cột ngày tự co theo bề rộng khung ----
// pxNgay = "vua": mọi ngày vừa khít khung (không phải cuộn ngang); không nhỏ hơn PX_MIN, không lớn hơn 120 px.
export const PX_MIN = 11;
export const pxVuaKhung = (rong, label, soNgay) => Math.max(PX_MIN, Math.min(120, Math.floor((rong - label - 12) / Math.max(1, soNgay))));
export function useBeRong(ref) {
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return w;
}
// Chữ tiêu đề một cột ngày theo độ rộng cột: rộng = "dd/mm" + thứ; hẹp dần = chỉ số ngày, thứ viết tắt, rồi chỉ số ngày + mốc tháng ("/mm") ở ngày 1 và cột đầu
export function nhanNgay(d, px, dau, i = 0) {
  const dd = pad(d.getDate()), mm = pad(d.getMonth() + 1), dauThang = dau || d.getDate() === 1;
  if (px >= 50) return [`${dd}/${mm}`, THU[d.getDay()]];
  if (px >= 36) return [dauThang ? `${dd}/${mm}` : dd, THU[d.getDay()]];
  if (px < 20 && i % 2 === 1 && !dauThang) return ["", ""]; // cột rất hẹp: chỉ ghi số ngày ở cột chẵn (đủ chỗ cho chữ)
  return [dd, dauThang ? `/${mm}` : px >= 24 ? THU[d.getDay()] : ""];
}
export const cotNgayProps = (d, px, dau) => ({ title: `${THU[d.getDay()]} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`, style: { width: px, ...(px < 24 ? { fontSize: "0.625rem" } : {}) } });

// Xếp các thanh chồng nhau trong cùng bến thành nhiều làn
function chiaLan(ds) {
  const lan = [];
  for (const x of ds.sort((a, b) => a.la - b.la)) {
    let i = lan.findIndex((end) => end <= x.la);
    if (i < 0) { i = lan.length; lan.push(0); }
    lan[i] = x.b; x.lan = i;
  }
  return Math.max(1, lan.length);
}

// Xếp các chuyến vào dòng bến của lịch — DÙNG CHUNG cho Lịch cầu bến (Linetime) và hộp Kế hoạch ngày, để hai nơi LUÔN GIỐNG NHAU như bản sao (anh Sỹ chốt 15/11/2026):
// mỗi bến một dòng theo thứ tự bến trong danh mục; mỗi đoạn tàu chiếm bến là một thanh; thanh trùng giờ xếp thành nhiều làn (tàu rời đúng lúc tàu khác cập thì nối tiếp cùng một làn);
// tàu cập hai bến chỉ ở bến đứng trước và xếp dưới cùng dòng. K = { row, lan, top }: chiều cao tối thiểu một dòng, chiều cao một làn, lề trên.
// Trả [{ ma, b, ds: [{ v, a, b, a0, la, st, uocTT, haiBen, lan, top, rowMa }], soLan, y, h }]
// opt.ghep (chỉ Linetime › Theo bến, 20/11/2026): thêm một HÀNG RIÊNG cho từng cặp bến liền kề (B03/05, B05/10, B04/06, B06/11…) nằm ngay dưới bến đứng trước;
// tàu cập hai bến vẽ ở hàng ghép (không còn nằm cuối dòng bến chính; anh Sỹ không dùng bóng sọc ở hai dòng bến thành phần). Hàng ghép trả thêm cap: [bến trước, bến sau].
export function xepHangBen(D, voyages, tu, den, che, K, opt = {}) {
  const ROW = K.row, ghep = !!opt.ghep;
  const thuTuBen = (m) => D.berths.findIndex((b) => String(b.ma) === String(m));
  const rows = [];
  for (const b of D.berths) {
    rows.push({ ma: b.ma, b });
    if (!ghep) continue;
    for (const k of benLienKe(D.berths, b.ma)) if (thuTuBen(k.ma) > thuTuBen(b.ma)) rows.push({ ma: `${b.ma}|${k.ma}`, b: null, cap: [String(b.ma), String(k.ma)] });
  }
  rows.push({ ma: "", b: null });
  const theoBen = new Map(rows.map((r) => [r.ma, []]));
  for (const v of voyages) {
    const k = khoangBen(v, D.now);
    if (!k) continue;
    // Toàn thời gian: đoạn chờ bến bắt đầu từ lúc đến neo (NOR); tàu chưa đến neo thì từ ETA dự kiến. Tàu đã cập mà không có NOR thì không có đoạn chờ
    const choTu = choBatDau(v, che);
    const a0 = choTu != null && choTu < k.a ? choTu : null, la = Math.min(a0 ?? k.a, opt.som?.(v) ?? Infinity); // opt.som: mốc sớm hơn (ngày xuất trước khi cập của Kế hoạch ngày) để thanh xếp làn không chồng
    if (k.b < tu || la > den) continue;
    // Chuyển bến / ra neo: mỗi đoạn tàu chiếm một bến là một thanh riêng
    doanBen(v, D.stopsOf(v.id), D.now).forEach((d, i) => {
      if (d.b < tu || (i ? d.a : la) > den) return;
      const phu = d.phu && laBenLienKe(D.berths, d.ben, d.phu) ? d.phu : "";
      // Tàu cập hai bến (3/5): chỉ vẽ ở BẾN ĐỨNG TRƯỚC trong dãy bến; ghi "⇕ (B03/05)" trên thanh
      const thuTu = thuTuBen;
      const truoc = phu && thuTu(phu) >= 0 && thuTu(phu) < thuTu(d.ben) ? phu : d.ben || "", sau = truoc === phu ? d.ben : phu;
      const cap = ghep && phu && truoc && theoBen.has(`${truoc}|${sau}`) ? `${truoc}|${sau}` : null;
      for (const ma of [cap || truoc]) {
        const row = theoBen.has(ma) ? ma : "";
        theoBen.get(row).push({ v, a: d.a, b: d.b, uoc: d.uoc, a0: i ? null : a0, la: i ? d.a : la, st: trangThai(v, D.now), uocTT: laUoc(v, D.now), rowMa: row, haiBen: phu ? noiHaiBen(d.ben, phu) : null, dau: d.dau, cuoi: d.cuoi });
      }
    });
  }
  let y = 0;
  return rows.filter((r) => r.ma || theoBen.get("").length).map((r) => {
    const ds = theoBen.get(r.ma), don = r.cap ? ds : ds.filter((x) => !x.haiBen), doi = r.cap ? [] : ds.filter((x) => x.haiBen);
    const nDon = don.length ? chiaLan(don) : 0, nDoi = doi.length ? chiaLan(doi) : 0, soLan = Math.max(1, nDon + nDoi), h = Math.max(r.cap ? 0 : ROW, soLan * K.lan + K.top * 2);
    // Tàu một bến xếp từ trên xuống; tàu hai bến (3/5) luôn xếp ở DƯỚI CÙNG, sát mép cuối dòng bến chính, kể cả khi bến chính không có tàu nào
    for (const x of don) x.top = K.top + x.lan * K.lan;
    for (const x of doi) x.top = h - K.top - (nDoi - x.lan) * K.lan;
    const out = { ...r, ds, soLan, y, h }; y += h; return out;
  });
}

// Lịch cầu bến dạng Gantt: bến theo hàng, ngày theo cột. Kéo thả thanh tàu (chưa cập) để đổi bến hoặc giờ dự kiến.
// che = "ben": chỉ thời gian chiếm bến; "toan": thêm đoạn chờ bến (màu đỏ: từ NOR, tàu chưa đến neo thì từ ETA, tới lúc cập), vạch NOR và làm hàng.
// Mọi chế độ: khoảng dừng "Chờ hàng" / "Chờ bãi" (chờ đủ hàng, chờ có bãi nhập) vẽ màu xanh lá trên thanh tàu.
// gon: dòng thấp, chữ nhỏ để xem được nhiều bến một lúc. maxH: chiều cao tối đa khung lịch (toàn màn hình thì cao hơn).
// nhap / onNhap (xếp bến nháp, 19/12/2026): có `nhap` thì kéo thả / kéo giãn KHÔNG ghi vào chuyến thật mà gọi onNhap(idChuyen, patch); thanh tàu đã sửa trong phương án có viền vàng; lần chuyển bến của phương án vẽ như thật.
export default function Gantt({ voyages, tu, soNgay, pxNgay: pxGoc, che = "ben", gon = false, maxH = "70vh", ghep = false, giaDuoc = false, nhap = null, onNhap }) {
  const K = gon ? CO.gon : CO.thuong, ROW = K.row, LABEL = K.label;
  const { D, quyen, run, api, setVoyageMo, toast } = useApp();
  const Dh = useMemo(() => (nhap ? { ...D, stopsOf: phuLenStops(D.stopsOf, nhap, D.now) } : D), [D, nhap]); // D có thêm các lần chuyển bến của phương án nháp
  const hienGhep = ghep && D.coSql28; // hàng bến ghép chỉ khi CSDL đã có cột bến phụ (SQL 28)
  const [keo, setKeo] = useState(null); // { v, dx, dy, x0, y0, moved }
  const [gian, setGian] = useState(null); // kéo giãn thanh tàu: { x, canh: "trai" | "phai", x0, dx, cx, cy, moved }
  const [tro, setTro] = useState(null); // { x, cx, cy } thanh tàu đang trỏ chuột
  const khung = useRef();
  const rongKhung = useBeRong(khung);
  const pxNgay = pxGoc === "vua" ? pxVuaKhung(rongKhung, LABEL, soNgay) : pxGoc;
  const den = tu + soNgay * DAY, W = soNgay * pxNgay;
  const xOf = (t) => ((t - tu) / DAY) * pxNgay;

  const hang = useMemo(() => xepHangBen(Dh, voyages, tu, den, che, K, { ghep: hienGhep }), [voyages, Dh, D.berths, D.now, tu, den, che, gon, hienGhep]); // eslint-disable-line react-hooks/exhaustive-deps
  const cao = hang.reduce((s, r) => s + r.h, 0);

  const benTaiY = (y) => hang.find((r) => y >= r.y && y < r.y + r.h)?.ma;

  // ---- Kéo giãn: nắm mép phải (ETD / ATD) hoặc mép trái (ETB / ATB) của thanh tàu để đổi giờ ngay trên lịch, không cần mở phiếu chuyến ----
  // Chỉ mép trái của đoạn đầu và mép phải của đoạn cuối (tàu có chuyển bến: các mốc giữa sửa ở phiếu chuyến). Bước 30 phút, tối thiểu 30 phút ở bến.
  const coGian = (x) => giaDuoc && quyen.nhap && !x.v.huy && (!nhap || (!x.v.atb && !x.v.atd)); // phương án nháp chỉ đổi ETB / ETD (chưa có mốc thực tế)
  const moc = (x, canh) => (canh === "trai" ? (x.v.atb ? "atb" : "etb") : (x.v.atd ? "atd" : "etd"));
  const tenMoc = { atb: "ATB", etb: "ETB", atd: "ATD", etd: "ETD" };
  const tinhGian = ({ x, canh, dx }) => {
    const lech = Math.round(((dx / pxNgay) * DAY) / SNAP) * SNAP;
    return canh === "trai" ? { a: Math.min(x.a + lech, x.b - SNAP), b: x.b } : { a: x.a, b: Math.max(x.b + lech, x.a + SNAP) };
  };
  const onDownGian = (e, x, canh) => {
    if (e.button !== 0) return;
    e.stopPropagation(); setTro(null);
    e.currentTarget.setPointerCapture(e.pointerId);
    setGian({ x, canh, x0: e.clientX, dx: 0, moved: false });
  };
  const xongGian = () => {
    const g = gian; setGian(null);
    if (!g?.moved) return;
    const { a, b } = tinhGian(g), m = moc(g.x, g.canh), gia = g.canh === "trai" ? a : b, cu = g.canh === "trai" ? g.x.a : g.x.b;
    if (gia === cu) return;
    if (nhap) return onNhap?.(g.x.v.id, { [m]: iso(gia) });
    run(() => api.updateVoyage(g.x.v.id, { [m]: iso(gia) }), `${g.x.v.ten_tau}: ${tenMoc[m]} → ${ngayGio(gia)} (ở bến ${thoiLuong((b - a) / 36e5, { ngan: true })})`);
  };
  const onDown = (e, x) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setKeo({ x, dx: 0, dy: 0, x0: e.clientX, y0: e.clientY, moved: false, coKeo: quyen.nhap && KEO_DUOC.has(x.st) });
  };
  const onMove = (e) => {
    if (gian) {
      const dx = e.clientX - gian.x0;
      if (!gian.moved && Math.abs(dx) < 4) return;
      return setGian({ ...gian, dx, cx: e.clientX, cy: e.clientY, moved: true });
    }
    if (!keo) return;
    const dx = e.clientX - keo.x0, dy = e.clientY - keo.y0;
    if (!keo.moved && Math.hypot(dx, dy) < 5) return;
    setKeo({ ...keo, dx, dy, moved: true, cx: e.clientX, cy: e.clientY });
  };
  // Bến và giờ mới theo chỗ đang kéo. Dời lên / xuống bao nhiêu dòng thì bến chính (và bến phụ, nếu có) dời bấy nhiêu dòng;
  // tàu hai bến dời sang hai bến mới vẫn liền nhau thì giữ hai bến
  const tinhKeo = ({ x, dx, dy }) => {
    const lech = Math.round(((dx / pxNgay) * DAY) / SNAP) * SNAP;
    const rowCu = hang.find((r) => r.ma === x.rowMa) || hang.find((r) => r.ma === (x.v.ben_ma || ""));
    const rowMoi = benTaiY(rowCu.y + x.top + dy + K.bar / 2) ?? rowCu.ma;
    let benMoi = x.v.ben_ma || "", phuMoi = x.v.ben_phu || "";
    const hangMoi = hang.find((r) => r.ma === rowMoi);
    if (hienGhep) {
      // Có hàng bến ghép: thả vào hàng ghép (B03/05…) thì tàu cập hai bến đó; thả vào hàng một bến thì tàu cập một bến đó
      if (rowMoi !== rowCu.ma) { if (hangMoi?.cap) [benMoi, phuMoi] = hangMoi.cap; else { benMoi = rowMoi; phuMoi = ""; } }
    } else if (rowMoi !== rowCu.ma) {
      const thu = D.berths.map((b) => b.ma), lechDong = thu.indexOf(rowMoi) - thu.indexOf(rowCu.ma);
      const doi = (ma) => (thu.includes(ma) && thu.indexOf(rowCu.ma) >= 0 && rowMoi ? thu[thu.indexOf(ma) + lechDong] || "" : "");
      benMoi = x.v.ben_phu ? doi(x.v.ben_ma) || rowMoi : rowMoi;
      phuMoi = x.v.ben_phu ? doi(x.v.ben_phu) : "";
      if (!laBenLienKe(D.berths, benMoi, phuMoi)) { benMoi = rowMoi; phuMoi = ""; }
    }
    return { lech, benMoi, phuMoi };
  };
  const onUp = () => {
    if (gian) return xongGian();
    if (!keo) return;
    const { x, moved, coKeo } = keo;
    setKeo(null);
    if (!moved) return setVoyageMo(x.v.id);
    if (!coKeo) return toast(quyen.nhap ? "Tàu đã cập bến: sửa mốc giờ trong phiếu chuyến" : "Vai trò Xem không dời được lịch", "warn");
    const { lech, benMoi, phuMoi } = tinhKeo(keo);
    if (!lech && benMoi === (x.v.ben_ma || "") && phuMoi === (x.v.ben_phu || "")) return;
    const doiBen = benMoi !== (x.v.ben_ma || "") || phuMoi !== (x.v.ben_phu || "");
    // Đổi bến thì bỏ vị trí mét cũ
    const patch = { ben_ma: benMoi || null, etb: iso(x.a + lech), etd: iso(x.b + lech), ...(D.coSql28 ? { ben_phu: phuMoi || null, ...(doiBen ? { vi_tri: null } : {}) } : {}) };
    if (nhap) return onNhap?.(x.v.id, { ben_ma: benMoi || "", ben_phu: phuMoi || "", etb: patch.etb, etd: patch.etd });
    const luu = () => run(() => api.updateVoyage(x.v.id, patch), `Đã dời ${x.v.ten_tau} sang ${benMoi ? "bến " + noiHaiBen(benMoi, patch.ben_phu) : "chưa xếp bến"}, cập ${ngayGio(patch.etb)}`);
    luu(); // đường line chỉ hiển thị và kéo thả: lưu ngay, không kiểm tra hay cảnh báo
  };

  const ngayDs = Array.from({ length: soNgay }, (_, i) => tu + i * DAY);
  return (
    <>
      <div ref={khung} className="scroll-x relative rounded-md border" style={{ maxHeight: maxH }}>
        <div style={{ width: LABEL + W }} className="relative select-none">
          {/* Tiêu đề ngày */}
          <div className="sticky top-0 z-20 flex border-b bg-card" style={{ height: K.head }}>
            <div className={cn("sticky left-0 z-30 border-r bg-card px-2 py-1 font-semibold text-muted-foreground", K.chu)} style={{ width: LABEL, minWidth: LABEL }}>Bến</div>
            {ngayDs.map((t, i) => { const d = new Date(t), cn0 = d.getDay() === 0, [l1, l2] = nhanNgay(d, pxNgay, i === 0, i); return (
              <div key={t} {...cotNgayProps(d, pxNgay, i === 0)} className={cn("shrink-0 whitespace-nowrap border-r text-center leading-tight", pxNgay < 24 && (i === 0 || d.getDate() === 1) ? "relative z-[1] overflow-visible" : "overflow-hidden", K.chu, cn0 && "bg-muted/60", pxNgay < 50 && d.getDate() === 1 && "border-l border-l-foreground/40")}>
                <div className={cn("font-semibold tabular-nums", gon ? "pt-0.5" : "pt-1")}>{l1}</div><div className="min-h-[1em] text-muted-foreground">{l2}</div>
              </div>); })}
          </div>
          {/* Hàng bến */}
          <div className="relative" style={{ height: cao }} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => { setKeo(null); setGian(null); }}>
            {ngayDs.map((t, i) => <div key={t} className={cn("absolute inset-y-0 border-r", new Date(t).getDay() === 0 && "bg-muted/40")} style={{ left: LABEL + i * pxNgay, width: pxNgay }} />)}
            {D.now >= tu && D.now <= den && <div className="absolute inset-y-0 z-10 w-0.5 bg-bad/80" style={{ left: LABEL + xOf(D.now) }} title={`Hiện tại ${ngayGio(D.now)}`} />}
            {hang.map((r) => (
              <div key={r.ma || "_"} className={cn("absolute inset-x-0 border-b", r.cap && "bg-primary/[0.05]")} style={{ top: r.y, height: r.h }}>
                <div className={cn("sticky left-0 z-20 flex h-full flex-col justify-center overflow-hidden border-r bg-card px-2 leading-tight", r.cap && "border-l-2 border-l-primary/60")} style={{ width: LABEL }}
                  title={r.cap ? `Bến ghép ${noiHaiBen(r.cap[0], r.cap[1])}: tàu dài cập vắt qua hai bến liền kề. Thả thanh tàu vào hàng này để đổi sang cập hai bến.` : r.b ? `Bến ${r.b.ma}: DWT ${so(r.b.dwt_max)} · mớn ${r.b.mon_cung ? "≤" : ""}${so(r.b.mon_max, 2)} m · dài ${met(r.b.loa_max)} m\n${r.b.loai_hang || ""}` : "Chuyến chưa xếp bến"}>
                  <span className={cn("font-mono font-semibold", gon ? "text-[0.6875rem]" : "text-[0.8125rem]", r.cap && "text-primary")}>{r.cap ? `⇕ ${noiHaiBen(r.cap[0], r.cap[1])}` : r.b ? tenBen(r.b.ma) : "Chưa xếp"}</span>
                  {r.b && !gon && <span className="truncate text-[0.6875rem] text-muted-foreground">{r.b.mon_cung ? "≤" : ""}{so(r.b.mon_max, 1)}m · {met(r.b.loa_max)}m</span>}
                  {r.cap && !gon && <span className="truncate text-[0.6875rem] text-muted-foreground">bến ghép</span>}
                </div>
                {r.ds.map((x) => {
                  const dangKeo = keo?.x.v.id === x.v.id && keo.moved && keo.coKeo;
                  const gx = gian?.moved && gian.x.v.id === x.v.id && gian.x.a === x.a ? tinhGian(gian) : null; // đang kéo giãn thanh này: vẽ theo mốc mới
                  const dangGian = !!gx, xa = gx?.a ?? x.a, xb = gx?.b ?? x.b;
                  const left = Math.max(0, xOf(xa)), right = Math.min(W, xOf(xb)), w = Math.max(6, right - left);
                  const gianTrai = coGian(x) && x.dau, gianPhai = coGian(x) && x.cuoi, tayG = Math.min(8, Math.max(4, w / 4));
                  const cs = x.st === "lam_hang" ? chiSo(x.v, Dh.stopsOf(x.v.id), D.now) : null;
                  const mau = TRANG_THAI[x.st].mau;
                  const top = x.top, troVao = (e) => !keo && e.pointerType === "mouse" && setTro({ x, cx: e.clientX, cy: e.clientY });
                  const dsStops = Dh.stopsOf(x.v.id);
                  // Toàn thời gian: đoạn chờ bến (đến neo / NOR -> cập bến) và các vạch mốc
                  const choL = x.a0 != null ? Math.max(0, xOf(x.a0)) : null, choR = x.a0 != null ? Math.min(W, xOf(xa)) : null;
                  const coCho = choL != null && choR > choL;
                  const vach = che === "toan" ? [["NOR", x.v.nor], ["BĐ làm hàng", x.v.bd_lam_hang], ["KT làm hàng", x.v.kt_lam_hang]].filter(([, t]) => t && ms(t) >= tu && ms(t) <= den) : [];
                  return (
                    <Fragment key={x.v.id}>
                    {coCho && (
                      <div onPointerDown={(e) => { setTro(null); onDown(e, x); }} onPointerMove={troVao} onPointerLeave={() => setTro(null)}
                        className={cn("absolute z-10 flex cursor-pointer items-center justify-end overflow-hidden rounded-l-md border border-r-0 px-1 font-medium", K.chu, dangKeo && "opacity-40")}
                        style={{ left: LABEL + choL, width: choR - choL, top, height: K.bar, ...kieuCho(MAU_CHO.ben, false) }}>
                        <PhanChoHang stops={dsStops} t0={x.a0} t1={x.a} xOf={xOf} left0={choL} now={D.now} gon={gon} />
                        {choR - choL > 70 && !gon && <span className="relative truncate">Chờ bến {thoiLuong((x.a - x.a0) / 36e5, { ngan: true })}</span>}
                      </div>
                    )}
                    {vach.map(([ten, t]) => <div key={ten} className="pointer-events-none absolute z-20 w-0.5 rounded bg-white/90 shadow" style={{ left: LABEL + xOf(ms(t)) - 1, top: top - 2, height: K.bar + 4 }} />)}
                    <div onPointerDown={(e) => { setTro(null); onDown(e, x); }}
                      onPointerMove={troVao} onPointerLeave={() => setTro(null)}
                      className={cn("absolute z-10 flex items-center overflow-hidden rounded-md px-1.5 font-medium text-white shadow-sm", K.chu, coCho && "rounded-l-none",
                        KEO_DUOC.has(x.st) && quyen.nhap ? "cursor-grab" : "cursor-pointer", dangKeo && "z-30 cursor-grabbing opacity-90 ring-2 ring-white", dangGian && "z-30 ring-2 ring-white", nhap?.doi?.[x.v.id] && !dangKeo && !dangGian && "ring-2 ring-amber-300 ring-offset-1",
                        x.uocTT && "border-2 border-dashed border-white/80", x.v.huy && "line-through opacity-50")}
                      style={{ left: LABEL + left, width: w, top, height: K.bar, background: x.uoc ? `repeating-linear-gradient(135deg, ${mau}, ${mau} 8px, ${mau}cc 8px, ${mau}cc 12px)` : mau,
                        transform: dangKeo ? `translate(${keo.dx}px, ${keo.dy}px)` : undefined }}
                      aria-label={`${x.v.ten_tau}: ${TRANG_THAI[x.st].ten}`}>
                      {cs && <div className="absolute inset-y-0 left-0 bg-black/25" style={{ width: `${Math.min(100, (cs.hoanTat || 0) * 100)}%` }} />}
                      <span className="relative truncate">{x.uocTT ? "≈ " : ""}{x.v.uu_tien ? "★ " : ""}{x.haiBen ? "⇕ " : ""}{x.v.ten_tau}{x.haiBen && !gon && w > 110 && !r.cap ? ` (${x.haiBen})` : ""}{!gon && w > 140 && x.v.khoi_luong ? ` · ${so(x.v.khoi_luong)}t` : ""}</span>
                      {/* Tay nắm kéo giãn: mép trái đổi ETB / ATB, mép phải đổi ETD / ATD */}
                      {gianTrai && <span onPointerDown={(e) => onDownGian(e, x, "trai")} title={`Kéo để đổi ${tenMoc[moc(x, "trai")]}`} className="group/g absolute inset-y-0 left-0 z-20 flex cursor-ew-resize items-center justify-center bg-black/0 hover:bg-white/40" style={{ width: tayG }}><i className="h-1/2 w-px bg-white/0 group-hover/g:bg-white" /></span>}
                      {gianPhai && <span onPointerDown={(e) => onDownGian(e, x, "phai")} title={`Kéo để đổi ${tenMoc[moc(x, "phai")]}`} className="group/g absolute inset-y-0 right-0 z-20 flex cursor-ew-resize items-center justify-center bg-black/0 hover:bg-white/40" style={{ width: tayG }}><i className="h-1/2 w-px bg-white/0 group-hover/g:bg-white" /></span>}
                    </div>
                    </Fragment>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.6875rem] text-muted-foreground">
        {TRANG_THAI_HIEN.map(([k, t]) => <span key={k} className="flex items-center gap-1"><i className="inline-block h-2.5 w-4 rounded-sm" style={{ background: t.mau }} />{t.ten}</span>)}
        <span className="flex items-center gap-1"><i className="inline-block h-2.5 w-4 rounded-sm" style={{ background: "repeating-linear-gradient(135deg,#94a3b8,#94a3b8 4px,#94a3b8aa 4px,#94a3b8aa 6px)" }} />Giờ rời ước tính</span>
        <span className="flex items-center gap-1"><i className="inline-block h-2.5 w-4 rounded-sm border-2 border-dashed border-slate-400" />≈ Trạng thái theo giờ dự kiến (chưa ghi mốc thực tế)</span>
        <span className="flex items-center gap-1"><i className="inline-block h-3 w-0.5 bg-bad" />Hiện tại</span>
        {giaDuoc && quyen.nhap && <span className="flex items-center gap-1"><i className="inline-block h-2.5 w-1 cursor-ew-resize rounded-sm bg-white ring-1 ring-slate-400" />Kéo mép trái / phải thanh tàu để đổi ETB·ATB / ETD·ATD</span>}
        <ChuThichCho toan={che === "toan"} />
        {che === "toan" && <span className="flex items-center gap-1"><i className="inline-block h-3 w-0.5 bg-white" />Vạch NOR, bắt đầu / kết thúc làm hàng</span>}
      </div>
      {keo?.moved && keo.coKeo && (() => { const k = tinhKeo(keo); return (
        <div className="pointer-events-none fixed z-50 rounded-md border bg-popover px-2.5 py-1.5 text-xs shadow-lg" style={{ left: (keo.cx ?? 0) + 16, top: (keo.cy ?? 0) + 16 }}>
          <div className="font-semibold">{keo.x.v.ten_tau}{keo.x.v.loa ? ` · ${met(keo.x.v.loa)} m` : ""}</div>
          <div>Bến <b>{k.benMoi ? noiHaiBen(k.benMoi, k.phuMoi) : "chưa xếp"}</b>{k.benMoi !== (keo.x.v.ben_ma || "") && keo.x.v.vi_tri != null ? <span className="text-muted-foreground"> · bỏ vị trí mét cũ</span> : keo.x.v.vi_tri != null ? <> · mét <b>{viTriChu(keo.x.v.vi_tri, keo.x.v.loa)}</b></> : null}</div>
          <div>Cập <b className="tabular-nums">{ngayGio(keo.x.a + k.lech)}</b> → rời <b className="tabular-nums">{ngayGio(keo.x.b + k.lech)}</b>{k.lech ? <span className="text-muted-foreground"> ({k.lech > 0 ? "+" : "−"}{so(Math.abs(k.lech) / 36e5, 1)} giờ)</span> : null}</div>
          <div className="text-muted-foreground">Chọn vị trí mét: chuyển sang chế độ Theo mét</div>
        </div>); })()}
      {gian?.moved && (() => { const g = tinhGian(gian), m = moc(gian.x, gian.canh), lech = (gian.canh === "trai" ? g.a - gian.x.a : g.b - gian.x.b); return (
        <div className="pointer-events-none fixed z-50 rounded-md border bg-popover px-2.5 py-1.5 text-xs shadow-lg" style={{ left: (gian.cx ?? 0) + 16, top: (gian.cy ?? 0) + 16 }}>
          <div className="font-semibold">{gian.x.v.ten_tau}</div>
          <div>{tenMoc[m]}: <b className="tabular-nums">{ngayGio(gian.canh === "trai" ? g.a : g.b)}</b>{lech ? <span className="text-muted-foreground"> ({lech > 0 ? "+" : "−"}{thoiLuong(Math.abs(lech) / 36e5, { ngan: true })})</span> : null}</div>
          <div className="text-muted-foreground">Ở bến {ngayGio(g.a)} → {ngayGio(g.b)} · {thoiLuong((g.b - g.a) / 36e5, { ngan: true })}</div>
        </div>); })()}
      {tro && !keo && !gian && <TheTau x={tro.x} cx={tro.cx} cy={tro.cy} />}
    </>
  );
}

// Khung thông tin đầy đủ khi trỏ chuột vào thanh tàu: hàng, khối lượng, tiến độ, mốc giờ, bãi, phương tiện, cẩu, cảnh báo
export function TheTau({ x, cx, cy }) {
  const { D, quyen } = useApp();
  const cranes = useCau();
  const tb = thietBiChuyen(x.v, D.plansOf(x.v.id), { cranes, stops: D.stopsOf(x.v.id), now: D.now });
  const v = x.v, cs = chiSo(v, D.stopsOf(v.id), D.now);
  const canh = D.alerts.filter((a) => a.voyage.id === v.id);
  const W = 340, trai = cx + 16 + W > window.innerWidth ? cx - W - 16 : cx + 16;
  const el = useRef(); const [cao, setCao] = useState(0);
  useLayoutEffect(() => { setCao(el.current?.offsetHeight || 0); }, [v.id]);
  // Đặt khung dưới con trỏ; không đủ chỗ thì đẩy lên cho vừa màn hình
  const tren = Math.max(8, Math.min(cy + 12, window.innerHeight - cao - 8));
  const moc = [["ETA", v.eta], ["Dự kiến cập (ETB)", v.etb], ["Dự kiến rời (ETD)", v.etd], ...MOC.slice(1).map((m) => [m.ngan, v[m.k]])].filter(([, t]) => t);
  const D2 = ({ l, children }) => <div className="flex gap-2"><span className="w-28 shrink-0 text-muted-foreground">{l}</span><span className="min-w-0 flex-1">{children}</span></div>;
  return (
    <div ref={el} className="pointer-events-none fixed z-50 grid max-h-[calc(100vh-16px)] gap-1.5 overflow-hidden rounded-lg border bg-popover p-3 text-xs text-popover-foreground shadow-xl"
      style={{ width: W, left: Math.max(8, trai), top: tren, visibility: cao ? "visible" : "hidden" }}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1"><div className="text-sm font-semibold">{v.ten_tau}</div><div className="text-muted-foreground">{v.ma_chuyen}</div></div>
        <span className="rounded px-1.5 py-0.5 text-[0.6875rem] font-semibold text-white" style={{ background: TRANG_THAI[x.st].mau }}>{TRANG_THAI[x.st].ten}</span>
      </div>
      <D2 l="Bến">{v.ben_ma ? `${tenBenChuyen(v)}${v.vi_tri != null ? " " + viTriChu(v.vi_tri, v.loa) : ""}` : "Chưa xếp"}{v.dwt ? ` · DWT ${so(v.dwt)}` : ""}{v.draft ? ` · mớn ${so(v.draft, 2)} m` : ""}{v.loa ? ` · LOA ${so(v.loa, 1)} m` : ""}</D2>
      <D2 l="Hàng">{v.huong === "xuat" ? "Xuất" : "Nhập"} {v.loai_hang}{v.ten_hang && v.ten_hang !== v.loai_hang ? ` – ${v.ten_hang}` : ""}</D2>
      <D2 l="Khối lượng"><b>{tanK(v.khoi_luong)}</b> · đã làm {tanK(cs.daLam)}{cs.hoanTat != null ? ` (${pct(cs.hoanTat)})` : ""} · còn {tanK(cs.conLai)}</D2>
      {v.so_mang != null && <D2 l="Số máng">{v.so_mang} máng</D2>}
      <D2 l="Cam kết">{+v.cam_ket ? `${tanK(v.cam_ket)}/ngày` : v.cam_ket_ghi_chu || TRONG}{cs.nangSuat != null ? ` · thực ${tanK(cs.nangSuat)}/ngày` : ""}</D2>
      <div className="mt-0.5 grid gap-1 border-t pt-1.5">
        <D2 l="GEAR">{v.gear || TRONG}</D2>
        <D2 l="DEM/day">{v.dem_day || TRONG}</D2>
        <D2 l="Cẩu">{tb.cau.join(", ") || TRONG}{tb.bangTai ? ` · băng tải ${tb.bangTai}` : ""}</D2>
        {tb.cauTau && (+tb.cauTau.so > 0 || +tb.cauTau.nang_suat > 0) && <D2 l="Cẩu tàu">{tb.cauTau.so ?? "?"} cẩu × {tb.cauTau.nang_suat ?? "?"} t/h</D2>}
        {tb.cauGan.length > 0 && <D2 l="Gắn cẩu">{tb.cauGan.join(", ")}</D2>}
        <D2 l={v.huong === "xuat" ? "Kho/Bãi xuất" : "Kho/Bãi nhận"}>{(v.bai_kl || []).filter((b) => b?.bai).map((b) => `${b.bai}${b.khoi_luong != null ? ` - ${tanK(b.khoi_luong)}` : b.ghi_chu ? ` - ${b.ghi_chu}` : ""}`).join("; ") || TRONG}</D2>
        <D2 l="PT. Vận chuyển">{dsGiaTri(v.pt_van_chuyen) || TRONG}</D2>
        <D2 l="PT. Kho Bãi">{dsGiaTri(v.pt_kho_bai) || TRONG}</D2>
        <D2 l="LAYTIME">{v.laytime_txt || TRONG}</D2>
        <D2 l="LSD">{v.lsd || TRONG}</D2>
        <D2 l="Ghi chú">{v.ghi_chu || TRONG}</D2>
      </div>
      <div className="mt-0.5 border-t pt-1.5">{moc.map(([l, t]) => <D2 key={l} l={l}><span className="tabular-nums">{ngayGioNam(t)}</span></D2>)}</div>
      {cs.choNeo != null && <D2 l="Chờ bến">{thoiLuong(cs.choNeo)}</D2>}
      {canh.length > 0 && <div className="mt-0.5 grid gap-1 border-t pt-1.5">{canh.map((a) => <div key={a.id} className="flex gap-1.5"><MucIcon muc={a.muc} className="h-3.5 w-3.5" />{a.nd}</div>)}</div>}
      <div className="text-[0.6875rem] text-muted-foreground">{KEO_DUOC.has(x.st) && quyen.nhap ? "Kéo để đổi bến / giờ dự kiến · bấm để mở phiếu" : "Bấm để mở phiếu chuyến"}</div>
    </div>
  );
}
