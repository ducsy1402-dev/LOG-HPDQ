import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, ClipboardPaste, Copy, Plus, Save, X } from "lucide-react";
import { useApp } from "@/store";
import { Input, NativeSelect } from "@/components/ui/input";
import { ChonGo } from "@/components/ui/combobox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { so, plain } from "@/lib/format";
import { docSo } from "@/lib/paste";
import { khuCuaKeHoach, nhomCua, ngayStr } from "@/lib/kho";
import { LOAI_KY, kyCuaNgay, kyHienTai, dichKy, nhanKy, thangCuaKy, ngayCuaKy, ngayDauKy, cungKy, trungBinhCapTren, khoaNhomKH } from "@/lib/keHoachKy";
import { cn } from "@/lib/utils";
import DanKeHoach from "./DanKeHoach";

// Kế hoạch xuất / nhập kho (nút Kế hoạch của trang Khai thác kho bãi): chọn kỳ NGÀY / TUẦN / THÁNG / QUÝ / NĂM, mỗi bãi nhỏ một dòng với hai ô: khối lượng nhập, khối lượng xuất (tấn).
// Mỗi ô có số là một dòng kế hoạch trong bảng kho_ke_hoach (hướng nhập / xuất); khối lượng chia đều theo ngày của kỳ khi vẽ biểu đồ và so với thực tế.
// Hàng hóa để trống thì tự điền theo hàng chứa trong bãi nhỏ; nhóm hàng theo Danh mục › Hàng hóa.
// Kỳ ngày / tuần / năm cần SQL 12 (cột loai_ky, ky), kỳ quý cần thêm SQL 39; chưa chạy SQL 12 thì chỉ lập được kế hoạch tháng.
// Các kỳ CHỒNG NHAU của cùng bãi nhỏ + hàng + hướng lập được (năm ⊃ quý ⊃ tháng ⊃ tuần ⊃ ngày; anh Sỹ 17/12/2026): mỗi ngày chỉ tính kế hoạch của kỳ ngắn nhất (rutGonKeHoach ở lib/keHoachKy.js).
// Mỗi kỳ có hai cột nhạt TB nhập / TB xuất = kế hoạch các kỳ cao hơn chia đều (0 nếu chưa có); bãi nhỏ chỉ có ở kỳ cao tự hiện thành dòng (ô Nhập / Xuất của kỳ này để trống).
const tenKhu = (d) => `${d.ten_bai} › ${d.ten}`;
const hangCua = (d) => [...new Set([d?.hang, ...(d?.chua || []).map((c) => c.hang)].map((x) => String(x || "").trim()).filter(Boolean))];
const ss = (a, b) => String(a).localeCompare(String(b), "vi", { numeric: true, sensitivity: "base" });
const fmt = (v) => (v == null ? "" : so(v));

// Chọn kỳ: loại kỳ, nút kỳ trước / sau, ô chọn ngày / tháng / năm
export function ChonKy({ loai, ky, coKy, homNay, onDoi }) {
  const dsLoai = coKy ? LOAI_KY : LOAI_KY.filter(([k]) => k === "thang");
  // Đổi loại kỳ: lấy kỳ mới chứa hôm nay nếu kỳ đang xem chứa hôm nay, không thì chứa ngày đầu kỳ đang xem
  const doiLoai = (l) => onDoi(l, kyCuaNgay(l, ngayCuaKy(loai, ky).includes(homNay) ? homNay : ngayDauKy(loai, ky)));
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <NativeSelect className="h-7 w-24 text-xs" value={loai} onChange={(e) => doiLoai(e.target.value)} options={dsLoai} aria-label="Loại kỳ" />
      <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => onDoi(loai, dichKy(loai, ky, -1))} aria-label="Kỳ trước" title="Kỳ trước"><ChevronLeft /></Button>
      {loai === "ngay" || loai === "tuan" ? <Input type="date" className="h-7 w-36 text-xs" value={ngayDauKy(loai, ky)} onChange={(e) => e.target.value && onDoi(loai, kyCuaNgay(loai, e.target.value))} aria-label="Ngày" />
        : loai === "thang" ? <Input type="month" className="h-7 w-36 text-xs" value={ky} onChange={(e) => e.target.value && onDoi(loai, e.target.value)} aria-label="Tháng" />
        : loai === "quy" ? <>
          <NativeSelect className="h-7 w-20 text-xs" value={ky.slice(6, 7)} onChange={(e) => onDoi(loai, `${ky.slice(0, 4)}-Q${e.target.value}`)} options={[["1", "Quý 1"], ["2", "Quý 2"], ["3", "Quý 3"], ["4", "Quý 4"]]} aria-label="Quý" />
          <Input type="number" className="h-7 w-20 text-xs" value={ky.slice(0, 4)} min={2000} max={2100} onChange={(e) => /^\d{4}$/.test(e.target.value) && onDoi(loai, `${e.target.value}-Q${ky.slice(6, 7)}`)} aria-label="Năm của quý" /></>
        : <Input type="number" className="h-7 w-24 text-xs" value={ky} min={2000} max={2100} onChange={(e) => /^\d{4}$/.test(e.target.value) && onDoi(loai, e.target.value)} aria-label="Năm" />}
      <Button size="icon" variant="outline" className="h-7 w-7" onClick={() => onDoi(loai, dichKy(loai, ky, 1))} aria-label="Kỳ sau" title="Kỳ sau"><ChevronRight /></Button>
      <Button size="xs" variant="ghost" onClick={() => onDoi(loai, kyHienTai(loai, homNay))}>Hôm nay</Button>
      <span className="text-xs font-medium text-muted-foreground">{nhanKy(loai, ky)}</span>
    </div>
  );
}

export default function KeHoachKho({ loai, kho, nhan = "" }) {
  const { D, quyen, api, run, toast } = useApp();
  const sua = quyen.kho.theoLoai(loai), coKy = !!D.coSql12, homNay = ngayStr(D.now);
  const [loaiKy, setLoaiKy] = useState("thang"), [ky, setKy] = useState(() => kyHienTai("thang", ngayStr(D.now)));
  const [dan, setDan] = useState(false);
  const dong = useMemo(() => kho.dong.filter((d) => d.loai === loai && !d.saiBai).sort((a, b) => ss(a.ten_bai, b.ten_bai) || ss(a.ten, b.ten)), [kho, loai]);
  const dongTheoKey = useMemo(() => new Map(dong.map((d) => [d.key, d])), [dong]);
  const nhoms = useMemo(() => [...new Set((kho.hangHoa || []).map((h) => String(h.nhom ?? "").trim()).filter(Boolean))].sort(ss), [kho.hangHoa]);
  const dem = useRef(0);
  const taoKey = () => `n${++dem.current}`;
  // kho.dongAll có khi kho đã lọc theo tab: dòng thuộc gian / lô của tab khác thì bỏ qua, không tìm thấy ở đâu mới là "bãi đã xóa"
  const lienQuan = (r) => { const d = khuCuaKeHoach(r, (kho.dongAll || kho.dong).filter((x) => !x.saiBai)); return d ? (kho.dongAll ? dongTheoKey.has(d.key) : d.loai === loai) : true; };
  const autoHang = (key) => { const hs = hangCua(dongTheoKey.get(key)); return hs.length === 1 ? hs[0] : ""; };
  const autoNhom = (key, hang) => { const d = dongTheoKey.get(key), h = hang || autoHang(key); return (h ? nhomCua(h, kho.hangHoa) : d?.nhomBai) || ""; };

  // Dòng kế hoạch đã lưu của một kỳ → các dòng bảng: gộp nhập + xuất của cùng bãi nhỏ + hàng
  const dongCuaKy = (lk, k) => {
    const m = new Map();
    for (const r of D.khoKeHoach || []) {
      if (!cungKy(r, lk, k) || !lienQuan(r)) continue;
      const d = khuCuaKeHoach(r, dong), key = d?.key || `mat|${r.ten_bai}|${r.ten_khu}`, mk = `${key}|${plain(r.hang || "")}`;
      if (!m.has(mk)) m.set(mk, { _k: `d${mk}`, khu_key: d?.key || "", mat: !d, ten_bai: r.ten_bai, ten_khu: r.ten_khu, hang: r.hang || "", nhom: r.nhom || "", nhap: "", xuat: "", idNhap: null, idXuat: null, ghi_chu: "" });
      const o = m.get(mk);
      if (r.huong === "xuat") { o.xuat = so(r.khoi_luong); o.idXuat = r.id; } else { o.nhap = so(r.khoi_luong); o.idNhap = r.id; }
      if (r.ghi_chu) o.ghi_chu = r.ghi_chu;
    }
    return m;
  };
  // Bảng chỉ có các dòng kế hoạch ĐÃ LƯU của kỳ (không để sẵn mọi bãi nhỏ); người lập bấm "Thêm dòng" khi cần lập thêm.
  // Dòng kế hoạch của bãi nhỏ đã xóa vẫn hiện để xóa được
  // Trung bình từ kế hoạch các kỳ cao hơn (khóa: bãi nhỏ + hàng + hướng); năm không có kỳ cao hơn
  const coTB = coKy && loaiKy !== "nam";
  const tbCap = useMemo(() => (coTB ? trungBinhCapTren(D.khoKeHoach, loaiKy, ky) : new Map()), [D.khoKeHoach, loaiKy, ky, coTB]);
  const goc = useMemo(() => {
    const m = dongCuaKy(loaiKy, ky), out = [], dung = new Set();
    for (const d of dong) {
      for (const [mk, r] of [...m.entries()].filter(([, r]) => r.khu_key === d.key)) { out.push({ ...r, coDinh: true }); dung.add(mk); }
    }
    for (const [mk, r] of m) if (!dung.has(mk)) out.push({ ...r, coDinh: false });
    // Bãi nhỏ + hàng chỉ có ở kế hoạch kỳ cao hơn: hiện thành dòng (ô Nhập / Xuất của kỳ này để trống, bấm x để ẩn)
    const co = new Set(out.map((r) => `${r.khu_key}|${plain(r.hang || "")}`)), them = new Map();
    for (const o of tbCap.values()) {
      const d = khuCuaKeHoach(o, dong); if (!d || !lienQuan(o)) continue;
      const k = `${d.key}|${plain(o.hang || "")}`; if (co.has(k) || them.has(k)) continue;
      them.set(k, { _k: `tb|${k}`, khu_key: d.key, mat: false, ten_bai: d.ten_bai, ten_khu: d.ten, hang: o.hang || "", nhom: o.nhom || "", nhap: "", xuat: "", idNhap: null, idXuat: null, ghi_chu: "", coDinh: false, tb: true });
    }
    return [...out, ...them.values()];
  }, [D.khoKeHoach, loaiKy, ky, dong, loai, tbCap]); // eslint-disable-line react-hooks/exhaustive-deps
  const [f, setF] = useState(goc);
  // Chỉ nạp lại bảng khi NỘI DUNG kế hoạch đã lưu đổi (không phải mỗi lần web tải lại dữ liệu), khỏi mất dòng đang nhập
  const chuKy = useMemo(() => JSON.stringify(goc), [goc]);
  useEffect(() => { setF(goc); }, [chuKy]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!D.coSql27) return <div className="rounded-md border border-warn/40 bg-warn/5 px-3 py-2 text-sm">Chưa có bảng kế hoạch kho: quản trị cần chạy <b>sql/dung_lai/phan_1_cau_truc.sql</b> trong Supabase.</div>;

  const giong = (a, b) => ["khu_key", "hang", "ghi_chu"].every((k) => String(a[k] || "").trim() === String(b[k] || "").trim()) && (docSo(a.nhap) || 0) === (docSo(b.nhap) || 0) && (docSo(a.xuat) || 0) === (docSo(b.xuat) || 0);
  const gocTheo = new Map(goc.map((r) => [r._k, r]));
  const xoaMat = goc.filter((r) => !r.coDinh && !r.tb && !f.some((x) => x._k === r._k)); // dòng bãi đã xóa bị bỏ khỏi bảng
  const dat = (k, v) => setF((o) => o.map((r) => (r._k === k ? { ...r, ...v } : r)));
  const doi = f.filter((r) => { const g = gocTheo.get(r._k); return g ? !giong(r, g) : (docSo(r.nhap) > 0 || docSo(r.xuat) > 0); }).length + xoaMat.length;
  const chonHang = (r, hang) => dat(r._k, { hang, nhom: hang ? nhomCua(hang, kho.hangHoa) || r.nhom : "" });
  // Dòng mới lên đầu bảng cho dễ thấy
  const them = () => setF((o) => [{ _k: taoKey(), khu_key: "", bai: "", mat: false, hang: "", nhom: "", nhap: "", xuat: "", idNhap: null, idXuat: null, ghi_chu: "", coDinh: false }, ...o]);
  const baiOpts = [...new Set(dong.map((d) => d.ten_bai))];
  const khuCuaBai = (b) => dong.filter((d) => d.ten_bai === b);
  // Chọn bãi: gian / lô chỉ chọn trong bãi đó (bãi chỉ có một gian / lô thì tự chọn)
  const chonBai = (r, b) => { const ds = khuCuaBai(b), key = ds.length === 1 ? ds[0].key : ""; dat(r._k, { bai: b, khu_key: key, hang: key ? autoHang(key) : "", mat: false }); };
  const doiKy = (lk, k) => { if (doi && !confirm("Có thay đổi chưa lưu. Bỏ thay đổi để chuyển kỳ?")) return; setLoaiKy(lk); setKy(k); };
  const kyTruoc = dichKy(loaiKy, ky, -1), mTruoc = dongCuaKy(loaiKy, kyTruoc);
  // Chép số của kỳ liền trước vào bảng (chưa lưu)
  const chep = () => setF((o) => {
    let n = o;
    for (const r of mTruoc.values()) {
      if (!r.khu_key) continue;
      const cungHang = n.findIndex((x) => x.khu_key === r.khu_key && plain(x.hang || "") === plain(r.hang || "") && x.coDinh);
      const i = cungHang >= 0 ? cungHang : n.findIndex((x) => x.khu_key === r.khu_key && !x.hang && !x.nhap && !x.xuat && x.coDinh);
      const mau = { nhap: r.nhap, xuat: r.xuat, hang: r.hang, nhom: r.nhom, ghi_chu: r.ghi_chu };
      if (i >= 0) n = n.map((x, j) => (j === i ? { ...x, ...mau } : x));
      else n = [...n, { _k: taoKey(), khu_key: r.khu_key, mat: false, idNhap: null, idXuat: null, coDinh: false, ...mau }];
    }
    return n;
  });
  // Đưa số từ Dán nhanh / Excel vào bảng (chưa lưu)
  const apDung = (ds) => setF((o) => {
    let n = o;
    for (const x of ds) {
      const key = x.khu.key, hang = x.hang;
      let i = n.findIndex((r) => r.khu_key === key && (!hang || plain(r.hang || "") === plain(hang) || !r.hang) && !r.mat);
      const mau = { ...(x.nhap != null ? { nhap: so(x.nhap) } : {}), ...(x.xuat != null ? { xuat: so(x.xuat) } : {}), ...(hang ? { hang } : {}), ...(x.ghi_chu ? { ghi_chu: x.ghi_chu } : {}) };
      if (i >= 0) n = n.map((r, j) => (j === i ? { ...r, ...mau } : r));
      else n = [...n, { _k: taoKey(), khu_key: key, mat: false, nhom: "", nhap: "", xuat: "", idNhap: null, idXuat: null, ghi_chu: "", coDinh: false, ...mau }];
    }
    return n;
  });

  const luu = async () => {
    const out = { them: [], sua: [], xoa: xoaMat.flatMap((r) => [r.idNhap, r.idXuat].filter(Boolean)) };
    const viTri = new Map(); // viTri: bãi nhỏ + hàng đã gặp trong bảng
    for (const r of f) {
      const g = gocTheo.get(r._k), d = dongTheoKey.get(r.khu_key);
      const nhapS = String(r.nhap || "").trim(), xuatS = String(r.xuat || "").trim();
      if (!r.khu_key && !nhapS && !xuatS && !r.idNhap && !r.idXuat) continue; // dòng trống vừa thêm: bỏ qua
      if (r.mat) { if (!nhapS && !xuatS) { out.xoa.push(...[r.idNhap, r.idXuat].filter(Boolean)); } continue; }
      if (!d) { toast("Chọn bãi và gian / lô cho mọi dòng (hoặc bấm x để bỏ dòng)", "bad"); return; }
      const kN = docSo(nhapS), kX = docSo(xuatS);
      if ((nhapS && (kN == null || !(kN >= 0))) || (xuatS && (kX == null || !(kX >= 0)))) { toast(`${tenKhu(d)}: khối lượng phải là số tấn`, "bad"); return; }
      const hang = String(r.hang || "").trim() || autoHang(r.khu_key), nhom = String(r.nhom || "").trim() || autoNhom(r.khu_key, hang);
      const trungDong = `${r.khu_key}|${plain(hang)}`;
      if (viTri.has(trungDong) && (kN > 0 || kX > 0)) { toast(`${tenKhu(d)}${hang ? ` · ${hang}` : ""} có hai dòng trong bảng: gộp thành một dòng`, "bad"); return; }
      viTri.set(trungDong, true);
      const nen = { thang: thangCuaKy(loaiKy, ky), ten_bai: d.ten_bai, khu_key: d.key, ten_khu: d.ten, hang: hang || null, nhom: nhom || null, ghi_chu: String(r.ghi_chu || "").trim() || null, ...(coKy ? { loai_ky: loaiKy, ky } : {}) };
      const doiNen = !g || !giong({ ...r, nhap: "", xuat: "" }, { ...g, nhap: "", xuat: "" }); // đổi bãi / hàng / ghi chú: ghi lại cả hai hướng
      for (const [huong, kl, id, cu] of [["nhap", kN, r.idNhap, g?.nhap], ["xuat", kX, r.idXuat, g?.xuat]]) {
        const co = kl > 0;
        if (!co) { if (id) out.xoa.push(id); continue; }
        if (!id) out.them.push({ ...nen, huong, khoi_luong: kl });
        else if (doiNen || (docSo(cu) || 0) !== kl) out.sua.push({ id, ...nen, huong, khoi_luong: kl });
      }
    }
    if (!out.them.length && !out.sua.length && !out.xoa.length) return;
    await run(() => api.saveKeHoachKho(out), `Đã lưu kế hoạch ${nhanKy(loaiKy, ky).toLowerCase()}`);
  };
  const tong = (c) => f.reduce((s, r) => s + (docSo(r[c]) || 0), 0);
  // Trung bình từ kỳ cao hơn của một dòng (nhập / xuất)
  const tbSo = (r, huong) => { const d = dongTheoKey.get(r.khu_key); return tbCap.get(khoaNhomKH({ ten_bai: d?.ten_bai ?? r.ten_bai, ten_khu: d?.ten ?? r.ten_khu, hang: r.hang || autoHang(r.khu_key), huong }))?.tan || 0; };
  const tongTB = (huong) => f.reduce((s, r) => s + tbSo(r, huong), 0);
  const phTB = (v) => (v > 0 ? so(v) : "0");
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <ChonKy loai={loaiKy} ky={ky} coKy={coKy} homNay={homNay} onDoi={doiKy} />
        {sua && <Button size="xs" variant="outline" onClick={() => setDan(true)} title="Dán bảng từ Excel hoặc chọn file Excel"><ClipboardPaste />Dán nhanh / Excel</Button>}
        {sua && mTruoc.size > 0 && <Button size="xs" variant="outline" onClick={chep} title="Đưa số của kỳ liền trước vào bảng (chưa lưu)"><Copy />Chép {nhanKy(loaiKy, kyTruoc).toLowerCase()}</Button>}
        <div className="ml-auto flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <span><span className="text-muted-foreground">Nhập</span> <b className="tabular-nums text-ok">{so(tong("nhap"))}</b></span>
          <span><span className="text-muted-foreground">Xuất</span> <b className="tabular-nums text-warn">{so(tong("xuat"))}</b></span>
          <span><span className="text-muted-foreground">chênh</span> <b className="tabular-nums">{so(tong("nhap") - tong("xuat"))} t</b></span>
          {coTB && <span className="text-muted-foreground" title="Trung bình từ kế hoạch các kỳ cao hơn, chia đều theo ngày">TB nhập {so(tongTB("nhap"))} · TB xuất {so(tongTB("xuat"))}</span>}
        </div>
      </div>
      {!coKy && <p className="rounded-md border border-warn/40 bg-warn/5 px-3 py-1.5 text-xs">Chỉ lập được kế hoạch theo tháng. Quản trị chạy <b>sql/12_bai_nho_ke_hoach_ky.sql</b> trong Supabase để lập theo ngày / tuần / quý / năm (quý cần thêm <b>sql/39</b>).</p>}
      <div className="scroll-x max-h-[60vh] rounded-md border">
        <table className="tbl text-xs">
          <thead><tr><th className="min-w-[200px]">Bãi › Gian/lô</th><th className="min-w-[170px]">Hàng hóa</th><th className="num">Nhập (t)</th><th className="num">Xuất (t)</th>{coTB && <><th className="num font-normal text-muted-foreground" title="Trung bình từ kế hoạch các kỳ cao hơn chia đều theo ngày; chỉ để đối chiếu (0 nếu chưa có kế hoạch cấp cao)">TB nhập (t)</th><th className="num font-normal text-muted-foreground" title="Trung bình từ kế hoạch các kỳ cao hơn chia đều theo ngày; chỉ để đối chiếu (0 nếu chưa có kế hoạch cấp cao)">TB xuất (t)</th></>}<th>Ghi chú</th>{sua && <th></th>}</tr></thead>
          <tbody>
            {f.map((r) => {
              const d = dongTheoKey.get(r.khu_key), hs = hangCua(d), g = gocTheo.get(r._k), sa = g ? !giong(r, g) : docSo(r.nhap) > 0 || docSo(r.xuat) > 0;
              const phHang = hs.length ? (hs.length === 1 ? hs[0] : `${hs.length} hàng trong bãi nhỏ`) : "Hàng trong bãi nhỏ";
              return (
                <tr key={r._k} className={cn(sa && sua && "bg-warn/5")}>
                  <td className="whitespace-nowrap">{sua && !r.coDinh && !r.tb
                    ? <div className="flex gap-1.5">
                      <NativeSelect className="h-8 min-w-[130px]" value={r.bai ?? d?.ten_bai ?? ""} onChange={(e) => chonBai(r, e.target.value)} placeholder="Chọn bãi" options={baiOpts} aria-label="Bãi" />
                      <NativeSelect className="h-8 min-w-[130px]" value={r.khu_key} onChange={(e) => dat(r._k, { khu_key: e.target.value, hang: autoHang(e.target.value), mat: false })} placeholder="Chọn gian/lô" options={khuCuaBai(r.bai ?? d?.ten_bai ?? "").map((x) => [x.key, x.ten])} aria-label="Gian/lô" />
                    </div>
                    : <span className="font-medium">{d ? tenKhu(d) : `${r.ten_bai} › ${r.ten_khu}`}</span>}
                    {r.mat && <Badge tone="bad" className="ml-1" title="Bãi nhỏ này không còn trong Danh mục › Kho bãi">Bãi đã xóa</Badge>}</td>
                  <td>{sua ? <ChonGo className="min-w-[160px]" value={r.hang} onChange={(x) => chonHang(r, x)} options={hs} placeholder={phHang} /> : r.hang || <span className="text-muted-foreground">{phHang}</span>}</td>
                  <td className="num">{sua ? <Input className="ml-auto h-8 w-28 text-right tabular-nums" inputMode="decimal" value={r.nhap} placeholder={phTB(tbSo(r, "nhap"))} onChange={(e) => dat(r._k, { nhap: e.target.value })} aria-label="Khối lượng nhập" /> : r.nhap}</td>
                  <td className="num">{sua ? <Input className="ml-auto h-8 w-28 text-right tabular-nums" inputMode="decimal" value={r.xuat} placeholder={phTB(tbSo(r, "xuat"))} onChange={(e) => dat(r._k, { xuat: e.target.value })} aria-label="Khối lượng xuất" /> : r.xuat}</td>
                  {coTB && <><td className="num tabular-nums text-muted-foreground/80">{so(tbSo(r, "nhap"))}</td><td className="num tabular-nums text-muted-foreground/80">{so(tbSo(r, "xuat"))}</td></>}
                  <td>{sua ? <Input className="h-8" value={r.ghi_chu} onChange={(e) => dat(r._k, { ghi_chu: e.target.value })} aria-label="Ghi chú" /> : r.ghi_chu}</td>
                  {sua && <td className="w-8">{!r.coDinh && <button type="button" className="rounded p-1 text-muted-foreground hover:text-bad" onClick={() => setF((o) => o.filter((x) => x._k !== r._k))} title="Bỏ dòng" aria-label="Bỏ dòng"><X className="h-4 w-4" /></button>}</td>}
                </tr>);
            })}
            {!f.length && <tr><td colSpan={(sua ? 6 : 5) + (coTB ? 2 : 0)} className="py-6 text-center text-muted-foreground">{dong.length ? <>Kỳ này chưa có kế hoạch.{sua && <> Bấm <b>Thêm dòng</b> để lập.</>}</> : "Kho này chưa có bãi nhỏ nào. Thêm ở Danh mục › Kho bãi."}</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <p className="flex-1 text-[0.6875rem] text-muted-foreground">Bấm Thêm dòng, chọn bãi và gian / lô rồi nhập khối lượng nhập và / hoặc xuất của kỳ (tấn). Hàng hóa để trống thì tự điền theo hàng chứa trong gian / lô. Muốn bỏ kế hoạch đã lưu thì xóa số ở hai ô rồi bấm Lưu.{coTB && <> Hai cột <b>TB nhập / TB xuất</b> (màu nhạt) là kế hoạch các kỳ cao hơn chia đều theo ngày (0 nếu chưa có), chỉ để đối chiếu; bãi nhỏ chỉ có ở kỳ cao tự hiện thành dòng. Các kỳ chồng nhau cùng tồn tại: mỗi ngày chỉ tính kế hoạch của kỳ ngắn nhất.</>}</p>
        {sua && <Button size="sm" variant="outline" onClick={them}><Plus />Thêm dòng</Button>}
        {sua && <Button size="sm" disabled={!doi} onClick={luu}><Save />Lưu kế hoạch{doi ? ` (${doi} thay đổi)` : ""}</Button>}
      </div>
      {dan && <DanKeHoach dong={dong} nhan={`${nhan ? nhan + " · " : ""}${nhanKy(loaiKy, ky).toLowerCase()}`} onApDung={apDung} onClose={() => setDan(false)} />}
    </div>
  );
}
