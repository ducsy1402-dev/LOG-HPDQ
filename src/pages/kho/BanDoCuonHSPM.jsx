import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Search, Upload, TriangleAlert, Crosshair, Download, Hand, Keyboard, Maximize2 } from "lucide-react";
import { useApp } from "@/store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, NativeSelect, Field } from "@/components/ui/input";
import { Empty } from "@/components/common";
import { mucDay } from "./khoUi";
import { so, pct, plain } from "@/lib/format";
import { ngayStr, NGUONG_KHO } from "@/lib/kho";
import { cn } from "@/lib/utils";
import { NGUONG_TUOI, LOAI_CANH_BAO, dungSoDo, cuonTonLau, doanCot, docCuon, phanTichViTri, canhBaoViTri, nhomViTriKhac } from "@/lib/hspm";
import { xuatExcel } from "@/lib/xuatExcel";
import { boCuc3D } from "@/lib/hspm3d";
import { useKeoTay } from "./useKeoTay";

const CHO_PHEP_3D = false; // 3D đã làm xong nhưng TẠM ẨN (anh Sỹ 23/12/2026: tạm thời chưa dùng); bật true để dùng lại

const SoDo3D = lazy(() => import("./SoDo3DHSPM")); // three.js chỉ tải khi mở chế độ 3D

// SƠ ĐỒ CUỘN KHO HSPM (anh Sỹ 22/12/2026): vẽ như mặt bằng 2D (gian A–D từ trên xuống, khu 1–4 từ phải qua trái, line từ trên xuống); mỗi cuộn là HÌNH TRÒN có số vị trí bên trong,
// ba lớp xếp tổ ong (Z trên, Y giữa, X dưới) theo mã HA01X01. Vòng tròn trống = viền mờ; có cuộn = tô màu theo số ngày lưu chứa. Bấm vòng tròn xem cuộn; trùng vị trí có viền vàng.
// Dữ liệu: ảnh chụp tồn SAP theo ID cuộn (SQL 46), nhập từ file Excel ngay trên màn hình này. Chỉ xem, không ghi vào sổ kho.
const ZOOM = [["Toàn cảnh", 6], ["Nhỏ", 12], ["Chi tiết", 22], ["Lớn", 30]]; // đường kính cuộn (px): Toàn cảnh / Nhỏ để nhìn tổng thể (không ghi số), Chi tiết và Lớn ghi đủ lớp + vị trí (X01, Y02…); line dài 48 cột nên Chi tiết / Lớn phải kéo ngang
const MAU_LAP = { co: "#3b82f6", ton: { ok: "text-ok", warn: "text-warn", bad: "text-bad", xam: "text-muted-foreground" } }; // chế độ lấp đầy: có cuộn một màu, trống để trống
const GIAN_LINE = [["Sát", 2], ["Vừa", 12], ["Rộng", 26]]; // khoảng cách giữa các line (px)
const HE = 0.866; // hai cuộn lớp trên nằm lõm giữa hai cuộn lớp dưới (xếp tổ ong)
const MAU = ["#10b981", "#eab308", "#f97316", "#ef4444"], MAU_KHONG_NGAY = "#64748b";
const NHAN_BAC = (n) => [`Dưới ${n[0]} ngày`, `${n[0]}–${n[1] - 1} ngày`, `${n[1]}–${n[2] - 1} ngày`, `Từ ${n[2]} ngày (tồn lâu)`];
const mauO = (x) => (x.bac == null ? MAU_KHONG_NGAY : MAU[x.bac]);
const T = (v, d = 1) => (v == null ? "—" : so(v, d));
const ngayVN = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : "—");

function The({ nhan, gt, phu, tone }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="text-[0.6875rem] font-medium uppercase tracking-wide text-muted-foreground">{nhan}</div>
      <div className={cn("mt-1 text-xl font-semibold tabular-nums", tone === "bad" && "text-bad", tone === "ok" && "text-ok", tone === "warn" && "text-warn")}>{gt}</div>
      {phu && <div className="mt-0.5 text-xs text-muted-foreground">{phu}</div>}
    </div>
  );
}

// Một line: ba hàng cuộn tròn (Z trên cùng, X dưới cùng); vị trí v nằm ở x = (v − 1) × nửa đường kính → cuộn lớp trên đúng giữa hai cuộn lớp dưới (như hình "Layout 1 line")
// che: "tuoi" (màu theo số ngày lưu chứa) | "lap" (có cuộn một màu / trống)
function Line({ l, d, che, chon, dich, onChon, ray }) {
  const cao = d * (1 + 2 * HE), coChu = d >= 30 ? 10 : d >= 20 ? 8 : 0, lap = l.soO ? l.coCuon / l.soO : null;
  return (
    <div className={cn("flex items-center gap-1.5 rounded-md px-1 py-0.5", l.line % 2 === 0 ? "bg-muted/40" : "bg-transparent")} title={`${l.ma}: ${l.coCuon}/${l.soO} vị trí có cuộn`}>
      <div className={cn("relative shrink-0", ray && "rounded-sm bg-sky-500/10 outline outline-1 outline-dashed outline-sky-500/40")} style={{ width: l.p * d, height: cao }}>
        {["Z", "Y", "X"].map((lop, hang) => l.o[lop].map((c) => {
          const x = c.cuon, la = chon && x && chon.i === x.i, tim = dich && x && dich === x.i, nen = x ? (che === "tuoi" ? mauO(x) : MAU_LAP.co) : undefined, chuTrang = x && (che === "lap" || x.bac === 3);
          return (
            <button key={c.ma} id={`o-${c.ma}`} type="button" onClick={() => onChon(x || { trong: true, ma: c.ma })}
              title={x ? `${c.ma} · ID ${x.i} · ${T(x.t, 2)} t${x.n ? ` · nhập ${ngayVN(x.n)} (${x.tuoi} ngày)` : ""}${c.trung ? " · TRÙNG vị trí" : ""}` : `${c.ma} · trống`}
              className={cn("absolute grid place-items-center rounded-full border font-bold leading-none transition-transform hover:z-10 hover:scale-125", x ? "border-black/30" : "border-muted-foreground/30 text-muted-foreground/50", la && "z-10 ring-2 ring-primary ring-offset-1", tim && "z-10 animate-pulse ring-2 ring-fuchsia-500 ring-offset-1", c.trung && "ring-2 ring-amber-400")}
              style={{ width: d - 1.5, height: d - 1.5, left: (c.vt - 1) * d / 2 + 0.75, top: hang * HE * d + 0.75, fontSize: coChu, background: nen, color: x ? (chuTrang ? "#fff" : "#111") : undefined, letterSpacing: "-0.02em" }}>
              {coChu ? `${lop}${String(c.vt).padStart(2, "0")}` : null}
            </button>
          );
        }))}
      </div>
      <span className="w-14 shrink-0 text-[0.6875rem] tabular-nums text-muted-foreground"><b className="text-foreground">{String(l.line).padStart(2, "0")}</b> {che === "tuoi" ? <>{l.coCuon}{l.lau ? <b className="ml-0.5 text-bad">{l.lau}!</b> : null}</> : <b className={MAU_LAP.ton[mucDay(lap)]}>{lap == null ? "—" : pct(lap)}</b>}</span>
    </div>
  );
}

// Một khu (cột) của gian: các line từ trên xuống; riêng gian có Gian Ray chen giữa (sau `sauLine` line đầu) thì có thêm dãy ray (hoặc khoảng trống nếu khu này không có ray) để các khu thẳng hàng
function KhuCot({ so, k, ray, sauLine, coRay, d, gap, che, chon, dich, onChon }) {
  const lap = k.o ? k.coCuon / k.o : null, cao = d * (1 + 2 * HE) + 2, tren = ray ? k.lines.slice(0, sauLine) : k.lines, duoi = ray ? k.lines.slice(sauLine) : [];
  const L = (l, r) => <Line key={l.ma} l={l} d={d} che={che} chon={chon} dich={dich} onChon={onChon} ray={r} />;
  return (
    <div data-khu={so} className="grid content-start gap-1 rounded-md border-2 border-red-500/50 p-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs"><b>Khu {so} <span className="font-normal text-muted-foreground">({k.ten})</span></b>
        <span className="text-muted-foreground tabular-nums">{k.coCuon}/{k.o} · {lap == null ? "—" : pct(lap)} · {T(k.tan, 0)} t{k.lau ? <b className="ml-1 text-bad">{k.lau} lâu</b> : null}</span></div>
      <div className="grid" style={{ gap }}>
        {tren.map((l) => L(l, false))}
        {coRay && (ray
          ? <div className="grid rounded border border-dashed border-sky-500/50 bg-sky-500/5 p-1" style={{ gap }}><div className="text-[0.625rem] font-semibold uppercase tracking-wide text-sky-500">Gian Ray ĐS ({ray.coCuon}/{ray.o})</div>{ray.lines.map((l) => L(l, true))}</div>
          : <div style={{ height: cao * 3 + 18 }} aria-hidden />)}
        {duoi.map((l) => L(l, false))}
      </div>
    </div>
  );
}

// DANH SÁCH CẢNH BÁO CUỘN SAI VỊ TRÍ (anh Sỹ 22/12/2026): mỗi loại một thẻ có số lượng; bấm để xem bảng, lọc, bấm dòng để định vị trên sơ đồ, xuất Excel
const MUC_TONE = { sai: "bad", nghi: "warn", tt: "outline" };
function CanhBao({ cb, khac, tab, setTab, onChon, onDinhVi, ngayDL }) {
  const { toast, fail } = useApp();
  const [loc, setLoc] = useState("");
  const dem = useMemo(() => { const m = {}; for (const x of cb) m[x.loai] = (m[x.loai] || 0) + 1; return m; }, [cb]);
  const nhomKhac = useMemo(() => (tab === "khac" ? nhomViTriKhac(khac) : []), [tab, khac]);
  const canSua = cb.filter((x) => x.muc === "sai").length, nghi = cb.filter((x) => x.muc === "nghi").length;
  const k = plain(loc);
  const ds = useMemo(() => (tab ? cb.filter((x) => x.loai === tab && (!k || plain(`${x.i} ${x.v} ${x.h} ${x.lyDo}`).includes(k))) : []), [cb, tab, k]);
  if (!cb.length) return <div className="rounded-lg border border-ok/40 bg-ok/5 p-2 text-xs text-ok">Không có cuộn nào sai vị trí.</div>;
  const xuat = () => xuatExcel(`Canh-bao-vi-tri-HSPM-${ngayDL || ""}`, LOAI_CANH_BAO.filter(([m]) => dem[m]).map(([m, ten]) => ({
    ten, hang: [["Mức", "ID cuộn", "Vị trí ghi trong file", "Khối lượng (t)", "Hàng", "Ngày lưu chứa", "Số ngày", "Lý do", "Gợi ý"], ...cb.filter((x) => x.loai === m).map((x) => [x.muc === "sai" ? "Cần sửa" : x.muc === "nghi" ? "Nên kiểm tra" : "Để biết", x.i, x.v, x.t, x.h, ngayVN(x.n), x.tuoi ?? "", x.lyDo, x.goiY])],
  })), { toast, fail });
  return (
    <div className="grid gap-2 rounded-lg border border-warn/40 bg-warn/5 p-2.5">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <TriangleAlert className="h-4 w-4 text-warn" /><b className="text-sm">Cảnh báo vị trí cuộn</b>
        <span className="text-muted-foreground"><b className="text-bad">{canSua}</b> dòng cần sửa · <b className="text-warn">{nghi}</b> nên kiểm tra</span>
        <Button size="sm" variant="outline" className="ml-auto" onClick={xuat}><Download />Xuất Excel</Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {LOAI_CANH_BAO.filter(([m]) => dem[m]).map(([m, ten, muc]) => (
          <button key={m} type="button" onClick={() => setTab(tab === m ? null : m)} className={cn("rounded-md border px-2.5 py-1 text-xs font-medium transition-colors", tab === m ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent")}>
            {ten} <Badge tone={MUC_TONE[muc]} className="ml-1">{so(dem[m], 0)}</Badge>
          </button>
        ))}
      </div>
      {tab && <>
        <p className="text-xs text-muted-foreground">{{
          trung: "Nhiều cuộn cùng một mã vị trí: chỉ một cuộn vẽ được lên sơ đồ. Kiểm tra SAP: cuộn nào đã xuất hoặc đã chuyển chỗ mà chưa cập nhật.",
          sai: "Vị trí nhìn giống mã HSPM nhưng sai quy định (lớp X và Z phải lẻ, lớp Y phải chẵn, Z từ 03, số vị trí tối đa 119). Gợi ý là ô gần nhất hợp lệ.",
          luLung: "Cuộn lớp Y (hoặc Z) phải nằm trên hai cuộn lớp dưới. Ô đỡ trống nghĩa là vị trí ghi sai, hoặc cuộn bên dưới đã xuất mà SAP chưa cập nhật.",
          khongViTri: "Cuộn không có vị trí trong file SAP, nên chưa vẽ được.",
          khac: "Vị trí không phải mã HSPM (H + gian + line + lớp + vị trí): thường là kho / khu khác trong cùng file SAP. Nếu là cuộn của kho HSPM thì vị trí đang ghi sai quy định.",
        }[tab]}</p>
        {tab === "khac" && nhomKhac.length > 0 && (
          <div className="flex flex-wrap gap-1.5 text-xs">{nhomKhac.slice(0, 12).map((g) => <span key={g.dang} className="rounded-md border bg-card px-2 py-1" title={`Ví dụ: ${g.vd.join(", ")}`}><b className="font-mono">{g.dang}</b> · {so(g.soCuon, 0)} cuộn · {so(g.tan, 0)} t <span className="text-muted-foreground">(VD {g.vd[0]})</span></span>)}</div>
        )}
        <Input value={loc} onChange={(e) => setLoc(e.target.value)} placeholder="Lọc theo ID, vị trí, tên hàng, lý do…" className="max-w-sm" />
        <div className="max-h-96 overflow-auto rounded-lg border bg-card">
          <table className="w-full text-xs"><thead className="sticky top-0 bg-muted text-left"><tr><th className="p-1.5">ID cuộn</th><th className="p-1.5">Vị trí ghi</th><th className="p-1.5 text-right">Tấn</th><th className="p-1.5">Hàng</th><th className="p-1.5">Ngày</th><th className="p-1.5">Lý do</th><th className="p-1.5">Gợi ý</th></tr></thead>
            <tbody>{ds.slice(0, 500).map((x, i) => (
              <tr key={`${x.i}-${i}`} className="cursor-pointer border-t hover:bg-accent/40" onClick={() => (x.vt ? onDinhVi(x) : onChon(x))} title={x.vt ? "Bấm để định vị trên sơ đồ" : undefined}>
                <td className="p-1.5 font-mono">{x.i}</td><td className="p-1.5 font-mono">{x.v || "—"}</td><td className="p-1.5 text-right tabular-nums">{T(x.t, 2)}</td><td className="max-w-48 truncate p-1.5" title={x.h}>{x.h}</td><td className="whitespace-nowrap p-1.5">{ngayVN(x.n)}</td><td className="p-1.5 text-muted-foreground">{x.lyDo}</td><td className="p-1.5">{x.goiY}</td>
              </tr>))}</tbody></table>
          {ds.length === 0 && <div className="p-3 text-center text-xs text-muted-foreground">Không có dòng nào.</div>}
        </div>
        <div className="text-xs text-muted-foreground">{ds.length > 500 ? `Hiện 500 / ${so(ds.length, 0)} dòng đầu; lọc hoặc bấm Xuất Excel để xem đủ.` : `${so(ds.length, 0)} dòng.`}</div>
      </>}
    </div>
  );
}

function NhapFile({ sua, homNay, onXong }) {
  const { api, toast, fail } = useApp();
  const [f, setF] = useState(null), [dang, setDang] = useState(false), [anhXa, setAnhXa] = useState({}), [donVi, setDonVi] = useState("tu_dong"), [ngay, setNgay] = useState(homNay);
  const doc = async (file) => {
    if (!file) return;
    setDang(true);
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: true }), ws = wb.Sheets[wb.SheetNames[0]];
      const hang = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "" });
      const dauI = hang.slice(0, 10).findIndex((r) => r.filter((c) => String(c).trim()).length >= 3);
      if (dauI < 0) throw new Error("Không thấy dòng tiêu đề trong file");
      const tieuDe = hang[dauI].map((c) => String(c ?? "").trim()), dong = hang.slice(dauI + 1);
      setF({ ten: file.name, tieuDe, dong }); setAnhXa(doanCot(tieuDe));
    } catch (e) { fail(e); } finally { setDang(false); }
  };
  const cuon = useMemo(() => (f ? docCuon(f.dong, anhXa, { donVi }) : []), [f, anhXa, donVi]);
  const hopLe = cuon.filter((c) => phanTichViTri(c.v)).length, coNgay = cuon.filter((c) => c.n).length;
  const luu = async () => {
    if (!cuon.length) return toast("Chưa có cuộn nào để lưu", "warn");
    setDang(true);
    try { await api.luuTonCuonHSPM(ngay, cuon.map((c) => ({ i: c.i, v: c.v, t: c.t, n: c.n, h: c.h }))); toast(`Đã lưu ${cuon.length} cuộn (tồn ngày ${ngayVN(ngay)})`); onXong(); } catch (e) { fail(e); } finally { setDang(false); }
  };
  const cot = (k, nhan, goiY) => (
    <Field label={nhan} hint={goiY}>
      <NativeSelect value={anhXa[k] ?? ""} onChange={(e) => setAnhXa((a) => ({ ...a, [k]: e.target.value === "" ? undefined : +e.target.value }))} placeholder="(không có)"
        options={(f?.tieuDe || []).map((t, i) => [i, t || `Cột ${i + 1}`])} />
    </Field>
  );
  return (
    <div className="grid gap-3 rounded-lg border bg-card p-3">
      <div className="text-sm font-semibold">Nhập file tồn SAP kho HSPM</div>
      <p className="text-xs text-muted-foreground">File Excel tồn kho theo ID từng cuộn (có cột vị trí dạng <b>HA01X01</b>). Web tự đoán cột, anh kiểm tra lại rồi bấm Lưu. Mỗi ngày lưu một ảnh chụp riêng; các ngày cũ được giữ nguyên.</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="inline-flex"><input type="file" accept=".xlsx,.xls,.xlsm" className="sr-only" onChange={(e) => { doc(e.target.files?.[0]); e.target.value = ""; }} />
          <span className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border bg-background px-3 text-sm font-medium shadow-sm hover:bg-accent"><Upload className="h-4 w-4" />{f ? "Chọn file khác" : "Chọn file Excel"}</span></label>
        {f && <span className="text-xs text-muted-foreground">{f.ten} · {f.dong.length} dòng</span>}
      </div>
      {f && <>
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {cot("id", "ID cuộn", "mã từng cuộn")}{cot("viTri", "Vị trí", "HA01X01…")}{cot("kg", "Khối lượng")}{cot("ngay", "Ngày lưu chứa", "ngày nhập kho / sản xuất")}{cot("hang", "Tên hàng")}
          <Field label="Đơn vị khối lượng"><NativeSelect value={donVi} onChange={(e) => setDonVi(e.target.value)} options={[["tu_dong", "Tự nhận"], ["kg", "kg"], ["tan", "tấn"]]} /></Field>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span><b className="text-foreground">{cuon.length}</b> cuộn đọc được</span>
          <span className={cn(hopLe < cuon.length && "text-warn")}><b>{hopLe}</b> có vị trí đúng quy định</span>
          <span className={cn(coNgay < cuon.length && "text-warn")}><b>{coNgay}</b> có ngày lưu chứa</span>
          <span>Tổng <b className="text-foreground">{T(cuon.reduce((s, c) => s + (c.t || 0), 0), 0)}</b> t</span>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Tồn của ngày"><Input type="date" value={ngay} onChange={(e) => setNgay(e.target.value)} className="w-40" /></Field>
          <Button onClick={luu} disabled={dang || !sua || !cuon.length || !ngay} title={sua ? undefined : "Cần quyền chỉnh sửa Kho hàng kiện"}>{dang ? "Đang lưu…" : "Lưu ảnh chụp tồn"}</Button>
          {!sua && <span className="text-xs text-muted-foreground">Cần quyền chỉnh sửa Kho hàng kiện để lưu.</span>}
        </div>
      </>}
    </div>
  );
}

export default function BanDoCuonHSPM({ sua }) {
  const { api, fail } = useApp();
  const [du, setDu] = useState(undefined); // undefined = đang tải · null = chưa có dữ liệu / chưa chạy SQL 46
  const [nguong, setNguong] = useState(NGUONG_TUOI), [gianMa, setGianMa] = useState(null), [tim, setTim] = useState(""), [dich, setDich] = useState(null), [chon, setChon] = useState(null);
  const [nhap, setNhap] = useState(false), [xem, setXem] = useState(null), [zoom, setZoom] = useState(0), [che, setChe] = useState("tuoi"), [gianLine, setGianLine] = useState(1), [kieu, setKieu] = useState("2d"), [hienTrong, setHienTrong] = useState(false); // xem: "ngoai" | "trung" | "khong" | "lau"
  const homNay = ngayStr(Date.now());
  const tai = () => api.docTonCuonHSPM().then(setDu).catch((e) => { setDu(null); fail(e); });
  useEffect(() => { tai(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  const sd = useMemo(() => dungSoDo(du?.cuon || [], { homNay, nguong }), [du, homNay, nguong]);
  const gianThuong = sd.gian.filter((g) => !g.nam), gianHien = gianMa ? gianThuong.filter((g) => g.ma === gianMa) : gianThuong, d = ZOOM[zoom][1];
  const rayCua = (g) => sd.gian.find((r) => r.nam?.gian === g.ma) || null;
  const lau = useMemo(() => cuonTonLau(sd, 3, 100), [sd]);
  const cb = useMemo(() => canhBaoViTri(sd), [sd]);
  // Chế độ 3D (three.js): bố cục dựng khi mở 3D; màu cuộn theo chế độ xem
  const bc3d = useMemo(() => (kieu === "3d" ? boCuc3D(gianHien, (g) => sd.gian.find((r) => r.nam?.gian === g.ma) || null) : null), [kieu, sd, gianMa]); // eslint-disable-line react-hooks/exhaustive-deps
  const mau3d = useCallback((x) => (che === "tuoi" ? mauO(x) : MAU_LAP.co), [che]);
  const nhan = NHAN_BAC(nguong), t = sd.tong;
  const cuRef = useRef(null), vpRef = useRef(null), timRef = useRef(null), tay = useKeoTay(vpRef);
  const [trogiup, setTroGiup] = useState(false), [toanMan, setToanMan] = useState(false);

  const dinhVi = (x) => { // chuyển tới gian của cuộn, chọn và cuộn tới ô
    if (!x?.vt) return;
    setGianMa(sd.gian.find((g) => g.ma === x.vt.gian)?.nam?.gian || x.vt.gian); setChon(x); setDich(x.i); // cuộn ở Gian Ray → hiện gian chứa nó (A)
    setTimeout(() => { document.getElementById(`o-${x.vt.ma}`)?.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" }); }, 60);
    clearTimeout(cuRef.current); cuRef.current = setTimeout(() => setDich(null), 6000);
  };
  // PHÍM TẮT và Ctrl + lăn chuột (anh Sỹ 23/12/2026): luôn dùng trạng thái mới nhất qua ref
  const K = useRef({}); K.current = { gianThuong, gianMa, zoom, che, trogiup, toanMan, dung: tay.dung };
  useEffect(() => {
    const vp = () => vpRef.current;
    const denKhu = (so) => { const v = vp(), el = v?.querySelector(`[data-khu="${so}"]`); if (!v || !el) return; v.scrollTo({ left: v.scrollLeft + el.getBoundingClientRect().left - v.getBoundingClientRect().left - 16, behavior: "smooth" }); };
    const doiGian = (ma) => { setGianMa(ma); vp()?.scrollTo({ left: 0, top: 0, behavior: "smooth" }); };
    const onKey = (e) => {
      const t = e.target;
      if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const v = vp(), c = K.current, k = e.key, mau = e.shiftKey ? 3 : 1, buoc = 240 * mau, ds = [null, ...c.gianThuong.map((g) => g.ma)];
      const lam = (f) => { e.preventDefault(); K.current.dung?.(); f(); };
      if (k === "ArrowLeft") lam(() => v?.scrollBy({ left: -buoc, behavior: "smooth" }));
      else if (k === "ArrowRight") lam(() => v?.scrollBy({ left: buoc, behavior: "smooth" }));
      else if (k === "ArrowUp") lam(() => v?.scrollBy({ top: -buoc, behavior: "smooth" }));
      else if (k === "ArrowDown") lam(() => v?.scrollBy({ top: buoc, behavior: "smooth" }));
      else if (k === "Home") lam(() => v?.scrollTo({ left: 0, top: 0, behavior: "smooth" }));
      else if (k === "End") lam(() => v?.scrollTo({ left: v.scrollWidth, top: v.scrollHeight, behavior: "smooth" }));
      else if (k === "0") lam(() => doiGian(null));
      else if (/^[a-dA-D]$/.test(k) && ds.includes(k.toUpperCase())) lam(() => doiGian(k.toUpperCase()));
      else if (k === "[" || k === "PageUp") lam(() => doiGian(ds[(ds.indexOf(c.gianMa) - 1 + ds.length) % ds.length]));
      else if (k === "]" || k === "PageDown") lam(() => doiGian(ds[(ds.indexOf(c.gianMa) + 1) % ds.length]));
      else if (/^[1-4]$/.test(k)) lam(() => denKhu(+k));
      else if (k === "+" || k === "=") lam(() => setZoom((z) => Math.min(ZOOM.length - 1, z + 1)));
      else if (k === "-" || k === "_") lam(() => setZoom((z) => Math.max(0, z - 1)));
      else if (k === "v" || k === "V") lam(() => setChe((x) => (x === "tuoi" ? "lap" : "tuoi")));
      else if (k === "f" || k === "F" || k === "/") lam(() => timRef.current?.focus());
      else if (k === "?" || k === "h" || k === "H") lam(() => setTroGiup((x) => !x));
      else if (k === "m" || k === "M") lam(() => setToanMan((x) => !x));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => { // Esc khi đang toàn màn hình: chỉ thoát toàn màn hình, không đóng cả hộp thoại (nghe ở pha chặn trước)
    const esc = (e) => { if (e.key === "Escape" && K.current.toanMan) { e.stopImmediatePropagation(); e.preventDefault(); setToanMan(false); } };
    window.addEventListener("keydown", esc, true);
    return () => window.removeEventListener("keydown", esc, true);
  }, []);
  // Ctrl (hoặc ⌘) + lăn chuột trên sơ đồ: đổi cỡ cuộn (nghe wheel không thụ động để chặn trình duyệt phóng to cả trang)
  useEffect(() => {
    const v = vpRef.current; if (!v) return;
    const w = (e) => { if (!(e.ctrlKey || e.metaKey)) return; e.preventDefault(); setZoom((z) => Math.min(ZOOM.length - 1, Math.max(0, z + (e.deltaY < 0 ? 1 : -1)))); };
    v.addEventListener("wheel", w, { passive: false });
    return () => v.removeEventListener("wheel", w);
  });

  const timCuon = (e) => {
    e?.preventDefault();
    const k = tim.trim().toLowerCase(); if (!k) return;
    const ma = phanTichViTri(tim); // gõ mã vị trí cũng được
    const x = sd.theoId.get(k) || (ma && sd.theoMa.get(ma.ma)) || [...sd.theoId.values()].find((c) => String(c.i).toLowerCase().includes(k));
    if (!x) return setChon({ khongThay: tim.trim() });
    if (!x.vt) return setChon(x);
    dinhVi(x);
  };
  const denO = (ma, lop, vt) => sd.theoMa.get(`${ma}${lop}${String(vt).padStart(2, "0")}`);
  // Cuộn đang đè lên cuộn đã chọn (phải lấy trước): lớp trên nằm giữa hai cuộn lớp dưới
  const denLen = (x) => {
    if (!x?.vt || x.vt.lop === "Z") return [];
    const ma = `H${x.vt.gian}${String(x.vt.line).padStart(2, "0")}`, tren = x.vt.lop === "X" ? "Y" : "Z";
    return [x.vt.vt - 1, x.vt.vt + 1].map((v) => denO(ma, tren, v)).filter(Boolean);
  };

  if (du === undefined) return <Empty>Đang tải sơ đồ kho HSPM…</Empty>;
  const theChon = (
      chon && (
        <div className="flex flex-wrap items-start gap-x-6 gap-y-2 rounded-lg border bg-card p-3 text-sm">
          {chon.khongThay ? <span>Không thấy cuộn / vị trí <b>{chon.khongThay}</b> trong dữ liệu ngày {ngayVN(du?.ngay)}.</span>
            : chon.trong ? <span>Vị trí <b className="font-mono">{chon.ma}</b> đang <b>trống</b>.</span>
              : (<>
                <div><div className="text-[0.6875rem] uppercase text-muted-foreground">ID cuộn</div><b className="font-mono text-base">{chon.i || "—"}</b></div>
                <div><div className="text-[0.6875rem] uppercase text-muted-foreground">Vị trí</div><b className="font-mono">{chon.vt?.ma || chon.v || "chưa có"}</b></div>
                <div><div className="text-[0.6875rem] uppercase text-muted-foreground">Khối lượng</div><b>{T(chon.t, 2)} t</b></div>
                <div><div className="text-[0.6875rem] uppercase text-muted-foreground">Ngày lưu chứa</div><b>{ngayVN(chon.n)}</b>{chon.tuoi != null && <Badge tone={chon.bac === 3 ? "bad" : chon.bac === 2 ? "warn" : "outline"} className="ml-1.5">{chon.tuoi} ngày</Badge>}</div>
                <div className="min-w-40 flex-1"><div className="text-[0.6875rem] uppercase text-muted-foreground">Hàng</div>{chon.h || "—"}</div>
                {denLen(chon).length > 0 && <div className="basis-full text-xs text-warn">Muốn lấy cuộn này phải lấy trước cuộn đang nằm đè: {denLen(chon).map((x) => <b key={x.i} className="mr-2 font-mono">{x.vt.ma} (ID {x.i})</b>)}</div>}
              </>)}
          <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setChon(null)}>Đóng</Button>
        </div>
      )
  );
  const thanhGian = (
      <div className="flex flex-wrap items-center gap-1.5">
        {[[null, "Toàn kho", t.coCuon, t.o], ...gianThuong.map((g) => { const r = rayCua(g); return [g.ma, g.ten, g.coCuon + (r?.coCuon || 0), g.o + (r?.o || 0)]; })].map(([ma, ten, co, o]) => (
          <button key={ma ?? "all"} type="button" onClick={() => setGianMa(ma)} className={cn("rounded-md border px-3 py-1.5 text-sm font-medium transition-colors", ma === gianMa ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent")}>
            {ten} <span className="ml-1 text-xs tabular-nums opacity-80">{co}/{o}</span>
          </button>
        ))}
        <div className="ml-auto flex items-center gap-1 text-xs text-muted-foreground" role="tablist" aria-label="Chế độ xem">Chế độ xem
          {[["tuoi", "Theo tuổi tồn"], ["lap", "Theo lấp đầy"]].map(([k, ten]) => <button key={k} type="button" role="tab" aria-selected={che === k} onClick={() => setChe(k)} className={cn("h-8 rounded-md border px-2.5 font-medium", che === k ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent")}>{ten}</button>)}
        </div>
        {CHO_PHEP_3D && <div className="flex items-center gap-1 text-xs text-muted-foreground" role="tablist" aria-label="Kiểu hiển thị">Kiểu
          {[["2d", "2D"], ["3d", "3D"]].map(([k, ten]) => <button key={k} type="button" role="tab" aria-selected={kieu === k} onClick={() => setKieu(k)} className={cn("h-8 rounded-md border px-2.5 font-medium", kieu === k ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent")}>{ten}</button>)}
        </div>}
        {kieu === "3d" && <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground"><input type="checkbox" checked={hienTrong} onChange={(e) => setHienTrong(e.target.checked)} />Hiện ô trống</label>}
        {kieu === "2d" && <><div className="flex items-center gap-1 text-xs text-muted-foreground">Giãn line
          {GIAN_LINE.map(([ten], i) => <button key={ten} type="button" onClick={() => setGianLine(i)} className={cn("h-8 rounded-md border px-2.5 font-medium", i === gianLine ? "border-primary bg-primary/15 text-primary" : "bg-card hover:bg-accent")}>{ten}</button>)}
        </div>
        <div className="flex items-center gap-1 text-xs text-muted-foreground">Cỡ cuộn
          {ZOOM.map(([ten], i) => <button key={ten} type="button" onClick={() => setZoom(i)} className={cn("h-8 rounded-md border px-2.5 font-medium", i === zoom ? "border-primary bg-primary/15 text-primary" : "bg-card hover:bg-accent")}>{ten}</button>)}
        </div></>}
      </div>
  );
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <form onSubmit={timCuon} className="flex items-center gap-1.5">
          <div className="relative"><Search className="pointer-events-none absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" /><Input ref={timRef} value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm ID cuộn hoặc vị trí (HA01X01)" className="w-64 pl-8" /></div>
          <Button type="submit" size="sm" variant="outline"><Crosshair />Định vị</Button>
        </form>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground" title="Số ngày lưu chứa để đổi sang màu vàng / cam / đỏ">
          Ngưỡng ngày
          {[0, 1, 2].map((i) => <Input key={i} type="number" min={1} value={nguong[i]} onChange={(e) => setNguong((n) => { const m = [...n]; m[i] = Math.max(1, +e.target.value || 1); return m; })} className="h-8 w-16 px-1.5 text-center" />)}
        </div>
        <Button size="sm" variant="outline" className="ml-auto" onClick={() => setToanMan(true)} title="Xem sơ đồ toàn màn hình (phím M)"><Maximize2 />Toàn màn hình</Button>
        <Button size="sm" variant={trogiup ? "default" : "outline"} onClick={() => setTroGiup((v) => !v)} title="Phím tắt (phím ?)"><Keyboard />Phím tắt</Button>
        <Button size="sm" variant={nhap ? "default" : "outline"} onClick={() => setNhap((v) => !v)}><Upload />Nhập file tồn SAP</Button>
      </div>
      {trogiup && (
        <div className="grid gap-x-6 gap-y-1 rounded-lg border bg-card p-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <div className="col-span-full flex items-center justify-between text-sm font-semibold"><span><Hand className="mr-1.5 inline h-4 w-4" />Di chuyển và phím tắt</span><button type="button" onClick={() => setTroGiup(false)} className="text-xs font-normal text-muted-foreground underline">Đóng (phím ?)</button></div>
          {[["Kéo chuột trái", "di chuyển sơ đồ trực tiếp (bàn tay), thả ra trôi nhẹ"], ["← ↑ → ↓", "di chuyển (giữ Shift: nhanh gấp 3)"], ["Home / End", "về góc đầu / góc cuối"],
            ["A B C D", "xem riêng gian A / B / C / D (A kèm Gian Ray)"], ["0", "xem toàn kho"], ["[  ]  hoặc PgUp / PgDn", "gian trước / gian sau"],
            ["1 2 3 4", "nhảy tới khu 1 / 2 / 3 / 4"], ["+  -  hoặc Ctrl + lăn chuột", "đổi cỡ cuộn"], ["V", "đổi chế độ xem: tuổi tồn / lấp đầy"],
            ["M", "xem sơ đồ toàn màn hình (Esc để thoát)"], ["F hoặc /", "đặt con trỏ vào ô tìm ID cuộn"], ["?  hoặc H", "mở / đóng bảng này"]].map(([ph, nd]) => (
            <div key={ph} className="flex items-baseline gap-2"><kbd className="shrink-0 rounded border bg-muted px-1.5 py-0.5 font-mono text-[0.6875rem]">{ph}</kbd><span className="text-muted-foreground">{nd}</span></div>))}
        </div>
      )}
      {nhap && <NhapFile sua={sua} homNay={homNay} onXong={() => { setNhap(false); tai(); }} />}

      {!du && !nhap && <Empty>Chưa có dữ liệu tồn cuộn của kho HSPM. Bấm <b>Nhập file tồn SAP</b> (file có ID cuộn + vị trí) để xem sơ đồ; sơ đồ bên dưới đang để trống theo cấu trúc kho. Nếu đã nhập mà vẫn trống: cần chạy SQL 46 trong Supabase.</Empty>}

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
        <The nhan="Vị trí theo sơ đồ" gt={so(t.o, 0)} phu={`${sd.gian.length} gian`} />
        <The nhan="Có cuộn" gt={so(t.coCuon, 0)} phu={`${T(t.tan, 0)} t · lấp đầy ${t.lapDay == null ? "—" : pct(t.lapDay)}`} tone="ok" />
        <The nhan="Ô trống" gt={so(t.trong, 0)} phu="còn xếp được" />
        <The nhan={`Tồn lâu ≥ ${nguong[2]} ngày`} gt={so(t.theoBac[3], 0)} phu={`${T(t.tanTheoBac[3], 0)} t`} tone={t.theoBac[3] ? "bad" : undefined} />
        <The nhan="Dữ liệu tồn ngày" gt={ngayVN(du?.ngay)} phu={du ? `${so(du.so_cuon ?? du.cuon.length, 0)} cuộn trong file` : "chưa có"} />
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {che === "tuoi" ? <>
          {nhan.map((n, i) => <span key={n} className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-3 rounded-full" style={{ background: MAU[i] }} />{n} <b className="tabular-nums">{t.theoBac[i]}</b></span>)}
          <span className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-3 rounded-full" style={{ background: MAU_KHONG_NGAY }} />Không có ngày <b className="tabular-nums">{t.khongNgay}</b></span>
        </> : <>
          <span className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-3 rounded-full" style={{ background: MAU_LAP.co }} />Có cuộn <b className="tabular-nums">{t.coCuon}</b></span>
          <span className="text-muted-foreground">Số % cuối mỗi line = mức lấp đầy (xanh dưới {pct(NGUONG_KHO.vang)}, vàng từ {pct(NGUONG_KHO.vang)}, đỏ từ {pct(NGUONG_KHO.do)})</span>
        </>}
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-3 rounded-full border border-muted-foreground/30" />Trống <b className="tabular-nums">{t.trong}</b></span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-3 rounded-full ring-2 ring-amber-400" />Trùng vị trí</span>
      </div>

      <CanhBao cb={cb} khac={sd.khac} tab={xem} setTab={setXem} onChon={setChon} onDinhVi={dinhVi} ngayDL={du?.ngay} />

      {!toanMan && theChon}
      {!toanMan && thanhGian}

      <div className={cn(toanMan ? "fixed inset-0 z-[60] flex flex-col gap-2 bg-background p-2" : "contents")}>
        {toanMan && <div className="flex flex-wrap items-center gap-2"><Button size="sm" onClick={() => setToanMan(false)}>Thoát toàn màn hình (M)</Button><span className="text-xs text-muted-foreground">Kéo chuột để di chuyển · phím ? xem phím tắt</span></div>}
        {toanMan && theChon}
        {toanMan && thanhGian}
      {/* Mặt bằng 2D: gian A, B, C, D từ trên xuống; khu 1, 2, 3, 4 từ phải qua trái; line từ trên xuống; Gian Ray ĐS nằm giữa gian A */}
      {kieu === "3d" && bc3d && (
        <Suspense fallback={<div className="grid h-64 place-items-center rounded-lg border text-sm text-muted-foreground">Đang tải chế độ 3D…</div>}>
          <SoDo3D bc={bc3d} mau={mau3d} hienTrong={hienTrong} chon={chon} dich={dich} onChon={setChon} />
        </Suspense>
      )}
      <div ref={vpRef} onPointerDown={tay.onPointerDown} onClickCapture={tay.onClickCapture} title="Kéo chuột để di chuyển · phím ? xem phím tắt"
        className={cn("relative select-none overflow-auto overscroll-contain rounded-lg border bg-muted/10 p-2", tay.dang ? "cursor-grabbing" : "cursor-grab", kieu === "3d" && "hidden", toanMan && "min-h-0 flex-1")} style={toanMan ? undefined : { height: "min(76vh, 880px)", minHeight: 360 }}>
      <div className="grid w-max gap-3">
        {gianHien.map((g) => {
          const r = rayCua(g), sauLine = r?.nam.sauLine ?? 0, cacSo = [...new Set([...g.khu.map((k) => k.so), ...(r ? r.khu.map((k) => k.so) : [])])].sort((x, y) => x - y);
          const tc = g.coCuon + (r?.coCuon || 0), to = g.o + (r?.o || 0);
          return (
            <section key={g.ma} className="flex min-w-max items-stretch gap-3">
              <div className="flex w-14 shrink-0 flex-col items-center justify-center gap-1">
                <div className="grid h-11 w-11 place-items-center rounded-full border-2 border-primary text-lg font-bold">{g.ma}</div>
                <div className="text-center text-[0.6875rem] leading-tight text-muted-foreground">{g.ten}<br /><b className="text-foreground tabular-nums">{tc}/{to}</b></div>
              </div>
              <div className="flex flex-row-reverse gap-3 rounded-lg border bg-card p-2">
                {cacSo.map((so) => {
                  const k = g.khu.find((z) => z.so === so), ray = r?.khu.find((z) => z.so === so);
                  return k ? <KhuCot key={so} so={so} k={k} ray={ray} sauLine={sauLine} coRay={!!r} d={d} gap={GIAN_LINE[gianLine][1]} che={che} chon={chon} dich={dich} onChon={setChon} /> : null;
                })}
              </div>
            </section>
          );
        })}
      </div>
      </div>
      </div>

      {lau.length > 0 && (
        <details className="rounded-lg border bg-card p-3">
          <summary className="cursor-pointer text-sm font-semibold">Cuộn tồn lâu (từ {nguong[2]} ngày) · {t.theoBac[3]} cuộn</summary>
          <div className="mt-2 max-h-72 overflow-auto"><table className="w-full text-xs"><thead className="sticky top-0 bg-muted/60 text-left"><tr><th className="p-1.5">Vị trí</th><th className="p-1.5">ID cuộn</th><th className="p-1.5">Hàng</th><th className="p-1.5 text-right">Tấn</th><th className="p-1.5">Ngày nhập</th><th className="p-1.5 text-right">Ngày lưu</th></tr></thead>
            <tbody>{lau.map((c) => <tr key={c.i} className="cursor-pointer border-t hover:bg-accent/40" onClick={() => dinhVi(c)}><td className="p-1.5 font-mono">{c.vt?.ma || c.v}</td><td className="p-1.5 font-mono">{c.i}</td><td className="p-1.5">{c.h}</td><td className="p-1.5 text-right tabular-nums">{T(c.t, 2)}</td><td className="p-1.5">{ngayVN(c.n)}</td><td className="p-1.5 text-right font-semibold tabular-nums text-bad">{c.tuoi}</td></tr>)}</tbody></table></div>
        </details>
      )}
      <p className="text-xs text-muted-foreground">Mặt bằng vẽ như bản vẽ 2D: gian A–D từ trên xuống, khu 1–4 từ phải qua trái; cuộn đánh số theo quy định vị trí <b>H · Gian · Line · Lớp X/Y/Z · Vị trí</b>. Màu theo số ngày từ ngày lưu chứa đến hôm nay. Chỉ xem, không ghi vào sổ kho.</p>
    </div>
  );
}
