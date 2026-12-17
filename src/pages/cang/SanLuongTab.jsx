import { useCallback, useEffect, useMemo, useState } from "react";
import { ClipboardPaste, Copy, Download, Plus, Save, X, RefreshCw, ChevronDown, ChevronRight, Pencil, Check, Layers, Trash2 } from "lucide-react";
import { xuatExcel, ngayVN } from "@/lib/xuatExcel";
import { useApp } from "@/store";
import { Card, CardContent } from "@/components/ui/card";
import { Input, NativeSelect } from "@/components/ui/input";
import { ChonGo } from "@/components/ui/combobox";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Empty } from "@/components/common";
import { so, soGon, pct, tenThang, congThang, plain } from "@/lib/format";
import { khoangKy, thangTrongKy, tenKy } from "@/lib/ky";
import { docSo } from "@/lib/paste";
import { cn } from "@/lib/utils";
import { tinhThang, khoaLoai } from "@/lib/sanLuong";
import { DON_VI, NHOM, tenDonVi, dsDonVi, khoaDong, khoaCua, tuDb, ngayCuaThang, tongTheoCot, nhomDongVT, khoaCot, NGHIEP_VU, HUONG_NGAN } from "@/lib/sanLuongTT";
import BangMucTieuVT from "./BangMucTieuVT";

const tenKyThuong = (kyLoai, ky) => (kyLoai === "thang" ? tenThang(ky) : tenKy(kyLoai, ky)).toLowerCase();
import { useThietBi } from "@/thietbi/Host";
import HopDanSL from "./HopDanSL";
import { useNhomHang } from "./useNhomHang";
import { gomTheoO, suaTayO, thayO } from "@/lib/tenHang";
import HopPhanBoVT from "./HopPhanBoVT";
import { useDuongBo } from "./useDuongBo";
import { tongTheoNhomDB, khoaNhomDB } from "@/lib/xuatDuongBo";
import { capChaCua, gopTrungBinh, nhanTrungBinh, nhanCapCao } from "@/lib/keHoachCapCao";

const THU = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const fmt = (n) => (n == null ? "" : soGon(n));

// Một tab của Khai thác Cảng › Mục tiêu sản lượng (nhom = "cang" | "van_tai"): bảng mục tiêu tháng và bảng nhập thực tế theo ca / ngày.
// Tab vận tải có thêm cột Loại hàng (nhóm hàng như bên cảng) và bộ lọc đội xe (Xe ben, Xe đầu kéo, Xe bồn…) áp cho cả hai bảng.
// Dữ liệu của tháng đang chọn tải riêng từ Supabase (SQL 06); sau mỗi lần lưu tải lại.
// che: "mucTieu" chỉ hiện bảng mục tiêu, "thucTe" chỉ hiện bảng thực tế (hộp Đặt mục tiêu / Sản lượng thực tế của trang cảng); bỏ trống = cả hai
// huongHien: chỉ hiện bảng mục tiêu của MỘT hướng ("nhap" | "xuat") ở nhóm cảng (hộp Đặt mục tiêu chia mục Kế hoạch nhập / xuất); bỏ trống = cả hai hướng
// locDau: hướng lọc ban đầu của bảng vận tải (sau khi phân bổ từ Kế hoạch nhập / xuất Cảng thì mở sẵn tab Phục vụ cảng); onPhanBo(huongVT): gọi sau khi phân bổ vận tải xong
export default function SanLuongTab({ nhom, thang, kyLoai = "thang", che, onLuu, huongHien, locDau = "", onPhanBo }) {
  const { api } = useApp();
  const [lan, setLan] = useState(0);
  const [ban, setBan] = useState(0); // phiên bản số liệu đã tải: bảng chỉ dựng lại khi số liệu MỚI về (không dựng lại bằng số liệu cũ ngay sau khi lưu)
  const [kq, setKq] = useState(undefined); // undefined: đang tải · null: chưa chạy SQL · { mucTieu, thucTe }
  const nap = (v) => { setKq(v); setBan((x) => x + 1); };
  const tai = useCallback(() => { setLan((x) => x + 1); onLuu?.(); }, [onLuu]);
  // Bộ lọc của bảng vận tải (anh Sỹ 17/11/2026): hướng (Phục vụ cảng / Phục vụ sản xuất) và loại xe, áp cho cả bảng mục tiêu và bảng thực tế
  const [hLoc, setHLoc] = useState(locDau), [xLoc, setXLoc] = useState("");
  const loc = useCallback((r) => (!hLoc || r.huong === hLoc) && (!xLoc || plain(r.loai) === plain(xLoc)), [hLoc, xLoc]);
  const dsXe = useMemo(() => (nhom === "van_tai" && kq ? [...new Map([...(kq.mucTieu || []), ...(kq.thucTe || [])].map((r) => [plain(r.loai_xe), r.loai_xe])).values()].filter(Boolean).sort((a, b) => a.localeCompare(b, "vi")) : []), [nhom, kq]);
  useEffect(() => {
    let huy = false;
    const dau = `${kyLoai}|${thang}`; // đánh dấu số liệu thuộc kỳ nào: đổi kỳ thì chờ tải xong, không dùng số liệu của kỳ trước
    if (kyLoai === "thang") api.docSanLuongThang(nhom, thang).then((r) => { if (!huy) nap(r && { ...r, dau }); }).catch(() => { if (!huy) nap(null); });
    else {
      // Quý / năm: mục tiêu riêng của kỳ (SQL 10) + mục tiêu và sản lượng thực tế của từng tháng trong kỳ
      const { tu, den } = khoangKy(kyLoai, thang), ts = thangTrongKy(tu, den).map((x) => x.thang);
      Promise.all([api.docMucTieuKy(nhom, thang), ...ts.map((t) => api.docSanLuongThang(nhom, t))])
        .then(([rieng, ...rs]) => { if (!huy) nap(rieng == null || rs.some((r) => !r) ? null : { dau, mucTieu: rieng, thucTe: rs.flatMap((r) => r.thucTe), mucTieuThang: rs.flatMap((r) => r.mucTieu), thangs: ts }); })
        .catch(() => { if (!huy) nap(null); });
    }
    return () => { huy = true; };
  }, [api, nhom, thang, kyLoai, lan]);
  // Kế hoạch CẤP CAO hơn của kỳ đang xem (anh Sỹ 17/12/2026): năm cho quý, quý và năm cho tháng; bảng mục tiêu hiện cột Trung bình (chia đều) để đối chiếu
  const [capCao, setCapCao] = useState(null);
  useEffect(() => {
    let huy = false; setCapCao(null);
    const ds = capChaCua(kyLoai, thang);
    if (!ds.length || che === "thucTe") return undefined;
    Promise.all(ds.map((x) => api.docMucTieuKy(nhom, x.ky).catch(() => null))).then((rs) => { if (!huy) setCapCao(ds.map((x, i) => ({ ...x, rows: rs[i] || [] }))); });
    return () => { huy = true; };
  }, [api, nhom, thang, kyLoai, lan, che]);
  if (kq === null) return <div className="rounded-md border border-warn/40 bg-warn/5 px-3 py-2 text-sm">Chưa có bảng sản lượng: quản trị cần chạy <b>sql/06_san_luong_thuc_te.sql</b>{kyLoai !== "thang" && <> và <b>sql/10_muc_tieu_quy_nam.sql</b></>} trong Supabase (sau 01 … 04).</div>;
  if (kq === undefined || (kq && kq.dau !== `${kyLoai}|${thang}`)) return <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground"><RefreshCw className="h-4 w-4 animate-spin" />Đang tải số liệu {tenKyThuong(kyLoai, thang)}…</div>;
  return (
    <div className="grid gap-4">
      {nhom === "van_tai" && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lọc bảng vận tải">
          <div className="inline-flex overflow-hidden rounded-md border" role="tablist" aria-label="Lọc theo hướng">
            {[["", "Tất cả"], ...NHOM.van_tai.huong].map(([k, ten]) => (
              <button key={k} type="button" role="tab" aria-selected={hLoc === k} onClick={() => setHLoc(k)}
                className={cn("h-8 px-3 text-sm font-medium transition-colors", hLoc === k ? "bg-primary text-primary-foreground" : "hover:bg-accent")}>{ten}</button>))}
          </div>
          <NativeSelect className="h-8 w-44" value={xLoc} onChange={(e) => setXLoc(e.target.value)} placeholder="Mọi loại xe" options={dsXe} aria-label="Lọc theo loại xe" />
          {(hLoc || xLoc) && <Button size="sm" variant="ghost" onClick={() => { setHLoc(""); setXLoc(""); }}><X />Bỏ lọc</Button>}
          <span className="text-xs text-muted-foreground">Bộ lọc áp cho cả bảng mục tiêu và bảng thực tế bên dưới.</span>
        </div>)}
      {che !== "thucTe" && <Card><CardContent className="pt-4"><BangMucTieu key={`mt-${nhom}-${kyLoai}-${thang}-${ban}`} nhom={nhom} thang={thang} kyLoai={kyLoai} mucTieu={kq.mucTieu} mucTieuThang={kq.mucTieuThang} thucTe={kq.thucTe} loc={loc} onLuu={tai} huongHien={huongHien} onPhanBo={onPhanBo} capCao={capCao} /></CardContent></Card>}
      {che !== "mucTieu" && <Card><CardContent className="pt-4">{kyLoai === "thang"
        ? <BangThucTe key={`tt-${nhom}-${thang}-${ban}`} nhom={nhom} thang={thang} mucTieu={kq.mucTieu} thucTe={kq.thucTe} coTenHang={!!kq.coTenHang} loc={loc} onLuu={tai} />
        : <BangTheoThang nhom={nhom} kyLoai={kyLoai} ky={thang} thangs={kq.thangs} mucTieu={kq.mucTieu} thucTe={kq.thucTe} loc={loc} />}</CardContent></Card>}
    </div>
  );
}

// Danh sách gợi ý loại hàng (cảng: nhóm hàng trong Danh mục) hoặc loại xe / đội xe (vận tải: đội xe trong Thiết bị cơ giới)
// Danh sách gợi ý LOẠI HÀNG (cột Loại hàng của Danh mục › Hàng hóa) cho Kế hoạch vận tải / Kế hoạch sản xuất, kèm các loại hàng đã có trong bảng
export function useLoaiHangGoiY(daCo) {
  const tb = useThietBi()?.D;
  return useMemo(() => [...new Set([...(tb?.hanghoa || []).map((h) => String(h.loai ?? "").trim()), ...daCo].filter(Boolean))].sort((a, b) => a.localeCompare(b, "vi")), [tb, daCo]);
}
export function useLoaiGoiY(nhom, daCo) {
  const { D } = useApp();
  const tb = useThietBi()?.D;
  return useMemo(() => {
    if (nhom === "van_tai") {
      const doi = (tb?.vehicles || []).map((x) => x.doi).filter((d) => d && d !== "Cẩu");
      return [...new Set(["Xe ben", "Xe đầu kéo", "Xe bồn", ...doi, ...daCo])].sort((a, b) => a.localeCompare(b, "vi"));
    }
    const nhomDM = [...new Set((tb?.hanghoa || []).map((h) => String(h.nhom ?? "").trim()).filter(Boolean))];
    return [...new Set(nhomDM.length ? [...nhomDM, ...daCo] : [...daCo, ...(D.mucTieu || []).map((m) => m.loai_hang)].filter((x) => x && x !== "(chưa ghi)"))].sort((a, b) => a.localeCompare(b, "vi"));
  }, [nhom, tb, D.mucTieu, daCo]);
}

// ---------- Bảng mục tiêu tháng ----------
// Thu gọn / mở một bảng (anh Sỹ chốt 12/11/2026), nhớ trạng thái trên máy này
function useThu(khoa) {
  const doc = (k) => { try { return localStorage.getItem(k) === "1"; } catch { return false; } };
  const [thu, setThu] = useState(() => doc(khoa));
  useEffect(() => { setThu(doc(khoa)); }, [khoa]);
  const dao = () => setThu((v) => { const n = !v; try { localStorage.setItem(khoa, n ? "1" : "0"); } catch { /* bỏ qua */ } return n; });
  return [thu, dao];
}
const TieuDeThu = ({ thu, dao, children }) => (
  <h2 className="text-sm font-semibold"><button type="button" onClick={dao} aria-expanded={!thu} title={thu ? "Mở bảng" : "Thu gọn bảng"} className="inline-flex items-center gap-1 hover:text-primary">
    {thu ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}{children}</button></h2>);

function BangMucTieu({ nhom, thang, kyLoai = "thang", mucTieu, mucTieuThang = [], thucTe, loc, onLuu, huongHien, onPhanBo, capCao }) {
  const [thuMT, daoMT] = useThu(`lg-sl-thu-mt-${nhom}`);
  const [thuH, setThuH] = useState(() => { try { return JSON.parse(localStorage.getItem(`lg-sl-thu-huong-${nhom}`) || "{}"); } catch { return {}; } });
  const daoH = (h) => setThuH((o) => { const n = { ...o, [h]: !o[h] }; try { localStorage.setItem(`lg-sl-thu-huong-${nhom}`, JSON.stringify(n)); } catch { /* bỏ qua */ } return n; });
  const { D, quyen, api, run, toast, fail } = useApp();
  const c = NHOM[nhom], nhomHang = useNhomHang();
  const dsHuong = huongHien ? c.huong.filter(([h]) => h === huongHien) : c.huong; // các hướng đang hiện
  // Các bảng kế hoạch KHÔNG sửa trực tiếp (anh Sỹ 20/11/2026): mỗi dòng có biểu tượng Sửa; bấm mới mở ô nhập của dòng đó (bấm lại, dấu ✓, để khóa)
  const [dangSua, setDangSua] = useState(() => new Set());
  const batSua = (k) => setDangSua((o) => { const n = new Set(o); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const [pb, setPb] = useState(null); // hộp Phân bổ vận tải đang mở: { k, huong, loai, neo } (bấm vào ô mục tiêu của Kế hoạch nhập / xuất Cảng)
  const goc = useMemo(() => Object.fromEntries(mucTieu.map((m) => { const r = tuDb(nhom, m); return [khoaCua(r), { huong: r.huong, loai: r.loai, donVi: r.donVi, hang: r.hang, nv: r.nv, tan: soGon(r.tan), ghi_chu: r.ghi_chu || "" }]; })), [mucTieu, nhom]);
  const [f, setF] = useState(goc);
  const [xoa, setXoa] = useState(() => new Set());
  const [them, setThem] = useState({});
  const [dan, setDan] = useState(false);
  const thRows = useMemo(() => thucTe.map((r) => tuDb(nhom, r)), [thucTe, nhom]);
  const th = useMemo(() => tongTheoCot(nhom, thucTe), [nhom, thucTe]);
  const kyMode = kyLoai !== "thang", tenK = tenKyThuong(kyLoai, thang);
  const tau = useMemo(() => (nhom === "cang" && !kyMode ? tinhThang(D, thang, nhomHang) : null), [nhom, D, thang, nhomHang, kyMode]);
  // Quý / năm: tổng mục tiêu các tháng trong kỳ theo từng dòng (để đối chiếu và chép vào mục tiêu của kỳ)
  const tongThang = useMemo(() => { const m = new Map(); for (const x of mucTieuThang) { const r = tuDb(nhom, x), k = khoaCua(r), o = m.get(k) || { huong: r.huong, loai: r.loai, donVi: r.donVi, hang: r.hang, nv: r.nv, tan: 0 }; o.tan += +r.tan || 0; m.set(k, o); } return m; }, [mucTieuThang, nhom]);
  const goiY = useLoaiGoiY(nhom, useMemo(() => [...new Set(thRows.map((r) => r.loai))], [thRows]));
  const goiYHang = useLoaiHangGoiY(useMemo(() => [...new Set(thRows.map((r) => r.hang).filter(Boolean))], [thRows]));
  const dsDV = dsDonVi();
  const sua = quyen.sl(nhom).datMucTieu; // đặt mục tiêu: quản lý trở lên, hoặc nhóm xuat_nhap (cảng) / van_tai (vận tải)
  // ĐƯỜNG BỘ (anh Sỹ 17/12/2026): ở Kế hoạch nhập hàng / xuất hàng (nhóm cảng, một hướng) bảng có thêm các cột Đường bộ (kế hoạch, thực hiện, đạt) CHUNG dòng nhóm hàng với mục tiêu cảng.
  // Kế hoạch đường bộ lưu ở bảng ke_hoach_duong_bo (SQL 36 + 37), lưu cùng nút Lưu mục tiêu; lập được theo tháng, quý, năm (thang = "2026-11" | "2026-Q4" | "2026", SQL 38); quý / năm chưa lập riêng thì hiện cộng các tháng. Thực hiện = sản lượng đường bộ đã nhập theo ngày.
  const coDB = nhom === "cang" && !!huongHien;
  // Khóa tải: các tháng của kỳ (sản lượng + Σ các tháng), khóa của chính kỳ (kế hoạch riêng của quý / năm, SQL 38) và các kỳ cấp trên (để chia trung bình)
  const capDs = useMemo(() => capChaCua(kyLoai, thang), [kyLoai, thang]); // các kỳ cấp trên (quý: năm; tháng: quý, năm)
  const thangsDB = useMemo(() => { if (!coDB) return []; const ms = kyMode ? (() => { const { tu, den } = khoangKy(kyLoai, thang); return thangTrongKy(tu, den).map((x) => x.thang); })() : [thang]; return [...new Set([...ms, thang, ...capChaCua(kyLoai, thang).map((x) => x.ky)])]; }, [coDB, kyMode, kyLoai, thang]);
  const dbq = useDuongBo(thangsDB, coDB);
  const dbOk = !!(coDB && dbq && dbq.coHuong), cotBo = dbOk; // cột Đường bộ chỉ hiện khi đã có số liệu (đã chạy SQL 36 + 37)
  // khDB: kế hoạch đường bộ RIÊNG của kỳ đang xem (quý / năm chưa lập riêng thì hiện cộng các tháng, đánh dấu tuThang); tbBo: trung bình từ kế hoạch đường bộ của kỳ cấp trên (năm ÷ 4, quý ÷ 3, năm ÷ 12)
  const { khDB, ttDB, tbBo } = useMemo(() => {
    if (!dbOk) return { khDB: new Map(), ttDB: new Map(), tbBo: new Map() };
    const theoKy = (ky) => tongTheoNhomDB(dbq.kh.filter((r) => r.thang === ky), huongHien);
    const rieng = theoKy(thang), kh = new Map(rieng);
    if (kyMode) for (const [k, o] of tongTheoNhomDB(dbq.kh.filter((r) => /^\d{4}-\d{2}$/.test(String(r.thang))), huongHien)) if (!kh.has(k)) kh.set(k, { ...o, tuThang: true });
    const tb = gopTrungBinh(capChaCua(kyLoai, thang).map((g) => ({ chia: g.chia, nhan: g.nhan, rows: [...theoKy(g.ky)].map(([k, o]) => ({ k, nhom: o.nhom, tan: o.tan })) })));
    return { khDB: kh, ttDB: tongTheoNhomDB(dbq.ngay, huongHien), tbBo: tb };
  }, [dbOk, dbq, huongHien, thang, kyMode, kyLoai]);
  const coTBBo = cotBo && capDs.length > 0, nhanTBBo = useMemo(() => nhanTrungBinh(tbBo) || nhanCapCao(capDs), [tbBo, capDs]);
  const [fb, setFb] = useState({}); // kế hoạch đường bộ đang gõ: khóa nhóm hàng -> chữ ("" = xóa kế hoạch đường bộ của nhóm đó)
  const boGoc = (nk) => (khDB.has(nk) ? soGon(khDB.get(nk).tan) : "");
  const boHienTai = (nk) => (nk in fb ? fb[nk] : boGoc(nk));
  const doiBo = Object.keys(fb).filter((nk) => fb[nk].trim() !== boGoc(nk));
  const suaBo = sua; // kế hoạch đường bộ nay lập được cả theo quý / năm (SQL 38)
  const dong = useMemo(() => { const o = { ...f }; for (const k of xoa) delete o[k]; return o; }, [f, xoa]);
  // Trung bình từ kế hoạch cấp cao (năm ÷ 4 cho quý; quý ÷ 3 hoặc năm ÷ 12 cho tháng): cột riêng, màu nhạt; dòng chỉ có ở kỳ cao tự hiện thành dòng (ô mục tiêu của kỳ này để trống, anh nhập số riêng)
  const tbCap = useMemo(() => gopTrungBinh((capCao || []).map((g) => ({ chia: g.chia, nhan: g.nhan, rows: g.rows.map((x) => { const r = tuDb(nhom, x); return { k: khoaCua(r), huong: r.huong, loai: r.loai, donVi: r.donVi, hang: r.hang, nv: r.nv, tan: +r.tan || 0 }; }) }))), [capCao, nhom]);
  // Cột Trung bình HIỆN CỐ ĐỊNH khi kỳ có kỳ cấp trên (quý, tháng); dòng chưa có kế hoạch cấp cao thì trung bình = 0 (anh Sỹ 17/12/2026)
  const coTB = capDs.length > 0, nhanTB = useMemo(() => nhanTrungBinh(tbCap) || nhanCapCao(capDs), [tbCap, capDs]);
  const [an, setAn] = useState(() => new Set()); // dòng trung bình đã bấm x (ẩn trong lúc xem, không ghi gì)
  const dongHT = useMemo(() => { const o = { ...dong }; for (const [k, r] of tbCap) if (!(k in o) && !an.has(k)) o[k] = { huong: r.huong, loai: r.loai, donVi: r.donVi, hang: r.hang, nv: r.nv, tan: "", ghi_chu: "" }; return o; }, [dong, tbCap, an]);
  const tbT = (huong) => [...tbCap].filter(([k, r]) => k in dongHT && r.huong === huong && loc(r)).reduce((s, [, r]) => s + r.tan, 0); // tổng trung bình của các dòng đang hiện
  const rong = { tan: "", ghi_chu: "" };
  const giong = (a, b) => (a?.tan || "").trim() === (b?.tan || "").trim() && (a?.ghi_chu || "").trim() === (b?.ghi_chu || "").trim();
  const daXoa = [...xoa].filter((k) => goc[k]);
  const doi = [...Object.keys(dong).filter((k) => !giong(dong[k], goc[k] || rong)), ...daXoa];
  const dat1 = (k, key, val, base) => setF({ ...f, [k]: { ...(dong[k] || base), [key]: val } }); // base: dòng chỉ có kế hoạch đường bộ (chưa có mục tiêu cảng) khi bắt đầu gõ mục tiêu cảng
  const xoaDong = (k) => { setAn((o) => new Set(o).add(k)); setXoa((o) => new Set(o).add(k)); setF((o) => { const n = { ...o }; delete n[k]; return n; }); };
  // Bỏ cả dòng nhóm hàng: mục tiêu cảng và kế hoạch đường bộ của nhóm đó (chưa xóa thật cho tới khi bấm Lưu)
  const xoaHang = (k, r) => { xoaDong(k); if (coDB) setFb((o) => ({ ...o, [khoaNhomDB(r.loai)]: "" })); };
  // Dòng chỉ có kế hoạch đường bộ (chưa có mục tiêu cảng) vẫn hiện trong bảng của hướng đang xem
  const kemBo = (huong, ds) => {
    if (!coDB || huong !== huongHien) return ds;
    const co = new Set(ds.map(([, r]) => khoaNhomDB(r.loai))), them = [];
    for (const [nk, o] of [...khDB, ...[...tbBo].filter(([k]) => !khDB.has(k))]) if (!co.has(nk) && fb[nk] !== "" && !an.has(khoaDong(huong, o.nhom))) them.push([khoaDong(huong, o.nhom), { huong, loai: o.nhom, donVi: "", hang: "", tan: "", ghi_chu: "" }]);
    return [...ds, ...them.sort((a, b) => a[1].loai.localeCompare(b[1].loai, "vi"))];
  };
  const themDong = (huong) => {
    const t = them[huong] || {}, loai = (t.loai || "").trim(); if (!loai) return;
    const bo = (t.bo || "").trim(); // kế hoạch đường bộ nhập ngay ở dòng thêm (tùy chọn)
    if (bo && !(docSo(bo) >= 0)) return toast(`"${bo}" không phải số tấn`, "bad");
    if (bo) setFb((o) => ({ ...o, [khoaNhomDB(loai)]: bo }));
    const donVi = c.coDonVi ? t.donVi || DON_VI[0][0] : "", hang = c.coLoaiHang ? (t.hang || "").trim() : "", k = khoaDong(huong, loai, donVi, hang);
    const tan = (t.tan || "").trim(); // khối lượng nhập ngay ở dòng thêm (tùy chọn)
    if (tan && !(docSo(tan) >= 0)) return toast(`"${tan}" không phải số tấn`, "bad");
    if (!dong[k]) { setF({ ...f, [k]: { huong, loai, donVi, hang, tan, ghi_chu: "" } }); setDangSua((o) => new Set(o).add(k)); setXoa((o) => { const n = new Set(o); n.delete(k); return n; }); }
    else if (tan) setF({ ...f, [k]: { ...dong[k], tan } }); // dòng đã có: cập nhật khối lượng
    setThem({ ...them, [huong]: { ...t, loai: "", hang: "", tan: "", bo: "" } });
  };
  // Vận tải: bảng theo form Excel (Loại hàng · Hướng · Loại xe · ĐVT · Tổng · Hòa Phát · Thuê ngoài · Ghi chú), mỗi dòng gộp hai dòng CSDL (hai đơn vị)
  const vt = !!c.coDonVi;
  const nhomVT = useMemo(() => (vt ? nhomDongVT(Object.fromEntries(Object.entries(dongHT).filter(([, r]) => loc(r))), c.huong.map(([h]) => h)) : []), [vt, dongHT, loc, c.huong]);
  const [themV, setThemV] = useState({});
  const khoaSlot = (o, slot) => o[slot] || khoaDong(o.huong, o.loai, slot === "hp" ? "hoa_phat" : o.donViTN, o.hang, o.nv);
  const datO = (o, slot, val) => {
    const k = khoaSlot(o, slot);
    setF((x) => ({ ...x, [k]: { ...(x[k] || { huong: o.huong, loai: o.loai, donVi: slot === "hp" ? "hoa_phat" : o.donViTN, hang: o.hang, nv: o.nv, tan: "", ghi_chu: [o.hp, o.tn].map((q) => x[q]?.ghi_chu).find(Boolean) || "" }), tan: val } }));
    setXoa((q) => { if (!q.has(k)) return q; const n = new Set(q); n.delete(k); return n; });
  };
  const datGhiChu = (o, val) => setF((x) => { const n = { ...x }; for (const k of [o.hp, o.tn]) if (k && n[k]) n[k] = { ...n[k], ghi_chu: val }; return n; });
  const xoaNhom = (o) => { for (const k of [o.hp, o.tn, ...o.khac]) if (k) xoaDong(k); };
  const themNhom = () => {
    const loai = (themV.loai || "").trim(); if (!loai) return;
    const huong = themV.huong || c.huong[0][0], hang = (themV.hang || "").trim();
    const nv = themV.nv || "";
    const moi = {}; for (const dv of ["hoa_phat", "nha_thau"]) { const k = khoaDong(huong, loai, dv, hang, nv); if (!dong[k]) moi[k] = { huong, loai, donVi: dv, hang, nv, tan: "", ghi_chu: "" }; }
    setF((x) => ({ ...x, ...moi })); setXoa((q) => { const n = new Set(q); for (const k of Object.keys(moi)) n.delete(k); return n; });
    setDangSua((q) => new Set(q).add(`${huong}|${plain(loai)}|${plain(hang)}|${plain(nv)}`));
    setThemV({ ...themV, loai: "", hang: "" });
  };
  // Số dòng chờ lưu theo cách người dùng thấy: vận tải gộp Hòa Phát + Thuê ngoài thành một dòng
  const soDongDoi = vt ? new Set(doi.map((k) => { const r = dong[k] || goc[k]; return r ? `${r.huong}|${plain(r.loai)}|${plain(r.hang)}|${plain(r.nv || "")}` : k; })).size : new Set([...doi.map((k) => { const r = dong[k] || goc[k]; return r ? khoaNhomDB(r.loai) : k; }), ...doiBo]).size;
  const coThayDoi = doi.length > 0 || doiBo.length > 0;
  const truoc = congThang(thang, -1);
  const [dsTruoc, setDsTruoc] = useState(null);
  useEffect(() => { let huy = false; if (sua && !kyMode) api.docSanLuongThang(nhom, truoc).then((r) => { if (!huy) setDsTruoc(r?.mucTieu || []); }).catch(() => {}); return () => { huy = true; }; }, [api, nhom, truoc, sua, kyMode]);
  const chepTruoc = () => {
    const moi = { ...f };
    if (kyMode) { for (const [k, r] of tongThang) if (!(dong[k]?.tan || "").trim()) moi[k] = { huong: r.huong, loai: r.loai, donVi: r.donVi, hang: r.hang, nv: r.nv, tan: soGon(r.tan), ghi_chu: dong[k]?.ghi_chu || "" }; }
    else for (const m of dsTruoc || []) { const r = tuDb(nhom, m), k = khoaCua(r); if (!(dong[k]?.tan || "").trim()) moi[k] = { huong: r.huong, loai: r.loai, donVi: r.donVi, hang: r.hang, nv: r.nv, tan: soGon(r.tan), ghi_chu: dong[k]?.ghi_chu || r.ghi_chu || "" }; }
    setF(moi); setXoa(new Set());
  };
  // Dán nhanh / Excel mục tiêu: Lưu ở hộp dán là GHI LUÔN (không cần bấm Lưu lần nữa ở bảng); dòng trùng khóa được cộng lại
  const luuDan = async (ds) => {
    const m = new Map();
    for (const x of ds) {
      const donVi = c.coDonVi ? x.donVi || DON_VI[0][0] : "", hang = c.coLoaiHang ? x.hang || "" : "", k = khoaDong(x.huong, x.loai, donVi, hang, x.nv), o = m.get(k);
      if (o) o.tan += +x.tan || 0; else m.set(k, { thang, huong: x.huong, loai: x.loai, donVi, hang, nv: x.nv || "", tan: +x.tan || 0, ghi_chu: (x.ghi_chu || goc[k]?.ghi_chu || "").trim() || null });
    }
    const rows = [...m.values()];
    const ok = await run(() => (kyMode ? api.saveMucTieuKy(nhom, rows) : api.saveMucTieuNhom(nhom, rows)), `Đã lưu ${rows.length} dòng mục tiêu ${tenK} từ bảng dán`);
    if (ok) onLuu();
    return !!ok;
  };
  // (cũ) đưa số vào bảng, chưa ghi
  const apDungDan = (ds) => {
    const moi = { ...f }, bo = new Set(xoa);
    for (const x of ds) {
      const donVi = c.coDonVi ? x.donVi || DON_VI[0][0] : "", hang = c.coLoaiHang ? x.hang || "" : "", k = khoaDong(x.huong, x.loai, donVi, hang);
      moi[k] = { huong: x.huong, loai: x.loai, donVi, hang, tan: soGon(x.tan), ghi_chu: x.ghi_chu || moi[k]?.ghi_chu || "" }; bo.delete(k);
    }
    setF(moi); setXoa(bo);
  };
  const luu = async () => {
    const rows = daXoa.map((k) => ({ thang, huong: goc[k].huong, loai: goc[k].loai, donVi: goc[k].donVi, hang: goc[k].hang, nv: goc[k].nv, tan: null }));
    for (const k of doi.filter((x) => !daXoa.includes(x))) {
      const r = dong[k], txt = r.tan.trim(), tan = txt ? docSo(txt) : null;
      if (txt && !(tan >= 0)) return toast(`${r.loai}: mục tiêu phải là số tấn`, "bad");
      rows.push({ thang, huong: r.huong, loai: r.loai, donVi: r.donVi, hang: r.hang, nv: r.nv, tan, ghi_chu: r.ghi_chu.trim() || null });
    }
    // Kế hoạch đường bộ đã đổi (chữ nhóm hàng lấy theo kế hoạch đã lưu, không có thì theo dòng trong bảng)
    const chuNhom = new Map(Object.values(dong).filter((r) => r.huong === huongHien).map((r) => [khoaNhomDB(r.loai), r.loai]));
    const khRows = [];
    for (const nk of doiBo) {
      const t = fb[nk].trim(), v = t ? docSo(t) : null; if (t && !(v >= 0)) return toast(`${khDB.get(nk)?.nhom || chuNhom.get(nk) || nk}: kế hoạch đường bộ phải là số tấn`, "bad");
      khRows.push({ thang, nhom_hang: khDB.get(nk)?.nhom || chuNhom.get(nk) || nk, huong: huongHien, tan: v });
    }
    const ghi = async () => { if (rows.length) await (kyMode ? api.saveMucTieuKy(nhom, rows) : api.saveMucTieuNhom(nhom, rows)); if (khRows.length) await api.saveDuongBo({ kh: khRows }); };
    if (await run(ghi, `Đã lưu mục tiêu ${tenK} (${soDongDoi} dòng${khRows.length ? `, ${khRows.length} kế hoạch đường bộ` : ""})`)) onLuu();
  };
  // Tổng theo hướng, chỉ tính các dòng đang hiện (theo bộ lọc đội xe)
  const tongMT = (huong) => Object.values(dong).filter((r) => r.huong === huong && loc(r)).reduce((s, r) => s + (docSo(r.tan) || 0), 0);
  const tongTH = (huong) => thRows.filter((r) => r.huong === huong && loc(r)).reduce((s, r) => s + (+r.tan || 0), 0);
  const tongAll = (fn) => dsHuong.reduce((s, [h]) => s + fn(h), 0);
  const soCotPhu = (c.coDonVi ? 1 : 0) + (c.coLoaiHang ? 1 : 0);
  // Xuất Excel bảng mục tiêu / kế hoạch (đúng số đang hiện trên bảng, kể cả số đã gõ chưa lưu)
  const xuatMucTieu = () => {
    const hang = [];
    if (vt) {
      const num = (k) => (k ? docSo(String(dong[k]?.tan ?? "")) || 0 : 0), keys = (o) => [o.hp, o.tn, ...o.khac].filter(Boolean), gk = (o) => `${o.huong}|${plain(o.loai)}|${plain(o.hang)}`;
      const dung = new Map(); for (const o of nhomVT) dung.set(gk(o), (dung.get(gk(o)) || 0) + 1);
      const sigma = (o) => keys(o).reduce((s, k) => s + (tongThang.has(k) ? tongThang.get(k).tan : 0), 0), tbVT = (o) => keys(o).reduce((s, k) => s + (tbCap.get(k)?.tan || 0), 0);
      hang.push(["Loại hàng", "Hướng", "Nghiệp vụ", "Loại xe", "ĐVT", "Hòa Phát (t)", "Thuê ngoài (t)", ...(coTB ? [`Trung bình ${nhanTB} (t)`] : []), ...(kyMode ? ["Σ các tháng (t)"] : []), "Thực hiện (t)", "Đạt (%)", "Ghi chú"]);
      let tHP = 0, tTN = 0, tTT = 0, tSg = 0, tTB = 0; const daTT = new Set();
      for (const o of nhomVT) {
        const hp = num(o.hp), tn = num(o.tn) + o.khac.reduce((s, k) => s + num(k), 0), tong = hp + tn, nhieu = dung.get(gk(o)) > 1;
        const tt = keys(o).reduce((s, k) => s + (th.get(dong[k] ? khoaCot(dong[k]) : null) || 0), 0);
        for (const k of keys(o)) { const ck = dong[k] ? khoaCot(dong[k]) : null; if (ck && !daTT.has(ck)) { daTT.add(ck); tTT += th.get(ck) || 0; } }
        tHP += hp; tTN += tn; tSg += sigma(o); tTB += tbVT(o);
        hang.push([o.hang || "Mọi hàng", HUONG_NGAN[o.huong] || o.huong, o.nv || "", o.loai, "Tấn", hp || "", tn || "", ...(coTB ? [Math.round(tbVT(o) * 100) / 100] : []), ...(kyMode ? [sigma(o) || ""] : []), nhieu ? "" : tt, !nhieu && tong ? Math.round((tt / tong) * 10000) / 100 : "", [o.hp, o.tn].map((k) => (k ? dong[k]?.ghi_chu : "")).find(Boolean) || ""]);
      }
      hang.push(["Tổng", "", "", "", "", tHP, tTN, ...(coTB ? [Math.round(tTB * 100) / 100] : []), ...(kyMode ? [tSg] : []), tTT, tHP + tTN ? Math.round((tTT / (tHP + tTN)) * 10000) / 100 : "", ""]);
    } else {
      hang.push(["Hướng", c.nhanLoai, ...(c.coLoaiHang ? ["Loại hàng"] : []), "Mục tiêu (t)", ...(coTB ? [`Trung bình ${nhanTB} (t)`] : []), ...(kyMode ? ["Σ các tháng (t)"] : []), "Thực hiện (t)", "Đạt (%)", ...(cotBo ? ["Đường bộ (t)", ...(coTBBo ? [`TB đường bộ ${nhanTBBo} (t)`] : []), "TH đường bộ (t)", "Đạt ĐB (%)"] : []), "Ghi chú"]);
      for (const [huong, ten] of dsHuong) {
        const ds = kemBo(huong, Object.entries(dongHT).filter(([, r]) => r.huong === huong && loc(r)).sort((a, b) => (docSo(b[1].tan) || 0) - (docSo(a[1].tan) || 0) || a[1].loai.localeCompare(b[1].loai, "vi")));
        const db = cotBo && huong === huongHien; let bk = 0, bt = 0, tbBoT = 0;
        for (const [k, r] of ds) {
          const mt = docSo(r.tan) || 0, tt = th.get(k) || 0, nk = khoaNhomDB(r.loai), kh = docSo(boHienTai(nk)) || 0, ttb = ttDB.get(nk)?.tan || 0; bk += kh; bt += ttb; tbBoT += tbBo.get(nk)?.tan || 0;
          hang.push([ten, r.loai, ...(c.coLoaiHang ? [r.hang || "Mọi hàng"] : []), mt, ...(coTB ? [Math.round((tbCap.get(k)?.tan || 0) * 100) / 100] : []), ...(kyMode ? [tongThang.has(k) ? tongThang.get(k).tan : ""] : []), tt, mt ? Math.round((tt / mt) * 10000) / 100 : "", ...(cotBo ? (db ? [kh || "", ...(coTBBo ? [Math.round((tbBo.get(nk)?.tan || 0) * 100) / 100] : []), ttb || "", kh ? Math.round((ttb / kh) * 10000) / 100 : ""] : ["", ...(coTBBo ? [""] : []), "", ""]) : []), r.ghi_chu || ""]);
        }
        const mtT = tongMT(huong), thT = tongTH(huong);
        hang.push([`Tổng ${ten}`, "", ...(c.coLoaiHang ? [""] : []), mtT, ...(coTB ? [Math.round(tbT(huong) * 100) / 100] : []), ...(kyMode ? [""] : []), thT, mtT ? Math.round((thT / mtT) * 10000) / 100 : "", ...(cotBo ? (db ? [bk, ...(coTBBo ? [Math.round(tbBoT * 100) / 100] : []), bt, bk ? Math.round((bt / bk) * 10000) / 100 : ""] : ["", ...(coTBBo ? [""] : []), "", ""]) : []), ""]);
      }
    }
    return xuatExcel(`${vt ? "Ke-hoach-van-tai" : "Muc-tieu-cang"}-${thang}`, [{ ten: `${vt ? "Kế hoạch vận tải" : "Mục tiêu"} ${tenK}`, hang }], { toast, fail });
  };
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <TieuDeThu thu={thuMT} dao={daoMT}>Mục tiêu {tenK}</TieuDeThu>
        {sua && kyMode && tongThang.size > 0 && <Button size="sm" variant="outline" onClick={chepTruoc} title="Điền tổng mục tiêu các tháng trong kỳ vào các dòng còn trống"><Copy />Lấy tổng mục tiêu các tháng</Button>}
        {sua && !kyMode && dsTruoc?.length > 0 && <Button size="sm" variant="outline" onClick={chepTruoc} title="Điền mục tiêu tháng trước vào các dòng còn trống"><Copy />Chép mục tiêu {tenThang(truoc).toLowerCase()}</Button>}
        {sua && <Button size="sm" variant="outline" onClick={() => setDan(true)} title="Dán bảng từ Excel hoặc chọn file Excel"><ClipboardPaste />Dán nhanh / Excel</Button>}
        <Button size="sm" variant="outline" onClick={xuatMucTieu} title="Xuất bảng ra file Excel"><Download />Xuất Excel</Button>
        <div className="ml-auto flex flex-wrap gap-x-5 gap-y-1 text-sm">
          {dsHuong.map(([h, ten]) => <span key={h}><span className="text-muted-foreground">{ten}</span> <b className="tabular-nums">{so(tongMT(h))}</b></span>)}
          {dsHuong.length > 1 && <span><span className="text-muted-foreground">cộng</span> <b className="tabular-nums text-primary">{so(tongAll(tongMT))} t</b></span>}
        </div>
      </div>
      {!thuMT && <>{vt ? <BangMucTieuVT ds={nhomVT} dong={dongHT} th={th} dangSua={dangSua} batSua={batSua} kyMode={kyMode} tongThang={tongThang} tbCap={tbCap} coTB={coTB} nhanTB={nhanTB} sua={sua} doi={doi} datO={datO} datGhiChu={datGhiChu} xoaNhom={xoaNhom} them={themV} setThem={setThemV} themNhom={themNhom} goiY={goiY} goiYHang={goiYHang} />
      : <div className={cn("grid items-start gap-3", dsHuong.length > 1 && "lg:grid-cols-2")}>
        {dsHuong.map(([huong, ten]) => {
          const ds = kemBo(huong, Object.entries(dongHT).filter(([, r]) => r.huong === huong && loc(r)).sort((a, b) => (docSo(b[1].tan) || 0) - (docSo(a[1].tan) || 0) || a[1].loai.localeCompare(b[1].loai, "vi") || a[1].hang.localeCompare(b[1].hang, "vi")));
          const mtT = tongMT(huong), thT = tongTH(huong), t = them[huong] || {};
          const dbHuong = cotBo && huong === huongHien; // hướng này có các cột Đường bộ
          const boKH = (r) => { const nk = khoaNhomDB(r.loai); return docSo(boHienTai(nk)) || 0; }, boTT = (r) => ttDB.get(khoaNhomDB(r.loai))?.tan || 0;
          const boKHT = ds.reduce((x, [, r]) => x + boKH(r), 0), boTTT = ds.reduce((x, [, r]) => x + boTT(r), 0);
          return (
            <div key={huong} className="rounded-md border">
              <button type="button" onClick={() => daoH(huong)} aria-expanded={!thuH[huong]} title={thuH[huong] ? `Mở bảng ${ten}` : `Thu gọn bảng ${ten}`}
                className={cn("flex w-full items-center gap-2 bg-muted/30 px-3 py-2 text-left text-sm font-semibold hover:bg-accent", !thuH[huong] && "border-b")}>
                {thuH[huong] ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}{ten}
                <span className="ml-auto text-xs font-normal text-muted-foreground">{ds.length} dòng{thuH[huong] ? ` · mục tiêu ${so(mtT)} t · thực hiện ${so(thT)} t${mtT ? ` (${pct(thT / mtT)})` : ""}` : ""}</span></button>
              {!thuH[huong] && <><div className="scroll-x tfoot-cd cao-bang">
                <table className="tbl text-xs">
                  <thead><tr><th>{c.nhanLoai}</th>{c.coDonVi && <th>Đơn vị</th>}{c.coLoaiHang && <th>Loại hàng</th>}<th className="num">Mục tiêu (t)</th>{coTB && <th className="num font-normal text-muted-foreground" title={`Trung bình chia đều từ kế hoạch cấp cao (${nhanTB}). Chỉ để đối chiếu, không ghi vào mục tiêu của kỳ này.`}>Trung bình<div className="text-[0.6875rem]">{nhanTB}</div></th>}{kyMode && <th className="num">Σ các tháng</th>}<th className="num">Thực hiện</th><th className="num">Đạt</th>{dbHuong && <><th className="num border-l" title="Kế hoạch hàng đường bộ, không qua cảng">Đường bộ (t)</th>{coTBBo && <th className="num font-normal text-muted-foreground" title={`Trung bình chia đều từ kế hoạch đường bộ cấp cao (${nhanTBBo}). Chỉ để đối chiếu.`}>TB đường bộ<div className="text-[0.6875rem]">{nhanTBBo}</div></th>}<th className="num" title="Sản lượng đường bộ đã nhập theo ngày (Sản lượng thực tế › Đường bộ nhập/xuất)">TH đường bộ</th><th className="num">Đạt ĐB</th></>}<th>Ghi chú</th>{sua && <th className="w-16" />}</tr></thead>
                  <tbody>
                    {ds.map(([k, r]) => {
                      const mt = docSo(r.tan) || 0, tt = th.get(k) || 0, tauT = tau?.theoLoai.get(khoaLoai(huong, r.loai))?.tau;
                      return (
                        <tr key={k} className={cn(doi.includes(k) && "bg-warn/5")}>
                          <td className="whitespace-nowrap font-medium">{r.loai}{tauT > 0 && <div className="text-[0.6875rem] font-normal text-muted-foreground">tàu trong tháng {so(tauT)} t</div>}</td>
                          {c.coDonVi && <td className="whitespace-nowrap">{tenDonVi(r.donVi)}</td>}
                          {c.coLoaiHang && <td className="whitespace-nowrap">{r.hang || <span className="text-muted-foreground">Mọi hàng</span>}</td>}
                          <td className="num">{sua && dangSua.has(k)
                            ? <Input className="ml-auto h-8 w-28 text-right tabular-nums" inputMode="decimal" value={r.tan} placeholder={tbCap.has(k) ? soGon(tbCap.get(k).tan) : "0"} onChange={(e) => dat1(k, "tan", e.target.value, r)} autoFocus aria-label={`Mục tiêu ${r.loai} ${r.hang}`} />
                            : sua && nhom === "cang" ? <button type="button" onClick={(e) => setPb({ k, huong, loai: r.loai, neo: e.currentTarget })} title="Bấm để phân bổ vận tải (Băng tải / Chạy xe)" className={cn("ml-auto flex h-8 min-w-[7rem] items-center justify-end rounded-md border border-transparent px-2 tabular-nums transition-colors hover:border-input hover:bg-accent", pb?.k === k && "border-primary bg-primary/10")}>{r.tan || "—"}</button>
                            : (r.tan || "—")}</td>
                          {coTB && <td className="num text-muted-foreground/80" title={tbCap.has(k) ? `${tbCap.get(k).nhan} ÷ ${tbCap.get(k).chia}` : undefined}>{so(tbCap.get(k)?.tan || 0)}</td>}
                          {kyMode && <td className="num text-muted-foreground">{tongThang.has(k) ? so(tongThang.get(k).tan) : "—"}</td>}
                          <td className="num">{so(tt)}</td>
                          <td className={cn("num", mt > 0 && tt >= mt && "font-semibold text-ok")}>{mt ? pct(tt / mt) : ""}</td>
                          {dbHuong && (() => {
                            const nk = khoaNhomDB(r.loai), kh = boKH(r), ttb = boTT(r);
                            return <>
                              <td className="num border-l">{suaBo && dangSua.has(k)
                                ? <Input className="ml-auto h-8 w-28 text-right tabular-nums" inputMode="decimal" value={boHienTai(nk)} placeholder={tbBo.has(nk) ? soGon(tbBo.get(nk).tan) : "0"} onChange={(e) => setFb((o) => ({ ...o, [nk]: e.target.value }))} aria-label={`Kế hoạch đường bộ ${r.loai}`} />
                                : <span className={cn(nk in fb && fb[nk].trim() !== boGoc(nk) && "bg-warn/10", khDB.get(nk)?.tuThang && !(nk in fb) && "text-muted-foreground")} title={khDB.get(nk)?.tuThang && !(nk in fb) ? "Chưa lập riêng cho kỳ này: đang hiện cộng các tháng" : undefined}>{kh ? so(kh) : "—"}</span>}</td>
                              {coTBBo && <td className="num text-muted-foreground/80" title={tbBo.has(nk) ? `${tbBo.get(nk).nhan} ÷ ${tbBo.get(nk).chia}` : undefined}>{so(tbBo.get(nk)?.tan || 0)}</td>}
                              <td className="num">{so(ttb)}</td>
                              <td className={cn("num", kh > 0 && ttb >= kh && "font-semibold text-ok")}>{kh ? pct(ttb / kh) : ""}</td></>;
                          })()}
                          <td className="min-w-[110px]">{sua && dangSua.has(k) ? <Input className="h-8" value={r.ghi_chu} onChange={(e) => dat1(k, "ghi_chu", e.target.value, r)} aria-label={`Ghi chú ${r.loai} ${r.hang}`} /> : r.ghi_chu}</td>
                          {sua && <td className="w-16 whitespace-nowrap"><button type="button" className={cn("rounded p-1 hover:text-primary", dangSua.has(k) ? "text-primary" : "text-muted-foreground")} onClick={() => batSua(k)} title={dangSua.has(k) ? "Xong sửa (khóa dòng)" : "Sửa dòng"} aria-label={`${dangSua.has(k) ? "Xong sửa" : "Sửa"} dòng ${r.loai} ${r.hang}`}>{dangSua.has(k) ? <Check className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}</button>
                            <button type="button" className="rounded p-1 text-muted-foreground hover:text-bad" onClick={() => xoaHang(k, r)} title={`Xóa dòng ${r.loai}`} aria-label={`Xóa dòng ${r.loai} ${r.hang}`}><X className="h-4 w-4" /></button></td>}
                        </tr>);
                    })}
                    {!ds.length && <tr><td colSpan={(sua ? 6 : 5) + soCotPhu + (kyMode ? 1 : 0) + (coTB ? 1 : 0) + (dbHuong ? 3 + (coTBBo ? 1 : 0) : 0)} className="py-4 text-center text-muted-foreground">Chưa có dòng nào. Chọn {c.nhanLoai.toLowerCase()}{c.coLoaiHang ? ", loại hàng" : ""} ở ô bên dưới rồi bấm Thêm, nhập mục tiêu và bấm Lưu.</td></tr>}
                  </tbody>
                  <tfoot><tr className="font-semibold"><td>Tổng</td>{c.coDonVi && <td />}{c.coLoaiHang && <td />}<td className="num">{so(mtT)}</td>{coTB && <td className="num text-muted-foreground/80">{so(tbT(huong))}</td>}{kyMode && <td className="num text-muted-foreground">{so([...tongThang.values()].filter((r) => r.huong === huong && loc(r)).reduce((s, r) => s + r.tan, 0))}</td>}<td className="num">{so(thT)}</td><td className="num">{mtT ? pct(thT / mtT) : ""}</td>{dbHuong && <><td className="num border-l">{so(boKHT)}</td>{coTBBo && <td className="num text-muted-foreground/80">{so(ds.reduce((x, [, r]) => x + (tbBo.get(khoaNhomDB(r.loai))?.tan || 0), 0))}</td>}<td className="num">{so(boTTT)}</td><td className="num">{boKHT ? pct(boTTT / boKHT) : ""}</td></>}<td />{sua && <td />}</tr></tfoot>
                </table>
              </div>
              {sua && (
                <div className="flex flex-wrap items-center gap-2 border-t p-2">
                  <ChonGo className="min-w-[170px] flex-1" value={t.loai || ""} onChange={(x) => setThem({ ...them, [huong]: { ...t, loai: x } })} options={goiY} placeholder={`${c.nhanLoai} (chọn hoặc gõ)`} />
                  {c.coLoaiHang && <ChonGo className="min-w-[170px] flex-1" value={t.hang || ""} onChange={(x) => setThem({ ...them, [huong]: { ...t, hang: x } })} options={goiYHang} placeholder="Loại hàng (để trống = mọi hàng)" />}
                  {c.coDonVi && <NativeSelect className="h-9 w-40" value={t.donVi || DON_VI[0][0]} onChange={(e) => setThem({ ...them, [huong]: { ...t, donVi: e.target.value } })} options={dsDV} aria-label="Đơn vị thực hiện" />}
                  <Input className="w-36 text-right tabular-nums" inputMode="decimal" value={t.tan || ""} placeholder="Khối lượng (t)" aria-label="Khối lượng mục tiêu (tấn)"
                    onChange={(e) => setThem({ ...them, [huong]: { ...t, tan: e.target.value } })} onKeyDown={(e) => e.key === "Enter" && themDong(huong)} />
                  {dbHuong && suaBo && <Input className="w-36 text-right tabular-nums" inputMode="decimal" value={t.bo || ""} placeholder="Đường bộ (t)" aria-label="Kế hoạch đường bộ (tấn)"
                    onChange={(e) => setThem({ ...them, [huong]: { ...t, bo: e.target.value } })} onKeyDown={(e) => e.key === "Enter" && themDong(huong)} />}
                  <Button size="sm" variant="outline" disabled={!(t.loai || "").trim()} onClick={() => themDong(huong)}><Plus />Thêm</Button>
                </div>)}</>}
            </div>);
        })}
      </div>}
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex-1 text-[0.6875rem] text-muted-foreground">{sua ? "Gõ số tấn (vd 400.000). Cột Thực hiện là tổng số đã nhập ở bảng thực tế bên dưới. Xóa số hoặc bấm x là bỏ mục tiêu dòng đó (bấm Lưu mới xóa hẳn). " : "Chỉ Quản lý / Quản trị đặt mục tiêu. Cột Thực hiện là tổng số đã nhập ở bảng thực tế bên dưới. "}{kyMode ? " Mục tiêu quý / năm nhập riêng; dòng nào chưa nhập thì Tổng quan cộng mục tiêu các tháng." : ""}{coTB ? ` Cột Trung bình (màu nhạt) là kế hoạch cấp cao chia đều (${nhanTB}), chỉ để đối chiếu: dòng chưa có kế hoạch cấp cao thì là 0; không tự đổi theo mục tiêu của kỳ này; dòng chỉ có ở kỳ cao tự hiện, bỏ trống thì không ghi.` : ""}</p>
        {coDB && dbq !== undefined && !dbOk && <span className="text-[0.6875rem] text-warn">Cột Đường bộ cần chạy sql/36 và sql/37 trong Supabase.</span>}
        {sua && <Button size="sm" disabled={!coThayDoi} onClick={luu}><Save />Lưu mục tiêu{coThayDoi ? ` (${soDongDoi} dòng)` : ""}</Button>}
      </div></>}
      {pb && dong[pb.k] && <HopPhanBoVT key={pb.k} neo={pb.neo} onDong={() => setPb(null)} tong={docSo(dong[pb.k].tan) || 0} hang={pb.loai} hangVT={pb.loai} nghiepVu={[pb.huong === "nhap" ? "Nhập tàu" : "Xuất tàu"]} huongVT="phuc_vu_cang" kyLoai={kyLoai} ky={thang} sua={sua} onXong={onPhanBo} />}
      {dan && <HopDanSL loai="muc_tieu" nhom={nhom} daCo={[...new Set((mucTieu || []).map((r) => r.loai_hang).filter(Boolean))]} onApDung={luuDan} onClose={() => setDan(false)} />}
    </div>
  );
}

// ---------- Quý / năm: sản lượng thực tế từng tháng trong kỳ (chỉ xem; nhập số ở chế độ Tháng) ----------
function BangTheoThang({ nhom, kyLoai, ky, thangs, mucTieu, thucTe, loc }) {
  const { toast, fail } = useApp();
  const c = NHOM[nhom];
  const [thu, dao] = useThu(`lg-sl-thu-tt-${nhom}`);
  const cot = useMemo(() => {
    const m = new Map(), mt = new Map();
    for (const r of mucTieu) { const x = tuDb(nhom, r); m.set(khoaCot(x), { huong: x.huong, loai: x.loai, donVi: x.donVi, hang: x.hang }); mt.set(khoaCot(x), (mt.get(khoaCot(x)) || 0) + (+x.tan || 0)); }
    for (const r of thucTe) { const x = tuDb(nhom, r), k = khoaCot(x); if (!m.has(k)) m.set(k, { huong: x.huong, loai: x.loai, donVi: x.donVi, hang: x.hang }); }
    const thuTuHuong = c.huong.map(([h]) => h);
    return [...m.entries()].map(([k, x]) => ({ ...x, k, mt: mt.get(k) || 0 })).filter(loc)
      .sort((a, b) => thuTuHuong.indexOf(a.huong) - thuTuHuong.indexOf(b.huong) || b.mt - a.mt || a.loai.localeCompare(b.loai, "vi") || a.donVi.localeCompare(b.donVi) || a.hang.localeCompare(b.hang, "vi"));
  }, [mucTieu, thucTe, nhom, c.huong, loc]);
  const theoThang = useMemo(() => { const m = new Map(); for (const r of thucTe) { const k = String(r.ngay).slice(0, 7) + "|" + khoaCot(tuDb(nhom, r)); m.set(k, (m.get(k) || 0) + (+r.tan || 0)); } return m; }, [thucTe, nhom]);
  const o = (t, k) => theoThang.get(t + "|" + k) || 0;
  const tongCot = (k) => thangs.reduce((s, t) => s + o(t, k), 0);
  const tongMT = cot.reduce((s, x) => s + x.mt, 0), tongTT = cot.reduce((s, x) => s + tongCot(x.k), 0);
  const xuatThang = () => {
    const ten = (x) => (c.coDonVi ? [HUONG_NGAN[x.huong] || x.huong, x.loai, x.hang || "Mọi hàng", tenDonVi(x.donVi)] : [c.huong.find(([h]) => h === x.huong)?.[1] || x.huong, x.loai]).join(" · ");
    const hang = [["Tháng", ...cot.map(ten), "Tổng"], ...thangs.map((t) => [tenThang(t), ...cot.map((x) => o(t, x.k) || ""), cot.reduce((s, x) => s + o(t, x.k), 0)])];
    hang.push([`Cộng ${tenKyThuong(kyLoai, ky)}`, ...cot.map((x) => tongCot(x.k)), tongTT], ["Mục tiêu", ...cot.map((x) => x.mt || ""), tongMT], ["Đạt (%)", ...cot.map((x) => (x.mt ? Math.round((tongCot(x.k) / x.mt) * 10000) / 100 : "")), tongMT ? Math.round((tongTT / tongMT) * 10000) / 100 : ""]);
    return xuatExcel(`San-luong-thuc-te-${c.coDonVi ? "van-tai" : "cang"}-${ky}`, [{ ten: `Thực tế ${tenKyThuong(kyLoai, ky)}`, hang }], { toast, fail });
  };
  const nhomCot = c.huong.map(([h, ten]) => ({ h, ten, n: cot.filter((x) => x.huong === h).length })).filter((x) => x.n);
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <TieuDeThu thu={thu} dao={dao}>Sản lượng thực tế {tenKyThuong(kyLoai, ky)} theo tháng (tấn)</TieuDeThu>
        <span className="text-xs text-muted-foreground">Cộng từ số nhập theo ngày; muốn nhập hoặc sửa số, chọn chế độ Tháng.</span>
        <div className="ml-auto"><Button size="sm" variant="outline" onClick={xuatThang} title="Xuất bảng ra file Excel"><Download />Xuất Excel</Button></div>
      </div>
      {thu ? null : cot.length ? (
        <div className="scroll-x tfoot-cd cao-bang rounded-md border">
          <table className="tbl text-xs">
            <thead>
              <tr><th rowSpan={2}>Tháng</th>{nhomCot.map((g) => <th key={g.h} colSpan={g.n} className="border-l bg-muted/40 text-center">{g.ten}</th>)}<th rowSpan={2} className="num border-l">Tổng</th></tr>
              <tr>{cot.map((x, i) => (
                <th key={x.k} className={cn("num min-w-[96px]", (i === 0 || cot[i - 1].huong !== x.huong) && "border-l")}>
                  {c.coLoaiHang ? (x.hang || "Mọi hàng") : x.loai}
                  {c.coLoaiHang && <div className="text-[0.6875rem] font-normal text-muted-foreground">{x.loai}</div>}
                  {c.coDonVi && <div className="text-[0.6875rem] font-normal text-muted-foreground">{tenDonVi(x.donVi)}</div>}
                </th>))}</tr>
            </thead>
            <tbody>
              {thangs.map((t) => (
                <tr key={t}><td className="whitespace-nowrap font-medium">{tenThang(t)}</td>
                  {cot.map((x, j) => <td key={x.k} className={cn("num tabular-nums", (j === 0 || cot[j - 1].huong !== x.huong) && "border-l")}>{o(t, x.k) ? so(o(t, x.k)) : ""}</td>)}
                  <td className="num border-l tabular-nums">{so(cot.reduce((s, x) => s + o(t, x.k), 0))}</td></tr>))}
            </tbody>
            <tfoot>
              <tr className="font-semibold"><td>Cộng {tenKyThuong(kyLoai, ky)}</td>{cot.map((x) => <td key={x.k} className="num tabular-nums">{so(tongCot(x.k))}</td>)}<td className="num border-l tabular-nums">{so(tongTT)}</td></tr>
              <tr><td>Mục tiêu</td>{cot.map((x) => <td key={x.k} className="num tabular-nums">{x.mt ? so(x.mt) : "—"}</td>)}<td className="num border-l tabular-nums">{so(tongMT)}</td></tr>
              <tr className="font-semibold"><td>Đạt</td>{cot.map((x) => { const t = tongCot(x.k); return <td key={x.k} className={cn("num tabular-nums", x.mt > 0 && t >= x.mt && "text-ok")}>{x.mt ? pct(t / x.mt) : ""}</td>; })}<td className="num border-l tabular-nums">{tongMT ? pct(tongTT / tongMT) : ""}</td></tr>
            </tfoot>
          </table>
        </div>
      ) : <Empty>Chưa có mục tiêu hay số thực tế nào trong {tenKyThuong(kyLoai, ky)}. Đặt mục tiêu ở bảng trên.</Empty>}
    </div>
  );
}

// ---------- Bảng nhập thực tế theo NGÀY: mỗi ngày một dòng (anh Sỹ chốt 11/2026) ----------
// Bảng CSDL vẫn có cột ca: số nhập theo ngày lưu ở dòng ca "CA 1" (không cần SQL mới). Số cũ nhập theo ca (CA 1 / CA 2) vẫn còn: ô của ngày hiện TỔNG các ca;
// sửa ô thì ghi cả ngày vào một dòng "CA 1" và xóa dòng "CA 2" của ô đó.
const CA_NGAY = "CA 1", CA_BO = "CA 2";
function BangThucTe({ nhom, thang, mucTieu, thucTe, coTenHang, loc, onLuu }) {
  const { D, quyen, api, run, toast, fail } = useApp();
  const [thu, dao] = useThu(`lg-sl-thu-tt-${nhom}`);
  const c = NHOM[nhom], nhap = quyen.sl(nhom).nhapThucTe; // nhập thực tế: nhập liệu trở lên, hoặc nhóm nhap_lieu / xuat_nhap (cảng) / van_tai (vận tải)
  const ngays = useMemo(() => ngayCuaThang(thang), [thang]);
  const homNay = useMemo(() => { const d = new Date(D.now); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }, [D.now]);
  const kOu = (ngay, k) => `${ngay}|${k}`; // khóa ô: ngày | khóa cột
  // Số đã lưu theo ô (tổng các dòng của ngày đó)
  const goc = useMemo(() => { const m = {}; for (const r of thucTe) { const x = tuDb(nhom, r), key = kOu(String(r.ngay).slice(0, 10), khoaCot(x)); m[key] = (m[key] || 0) + (+r.tan || 0); } return m; }, [thucTe, nhom]);
  const [sua, setSua] = useState({}); // ô đã gõ: khóa ô -> chữ
  // Chi tiết theo TÊN HÀNG vừa dán (chưa lưu): khóa ô -> Map tên hàng ("" = không rõ) -> tấn. Chỉ ghi khi CSDL đã có cột ten_hang (SQL 32, coTenHang).
  const [chiTiet, setChiTiet] = useState({});
  // Các dòng CSDL của từng ô (để sửa tay / dán lại không làm mất chi tiết theo tên hàng): khóa ô -> [{ ca, ten_hang, tan }]
  const dongO = useMemo(() => { const m = {}; for (const r of thucTe) { const key = kOu(String(r.ngay).slice(0, 10), khoaCot(tuDb(nhom, r))); const x = tuDb(nhom, r); (m[key] = m[key] || []).push({ ca: r.ca, ten_hang: String(r.ten_hang ?? "").trim(), tan: +r.tan || 0, huong: r.huong, loai: x.loai, donVi: x.donVi, hang: x.hang }); } return m; }, [thucTe, nhom]); // huong / loai / donVi / hang: chữ THẬT trong CSDL của dòng (có thể lệch hoa thường / dấu với chữ của cột lấy từ bảng mục tiêu)
  const chiTietO = (key) => { const ds = dongO[key]?.filter((r) => r.ten_hang) || []; return ds.length ? ds.reduce((m, r) => m.set(r.ten_hang, (m.get(r.ten_hang) || 0) + r.tan), new Map()) : null; };
  const [dan, setDan] = useState(false);
  const [soDongDan, setSoDongDan] = useState(0); // số dòng vừa dán (chưa lưu): để thông báo lưu nói rõ 6657 dòng dán gộp thành bao nhiêu ô
  const [moPS, setMoPS] = useState(false); // hộp Phát sinh
  const [extraPS, setExtraPS] = useState([]); // mục phát sinh vừa thêm / vừa dán (chưa có số đã lưu)
  const [themPS, setThemPS] = useState({ huong: NHOM[nhom].huong[0][0], loai: "", hang: "", donVi: DON_VI[0][0] });
  // Cột: CHỈ các dòng có mục tiêu tháng > 0 (anh Sỹ 07/12/2026, cả cảng và vận tải); sắp theo hướng, đội xe rồi mục tiêu giảm dần.
  // Số thực tế ở mục KHÔNG có kế hoạch tháng là PHÁT SINH (anh Sỹ 09/12/2026): nằm ở hộp Phát sinh (cùng form), vẫn cộng vào tổng.
  const { cotTat, lechPS } = useMemo(() => {
    const m = new Map(), mt = new Map();
    for (const r of mucTieu) { const x = tuDb(nhom, r), k = khoaCot(x); m.set(k, { huong: x.huong, loai: x.loai, donVi: x.donVi, hang: x.hang }); mt.set(k, (mt.get(k) || 0) + (+x.tan || 0)); }
    const thuTuHuong = c.huong.map(([h]) => h), lech = new Map();
    for (const r of thucTe) { const x = tuDb(nhom, r), k = khoaCot(x); if ((mt.get(k) || 0) <= 0 && (+r.tan || 0) > 0) lech.set(k, { huong: x.huong, loai: x.loai, donVi: x.donVi, hang: x.hang }); }
    const ds = [...m.entries()].filter(([k]) => (mt.get(k) || 0) > 0).map(([k, x]) => ({ ...x, k, mt: mt.get(k) || 0 }))
      .sort((a, b) => thuTuHuong.indexOf(a.huong) - thuTuHuong.indexOf(b.huong) || (nhom === "van_tai" ? a.loai.localeCompare(b.loai, "vi") : 0) || b.mt - a.mt || a.loai.localeCompare(b.loai, "vi") || a.donVi.localeCompare(b.donVi) || a.hang.localeCompare(b.hang, "vi"));
    return { cotTat: ds, lechPS: [...lech.entries()].map(([k, x]) => ({ ...x, k, mt: 0 })) };
  }, [mucTieu, thucTe, nhom, c.huong]);
  // Cột phát sinh = mục có số thực tế mà không có kế hoạch tháng + mục vừa thêm / dán trong hộp Phát sinh
  const psTat = useMemo(() => {
    const m = new Map(lechPS.map((x) => [x.k, x])), coKH = new Set(cotTat.map((x) => x.k));
    for (const x of extraPS) { const k = khoaCot(x); if (!m.has(k) && !coKH.has(k)) m.set(k, { ...x, k, mt: 0 }); }
    const tt = c.huong.map(([h]) => h);
    return [...m.values()].sort((a, b) => tt.indexOf(a.huong) - tt.indexOf(b.huong) || (nhom === "van_tai" ? a.loai.localeCompare(b.loai, "vi") : 0) || a.loai.localeCompare(b.loai, "vi") || a.donVi.localeCompare(b.donVi) || a.hang.localeCompare(b.hang, "vi"));
  }, [lechPS, extraPS, cotTat, c.huong, nhom]);
  const cot = useMemo(() => cotTat.filter(loc), [cotTat, loc]); // các cột đang hiện (theo bộ lọc đội xe)
  const psLoc = useMemo(() => psTat.filter(loc), [psTat, loc]);
  const goiYPS = useLoaiGoiY(nhom, useMemo(() => [...cotTat, ...psTat].map((x) => x.loai), [cotTat, psTat]));
  const goiYHangPS = useLoaiGoiY("cang", useMemo(() => [...cotTat, ...psTat].map((x) => x.hang).filter(Boolean), [cotTat, psTat]));
  // Chi tiết theo TÊN HÀNG của cả tháng (từ các dòng đã lưu có tên hàng): hướng · (xe, đơn vị) · nhóm · loại · tên hàng -> tổng tháng
  const hanghoa = useThietBi()?.D?.hanghoa;
  const chiTietThang = useMemo(() => {
    if (!coTenHang) return [];
    const loaiCua = new Map((hanghoa || []).map((h) => [plain(h.loai_hang), String(h.loai ?? "").trim()])), m = new Map();
    for (const r of thucTe) {
      const t = String(r.ten_hang ?? "").trim(); if (!t) continue;
      const x = tuDb(nhom, r), nhomHang = c.coLoaiHang ? x.hang : x.loai, k = [x.huong, c.coDonVi ? x.loai : "", c.coDonVi ? x.donVi : "", nhomHang, t].join("|");
      const o = m.get(k) || { huong: x.huong, xe: c.coDonVi ? x.loai : "", donVi: c.coDonVi ? x.donVi : "", nhom: nhomHang, ten: t, loai: loaiCua.get(plain(t)) || "", tan: 0 };
      o.tan += +r.tan || 0; m.set(k, o);
    }
    const tt = c.huong.map(([h]) => h);
    return [...m.values()].sort((a, b) => tt.indexOf(a.huong) - tt.indexOf(b.huong) || a.nhom.localeCompare(b.nhom, "vi") || a.loai.localeCompare(b.loai, "vi") || a.ten.localeCompare(b.ten, "vi"));
  }, [thucTe, hanghoa, coTenHang, nhom, c]);
  // Chú thích ô: số gồm những tên hàng nào (đã lưu, hoặc vừa dán chưa lưu)
  const tooltipO = (key) => { const m = chiTiet[key] || chiTietO(key); return m && [...m.keys()].some(Boolean) ? "Gồm: " + [...m].map(([t, v]) => `${t || "(chưa rõ tên hàng)"} ${so(v)} t`).join(" · ") : undefined; };
  const giaTri = (key) => (key in sua ? docSo(sua[key]) || 0 : goc[key] || 0);
  const hienThi = (key) => (key in sua ? sua[key] : key in goc ? fmt(goc[key]) : "");
  const kDirty = [...new Set([...Object.keys(sua).filter((key) => (sua[key] || "").trim() !== (key in goc ? fmt(goc[key]) : "")), ...Object.keys(chiTiet)])].filter((key) => key in sua);
  const cotCua = useMemo(() => new Map([...cotTat, ...psTat].map((x) => [x.k, x])), [cotTat, psTat]);
  const tongCot = (k) => ngays.reduce((s, n) => s + giaTri(kOu(n, k)), 0);
  const tongDong = (n) => cot.reduce((s, x) => s + giaTri(kOu(n, x.k)), 0);
  const tongPS = (n) => psLoc.reduce((s, x) => s + giaTri(kOu(n, x.k)), 0); // phát sinh của ngày n
  const tongCotPS = () => psLoc.reduce((s, x) => s + tongCot(x.k), 0);
  const tongNgay = (n) => tongDong(n) + tongPS(n); // tổng ngày = có kế hoạch + phát sinh
  const nhomCot = c.huong.map(([h, ten]) => ({ h, ten, n: cot.filter((x) => x.huong === h).length })).filter((x) => x.n);
  const luu = async () => {
    const rows = [];
    for (const key of kDirty) {
      const ngay = key.slice(0, 10), col = cotCua.get(key.slice(11)), txt = (sua[key] || "").trim(), tan = txt ? docSo(txt) : null;
      if (txt && !(tan >= 0)) return toast(`Ngày ${ngay.slice(8)}/${ngay.slice(5, 7)} ${col.loai}: không phải số tấn`, "bad");
      const r = { ngay, huong: col.huong, loai: col.loai, donVi: col.donVi, hang: col.hang };
      if (coTenHang) {
        // CSDL đã có cột ten_hang: ô dán theo tên hàng thì thay cả ô bằng các dòng theo tên hàng; ô gõ tay giữ chi tiết cũ (phần dư vào dòng chung)
        const ex = dongO[key] || [];
        if (tan == null && !ex.length) continue;
        const o = chiTiet[key] ? thayO(ex, chiTiet[key], CA_NGAY) : suaTayO(ex, tan, CA_NGAY);
        // Xóa / ghi đè dòng đã có thì dùng ĐÚNG chữ đang lưu trong CSDL của dòng đó (xóa theo chữ của cột có thể không khớp dòng nào nên xóa xong lưu vẫn còn số)
        const raw = (d) => { const e = ex.find((y) => y.ca === d.ca && y.ten_hang === d.tenHang); return e ? { huong: e.huong, loai: e.loai, donVi: e.donVi, hang: e.hang } : {}; };
        for (const d of o.xoa) rows.push({ ...r, ...raw(d), ca: d.ca, tenHang: d.tenHang, tan: null });
        for (const d of o.ghi) rows.push({ ...r, ...raw(d), ca: d.ca, tenHang: d.tenHang, tan: d.tan });
        continue;
      }
      if (tan == null && !(key in goc)) continue;
      const ex = dongO[key] || [], raw = (ca) => { const e = ex.find((y) => y.ca === ca) || ex[0]; return e ? { huong: e.huong, loai: e.loai, donVi: e.donVi, hang: e.hang } : {}; };
      rows.push({ ...r, ...raw(CA_NGAY), ca: CA_NGAY, tan }, { ...r, ...raw(CA_BO), ca: CA_BO, tan: null }); // cả ngày vào một dòng; dòng ca cũ còn lại bị xóa
    }
    if (!rows.length) { setSua({}); setChiTiet({}); setSoDongDan(0); return; }
    const dongGhi = rows.filter((r) => r.tan != null).length; // số dòng thật ghi vào CSDL (mỗi ô có thể gồm nhiều dòng theo tên hàng)
    const chiTietTin = soDongDan > 0 ? ` — gộp từ ${so(soDongDan, 0)} dòng đã dán, ghi ${so(dongGhi, 0)} dòng vào CSDL` : "";
    if (await run(() => api.saveThucTe(nhom, rows), `Đã lưu sản lượng thực tế (${kDirty.length} ô${chiTietTin})`)) { setChiTiet({}); setSoDongDan(0); onLuu(); }
  };
  // Xóa nhanh (anh Sỹ 10/12/2026): đánh dấu xóa NHIỀU ô một lần (cả cột, cả ngày, hoặc mọi ô đang hiện); chưa ghi gì, bấm Lưu số liệu mới xóa, Bỏ thay đổi để hoàn tác
  const xoaNhieu = (keys) => {
    const ds = keys.filter((k) => (k in goc) || ((sua[k] || "").trim() !== "")); // chỉ ô đang có số
    if (!ds.length) return toast("Không có ô nào có số để xóa", "bad");
    setSua((o) => ({ ...o, ...Object.fromEntries(ds.map((k) => [k, ""])) }));
    setChiTiet((o) => { const m = { ...o }; for (const k of ds) delete m[k]; return m; });
  };
  const xoaCot = (k) => xoaNhieu(ngays.map((n) => kOu(n, k))), xoaNgayCua = (n, cols) => xoaNhieu(cols.map((x) => kOu(n, x.k))), xoaHet = () => xoaNhieu(ngays.flatMap((n) => [...cot, ...psLoc].map((x) => kOu(n, x.k))));
  // Dán nhanh / Excel: đưa số vào các ô theo ngày + hướng + nhóm hàng; mục chưa có kế hoạch tháng thành cột PHÁT SINH (vẫn tính vào tổng)
  const apDungDan = (ds) => {
    const moi = {}, ct = {}, co = new Set([...cotTat, ...psTat].map((x) => x.k)), psMoi = [];
    for (const x of ds) {
      // Cảng: cột = hướng + nhóm hàng; vận tải: cột = hướng + loại xe + đơn vị + nhóm hàng. Các dòng cùng ô (ngày + cột) được CỘNG lại, nhớ tên hàng gốc của từng dòng.
      const cotX = c.coDonVi ? { huong: x.huong, loai: x.loai, donVi: x.donVi || DON_VI[0][0], hang: x.hang || "" } : { huong: x.huong, loai: x.loai, donVi: "", hang: "" }, k = khoaCot(cotX);
      if (!co.has(k)) { co.add(k); psMoi.push(cotX); }
      x.khoaO = kOu(x.ngay, k);
    }
    for (const [key, theoTen] of gomTheoO(ds, (x) => x.khoaO)) {
      moi[key] = fmt([...theoTen.values()].reduce((a, b) => a + b, 0)) || "0";
      ct[key] = theoTen;
    }
    if (psMoi.length) setExtraPS((o) => [...o, ...psMoi]);
    setSoDongDan((n) => n + ds.length);
    setSua((o) => ({ ...o, ...moi }));
    setChiTiet((o) => ({ ...o, ...ct }));
  };
  const themMucPS = () => {
    const loai = themPS.loai.trim(); if (!loai) return;
    const x = { huong: themPS.huong, loai, donVi: c.coDonVi ? themPS.donVi : "", hang: c.coLoaiHang ? themPS.hang.trim() : "" }, k = khoaCot(x);
    if (cotTat.some((y) => y.k === k)) return toast("Mục này đã có kế hoạch tháng, nhập ở bảng chính", "warn");
    setExtraPS((o) => (o.some((y) => khoaCot(y) === k) ? o : [...o, x]));
    setThemPS({ ...themPS, loai: "", hang: "" });
  };
  const stk = (left) => ({ position: "sticky", left, zIndex: 2 });
  // Xuất Excel bảng thực tế theo ngày (đúng số đang hiện, kể cả số đã gõ chưa lưu): mỗi ngày một dòng + Cộng tháng, Mục tiêu tháng, Đạt
  const tenCot = (x) => (c.coDonVi ? [HUONG_NGAN[x.huong] || x.huong, x.loai, x.hang || "Mọi hàng", tenDonVi(x.donVi)] : [c.huong.find(([h]) => h === x.huong)?.[1] || x.huong, x.loai]).join(" · ");
  const xuatThucTe = () => {
    const cx = [...cot, ...psLoc], tongAll = cx.reduce((s, x) => s + tongCot(x.k), 0), mtAll = cot.reduce((s, x) => s + x.mt, 0);
    const hang = [["Ngày", ...cx.map((x) => (cot.includes(x) ? tenCot(x) : `${tenCot(x)} (phát sinh)`)), "Tổng ngày"]];
    for (const n of ngays) hang.push([ngayVN(n), ...cx.map((x) => giaTri(kOu(n, x.k)) || ""), tongNgay(n) || ""]);
    hang.push(["Cộng tháng", ...cx.map((x) => tongCot(x.k)), tongAll], ["Mục tiêu tháng", ...cx.map((x) => x.mt || ""), mtAll || ""], ["Đạt (%)", ...cx.map((x) => (x.mt ? Math.round((tongCot(x.k) / x.mt) * 10000) / 100 : "")), mtAll ? Math.round((tongAll / mtAll) * 10000) / 100 : ""]);
    return xuatExcel(`San-luong-thuc-te-${c.coDonVi ? "van-tai" : "cang"}-${thang}`, [{ ten: `Thực tế ${tenKyThuong("thang", thang)}`, hang }], { toast, fail });
  };
  // Lưới ngày × cột dùng chung cho bảng chính (kieu "chinh": có cột Phát sinh cộng dồn + dòng Mục tiêu / Đạt) và hộp Phát sinh (kieu "ps": chỉ các mục phát sinh)
  const veLuoi = (cols, kieu) => {
    const ps = kieu === "ps", coCotPS = !ps && psLoc.length > 0;
    const nC = c.huong.map(([h, ten]) => ({ h, ten, n: cols.filter((x) => x.huong === h).length })).filter((x) => x.n);
    const tongD = (n) => (ps ? cols.reduce((s, x) => s + giaTri(kOu(n, x.k)), 0) : tongNgay(n));
    const tongC = cols.reduce((s, x) => s + tongCot(x.k), 0) + (coCotPS ? tongCotPS() : 0), mtAll = cols.reduce((s, x) => s + x.mt, 0);
    return (
      <div className="scroll-x tfoot-cd cao-bang rounded-md border">
        <table className="tbl text-xs" style={{ borderCollapse: "separate", borderSpacing: 0 }}>
          <thead>
            <tr style={{ position: "sticky", top: 0, zIndex: 4 }} className="bg-card">
              <th rowSpan={2} style={{ ...stk(0), minWidth: 84, zIndex: 5 }} className="bg-card">Ngày</th>
              {nC.map((g) => <th key={g.h} colSpan={g.n} className="border-l bg-muted/40 text-center">{g.ten}</th>)}
              {coCotPS && <th rowSpan={2} className="num min-w-[88px] border-l bg-card"><button type="button" onClick={() => setMoPS(true)} className="font-semibold text-warn underline-offset-2 hover:underline" title={`Mở hộp phát sinh: ${psLoc.length} mục chưa có kế hoạch tháng`}>Phát sinh<div className="text-[0.6875rem] font-normal">{psLoc.length} mục</div></button></th>}
              <th rowSpan={2} className="num border-l bg-card">Tổng ngày</th>
            </tr>
            <tr style={{ position: "sticky", top: 28, zIndex: 4 }} className="bg-card">
              {cols.map((x, i) => (
                <th key={x.k} className={cn("num group min-w-[96px] bg-card", (i === 0 || cols[i - 1].huong !== x.huong) && "border-l")}>
                  {nhap && <button type="button" className="float-left -ml-0.5 rounded p-0.5 text-muted-foreground opacity-40 hover:bg-bad/10 hover:text-bad hover:opacity-100 group-hover:opacity-100" title="Xóa cả cột (chưa xóa thật cho tới khi bấm Lưu số liệu)" aria-label="Xóa cả cột" onClick={() => xoaCot(x.k)}><X className="h-3 w-3" /></button>}
                  {c.coLoaiHang ? (x.hang || "Mọi hàng") : x.loai}
                  {c.coLoaiHang && <div className="text-[0.6875rem] font-normal text-muted-foreground">{x.loai}</div>}
                  {c.coDonVi && <div className="text-[0.6875rem] font-normal text-muted-foreground">{tenDonVi(x.donVi)}</div>}
                  {x.mt > 0 && <div className="text-[0.6875rem] font-normal text-muted-foreground">MT {so(x.mt)}</div>}
                </th>))}
            </tr>
          </thead>
          <tbody>
            {ngays.map((n) => {
              const d = new Date(n + "T00:00:00"), cn0 = d.getDay() === 0, hn = n === homNay;
              const nen = hn ? "bg-primary/10" : cn0 ? "bg-muted/60" : "bg-card";
              return (
                <tr key={n}>
                  <td style={stk(0)} className={cn("group whitespace-nowrap border-t font-semibold tabular-nums", nen)}>{nhap && <button type="button" className="mr-1 inline-flex rounded p-0.5 align-middle text-muted-foreground opacity-40 hover:bg-bad/10 hover:text-bad hover:opacity-100 group-hover:opacity-100" title="Xóa cả dòng ngày này (chưa xóa thật cho tới khi bấm Lưu số liệu)" aria-label="Xóa cả dòng" onClick={() => xoaNgayCua(n, cols)}><X className="h-3 w-3" /></button>}{n.slice(8)}/{n.slice(5, 7)}<span className={cn("ml-1.5 text-[0.6875rem] font-normal", cn0 ? "text-bad" : "text-muted-foreground")}>{THU[d.getDay()]}{hn ? " · nay" : ""}</span></td>
                  {cols.map((x, j) => {
                    const key = kOu(n, x.k), co = key in sua && sua[key].trim() !== (key in goc ? fmt(goc[key]) : "");
                    return (
                      <td key={x.k} className={cn("num border-t p-0.5", (j === 0 || cols[j - 1].huong !== x.huong) && "border-l", co && "bg-warn/10", hn && !co && "bg-primary/5")}>
                        {nhap
                          ? <input className="h-7 w-24 rounded border border-transparent bg-transparent px-1.5 text-right tabular-nums hover:border-input focus:border-ring focus:bg-background focus:outline-none" inputMode="decimal" value={hienThi(key)} onChange={(e) => { setSua((o) => ({ ...o, [key]: e.target.value })); if (key in chiTiet) setChiTiet((o) => { const { [key]: _b, ...r } = o; return r; }); }} title={tooltipO(key)} aria-label={`Ngày ${n.slice(8)} ${x.loai} ${x.hang}`} />
                          : <span className="px-1.5">{hienThi(key)}</span>}
                      </td>);
                  })}
                  {coCotPS && <td className="num border-l border-t tabular-nums text-warn">{tongPS(n) ? so(tongPS(n)) : ""}</td>}
                  <td className="num border-l border-t font-semibold tabular-nums">{tongD(n) ? so(tongD(n)) : ""}</td>
                </tr>);
            })}
          </tbody>
          <tfoot style={{ position: "sticky", bottom: 0, zIndex: 4 }}>
            <tr className="bg-card font-semibold"><td style={{ ...stk(0), zIndex: 5 }} className="border-t bg-card">Cộng tháng</td>{cols.map((x) => <td key={x.k} className="num border-t bg-card tabular-nums">{so(tongCot(x.k))}</td>)}{coCotPS && <td className="num border-l border-t bg-card tabular-nums text-warn">{so(tongCotPS())}</td>}<td className="num border-l border-t bg-card tabular-nums">{so(tongC)}</td></tr>
            {!ps && <>
              <tr className="bg-card"><td style={{ ...stk(0), zIndex: 5 }} className="bg-card">Mục tiêu tháng</td>{cols.map((x) => <td key={x.k} className="num bg-card tabular-nums">{x.mt ? so(x.mt) : "—"}</td>)}{coCotPS && <td className="num border-l bg-card tabular-nums text-muted-foreground">—</td>}<td className="num border-l bg-card tabular-nums">{so(mtAll)}</td></tr>
              <tr className="bg-card font-semibold"><td style={{ ...stk(0), zIndex: 5 }} className="bg-card">Đạt</td>{cols.map((x) => { const t = tongCot(x.k); return <td key={x.k} className={cn("num bg-card tabular-nums", x.mt > 0 && t >= x.mt && "text-ok")}>{x.mt ? pct(t / x.mt) : ""}</td>; })}{coCotPS && <td className="border-l bg-card" />}<td className="num border-l bg-card tabular-nums">{mtAll ? pct(tongC / mtAll) : ""}</td></tr>
            </>}
          </tfoot>
        </table>
      </div>);
  };
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <TieuDeThu thu={thu} dao={dao}>Sản lượng thực tế {tenKyThuong("thang", thang)} theo ngày (tấn)</TieuDeThu>
        <span className="text-xs text-muted-foreground">Mỗi ngày một dòng</span>
        <div className="ml-auto flex items-center gap-2">
          {kDirty.length > 0 && <Button size="sm" variant="outline" onClick={() => { setSua({}); setChiTiet({}); setSoDongDan(0); }}>Bỏ thay đổi</Button>}
          {nhap && (cot.length > 0 || psLoc.length > 0) && <Button size="sm" variant="outline" className="px-2 text-bad" onClick={() => { if (window.confirm("Đánh dấu xóa TẤT CẢ số đang hiện trong bảng (kể cả mục phát sinh)? Chưa xóa thật, bấm Lưu số liệu mới xóa; Bỏ thay đổi để hoàn tác.")) xoaHet(); }} title="Xóa hết số đang hiện (chưa xóa thật cho tới khi bấm Lưu số liệu)"><Trash2 />Xóa hết</Button>}
          {(psTat.length > 0 || nhap) && (
            <Button size="sm" variant="outline" className={cn(psTat.length > 0 && "text-warn")} onClick={() => setMoPS(true)} title="Số thực tế của các mục chưa có kế hoạch tháng: nhập ở đây, vẫn tính vào tổng sản lượng"><Layers />Hộp phát sinh{psTat.length > 0 && <span className="text-xs tabular-nums">({psTat.length})</span>}</Button>)}
          <Button size="sm" variant="outline" onClick={xuatThucTe} title="Xuất bảng ra file Excel"><Download />Xuất Excel</Button>
          {nhap && <Button size="sm" variant="outline" onClick={() => setDan(true)} title="Dán bảng từ Excel hoặc chọn file Excel"><ClipboardPaste />Dán nhanh / Excel</Button>}
          {nhap && <Button size="sm" disabled={!kDirty.length} onClick={luu}><Save />Lưu số liệu{kDirty.length ? ` (${kDirty.length} ô)` : ""}</Button>}
        </div>
      </div>
      {!thu && <>{cot.length || psLoc.length ? veLuoi(cot, "chinh") : <Empty>Chưa có {c.nhanLoai.toLowerCase()} nào{cotTat.length ? " ứng với bộ lọc đội xe" : ""}. Bảng chính chỉ hiện mục có mục tiêu tháng lớn hơn 0: đặt mục tiêu tháng ở Kế hoạch dài hạn, hoặc nhập số phát sinh ở Hộp phát sinh.</Empty>}
      {coTenHang && chiTietThang.length > 0 && (
        <details className="rounded-md border p-2 text-xs">
          <summary className="cursor-pointer select-none font-medium">Chi tiết theo tên hàng trong tháng ({chiTietThang.length} dòng) — các ô trên là tổng của nhóm hàng, chi tiết này lấy từ các lần dán nhanh</summary>
          <div className="scroll-x mt-2 max-h-72 rounded-md border">
            <table className="tbl">
              <thead><tr><th>Hướng</th>{c.coDonVi && <th>Loại xe</th>}{c.coDonVi && <th>Đơn vị</th>}<th>{c.coLoaiHang ? "Loại hàng" : "Nhóm hàng"}</th>{!c.coLoaiHang && <th>Loại hàng</th>}<th>Tên hàng</th><th className="num">Tổng tháng (t)</th></tr></thead>
              <tbody>{chiTietThang.map((o, i) => <tr key={i}><td>{c.huong.find(([h]) => h === o.huong)?.[1] || o.huong}</td>{c.coDonVi && <td>{o.xe}</td>}{c.coDonVi && <td>{tenDonVi(o.donVi)}</td>}<td>{o.nhom || "Mọi hàng"}</td>{!c.coLoaiHang && <td>{o.loai}</td>}<td>{o.ten}</td><td className="num tabular-nums">{so(o.tan)}</td></tr>)}</tbody>
            </table>
          </div>
        </details>)}
      <p className="text-[0.6875rem] text-muted-foreground">{nhap ? "Gõ số tấn của cả ngày vào ô (vd 12.500), bấm Lưu số liệu. Xóa số trong ô là xóa số của ngày đó; bấm dấu × ở đầu cột hoặc đầu dòng để xóa cả cột / cả ngày, nút Xóa hết để xóa mọi số đang hiện (vẫn phải bấm Lưu số liệu). Bảng chính hiện mục có mục tiêu tháng lớn hơn 0; mục chưa có kế hoạch tháng là PHÁT SINH: nhập ở Hộp phát sinh (hoặc Dán nhanh, web tự đưa vào đó) và vẫn cộng vào Tổng ngày, Cộng tháng. Dán nhanh nhận cả tên hàng, loại hàng, nhóm hàng: web đổi về nhóm và cộng lại." : "Vai trò Xem chỉ xem số liệu."}</p></>}
      {dan && <HopDanSL loai="thuc_te" nhom={nhom} thang={thang} cotKH={new Set(cotTat.map((x) => x.k))} daCo={[...new Set([...cotTat, ...psTat].map((x) => (c.coLoaiHang ? x.hang : x.loai)).filter(Boolean))]} onApDung={apDungDan} onClose={() => setDan(false)} />}
      {moPS && (
        <Dialog onOpenChange={(o) => !o && setMoPS(false)} className="max-w-[min(1200px,calc(100vw-24px))]" title={`Phát sinh · ${tenKyThuong("thang", thang)}`}
          description="Số thực tế của các mục chưa có kế hoạch tháng. Cùng form với bảng thực tế, vẫn tính vào tổng sản lượng."
          footer={<>
            <span className="mr-auto text-sm text-muted-foreground">{psLoc.length} mục · cộng tháng <b className="tabular-nums text-foreground">{so(tongCotPS())} t</b></span>
            {kDirty.length > 0 && <Button variant="outline" onClick={() => { setSua({}); setChiTiet({}); setSoDongDan(0); }}>Bỏ thay đổi</Button>}
            {nhap && <Button disabled={!kDirty.length} onClick={luu}><Save />Lưu số liệu{kDirty.length ? ` (${kDirty.length} ô)` : ""}</Button>}</>}>
          <div className="grid gap-3">
            {psLoc.length ? veLuoi(psLoc, "ps") : <Empty>Chưa có mục phát sinh nào{psTat.length ? " ứng với bộ lọc đội xe" : ""}. {nhap ? "Thêm mục ở ô bên dưới hoặc dùng Dán nhanh / Excel: mục chưa có kế hoạch tháng sẽ vào đây." : ""}</Empty>}
            {nhap && (
              <div className="flex flex-wrap items-center gap-2 rounded-md border p-2">
                <span className="text-xs text-muted-foreground">Thêm mục phát sinh</span>
                <NativeSelect className="h-9 w-56" value={themPS.huong} onChange={(e) => setThemPS({ ...themPS, huong: e.target.value })} options={c.huong} aria-label="Hướng" />
                <ChonGo className="min-w-[170px] flex-1" value={themPS.loai} onChange={(x) => setThemPS({ ...themPS, loai: x })} options={goiYPS} placeholder={`${c.nhanLoai} (chọn hoặc gõ)`} />
                {c.coLoaiHang && <ChonGo className="min-w-[170px] flex-1" value={themPS.hang} onChange={(x) => setThemPS({ ...themPS, hang: x })} options={goiYHangPS} placeholder="Loại hàng (trống = mọi hàng)" />}
                {c.coDonVi && <NativeSelect className="h-9 w-40" value={themPS.donVi} onChange={(e) => setThemPS({ ...themPS, donVi: e.target.value })} options={dsDonVi()} aria-label="Đơn vị thực hiện" />}
                <Button size="sm" variant="outline" disabled={!themPS.loai.trim()} onClick={themMucPS}><Plus />Thêm</Button>
              </div>)}
            <p className="text-[0.6875rem] text-muted-foreground">Gõ số tấn của cả ngày vào ô, bấm Lưu số liệu. Khi mục có kế hoạch tháng (mục tiêu lớn hơn 0) thì số tự chuyển sang bảng chính.</p>
          </div>
        </Dialog>)}
    </div>
  );
}
