import { useMemo, useRef, useState } from "react";
import { ClipboardPaste, Upload, RotateCcw, Check, TriangleAlert } from "lucide-react";
import { useApp } from "@/store";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { MucIcon } from "@/components/common";
import { tachBang, docSo, docNgayGio, doanThuTuNgay } from "@/lib/paste";
import { plain, so } from "@/lib/format";
import { ngayDia } from "@/lib/keHoachNgay";
import { Textarea } from "@/components/ui/input";
import { ChonGo } from "@/components/ui/combobox";
import { useThietBi } from "@/thietbi/Host";
import { taoTraHang, lyDoThieu, doiVeLoai, NHOM_HANG_KIEN } from "@/lib/tenHang";
import { khoaCot, HUONG_NGAN, tenDonVi } from "@/lib/sanLuongTT";
import HopDanVT from "./HopDanVT";

// Dán nhanh / nhập Excel cho hai hộp của Mục tiêu sản lượng › Khai thác cảng (anh Sỹ yêu cầu 13/11/2026):
//   • Đặt mục tiêu: mỗi dòng Hướng · Loại hàng · Mục tiêu (t) · Ghi chú;
//   • Sản lượng thực tế: mỗi dòng Ngày · Hướng · Loại hàng · Sản lượng (t).
// Dòng đầu là tiêu đề cột. Chỉ đưa số vào bảng đang mở (chưa ghi); bấm Lưu ở bảng đó để ghi.
const TRUONG = {
  huong: ["huong", "nhap/xuat", "nhap xuat", "loai", "chieu"],
  loai: ["loai hang", "hang", "nhom hang", "nhom", "ten hang", "hang hoa", "loai hang (nhom hang)"],
  tan: ["muc tieu", "muc tieu (t)", "muc tieu t", "khoi luong", "kl", "tan", "so tan", "san luong", "san luong (t)", "san luong t", "thuc te", "thuc hien", "thuc te (t)", "thuc nhap", "thuc xuat"],
  ghi_chu: ["ghi chu", "note"],
  ngay: ["ngay", "ngay thang", "date"],
};
// Vận tải (mục tiêu vận tải ở Thiết bị cơ giới): Hướng (phục vụ cảng / sản xuất) · Loại xe · Đơn vị (Hòa Phát / Thuê ngoài) · Loại hàng (trống = mọi hàng) · Mục tiêu · Ghi chú
const TRUONG_VT = {
  ngay: TRUONG.ngay,
  huong: ["huong", "phuc vu", "muc dich", "huong phuc vu"],
  loai: ["loai xe", "doi xe", "xe", "loai phuong tien", "phuong tien"],
  donVi: ["don vi", "don vi thuc hien", "thuc hien", "nguon xe"],
  hang: ["loai hang", "hang", "nhom hang", "hang hoa"],
  tan: TRUONG.tan,
  ghi_chu: TRUONG.ghi_chu,
};
const doanCot = (c, bang = TRUONG) => { const p = plain(c).replace(/[()]/g, " ").replace(/\s+/g, " ").trim(); return p ? Object.entries(bang).find(([, bi]) => bi.includes(p))?.[0] || "" : ""; };
export const docHuong = (x) => { const p = plain(x); return /xuat/.test(p) ? "xuat" : /nhap/.test(p) ? "nhap" : null; };
export const docHuongVT = (x) => { const p = plain(x); return /san xuat|\bsx\b/.test(p) ? "phuc_vu_san_xuat" : /cang/.test(p) ? "phuc_vu_cang" : null; };
// Đơn vị thực hiện: trống hoặc Hòa Phát = hoa_phat; thuê ngoài / nhà thầu = nha_thau; còn lại không hợp lệ
export const docDonVi = (x) => { const p = plain(x); return !p || /hoa phat|\bhp\b/.test(p) ? "hoa_phat" : /thue|nha thau|\bnt\b/.test(p) ? "nha_thau" : null; };

// loai: "muc_tieu" | "thuc_te"; thang (thực tế): chỉ nhận ngày trong tháng này
// Mục tiêu vận tải dùng form riêng theo bảng Excel (Loại hàng · Hướng · Loại xe · ĐVT · Tổng · Hòa Phát · Thuê ngoài · Ghi chú): HopDanVT
export default function HopDanSL(props) {
  return props.nhom === "van_tai" && props.loai !== "thuc_te" ? <HopDanVT onApDung={props.onApDung} onClose={props.onClose} /> : <HopDanSLChung {...props} />;
}
// Một dòng khai báo ngay: Tên hàng chưa có (hoặc thiếu loại / nhóm) -> chọn Loại hàng và Nhóm hàng rồi ghi vào Danh mục › Hàng hóa
function KhaiBaoMot({ chu, tra, cu, onKhaiBao }) {
  const [loai, setLoai] = useState(cu?.loai || ""), [nhom, setNhom] = useState(cu?.nhom || ""), [dang, setDang] = useState(false);
  const can = tra.coCotLoai ? loai.trim() && nhom.trim() : nhom.trim();
  return (
    <div className="flex flex-wrap items-center gap-1.5 border-t py-1.5 first:border-t-0">
      <span className="min-w-[180px] flex-1 font-medium">{chu}</span>
      {tra.coCotLoai && <ChonGo className="w-48" value={loai} options={tra.dsLoai()} placeholder="Loại hàng (chọn hoặc gõ)"
        onChange={(v, o) => { setLoai(v); const n = o?.chon ? tra.nhomCuaLoai(v) : ""; if (n) setNhom(n); }} />}
      <ChonGo className="w-44" value={nhom} options={tra.dsNhom()} placeholder="Nhóm hàng (chọn hoặc gõ)" onChange={(v) => setNhom(v)} />
      <Button size="sm" disabled={!can || dang} onClick={async () => { setDang(true); await onKhaiBao(chu, loai.trim(), nhom.trim()); setDang(false); }}><Check />Khai báo</Button>
    </div>);
}

// daCo: các nhóm hàng đang có ở bảng (cột, mục tiêu): chữ khớp thì coi là nhóm hợp lệ dù chưa có trong Danh mục
// cotKH (chỉ sản lượng thực tế): tập khóa cột đã có kế hoạch tháng > 0; dòng thuộc mục khác bị loại và báo thêm kế hoạch (anh Sỹ 07/12/2026)
function HopDanSLChung({ loai, nhom = "cang", thang, daCo = [], cotKH, onApDung, onClose }) {
  const { toast, fail, quyen } = useApp();
  const tb = useThietBi();
  const tt = loai === "thuc_te", vt = nhom === "van_tai";
  // Cột hàng của file dán có thể là TÊN HÀNG, LOẠI HÀNG hoặc NHÓM HÀNG: web tra Danh mục, đổi về nhóm hàng và nhớ tên hàng gốc (anh Sỹ 05/12/2026)
  const hanghoa = tb?.D?.hanghoa, khoaCo = daCo.join("|");
  const [khaiBao, setKhaiBao] = useState(() => new Map()); // tên (plain) vừa khai báo ngay trong hộp -> { loai, nhom }
  const tra = useMemo(() => (hanghoa ? taoTraHang(hanghoa, { nhomCo: daCo, khaiBao }) : null), [hanghoa, khoaCo, khaiBao]); // eslint-disable-line react-hooks/exhaustive-deps
  const coQuyenDm = !!quyen?.suaDmHang;
  const khaiBaoNgay = async (chu, loaiH, nhomH) => {
    const goc = hanghoa.find((h) => plain(h.loai_hang) === plain(chu)) || { loai_hang: chu, loai_hh: NHOM_HANG_KIEN.includes(nhomH) ? "thanh_pham" : "roi" };
    const row = { ...goc, nhom: nhomH, ...(tra.coCotLoai ? { loai: loaiH } : {}) };
    if (await tb.run(() => tb.api.upsertHangHoa([row]), `Đã khai báo "${chu}" vào Danh mục › Hàng hóa`)) setKhaiBao((m) => new Map(m).set(plain(chu), { loai: loaiH, nhom: nhomH }));
  };
  const [text, setText] = useState("");
  const [bang, setBang] = useState(null);
  const fileRef = useRef();
  const docBang = (b) => { if (!b.length) return toast("Chưa có dữ liệu để đọc", "warn"); const n = Math.max(...b.map((r) => r.length)); setBang(b.map((r) => [...r, ...Array(n - r.length).fill("")])); };
  const docFile = async (file) => {
    try {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await file.arrayBuffer());
      const aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: "" }).filter((r) => r.some((c) => c !== "" && c != null));
      docBang(aoa.map((r) => r.map((c) => (typeof c === "number" ? c : String(c)))));
    } catch (e) { fail(e); }
  };
  const kq = useMemo(() => {
    if (!bang) return null;
    const dung = new Set(), cot = bang[0].map((c) => doanCot(c, vt ? TRUONG_VT : TRUONG)).map((k) => (k && !dung.has(k) ? (dung.add(k), k) : ""));
    const can = tt ? ["ngay", "huong", "loai", "tan"] : ["huong", "loai", "tan"];
    const thieu = can.filter((k) => !cot.includes(k));
    if (thieu.length) return { loiCot: `Dòng đầu phải là tiêu đề cột. Chưa thấy cột: ${thieu.map((k) => ({ ngay: "Ngày", huong: vt ? "Hướng (phục vụ cảng / sản xuất)" : "Hướng (nhập / xuất)", loai: vt ? "Loại xe" : "Tên hàng (hoặc Nhóm hàng)", tan: tt ? "Sản lượng (t)" : "Mục tiêu (t)" })[k]).join(", ")}.` };
    const thuTu = doanThuTuNgay(bang.slice(1).map((o) => o[cot.indexOf("ngay")])); // dd/mm hay mm/dd: theo cả cột Ngày
    const ds = bang.slice(1).filter((r) => r.some((x) => x !== "" && x != null)).map((o) => {
      const r = {}; cot.forEach((k, i) => { if (k) r[k] = o[i]; });
      const loi = [], huong = vt ? docHuongVT(r.huong) : docHuong(r.huong);
      let loaiHang = String(r.loai ?? "").trim(), hangVT = vt ? String(r.hang ?? "").trim() : "", tenHang = "", thieu = null;
      // cột hàng: cảng = cột Loại hàng / Tên hàng; vận tải thực tế = cột Loại hàng (trống = mọi hàng). Đổi về nhóm hàng; mục tiêu cảng chữ lạ giữ nguyên (đặt nhóm mới được)
      const chu = vt ? hangVT : loaiHang;
      if (tra && chu && vt) {
        // Vận tải: cột hàng là LOẠI HÀNG của Danh mục (cùng Kế hoạch vận tải): tên hàng / loại hàng đổi về loại hàng, chữ lạ giữ nguyên
        const d = doiVeLoai(tra, chu); hangVT = d.loai; tenHang = d.ten;
      } else if (tra && chu && !vt) {
        const k = tra(chu);
        if (k.thieu.length) { if (tt) { loi.push(lyDoThieu(k, chu)); thieu = { chu, cu: k.kieu === "ten" ? { loai: k.loai, nhom: k.nhom } : null }; } }
        else { if (vt) hangVT = k.nhom; else loaiHang = k.nhom; tenHang = k.kieu === "ten" ? k.ten : ""; }
      }
      if (!huong) loi.push(vt ? `Hướng "${r.huong ?? ""}" phải là phục vụ cảng hoặc phục vụ sản xuất` : `Hướng "${r.huong ?? ""}" phải là nhập hoặc xuất`);
      if (!loaiHang) loi.push(vt ? "Thiếu loại xe" : "Thiếu tên hàng / nhóm hàng");
      const donVi = vt ? docDonVi(r.donVi) : "";
      if (vt && !donVi) loi.push(`Đơn vị "${r.donVi ?? ""}" phải là Hòa Phát hoặc Thuê ngoài`);
      let chuaKH = null;
      if (tt && cotKH && huong && loaiHang && (!vt || donVi) && !loi.length) {
        const kcot = khoaCot({ huong, loai: loaiHang, donVi: vt ? donVi : "", hang: vt ? hangVT : "" });
        if (!cotKH.has(kcot)) { chuaKH = vt ? `${HUONG_NGAN[huong] || huong} · ${loaiHang} · ${hangVT || "mọi hàng"} · ${tenDonVi(donVi)}` : `${huong === "xuat" ? "Xuất" : "Nhập"} · ${loaiHang}`; loi.push(`Chưa có kế hoạch tháng cho mục này: thêm kế hoạch (mục tiêu > 0) rồi dán lại`); }
      }
      const v = typeof r.tan === "number" ? r.tan : docSo(r.tan);
      if (v == null || !(v >= 0)) loi.push(`${tt ? "Sản lượng" : "Mục tiêu"} "${r.tan ?? ""}" không hợp lệ`);
      let ngay = null;
      if (tt) {
        const t = docNgayGio(r.ngay, Date.now(), { thuTu }); ngay = t ? ngayDia(new Date(t).getTime()) : null;
        if (!ngay) loi.push(`Ngày "${r.ngay ?? ""}" không đọc được`); else if (thang && ngay.slice(0, 7) !== thang) loi.push(`Ngày ${ngay.slice(8)}/${ngay.slice(5, 7)} ngoài tháng ${thang.slice(5)}/${thang.slice(0, 4)}`);
      }
      return { huong, loai: loaiHang, donVi, hang: hangVT, tenHang, goc: chu, thieu, chuaKH, tan: v, ngay, ghi_chu: String(r.ghi_chu ?? "").trim(), loi };
    });
    return { ds };
  }, [bang, tt, thang, tra, cotKH]);
  // Tên chưa có hoặc thiếu loại / nhóm trong Danh mục (mỗi tên một dòng khai báo)
  const chuaCo = useMemo(() => { const m = new Map(); for (const x of kq?.ds || []) if (x.thieu && !m.has(plain(x.thieu.chu))) m.set(plain(x.thieu.chu), x.thieu); return [...m.values()]; }, [kq]);
  const hopLe = kq?.ds?.filter((x) => !x.loi.length) || [];
  const thieuKH = useMemo(() => [...new Set((kq?.ds || []).map((x) => x.chuaKH).filter(Boolean))], [kq]); // mục chưa có kế hoạch tháng (mỗi mục một lần)
  // Mục tiêu cảng: các dòng cùng hướng + nhóm hàng (VD nhiều tên hàng cùng nhóm) được CỘNG lại thành một dòng
  const gopMucTieu = (ds) => { const m = new Map(); for (const x of ds) { const k = `${x.huong}|${plain(x.loai)}`, o = m.get(k); if (o) { o.tan += x.tan; if (x.ghi_chu && !o.ghi_chu) o.ghi_chu = x.ghi_chu; } else m.set(k, { ...x }); } return [...m.values()]; };
  const mau = vt && tt ? "Ngày\tHướng\tLoại xe\tĐơn vị\tTên hàng\tSản lượng\n01/11/2026\tPhục vụ cảng\tXe ben\tHòa Phát\tQuặng cám Roy Hill-Úc\t1.250\n01/11/2026\tPhục vụ sản xuất\tXe đầu kéo\tThuê ngoài\tHRC\t800" : vt ? "Hướng\tLoại xe\tĐơn vị\tNhóm hàng\tMục tiêu\nPhục vụ cảng\tXe ben\tHòa Phát\tQuặng\t90.000\nPhục vụ sản xuất\tXe đầu kéo\tThuê ngoài\tHRC\t60.000" : tt ? "Ngày\tHướng\tTên hàng\tSản lượng\n05/11\tXuất\tHRC\t4.200\n05/11\tNhập\tQuặng cám Roy Hill-Úc\t12.500" : "Hướng\tNhóm hàng\tMục tiêu\nXuất\tHRC\t70.000\nNhập\tQuặng\t400.000";
  return (
    <Dialog onOpenChange={(o) => !o && onClose()} className="max-w-[min(900px,calc(100vw-24px))]" title={tt ? "Dán nhanh / Excel · sản lượng thực tế" : "Dán nhanh / Excel · mục tiêu"}
      description={`Chép bảng từ Excel (Ctrl+C) rồi dán (Ctrl+V), hoặc chọn file Excel. Dòng đầu là tiêu đề: ${tt ? (vt ? "Ngày · Hướng · Loại xe · Đơn vị · Tên hàng (hoặc Loại hàng, Nhóm hàng) · Sản lượng" : "Ngày · Hướng · Tên hàng (hoặc Loại hàng, Nhóm hàng) · Sản lượng") : vt ? "Hướng · Loại xe · Đơn vị · Nhóm hàng · Mục tiêu · Ghi chú (Đơn vị: Hòa Phát hoặc Thuê ngoài; Nhóm hàng trống = mọi hàng)" : "Hướng · Nhóm hàng · Mục tiêu · Ghi chú"}. Cột hàng nhận tên hàng, loại hàng hoặc nhóm hàng: web tra Danh mục, đổi về NHÓM hàng và cộng các dòng cùng nhóm; tên chưa có thì khai báo ngay tại hộp này. Số đưa vào bảng thay số đang có của đúng ô đó; chưa ghi cho tới khi bấm Lưu.`}
      footer={<>
        <span className="mr-auto text-sm text-muted-foreground">{kq?.ds ? `${hopLe.length} dòng hợp lệ · ${kq.ds.length - hopLe.length} dòng lỗi (bỏ qua)` : ""}</span>
        {bang && <Button variant="outline" onClick={() => setBang(null)}><RotateCcw />Dán lại</Button>}
        <Button disabled={!hopLe.length} onClick={async () => { const ok = await onApDung(!tt && !vt ? gopMucTieu(hopLe) : hopLe); if (ok !== false) onClose(); }}><Check />{tt ? `Đưa ${hopLe.length} dòng vào bảng` : `Lưu ${hopLe.length} dòng`}</Button></>}>
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={(e) => { if (e.target.files[0]) docFile(e.target.files[0]); e.target.value = ""; }} />
        <Button variant="outline" onClick={() => fileRef.current.click()}><Upload />Chọn file Excel</Button>
      </div>
      {!bang ? (
        <div className="grid gap-2">
          <Textarea rows={9} className="font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} placeholder={mau}
            onPaste={(e) => { const t = e.clipboardData.getData("text"); setTimeout(() => docBang(tachBang(t)), 0); }} />
          <div><Button onClick={() => docBang(tachBang(text))} disabled={!text.trim()}><ClipboardPaste />Đọc bảng</Button></div>
        </div>
      ) : kq.loiCot ? <div className="flex gap-1.5 text-sm text-bad"><MucIcon muc="bad" className="mt-0.5" />{kq.loiCot}</div> : (
        <>
        {thieuKH.length > 0 && (
          <div className="mb-2 rounded-md border border-warn/40 bg-warn/5 p-2 text-xs">
            <div className="mb-1 flex items-center gap-1.5 font-medium"><TriangleAlert className="h-3.5 w-3.5 text-warn" />{thieuKH.length} mục chưa có kế hoạch tháng: các dòng này bị loại, không nhập vào bảng</div>
            <div className="text-muted-foreground">{thieuKH.join("; ")}. Thêm kế hoạch tháng (mục tiêu lớn hơn 0) cho các mục này ở Kế hoạch dài hạn rồi dán lại.</div>
          </div>)}
        {chuaCo.length > 0 && (
          <div className="mb-2 rounded-md border border-warn/40 bg-warn/5 p-2 text-xs">
            <div className="mb-1 flex items-center gap-1.5 font-medium"><TriangleAlert className="h-3.5 w-3.5 text-warn" />{chuaCo.length} tên hàng chưa có đủ Loại hàng / Nhóm hàng trong Danh mục — khai báo ngay để các dòng đó được đưa vào bảng:</div>
            {coQuyenDm && tra ? chuaCo.map((c) => <KhaiBaoMot key={plain(c.chu)} chu={c.chu} cu={c.cu} tra={tra} onKhaiBao={khaiBaoNgay} />)
              : <div className="text-muted-foreground">Tài khoản này chưa có quyền sửa Danh mục › Hàng hóa. Nhờ người có quyền khai báo: {chuaCo.map((c) => c.chu).join("; ")}.</div>}
          </div>)}
        <div className="scroll-x max-h-[50vh] rounded-md border">
          <table className="tbl text-xs">
            <thead><tr><th>Kết quả</th>{tt && <th>Ngày</th>}<th>Hướng</th><th>{vt ? "Loại xe" : "Hàng dán"}</th>{!vt && <th>Nhóm hàng</th>}{vt && <th>Đơn vị</th>}{vt && <th>Hàng dán</th>}{vt && <th>Loại hàng</th>}<th className="num">{tt ? "Sản lượng (t)" : "Mục tiêu (t)"}</th>{!tt && <th>Ghi chú</th>}</tr></thead>
            <tbody>{kq.ds.map((x, i) => (
              <tr key={i}>
                <td className="min-w-[160px] align-top">{x.loi.length ? x.loi.map((l, j) => <div key={j} className="flex gap-1 text-bad"><MucIcon muc="bad" className="h-3 w-3" />{l}</div>) : <span className="text-ok">Hợp lệ</span>}</td>
                {tt && <td className="tabular-nums">{x.ngay ? `${x.ngay.slice(8)}/${x.ngay.slice(5, 7)}` : ""}</td>}
                <td>{vt ? (x.huong === "phuc_vu_cang" ? "Phục vụ cảng" : x.huong === "phuc_vu_san_xuat" ? "Phục vụ sản xuất" : "") : x.huong === "xuat" ? "Xuất" : x.huong === "nhap" ? "Nhập" : ""}</td><td>{vt ? x.loai : x.goc ?? x.loai}</td>{!vt && <td>{x.thieu ? <span className="text-warn">chưa có</span> : <>{x.loai}{x.tenHang && <div className="text-[0.6875rem] text-muted-foreground">từ tên hàng</div>}</>}</td>}{vt && <td>{x.donVi === "nha_thau" ? "Thuê ngoài" : x.donVi === "hoa_phat" ? "Hòa Phát" : ""}</td>}{vt && <td>{x.goc || "Mọi hàng"}</td>}{vt && <td>{x.thieu ? <span className="text-warn">chưa có</span> : x.hang || "Mọi hàng"}{!x.thieu && x.tenHang && <div className="text-[0.6875rem] text-muted-foreground">từ tên hàng</div>}</td>}<td className="num">{x.tan != null ? so(x.tan) : ""}</td>{!tt && <td>{x.ghi_chu}</td>}
              </tr>))}</tbody>
          </table>
        </div>
        </>
      )}
    </Dialog>
  );
}
