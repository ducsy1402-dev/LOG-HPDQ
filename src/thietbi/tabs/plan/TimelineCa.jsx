import { useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, Eraser, ExternalLink, Layers, Pencil, Plus, Rows4, Trash2 } from "lucide-react";
import { useApp } from "../../store";
import { useApp as useLogistics } from "@/store";
import { cn } from "@/lib/utils";
import { plain, so as soVN } from "@/lib/format";
import { TRANG_THAI, doanBen } from "@/lib/linetime";
import { taoNhomHang } from "@/lib/sanLuong";
import { xepHangBen } from "@/pages/cang/Gantt";
import { tenBen, noiHaiBen } from "@/pages/cang/BangTauBen";
import { cacTuyen } from "@/lib/capBen";
import QuyNhomHang, { tenHangChuaNhom } from "@/pages/cang/QuyNhomHang";
import { Button } from "@/components/ui/button";
import { dongSoXeTau, dongSoXeBai, DAU_SO_XE_TAU, DAU_SO_XE_BAI, DAU_BAI_TAU, tenViecBai } from "@/lib/tauDaiHan";
import { MultiSelect } from "../../components/ui";
import { fmtD, fmtDT, BAI_COLOR, doiCuaViec } from "../../lib/plan";
import { pad } from "../../lib/utils";

// Timeline theo ca (Kế hoạch dài hạn › Linetime năng lực đáp ứng), vẽ GIỐNG Kế hoạch sản lượng theo ngày (Mục tiêu sản lượng › Kế hoạch ngày), anh Sỹ chốt 15/11/2026:
//   • CẢNG: mỗi bến một dòng như Linetime › Lịch cầu bến, thanh tàu đặt theo GIỜ thật, màu theo trạng thái tàu. Thanh hai dòng: tên tàu, % khối lượng còn lại, nút "+bãi"
//     (thêm tàu vào việc bãi: chỉ lấy "tên tàu - loại hàng - khối lượng" và mốc thời gian, không lấy số xe) và ô SỐ XE của tàu (nhập tay, không lấy từ phiếu chuyến / phương án).
//   • BÃI: mỗi việc bãi một dòng, CÙNG cách nhập số xe như cảng: ô SỐ XE trên thanh (cả ngày lẫn đêm) và ô số xe từng ca; nút "Thêm việc bãi" bên dưới.
//   • Số xe từng ca TỰ CHẠY theo số xe của việc (và hệ số ca với tàu), hoặc SỬA TAY ca đó (xóa số / gõ lại đúng số tự tính thì ca chạy tự động lại).
//   • Cột tiêu đề của việc cảng / bãi nhập tay có biểu tượng Sửa / Xóa; việc lấy từ Linetime có biểu tượng mở phiếu chuyến và "xóa số đã nhập".
//   • Khối dòng tổng (tổng cầu, xe có, cân bằng cảng / bãi, kết luận) cố định ở đáy khung, tô màu theo nhóm, có nút ẩn cả khối. Lọc loại hàng chỉ lọc tàu / việc đang hiện, các dòng cộng luôn tính đủ.
const DAY = 864e5;
const THU = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const MAU_XUAT = "#2563eb", MAU_NHAP = "#16a34a"; // thanh tàu: xanh dương = hướng xuất, xanh lá = hướng nhập (anh Sỹ 25/11/2026)
const MAU_CANG = "#0ea5e9", MAU_BAI = "#f59e0b", MAU_CHUNG = "#8b5cf6";
const hhmm = (t) => (t ? fmtDT(new Date(t)) : "");
const doc = (k, mac) => { try { return localStorage.getItem(k) ?? mac; } catch { return mac; } };
const luu = (k, v) => { try { localStorage.setItem(k, v); } catch { /* bỏ qua */ } };
const p2 = (n) => String(n).padStart(2, "0");
const ngayStr = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const ld = (x) => { if (!x) return null; const [y, m, d] = String(x).slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };
// Ca s có nằm trong khoảng thời gian của việc bãi f không (việc từ Linetime: theo giờ chính xác; việc nhập tay: theo ngày)
const trongCa = (f, s) => {
  const tu = f.job.tu ? new Date(f.job.tu).getTime() : null, den = f.job.den ? new Date(f.job.den).getTime() : null;
  if (tu != null || den != null) return !((tu != null && +s.en <= tu) || (den != null && +s.st >= den));
  const from = ld(f.from), to = ld(f.to);
  return !((from && s.day < from) || (to && s.day > to));
};
const RE_COT = /\b(tu|den)\b|schema cache|column/i; // lỗi do CSDL chưa có cột tu / den (SQL 15)
const IN_O = "h-full w-full min-w-0 !bg-transparent px-1 text-right font-semibold tabular-nums text-white focus:!bg-black/40 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none";

export default function TimelineCa({ R, doi, onJob }) {
  const { api, run, sua, D, toast } = useApp();
  const canWrite = sua("kh_van_tai"), isAdmin = canWrite;
  const LD = useLogistics()?.D;
  const { shifts, ves, fixed, capCang, capBai } = R;
  const nCa = shifts.length;
  const caMs = nCa ? shifts[0].en.getTime() - shifts[0].st.getTime() : 1;
  const perDay = Math.max(1, Math.round(DAY / caMs)), tongNgay = Math.max(1, Math.ceil(nCa / perDay));

  // Bộ lọc loại hàng (chọn nhiều), số ngày hiển thị, thu gọn Cảng / Bãi / khối tổng (nhớ trên máy)
  const [hangF, setHangF] = useState([]);
  const [huongF, setHuongF] = useState(() => (["xuat", "nhap"].includes(doc("qltb-tl-huong", "")) ? doc("qltb-tl-huong", "") : "")); // "" = cả hai hướng
  // Xem gọn (như Linetime › Gọn): dòng thấp, chữ nhỏ, cột hẹp để xem được nhiều tàu một lúc; nhớ trên máy
  const [gon, setGon] = useState(() => doc("qltb-tl-gon", "0") === "1");
  // Cột đầu rộng hơn vì ghi tên tàu + thông tin (bến, hướng, hàng, còn %) và các nút +bãi / phiếu chuyến (anh Sỹ 24/11/2026)
  // Mỗi việc MỘT dòng thấp (24/11/2026): thanh chỉ còn các ô số xe từng ca; số xe cả việc, tên, bến, khối lượng, số máng nằm ở cột đầu
  const LABEL = gon ? 232 : 282, LH = gon ? 34 : 42, TOP = 0;
  const [soNgay, setSoNgay] = useState(() => (["7", "14", "21", "99"].includes(doc("qltb-tl-ngay", "99")) ? +doc("qltb-tl-ngay", "99") : 99));
  const [batRaw, setBat] = useState(0);
  const [thu, setThu] = useState(() => ({ cang: doc("qltb-tl-thu-cang", "0") === "1", bai: doc("qltb-tl-thu-bai", "0") === "1", tong: doc("qltb-tl-thu-tong", "0") === "1" }));
  const doiThu = (k) => setThu((o) => { luu("qltb-tl-thu-" + k, o[k] ? "0" : "1"); return { ...o, [k]: !o[k] }; });
  const size = Math.min(soNgay, tongNgay), bat = Math.max(0, Math.min(batRaw, tongNgay - size));
  const i0 = bat * perDay, ca = shifts.slice(i0, i0 + size * perDay), nHien = ca.length;
  const CWC = (size <= 7 ? 72 : size <= 14 ? 54 : 46) - (gon ? 8 : 0);
  const tuMs = nHien ? ca[0].st.getTime() : 0, denMs = tuMs + nHien * caMs, W = nHien * CWC;
  const xOf = (t) => ((t - tuMs) / caMs) * CWC;
  // Bộ lọc theo NHÓM hàng (Danh mục › Hàng hóa, cột Nhóm), không theo tên hàng (anh Sỹ 17/11/2026). Dòng nhiều hàng ("A; B") khớp nếu có hàng thuộc nhóm đã chọn.
  const nhomH = useMemo(() => taoNhomHang(D.hanghoa || []), [D.hanghoa]);
  // Bộ lọc hàng theo LOẠI HÀNG của Danh mục (cùng cột Loại hàng với Kế hoạch vận tải, anh Sỹ 05/12/2026); tên chưa có loại thì giữ nguyên tên
  const loaiCuaTen = useMemo(() => { const m = new Map((D.hanghoa || []).map((h) => [plain(h.loai_hang), String(h.loai ?? "").trim()])); return (t) => m.get(plain(t)) || ""; }, [D.hanghoa]);
  const nhomCua = (h) => [...new Set(String(h || "").split(/[;,]/).map((x) => x.trim()).filter(Boolean).map((x) => loaiCuaTen(x) || x))];
  const coHang = (h) => !hangF.length || nhomCua(h).some((n) => hangF.some((x) => plain(x) === plain(n)));
  const [quyNhom, setQuyNhom] = useState(false);
  const nChuaNhom = useMemo(() => tenHangChuaNhom(LD?.voyages, nhomH).length, [LD?.voyages, nhomH]);
  const dsHang = useMemo(() => [...new Set([...ves.map((r) => r.hang), ...fixed.map((f) => f.hang)].flatMap((x) => nhomCua(x)))].sort((a, b) => a.localeCompare(b, "vi")), [ves, fixed, nhomH]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tàu của Linetime (có mã chuyến) và việc cảng nhập tay (không có mã chuyến); lọc theo loại hàng
  // Lọc hướng (anh Sỹ 25/11/2026): Tất cả / Xuất / Nhập, áp cho tàu của Linetime; việc cảng nhập tay không có hướng nên ẩn khi đang lọc một hướng
  const huongTau = useMemo(() => new Map((LD?.voyages || []).map((v) => [String(v.id), v.huong])), [LD?.voyages]);
  const tauLT = useMemo(() => new Map(ves.filter((r) => r.job.lt != null && coHang(r.hang) && (!huongF || huongTau.get(String(r.job.lt)) === huongF)).map((r) => [String(r.job.lt), r])), [ves, hangF, huongF, huongTau]); // eslint-disable-line react-hooks/exhaustive-deps
  const cangTay = ves.filter((r) => r.job.lt == null && coHang(r.hang) && !huongF);
  // Giống Kế hoạch sản lượng theo ngày: bến ghép (B03/05…) theo nút "Bến ghép" của Linetime; không lọc thì hiện đủ các bến, đang lọc loại hàng thì ẩn bến không có tàu
  const ghep = !!LD?.coSql28 && (() => { try { return localStorage.getItem("lg-gantt-ghep") !== "0"; } catch { return true; } })();
  const dangLoc = hangF.length > 0 || !!huongF;
  const hangTat = useMemo(() => (LD?.berths && nHien ? xepHangBen(LD, (LD.voyages || []).filter((v) => tauLT.has(String(v.id))), tuMs, denMs, "ben", { row: 30, lan: LH, top: gon ? 3 : 4 }, { ghep }) : []), [LD, tauLT, tuMs, denMs, nHien, LH, gon, ghep]);
  const hang = useMemo(() => (dangLoc ? hangTat.filter((r) => r.ds.length) : hangTat), [hangTat, dangLoc]);
  // Mỗi tàu MỘT dòng (như việc bãi): cột đầu ghi tên tàu và thông tin, dải màu chạy theo giờ thật; tàu chuyển bến thì có nhiều đoạn trên cùng dòng (anh Sỹ 24/11/2026)
  const tauRows = useMemo(() => {
    const mp = new Map();
    for (const r of hang) for (const x of r.ds) {
      const id = String(x.v.id), rr = tauLT.get(id); if (!rr) continue;
      const e = mp.get(id) || { id, rr, v: x.v, segs: [] };
      e.segs.push({ ...x, ben: r.cap ? noiHaiBen(r.cap[0], r.cap[1]) : r.b ? tenBen(r.ma) : "Chưa xếp bến" }); mp.set(id, e);
    }
    // Xếp theo bến, thứ tự theo CỤM bến (tuyến bến của Danh mục › Cầu bến, trong tuyến theo vị trí mét), cùng bến thì theo giờ cập (anh Sỹ 25/11/2026); tàu chưa xếp bến ở cuối
    const viTri = new Map(); let ti = 0;
    for (const t of cacTuyen(LD?.berths || []).values()) { t.bens.forEach((b, bi) => viTri.set(String(b.ma), ti * 1000 + bi)); ti++; }
    const bac = (e) => { const s = [...e.segs].sort((p, q) => p.a - q.a)[0]; return viTri.get(String(s.rowMa || "").split("|")[0]) ?? 1e9; };
    return [...mp.values()].sort((p, q) => bac(p) - bac(q) || Math.min(...p.segs.map((z) => z.a)) - Math.min(...q.segs.map((z) => z.a)));
  }, [hang, tauLT, LD?.berths]);
  const baiHien = fixed.filter((f) => (!f.job.lt || f.cnt.some((c) => c > 0) || dongSoXeBai(D.plan.jobs, f.job.lt, doi)) && coHang(f.hang));
  const nTau = tauLT.size + cangTay.length;

  // ---- Lưu số xe: 4 loại dòng dùng chung một cách nhập ----
  //  "tauLT": tàu Linetime (dòng "xe_lt:") · "cangTay": việc cảng nhập tay · "baiLT": việc bãi từ Linetime (dòng "xe_bai_lt:") · "baiTay": việc bãi nhập tay
  const dongGhi = (it) => (it.kind === "tauLT" ? dongSoXeTau(D.plan.jobs, it.job.lt, doi) : it.kind === "baiLT" ? dongSoXeBai(D.plan.jobs, it.job.lt, doi) : null);
  const caHienCo = (it) => (dongGhi(it)?.so_xe_doi || it.job.so_xe_doi || {}).ca || {};
  const ghi = (it, patch, msg) => {
    if (it.kind === "tauLT" || it.kind === "baiLT") {
      const ov = dongGhi(it), tau = it.kind === "tauLT";
      return run(() => (ov ? api.updatePlanJob(ov.id, patch) : api.insertPlanJob({ loai: tau ? "tau" : "bai", ten: it.ten, hang: "", vi_tri: "", doi, so_xe_tay: null, so_xe_doi: null, ...(tau ? {} : { xe_ngay: 0, xe_dem: 0 }), ghi_chu: (tau ? DAU_SO_XE_TAU : DAU_SO_XE_BAI) + it.job.lt, ...patch })), msg);
    }
    // Việc bãi chạy theo tàu: ghi luôn mốc giờ hiện tại (đã dời theo tàu) để lần sau không dời số xe sửa tay thêm lần nữa
    const j = it.job, theo = j.theoTau && j.tu ? { tu: j.tu, den: j.den, tu_ngay: j.tu_ngay, den_ngay: j.den_ngay, ghi_chu: DAU_BAI_TAU + j.theoTau } : {};
    return run(() => api.updatePlanJob(j.id, { ...theo, ...patch }), msg);
  };
  const soNen = (it) => (it.kind === "tauLT" || it.kind === "cangTay" ? it.dung ?? null : it.n === it.d ? it.n : null); // số xe cả việc (bãi: nếu CA1 / CA2 khác nhau thì để trống)
  const luuNen = (it, txt) => {
    const t = String(txt).trim(), n = t === "" ? null : Math.max(0, Math.round(+t));
    if (t !== "" && !Number.isFinite(n)) return;
    if (n === soNen(it)) return;
    if (it.kind === "baiTay") return ghi(it, { xe_ngay: n ?? 0, xe_dem: n ?? 0 }, `Đã lưu số xe ${it.ten}: ${n ?? 0}`);
    if (n === null && (it.kind === "tauLT" || it.kind === "baiLT") && dongGhi(it)?.so_xe_tay == null) return;
    return ghi(it, { so_xe_tay: n }, n === null ? `Đã bỏ số xe nhập tay của ${it.ten}` : `Đã lưu số xe ${it.ten}: ${n}`);
  };
  // Sửa tay số xe của MỘT ca. Gõ đúng số tự tính hoặc xóa trống = ca đó chạy tự động lại
  const luuCa = (it, g, txt) => {
    const t = String(txt).trim(), n = t === "" ? null : Math.max(0, Math.round(+t)), key = shifts[g].st.toISOString(), auto = it.cntAuto?.[g] ?? 0;
    if (t !== "" && !Number.isFinite(n)) return;
    const cu = caHienCo(it), moi = { ...cu };
    if (n === null || n === auto) delete moi[key]; else moi[key] = n;
    if (JSON.stringify(moi) === JSON.stringify(cu)) return;
    return ghi(it, { so_xe_doi: Object.keys(moi).length ? { ca: moi } : null }, n === null || n === auto ? `Ca ${fmtD(shifts[g].st)} ${shifts[g].lab}: ${it.ten} chạy tự động` : `Đã sửa tay ca ${fmtD(shifts[g].st)} ${shifts[g].lab}: ${it.ten} ${n} xe`);
  };
  const xoaSoDaNhap = (it) => { const ov = dongGhi(it); if (ov) run(() => api.updatePlanJob(ov.id, { so_xe_tay: null, so_xe_doi: null }), `Đã xóa số xe nhập tay của ${it.ten}`); };
  const xoaViec = (it) => { if (window.confirm(`Xóa hẳn việc "${it.ten}"?`)) run(() => api.deletePlanJob(it.job.id), `Đã xóa ${it.ten}`); };
  // Thêm tàu vào việc bãi: chỉ lấy "tên tàu - loại hàng - khối lượng" và mốc thời gian (không lấy số xe); sau đó nhập số xe ngay trên thanh việc bãi
  const themBai = (r) => {
    const ten = tenViecBai(r.ten, r.hang, r.kl);
    if (D.plan.jobs.some((j) => j.loai === "bai" && j.ten === ten && doiCuaViec(j) === doi)) return toast(`Đã có việc bãi "${ten}"`, "warn");
    // Mốc thời gian = đúng thanh tàu ở bến trên Linetime (cập → rời, gộp các đoạn nếu tàu chuyển bến), không dùng giờ làm hàng tính theo năng suất
    const v = (LD?.voyages || []).find((x) => String(x.id) === String(r.job.lt));
    const doan = v ? doanBen(v, LD.stopsOf?.(v.id) || [], LD.now) : [];
    const a = doan.length ? Math.min(...doan.map((d) => d.a)) : r.bd?.getTime() ?? null, b = doan.length ? Math.max(...doan.map((d) => d.b)) : r.kt?.getTime() ?? null;
    if (a == null) return toast(`Tàu ${r.ten} chưa có mốc thời gian ở bến`, "warn");
    const base = { loai: "bai", ten, hang: r.hang || "", vi_tri: "", tu_ngay: ngayStr(new Date(a)), den_ngay: b != null ? ngayStr(new Date(b)) : null, xe_ngay: 0, xe_dem: 0, doi, khoi_luong: r.kl ?? null, con_lai: null, ghi_chu: DAU_BAI_TAU + r.job.lt }; // ghi_chu: việc bãi chạy theo tàu (tàu đổi giờ thì việc dời theo)
    const full = { ...base, tu: new Date(a).toISOString(), den: b != null ? new Date(b).toISOString() : null };
    // Chưa chạy SQL 15 (chưa có cột tu / den): ghi theo ngày
    run(async () => {
      try { await api.insertPlanJob(full); }
      catch (e) { if (!RE_COT.test(String(e?.message || e))) throw e; await api.insertPlanJob(base); toast("CSDL chưa có cột giờ của việc bãi (SQL 15): đã lưu theo ngày", "warn"); }
    }, `Đã thêm việc bãi: ${ten} (${hhmm(a)} → ${hhmm(b)}). Nhập số xe ngay trên thanh việc bãi`);
  };

  const ngay = []; // nhóm ca theo ngày cho hàng tiêu đề
  const homNay = ngayStr(new Date(LD?.now ?? Date.now())), laNay = (s) => ngayStr(s.st) === homNay; // cả ngày hôm nay tô xanh nhạt như Kế hoạch ngày
  ca.forEach((s) => { const d = fmtD(s.st), l = ngay[ngay.length - 1]; if (l && l.d === d) l.n++; else ngay.push({ d, n: 1, cn: s.st.getDay() === 0, hn: laNay(s), thu: THU[s.st.getDay()] }); });
  const luoi = ca.map((s, i) => <div key={i} className={cn("absolute inset-y-0 border-l", s.lab === "N" ? "border-border" : "border-border/40", laNay(s) ? "bg-primary/10" : s.st.getDay() === 0 && "bg-muted/50")} style={{ left: i * CWC, width: CWC }} />);

  // Một thanh: a..b (ms) đặt theo giờ thật; cnt[g] = số xe của ca g trong ô; tren = phần chữ hàng trên; oCa(i, g, v) vẽ ô số xe của ca nếu là ô nhập
  const thanh = ({ kk, a, b, mau, top, h, cnt, tren, title, oCa }) => {
    if (b <= tuMs || a >= denMs) return null;
    const left = Math.max(0, xOf(a)), right = Math.min(W, xOf(b)), w = Math.max(10, right - left);
    return (
      <div key={kk} className="absolute overflow-hidden rounded-md text-white shadow-sm" style={{ left: left + 1, width: w - 2, top, height: h, background: mau }} title={title}>
        {ca.map((s, i) => {
          const cL = Math.max(left, i * CWC), cR = Math.min(right, (i + 1) * CWC);
          if (cR - cL < 0.5) return null;
          const g = i0 + i, v = cnt?.[g];
          return <div key={i} className="absolute flex items-center justify-end border-l border-white/15 bg-black/20 tabular-nums" style={{ left: cL - left - 1, width: cR - cL, top: TOP, height: h - TOP }}>{oCa ? oCa(i, g, v) : <span className={cn("px-1", v ? "font-semibold" : "opacity-40")}>{v || ""}</span>}</div>;
        })}
      </div>
    );
  };
  // Ô số xe của cả việc (trên thanh) và ô số xe từng ca (dưới thanh): dùng chung cho tàu và việc bãi
  const oNen = (it, tay, ph = "xe") => canWrite
    ? <input key={it.id + ":" + (soNen(it) ?? "")} type="number" min="0" inputMode="numeric" defaultValue={soNen(it) ?? ""} placeholder={ph} aria-label={`Số xe ${it.ten}`} title="Số xe của việc (nhập tay); các ca tự chạy theo số này"
        onClick={(e) => e.stopPropagation()} onFocus={(e) => e.target.select()} onBlur={(e) => luuNen(it, e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className={cn(gon ? "h-5 w-11 text-[0.6875rem]" : "h-6 w-12 text-xs", "shrink-0 rounded border bg-background px-1 text-center font-semibold tabular-nums placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none")} />
    : <b className="shrink-0 rounded bg-muted px-1 py-0.5 tabular-nums">{soNen(it) ?? "–"} xe</b>;
  const oCaFn = (it) => (canWrite ? (i, g, v) => {
    const daSua = caHienCo(it)[shifts[g].st.toISOString()] != null;
    return <input key={`${it.id}:${g}:${v}`} type="number" min="0" inputMode="numeric" defaultValue={v || ""} aria-label={`${it.ten} ca ${fmtD(shifts[g].st)} ${shifts[g].lab}`} title={daSua ? "Ca sửa tay (xóa số để chạy tự động lại)" : "Số xe tự chạy; gõ số khác để sửa tay ca này"}
      onClick={(e) => e.stopPropagation()} onFocus={(e) => e.target.select()} onBlur={(e) => luuCa(it, g, e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      className={IN_O} />;
  } : undefined);

  // Biểu tượng ở cột tiêu đề của một việc: Sửa / Xóa (việc nhập tay), mở phiếu chuyến / xóa số đã nhập (việc từ Linetime)
  const nutTD = (it) => {
    const manual = it.kind === "cangTay" || it.kind === "baiTay";
    const ov = !manual ? dongGhi(it) : null, coSoNhap = !!ov && (ov.so_xe_tay != null || ov.so_xe_doi?.ca);
    const B = "rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground";
    return (
      <span className="ml-auto flex shrink-0 items-center">
        {manual && canWrite && <button type="button" className={B} title="Sửa nội dung việc" aria-label={`Sửa ${it.ten}`} onClick={() => onJob({ loai: it.kind === "cangTay" ? "tau" : "bai", job: it.job })}><Pencil className="h-3.5 w-3.5" /></button>}
        {manual && isAdmin && <button type="button" className={cn(B, "hover:text-bad")} title="Xóa việc" aria-label={`Xóa ${it.ten}`} onClick={() => xoaViec(it)}><Trash2 className="h-3.5 w-3.5" /></button>}
        {!manual && <button type="button" className={B} title="Mở phiếu chuyến (sửa ở Linetime)" aria-label={`Phiếu chuyến ${it.ten}`} onClick={() => onJob({ phieu: it.job.lt })}><ExternalLink className="h-3.5 w-3.5" /></button>}
        {!manual && canWrite && coSoNhap && <button type="button" className={cn(B, "hover:text-bad")} title="Xóa số xe đã nhập tay (trả về như ban đầu)" aria-label={`Xóa số đã nhập ${it.ten}`} onClick={() => xoaSoDaNhap(it)}><Eraser className="h-3.5 w-3.5" /></button>}
      </span>
    );
  };

  // Dòng tổng: nhãn tô màu theo nhóm (cảng xanh dương, bãi cam, kết luận tím); dau = dòng đầu nhóm (kẻ đậm ngăn nhóm)
  const dongCong = (nhan, fn, mau, { cls = () => "", dau = false, dam = false } = {}) => (
    <div className={cn("flex border-b", dau && "border-t-2")}>
      <div className={cn("sticky left-0 z-10 flex shrink-0 items-center border-r bg-card px-2 py-0.5", dam ? "font-bold" : "font-semibold")} style={{ width: LABEL, borderLeft: `4px solid ${mau}`, backgroundImage: `linear-gradient(${mau}26, ${mau}26)` }}>{nhan}</div>
      {ca.map((s, i) => <div key={i} className={cn("shrink-0 border-l px-1 py-0.5 text-right tabular-nums", laNay(s) && "bg-primary/10", dam && "font-bold", cls(s))} style={{ width: CWC }}>{fn(s)}</div>)}
    </div>
  );
  const phan = (t, k, dem) => (
    <button type="button" onClick={() => doiThu(k)} aria-expanded={!thu[k]} title={thu[k] ? "Mở rộng" : "Thu gọn"} className="sticky left-0 z-10 flex items-center gap-1 border-b bg-muted px-2 py-1 text-left text-[0.6875rem] font-semibold tracking-wide text-primary hover:bg-accent" style={{ width: LABEL + W }}>
      {thu[k] ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}{t}<span className="ml-2 font-normal text-muted-foreground">{dem}</span>
    </button>
  );
  const veHomNay = () => { const i = shifts.findIndex((s) => s.now); if (i >= 0) setBat(Math.max(0, Math.floor(i / perDay) - 1)); };
  const am = (b) => cn(b < 0 ? "bg-bad/15 text-bad" : "text-ok");

  if (!LD?.berths) return <div className="rounded-md border border-warn/40 bg-warn/5 px-3 py-2 text-sm">Timeline lấy tàu từ Linetime: tài khoản cần quyền Khai thác Cảng.</div>;

  return (
    <div className="grid gap-2">
      {quyNhom && <QuyNhomHang voyages={LD?.voyages} hanghoa={D.hanghoa} nhomHang={nhomH} onClose={() => setQuyNhom(false)} onSave={(rows) => run(() => api.upsertHangHoa(rows), `Đã quy ${rows.length} tên hàng về nhóm`)} />}
      <div className="tl-bar flex flex-wrap items-center gap-2">
        <MultiSelect prefix="Loại hàng" value={hangF} onChange={setHangF} options={dsHang} className="sm" style={{ width: 170 }} />
        {canWrite && (
          <div className="khong-ttb">
            <Button size="xs" variant="outline" onClick={() => setQuyNhom(true)} title="Quy các tên hàng của chuyến tàu về nhóm hàng (Phế, Quặng, Than…) để bộ lọc gọn lại"><Layers />Quy nhóm hàng{nChuaNhom ? ` (${nChuaNhom})` : ""}</Button>
          </div>
        )}
        <div className="khong-ttb flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center gap-1 rounded-md border px-1" title="Lọc theo hướng">
          {[["", "Nhập + xuất"], ["xuat", "Xuất"], ["nhap", "Nhập"]].map(([k, ten]) => <button key={k} type="button" aria-pressed={huongF === k} onClick={() => { setHuongF(k); luu("qltb-tl-huong", k); }} className={cn("rounded px-1.5 py-0.5 text-xs", huongF === k ? "bg-primary/15 font-semibold text-primary" : "text-muted-foreground hover:text-foreground")}>{ten}</button>)}
        </div>
        <Button size="xs" variant={gon ? "secondary" : "outline"} className={cn(gon && "text-primary")} aria-pressed={gon} title="Dòng thấp, chữ nhỏ: xem được nhiều tàu hơn" onClick={() => { setGon(!gon); luu("qltb-tl-gon", gon ? "0" : "1"); }}><Rows4 />Gọn</Button>
        <div className="inline-flex items-center gap-1 rounded-md border px-1" title="Số ngày hiển thị">
          {[[7, "7 ngày"], [14, "14 ngày"], [21, "21 ngày"], [99, "Cả lưới"]].map(([n, ten]) => <button key={n} type="button" onClick={() => { setSoNgay(n); luu("qltb-tl-ngay", String(n)); }} className={cn("rounded px-1.5 py-0.5 text-xs", soNgay === n ? "bg-primary/15 font-semibold text-primary" : "text-muted-foreground hover:text-foreground")}>{ten}</button>)}
        </div>
        {size < tongNgay && (
          <div className="flex items-center gap-1">
            <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => setBat(Math.max(0, bat - size))} disabled={bat === 0} aria-label="Các ngày trước"><ChevronLeft /></Button>
            <span className="min-w-[6.5rem] text-center text-xs tabular-nums text-muted-foreground">{fmtD(ca[0].st)} – {fmtD(ca[nHien - 1].st)}</span>
            <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => setBat(Math.min(tongNgay - size, bat + size))} disabled={bat + size >= tongNgay} aria-label="Các ngày sau"><ChevronRight /></Button>
            {shifts.some((s) => s.now) && <Button size="xs" variant="ghost" onClick={veHomNay}>Hôm nay</Button>}
          </div>
        )}
        </div>
        <span className="ml-auto text-xs text-muted-foreground">{nTau} tàu · {baiHien.length} việc bãi{hangF.length || huongF ? " (đang lọc; các dòng cộng vẫn tính đủ)" : ""}</span>
      </div>

      <div className="khong-ttb grid gap-2">
        <div className="scroll-x max-h-[68vh] rounded-md border">
          <div style={{ width: LABEL + W }} className={cn("relative select-none", gon ? "text-[0.6875rem]" : "text-xs")}>
            {/* Tiêu đề ngày / ca */}
            <div className="sticky top-0 z-20 border-b bg-card">
              <div className="flex">
                <div className="sticky left-0 z-30 flex shrink-0 items-end border-r bg-card px-2 pb-1 font-semibold text-muted-foreground" style={{ width: LABEL }} />
                {ngay.map((g, i) => <div key={i} className={cn("shrink-0 border-l py-1 text-center leading-tight", g.hn && "bg-primary/10", g.cn && !g.hn && "bg-muted/60")} style={{ width: g.n * CWC }}><div className="font-semibold tabular-nums">{g.d}</div><div className={cn("text-[0.6875rem]", g.cn ? "text-bad" : "text-muted-foreground")}>{g.thu}{g.hn ? " · nay" : ""}</div></div>)}
              </div>
              <div className="flex">
                <div className="sticky left-0 z-30 flex shrink-0 items-center border-r bg-card px-2 font-semibold text-muted-foreground" style={{ width: LABEL }}>Ca</div>
                {ca.map((s, i) => <div key={i} className={cn("shrink-0 border-l py-0.5 text-center text-[0.6875rem] tabular-nums", s.now ? "bg-primary/20 font-semibold text-primary" : "text-muted-foreground")} style={{ width: CWC }}>{s.lab} {pad(s.st.getHours())}h</div>)}
              </div>
            </div>

            {phan(`CẢNG · tàu · số xe ${doi}`, "cang", `${nTau} tàu`)}
            {!thu.cang && <>
              {tauRows.map((e) => {
                const rr = e.rr, it = { ...rr, kind: "tauLT" }, ov = dongSoXeTau(D.plan.jobs, e.v.id, doi), tay = ov?.so_xe_tay != null;
                const pc = rr.kl > 0 ? Math.max(0, Math.min(100, Math.round(((rr.conlai ?? rr.kl) / rr.kl) * 100))) : null;
                const ben = [...new Set(e.segs.map((s) => s.ben))].join(" → "), xuat = e.v.huong === "xuat";
                const B = "rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground";
                const klTxt = rr.kl > 0 ? `${soVN(rr.kl)} t` : null, mangTxt = e.v.so_mang != null && e.v.so_mang !== "" ? `${e.v.so_mang} máng` : null;
                const thongTin = [ben, xuat ? "Xuất" : "Nhập", rr.hang, klTxt, mangTxt, pc != null ? `còn ${pc}%` : null].filter(Boolean).join(" · ");
                return (
                  <div key={e.id} className="flex border-b">
                    <div className="sticky left-0 z-10 flex shrink-0 flex-col justify-center border-r bg-card px-2" style={{ width: LABEL }} title={`${e.v.ten_tau} · ${thongTin}`}>
                      <span className="flex items-center gap-1">
                        <span className="min-w-0 flex-1 truncate font-semibold">{e.v.uu_tien ? "★ " : ""}{e.v.ten_tau}</span>
                        <span className="flex shrink-0 items-center gap-0.5">
                          {oNen(it, tay)}
                          {canWrite && <button type="button" onClick={() => themBai(rr)} className={cn(B, "px-1 text-[0.625rem] font-semibold")} title="Thêm vào việc bãi: lấy tên tàu - loại hàng - khối lượng và mốc thời gian, không lấy số xe">+bãi</button>}
                          {nutTD(it)}
                        </span>
                      </span>
                      <span className="truncate text-[0.6875rem] leading-tight text-muted-foreground">{thongTin}</span>
                    </div>
                    <div className="relative shrink-0" style={{ width: W, height: LH }}>
                      {luoi}
                      {e.segs.map((x) => thanh({
                        kk: `${e.id}:${x.a}`, a: x.a, b: x.b, mau: xuat ? MAU_XUAT : MAU_NHAP, top: 4, h: LH - 8, cnt: rr.cnt,
                        title: `${e.v.ten_tau} · ${xuat ? "Xuất" : "Nhập"} · ${TRANG_THAI[x.st].ten}\nBến ${x.ben} · ${hhmm(x.a)} → ${hhmm(x.b)}\nKhối lượng còn lại ${pc == null ? "?" : pc + "%"} · số xe ${rr.dung ?? "chưa nhập"}`,
                        oCa: oCaFn(it),
                      }))}
                    </div>
                  </div>
                );
              })}
              {!tauRows.length && <div className="border-b px-2 py-3 text-muted-foreground">{hangF.length || huongF ? "Không có tàu nào ứng với bộ lọc đã chọn" : `Đội ${doi} chưa có tàu nào trong lưới`} ({size} ngày đang xem).</div>}

              {cangTay.map((r) => {
                const it = { ...r, kind: "cangTay" };
                return (
                  <div key={r.id} className="flex border-b">
                    <div className="sticky left-0 z-10 flex shrink-0 flex-col justify-center border-r bg-card px-2" style={{ width: LABEL }}>
                      <span className="flex items-center gap-1"><span className="min-w-0 flex-1 truncate font-semibold">{r.ten}</span><span className="flex shrink-0 items-center gap-0.5">{oNen(it, r.job.so_xe_tay != null)}{nutTD(it)}</span></span>
                      <span className="truncate text-[0.6875rem] leading-tight text-muted-foreground">{["việc cảng nhập tay", r.kl > 0 ? `${soVN(r.kl)} t` : null].filter(Boolean).join(" · ")}</span>
                    </div>
                    <div className="relative shrink-0" style={{ width: W, height: LH }}>
                      {luoi}
                      {r.bd && r.kt && thanh({
                        kk: r.id, a: r.bd.getTime(), b: r.kt.getTime(), mau: "#64748b", top: 4, h: LH - 8, cnt: r.cnt, title: `${r.ten} · ${hhmm(r.bd)} → ${hhmm(r.kt)}`,
                        oCa: oCaFn(it),
                      })}
                    </div>
                  </div>
                );
              })}
              {canWrite && <div className="sticky left-0 z-10 border-b bg-card px-2 py-1" style={{ width: LABEL + W }}><button type="button" onClick={() => onJob({ loai: "tau" })} className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[0.6875rem] hover:bg-accent"><Plus className="h-3 w-3" />Thêm việc cảng</button></div>}
            </>}

            {phan("BÃI · việc bãi", "bai", `${baiHien.length} việc`)}
            {!thu.bai && <>
              {baiHien.map((f) => {
                const manual = !f.job.lt, it = { ...f, kind: manual ? "baiTay" : "baiLT", ten: f.cv };
                // Thanh việc bãi vẽ theo GIỜ chính xác của việc (tu / den) nếu có; chưa có thì theo ranh giới các ca có việc
                const idx = shifts.map((s, g) => (trongCa(f, s) ? g : -1)).filter((g) => g >= 0), tuJ = f.job.tu ? +new Date(f.job.tu) : null, denJ = f.job.den ? +new Date(f.job.den) : null;
                const a = idx.length ? (tuJ ?? shifts[idx[0]].st.getTime()) : null, b = idx.length ? (denJ ?? shifts[idx[idx.length - 1]].en.getTime()) : null;
                const trongKhung = a != null && b > tuMs && a < denMs;
                const tay = !manual && dongSoXeBai(D.plan.jobs, f.job.lt, doi)?.so_xe_tay != null;
                const vTau = (LD?.voyages || []).find((v) => v.id != null && (String(v.id) === String(f.job.lt) || String(v.id) === String(f.job.theoTau))); // tàu của việc bãi (nếu có) để ghi số máng
                const thongTinB = [f.hang, f.ben, f.kl > 0 ? `${soVN(f.kl)} t` : null, vTau?.so_mang != null && vTau.so_mang !== "" ? `${vTau.so_mang} máng` : null].filter(Boolean).join(" · ") || (manual ? "nhập tay" : "theo Linetime");
                return (
                  <div key={f.id} className="flex border-b">
                    <div className="sticky left-0 z-10 flex shrink-0 flex-col justify-center border-r bg-card px-2" style={{ width: LABEL }} title={f.cv}>
                      <span className="flex items-center gap-1">
                        <span className="min-w-0 flex-1 truncate font-semibold">{f.cv}</span>
                        <span className="flex shrink-0 items-center gap-0.5">{oNen(it, tay, f.n === f.d ? "xe" : `${f.n}/${f.d}`)}{nutTD(it)}</span>
                      </span>
                      <span className="truncate text-[0.6875rem] leading-tight text-muted-foreground">{thongTinB}{f.job.theoTau ? <span title="Mốc giờ và số xe tự dời theo thanh tàu trên Linetime"> · theo tàu</span> : null}</span>
                    </div>
                    <div className="relative shrink-0" style={{ width: W, height: LH }}>
                      {luoi}
                      {trongKhung && thanh({
                        kk: f.id, a, b, mau: BAI_COLOR, top: 4, h: LH - 8, cnt: f.cnt,
                        title: `${f.cv}${f.hang ? " · " + f.hang : ""}\nSố xe ${f.n === f.d ? f.n : `${f.n} (ngày) / ${f.d} (đêm)`}`,
                        oCa: oCaFn(it),
                      })}
                      {!trongKhung && <div className="absolute inset-y-0 left-2 flex items-center text-[0.6875rem] text-muted-foreground">{a == null ? "Chưa có mốc thời gian" : "Ngoài khoảng đang xem"}</div>}
                    </div>
                  </div>
                );
              })}
              {!baiHien.length && <div className="border-b px-2 py-3 text-muted-foreground">{hangF.length ? "Không có việc bãi nào ứng với loại hàng đã chọn." : `Chưa có việc bãi nào của đội ${doi}.`} Bấm +bãi trên thanh tàu hoặc nút Thêm việc bãi.</div>}
              {canWrite && <div className="sticky left-0 z-10 border-b bg-card px-2 py-1" style={{ width: LABEL + W }}><button type="button" onClick={() => onJob({ loai: "bai" })} className="inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[0.6875rem] hover:bg-accent"><Plus className="h-3 w-3" />Thêm việc bãi</button></div>}
            </>}

            {/* Khối dòng tổng cố định ở đáy khung (luôn tính đủ, không theo lọc loại hàng); nút ở tiêu đề khối để ẩn / hiện cả khối */}
            <div className="sticky bottom-0 z-20 border-t-4 bg-card shadow-[0_-6px_14px_rgba(0,0,0,0.3)]" style={{ borderTopColor: MAU_CHUNG }}>
              <button type="button" onClick={() => doiThu("tong")} aria-expanded={!thu.tong} title={thu.tong ? "Hiện các dòng tổng" : "Ẩn các dòng tổng"} className="sticky left-0 z-10 flex items-center gap-1.5 border-b bg-card px-2 py-1 text-left text-[0.6875rem] font-bold tracking-wide hover:bg-accent" style={{ width: LABEL + W, color: MAU_CHUNG, backgroundImage: `linear-gradient(${MAU_CHUNG}1f, ${MAU_CHUNG}1f)` }}>
                {thu.tong ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}TỔNG HỢP CÁC CA
                {thu.tong && <span className="ml-3 font-normal text-muted-foreground">{ca.filter((s) => s.tt === "THIẾU").length ? `${ca.filter((s) => s.tt === "THIẾU").length} ca thiếu xe` : "đủ xe"} · bấm để hiện</span>}
              </button>
              {!thu.tong && <>
                {R.chung ? <>
                  {/* Đội khác Xúc đào: không chia cảng / bãi, chỉ tổng cầu và xe của đội */}
                  {dongCong("Tổng cầu (cảng + bãi)", (s) => s.cang + s.bai, MAU_CHUNG, { dam: true })}
                  {dongCong("Xe của đội", () => capCang, MAU_CHUNG, { cls: () => "text-muted-foreground" })}
                  {dongCong("Cân bằng chung", (s) => s.balChung, MAU_CHUNG, { dau: true, dam: true, cls: (s) => am(s.balChung) })}
                </> : <>
                  {dongCong("Tổng cầu cảng", (s) => s.cang, MAU_CANG, { dau: false, dam: true })}
                  {dongCong("Xe cảng có", () => capCang, MAU_CANG, { cls: () => "text-muted-foreground" })}
                  {dongCong("Cân bằng cảng", (s) => s.balCang, MAU_CANG, { cls: (s) => cn("font-semibold", am(s.balCang)) })}
                  {dongCong("Tổng cầu bãi", (s) => s.bai, MAU_BAI, { dau: true, dam: true })}
                  {dongCong("Xe bãi có", () => capBai, MAU_BAI, { cls: () => "text-muted-foreground" })}
                  {dongCong("Cân bằng bãi", (s) => s.balBai, MAU_BAI, { cls: (s) => cn("font-semibold", am(s.balBai)) })}
                  {dongCong("Cân bằng chung", (s) => s.balChung, MAU_CHUNG, { dau: true, dam: true, cls: (s) => am(s.balChung) })}
                </>}
                {dongCong("Tình trạng", (s) => s.tt, MAU_CHUNG, { cls: (s) => cn("text-center text-[0.625rem] font-bold", s.tt === "OK" ? "bg-ok/10 text-ok" : s.tt === "THIẾU" ? "bg-bad/15 text-bad" : "bg-warn/10 text-warn") })}
              </>}
            </div>
          </div>
        </div>
        <p className="text-[0.6875rem] text-muted-foreground">Thanh tàu đặt theo giờ thật như Linetime. Mỗi việc một dòng: ô SỐ XE ở cột đầu (cạnh tên tàu / việc bãi) do anh / chị nhập, các ca TỰ CHẠY theo số này (tàu: theo hệ số ca); muốn sửa ca nào thì gõ thẳng vào ô ca đó trên thanh, xóa số để ca đó chạy tự động lại. Dòng chữ nhỏ dưới tên: bến, hướng, hàng, khối lượng, số máng, % còn lại. Biểu tượng ở cột tên việc: Sửa, Xóa (việc nhập tay), mở phiếu chuyến và xóa số đã nhập (việc từ Linetime). +bãi thêm tàu vào việc bãi (tên tàu - loại hàng - khối lượng và mốc thời gian, không lấy số xe).</p>
      </div>
    </div>
  );
}
