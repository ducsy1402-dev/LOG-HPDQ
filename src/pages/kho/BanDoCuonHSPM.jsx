import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Upload, TriangleAlert, Crosshair } from "lucide-react";
import { useApp } from "@/store";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, NativeSelect, Field } from "@/components/ui/input";
import { Empty } from "@/components/common";
import { so, pct } from "@/lib/format";
import { ngayStr } from "@/lib/kho";
import { cn } from "@/lib/utils";
import { NGUONG_TUOI, dungSoDo, cuonTonLau, doanCot, docCuon, phanTichViTri } from "@/lib/hspm";

// SƠ ĐỒ CUỘN KHO HSPM (anh Sỹ 22/12/2026): từng gian → khu → line, mỗi line vẽ 3 lớp xếp kim tự tháp (Z trên, Y giữa, X dưới) đúng mã vị trí HA01X01.
// Ô trống = viền mờ; ô có cuộn tô màu theo số ngày lưu chứa (mới → tồn lâu). Bấm ô xem cuộn; ô trùng vị trí có dấu !.
// Dữ liệu: ảnh chụp tồn SAP theo ID cuộn (SQL 46), nhập từ file Excel ngay trên màn hình này. Chỉ xem, không ghi vào sổ kho.
const O = 15, NUA = O / 2, CAO_HANG = O + 2; // kích thước ô (px); mỗi vị trí cách nhau nửa ô theo chiều ngang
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

// Một line: ba hàng (Z trên cùng, X dưới cùng); vị trí v nằm ở x = (v − 1) × nửa ô → lớp trên đúng giữa hai cuộn lớp dưới
function Line({ l, chon, dich, onChon }) {
  const rong = l.p * O + NUA;
  return (
    <div className="grid gap-0.5">
      <div className="flex items-baseline justify-between gap-2 text-xs"><b className="font-mono">{l.ma}</b><span className="text-muted-foreground tabular-nums">{l.coCuon}/{l.soO}{l.lau ? <span className="ml-1 font-semibold text-bad">· {l.lau} lâu</span> : null}{l.moRong ? <span className="ml-1 text-warn" title="Dữ liệu có vị trí vượt cấu trúc, sơ đồ đã mở rộng"> · mở rộng</span> : null}</span></div>
      <div className="relative" style={{ width: rong, height: CAO_HANG * 3 }}>
        {["Z", "Y", "X"].map((lop, hang) => l.o[lop].map((c) => {
          const x = c.cuon, la = chon && x && chon.i === x.i, tim = dich && x && dich === x.i;
          return (
            <button key={c.ma} id={`o-${c.ma}`} type="button" onClick={() => onChon(x || { trong: true, ma: c.ma })}
              title={x ? `${c.ma} · ID ${x.i} · ${T(x.t, 2)} t${x.n ? ` · nhập ${ngayVN(x.n)} (${x.tuoi} ngày)` : ""}${c.trung ? " · TRÙNG vị trí" : ""}` : `${c.ma} · trống`}
              className={cn("absolute rounded-[3px] border transition-transform hover:z-10 hover:scale-125", x ? "border-black/20" : "border-muted-foreground/25 bg-muted/20", la && "z-10 ring-2 ring-primary ring-offset-1", tim && "z-10 animate-pulse ring-2 ring-fuchsia-500 ring-offset-1")}
              style={{ width: O, height: O, left: (c.vt - 1) * NUA, top: hang * CAO_HANG, background: x ? mauO(x) : undefined }}>
              {c.trung ? <span className="absolute inset-0 grid place-items-center text-[10px] font-black leading-none text-black">!</span> : null}
            </button>
          );
        }))}
      </div>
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
  const [nhap, setNhap] = useState(false), [xem, setXem] = useState(null); // xem: "ngoai" | "trung" | "khong" | "lau"
  const homNay = ngayStr(Date.now());
  const tai = () => api.docTonCuonHSPM().then(setDu).catch((e) => { setDu(null); fail(e); });
  useEffect(() => { tai(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  const sd = useMemo(() => dungSoDo(du?.cuon || [], { homNay, nguong }), [du, homNay, nguong]);
  const gian = sd.gian.find((g) => g.ma === gianMa) || sd.gian[0];
  const lau = useMemo(() => cuonTonLau(sd, 3, 100), [sd]);
  const nhan = NHAN_BAC(nguong), t = sd.tong;
  const cuRef = useRef(null);

  const dinhVi = (x) => { // chuyển tới gian của cuộn, chọn và cuộn tới ô
    if (!x?.vt) return;
    setGianMa(x.vt.gian); setChon(x); setDich(x.i);
    setTimeout(() => { document.getElementById(`o-${x.vt.ma}`)?.scrollIntoView({ block: "center", inline: "center", behavior: "smooth" }); }, 60);
    clearTimeout(cuRef.current); cuRef.current = setTimeout(() => setDich(null), 6000);
  };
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
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <form onSubmit={timCuon} className="flex items-center gap-1.5">
          <div className="relative"><Search className="pointer-events-none absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" /><Input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm ID cuộn hoặc vị trí (HA01X01)" className="w-64 pl-8" /></div>
          <Button type="submit" size="sm" variant="outline"><Crosshair />Định vị</Button>
        </form>
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground" title="Số ngày lưu chứa để đổi sang màu vàng / cam / đỏ">
          Ngưỡng ngày
          {[0, 1, 2].map((i) => <Input key={i} type="number" min={1} value={nguong[i]} onChange={(e) => setNguong((n) => { const m = [...n]; m[i] = Math.max(1, +e.target.value || 1); return m; })} className="h-8 w-16 px-1.5 text-center" />)}
        </div>
        <Button size="sm" variant={nhap ? "default" : "outline"} onClick={() => setNhap((v) => !v)} className="ml-auto"><Upload />Nhập file tồn SAP</Button>
      </div>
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
        {nhan.map((n, i) => <span key={n} className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-3 rounded-[3px]" style={{ background: MAU[i] }} />{n} <b className="tabular-nums">{t.theoBac[i]}</b></span>)}
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-3 rounded-[3px]" style={{ background: MAU_KHONG_NGAY }} />Không có ngày <b className="tabular-nums">{t.khongNgay}</b></span>
        <span className="inline-flex items-center gap-1.5"><i className="inline-block h-3 w-3 rounded-[3px] border border-muted-foreground/30" />Trống</span>
        <span className="inline-flex items-center gap-1.5"><b className="grid h-3 w-3 place-items-center rounded-[3px] bg-amber-400 text-[9px] leading-none text-black">!</b>Trùng vị trí</span>
      </div>

      {(sd.ngoai.length > 0 || sd.trung.length > 0 || sd.khongViTri.length > 0) && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-warn/40 bg-warn/5 p-2 text-xs">
          <TriangleAlert className="h-4 w-4 text-warn" /><span className="font-medium">Cần kiểm tra:</span>
          {sd.ngoai.length > 0 && <button type="button" onClick={() => setXem(xem === "ngoai" ? null : "ngoai")} className="underline decoration-dotted"><b>{sd.ngoai.length}</b> cuộn vị trí sai quy định</button>}
          {sd.trung.length > 0 && <button type="button" onClick={() => setXem(xem === "trung" ? null : "trung")} className="underline decoration-dotted"><b>{sd.trung.length}</b> vị trí có nhiều cuộn</button>}
          {sd.khongViTri.length > 0 && <button type="button" onClick={() => setXem(xem === "khong" ? null : "khong")} className="underline decoration-dotted"><b>{sd.khongViTri.length}</b> cuộn chưa có vị trí</button>}
        </div>
      )}
      {xem && (
        <div className="max-h-56 overflow-auto rounded-lg border">
          <table className="w-full text-xs"><thead className="sticky top-0 bg-muted/60 text-left"><tr><th className="p-1.5">ID cuộn</th><th className="p-1.5">Vị trí ghi trong file</th><th className="p-1.5">Tấn</th><th className="p-1.5">Ngày nhập</th><th className="p-1.5">Ghi chú</th></tr></thead>
            <tbody>{(xem === "trung" ? sd.trung.flatMap((g) => g.cuon.map((c) => ({ ...c, lyDo: `Trùng ${g.ma} (${g.cuon.length} cuộn)` }))) : xem === "ngoai" ? sd.ngoai : sd.khongViTri.map((c) => ({ ...c, lyDo: "Chưa có vị trí" }))).slice(0, 300).map((c, i) => (
              <tr key={`${c.i}-${i}`} className="cursor-pointer border-t hover:bg-accent/40" onClick={() => c.vt ? dinhVi(c) : setChon(c)}><td className="p-1.5 font-mono">{c.i}</td><td className="p-1.5 font-mono">{c.v || "—"}</td><td className="p-1.5 tabular-nums">{T(c.t, 2)}</td><td className="p-1.5">{ngayVN(c.n)}</td><td className="p-1.5 text-muted-foreground">{c.lyDo}</td></tr>))}</tbody></table>
        </div>
      )}

      {chon && (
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
      )}

      <div className="flex flex-wrap gap-1.5">
        {sd.gian.map((g) => (
          <button key={g.ma} type="button" onClick={() => setGianMa(g.ma)} className={cn("rounded-md border px-3 py-1.5 text-sm font-medium transition-colors", g.ma === gian?.ma ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent")}>
            {g.ten} <span className="ml-1 text-xs opacity-80 tabular-nums">{g.coCuon}/{g.o}</span>
          </button>
        ))}
      </div>

      {gian && gian.khu.map((k) => {
        const p = Math.max(...k.lines.map((l) => l.p), 1), lap = k.o ? k.coCuon / k.o : null;
        return (
          <section key={k.ten} className="grid gap-2 rounded-lg border bg-card p-3">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
              <h3 className="text-sm font-semibold">{gian.ten} · Khu {k.ten}</h3>
              <span className="text-xs text-muted-foreground">{k.lines.length} line · {k.o} vị trí · có cuộn <b className="text-foreground">{k.coCuon}</b> · trống <b className="text-foreground">{k.o - k.coCuon}</b> · lấp đầy {lap == null ? "—" : pct(lap)} · {T(k.tan, 0)} t{k.lau ? <b className="ml-2 text-bad">{k.lau} cuộn tồn lâu</b> : null}</span>
            </div>
            <div className="grid gap-x-6 gap-y-3 overflow-x-auto" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${p * O + NUA + 8}px, max-content))` }}>
              {k.lines.map((l) => <Line key={l.ma} l={l} chon={chon} dich={dich} onChon={setChon} />)}
            </div>
          </section>
        );
      })}

      {lau.length > 0 && (
        <details className="rounded-lg border bg-card p-3">
          <summary className="cursor-pointer text-sm font-semibold">Cuộn tồn lâu (từ {nguong[2]} ngày) · {t.theoBac[3]} cuộn</summary>
          <div className="mt-2 max-h-72 overflow-auto"><table className="w-full text-xs"><thead className="sticky top-0 bg-muted/60 text-left"><tr><th className="p-1.5">Vị trí</th><th className="p-1.5">ID cuộn</th><th className="p-1.5">Hàng</th><th className="p-1.5 text-right">Tấn</th><th className="p-1.5">Ngày nhập</th><th className="p-1.5 text-right">Ngày lưu</th></tr></thead>
            <tbody>{lau.map((c) => <tr key={c.i} className="cursor-pointer border-t hover:bg-accent/40" onClick={() => dinhVi(c)}><td className="p-1.5 font-mono">{c.vt?.ma || c.v}</td><td className="p-1.5 font-mono">{c.i}</td><td className="p-1.5">{c.h}</td><td className="p-1.5 text-right tabular-nums">{T(c.t, 2)}</td><td className="p-1.5">{ngayVN(c.n)}</td><td className="p-1.5 text-right font-semibold tabular-nums text-bad">{c.tuoi}</td></tr>)}</tbody></table></div>
        </details>
      )}
      <p className="text-xs text-muted-foreground">Sơ đồ dựng theo bảng sức chứa HSPM (số line, số pallet từng khu) và quy định vị trí <b>H · Gian · Line · Lớp X/Y/Z · Vị trí</b>. Màu theo số ngày từ ngày lưu chứa đến hôm nay. Chỉ xem, không ghi vào sổ kho.</p>
    </div>
  );
}
